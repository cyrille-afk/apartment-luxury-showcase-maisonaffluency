import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.22.4";
import {
  getWhatsAppStatusCallback,
  getAdminWhatsAppRecipients,
  getTemplateApprovalStatus,
  sendAdminWhatsApp,
  sendTradeRequestWhatsApp,
} from "../_shared/twilioWhatsAppSender.ts";
import { googleAccessInquiryAlert, GOOGLE_ACCESS_TEMPLATE_SID } from "../_shared/googleAccessInquiryAlert.ts";
import { resolveViewingRoomAdvisor } from "../_shared/viewingRoomAdvisor.ts";
import { submittedProjectCity, quoteTemplateVariables } from "../_shared/quoteRequestCity.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
// inquiry-notification always delivers to concierge; the email queue copies Cyrille and Grégoire once per event.
const ADMIN_EMAILS = ["concierge@maisonaffluency.com"];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Simple in-memory rate limiter (per IP, resets on cold start)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 5; // max requests
const RATE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count++;
  return entry.count > RATE_LIMIT;
}

// HTML escape no longer required — templates render via React Email and escape props automatically.

// Input validation schema
const InquirySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  firm: z.string().trim().max(100).optional().default(""),
  company: z.string().trim().max(100).optional().default(""),
  email: z.string().trim().email("Invalid email address").max(255),
  phone: z.string().trim().max(30).optional().default(""),
  message: z.string().trim().min(10, "Message must be at least 10 characters").max(2000),
  subject: z.string().trim().max(200).optional(),
  turnstileToken: z.string().trim().min(10).max(4096).optional(),
  // Optional product context — set by public "Price upon Request" flow so
  // admins can generate a draft quote directly from the inquiry inbox.
  productId: z.string().uuid().optional(),
  productSlug: z.string().trim().max(200).optional(),
  productName: z.string().trim().max(200).optional(),
  designerName: z.string().trim().max(200).optional(),
  selectedFinish: z.string().trim().max(500).optional(),
  source: z.enum([
    "public_product",
    "concierge_lead",
    "contact_form",
    "bespoke_configuration",
    "trade_application",
  ]).optional(),
  attachmentPath: z.string().trim().max(500).optional(),
  websiteOrIg: z.string().trim().max(300).optional(),
  // Supplied only by the verified private-room server action. The advisor is
  // always resolved from this credential; buyers never supply a recipient.
  viewingRoomCredential: z.string().regex(/^[a-zA-Z0-9_-]{20,128}$/).optional(),
});

const TWILIO_GATEWAY_URL = "https://connector-gateway.lovable.dev/twilio";

// Approved WhatsApp template used for out-of-session alerts. WhatsApp rejects
// freeform business-initiated messages sent more than 24h after the last
// inbound reply (Twilio error 63016) — a template is the only reliable path.
const QUOTE_TEMPLATE_SID = Deno.env.get("TWILIO_WHATSAPP_QUOTE_TEMPLATE_SID")
  ?? "HXd883a51839c6572cbe49532461adc4d5";
// Keep the legacy approved template available until Meta approves the city version.
const QUOTE_CITY_TEMPLATE_SID = "HX1f4a6c5270f7f170a9915a3ffb160076";

// Cached template approval state. WhatsApp only accepts a template send once
// Meta has approved it, so we ask Twilio for the live approval status and only
// switch away from freeform when it reports "approved".
const templateApprovals = new Map<string, { approved: boolean; status: string; checkedAt: number }>();
const APPROVAL_TTL_MS = 10 * 60 * 1000;

async function isTemplateApproved(lovableKey: string, twilioKey: string, contentSid: string) {
  if (!contentSid) return { approved: false, status: "no_template_sid" };
  const templateApproval = templateApprovals.get(contentSid);
  if (templateApproval && Date.now() - templateApproval.checkedAt < APPROVAL_TTL_MS) {
    return { approved: templateApproval.approved, status: templateApproval.status };
  }
  try {
    const res = await fetch(
      `${TWILIO_GATEWAY_URL}/content/v1/Content/${contentSid}/ApprovalRequests`,
      {
        headers: {
          "Authorization": `Bearer ${lovableKey}`,
          "X-Connection-Api-Key": twilioKey,
        },
      },
    );
    if (!res.ok) {
      const txt = await res.text();
      console.error(`Template approval lookup failed [${res.status}]: ${txt.slice(0, 500)}`);
      return { approved: false, status: `lookup_${res.status}` };
    }
    const json = await res.json();
    const status = String(json?.whatsapp?.status ?? "unknown").toLowerCase();
    const approved = status === "approved";
    templateApprovals.set(contentSid, { approved, status, checkedAt: Date.now() });
    return { approved, status };
  } catch (err) {
    console.error("Template approval lookup error:", err);
    return { approved: false, status: "lookup_error" };
  }
}

// Fire-and-forget WhatsApp alert for every inbound inquiry — product quote
// requests and trade account requests alike. Both paths use the same Twilio
// connector gateway; delivery failures are logged to admin_alert_log so no
// lead is ever silently lost.

async function sendQuoteWhatsAppAlert(
  supabase: any,
  inquiry: {
    id: string;
    name: string;
    email: string;
    phone: string;
    company?: string;
    productName?: string;
    selectedFinish?: string;
    projectCity?: string;
    kind?: "quote" | "trade_application";
    subject?: string;
  },
) {
  const lovableKey = Deno.env.get("LOVABLE_API_KEY");
  const twilioKey = Deno.env.get("TWILIO_API_KEY");
  if (!lovableKey || !twilioKey) return;

  const kind = inquiry.kind ?? "quote";
  const eventName = kind === "trade_application" ? "trade_application_request" : "quote_request";

  // Every variable is trimmed and collapsed so the WhatsApp layout never shows
  // ragged spacing, stray line breaks or an empty row.
  const clean = (v?: string | null) => (v ?? "").replace(/\s+/g, " ").trim();
  const vars = {
    "1": clean(inquiry.company) || "Private client",
    "2": clean(inquiry.productName) || "Unlisted piece",
    "3": clean(inquiry.selectedFinish) || "As presented",
    "4": clean(inquiry.email),
    "5": clean(inquiry.phone) || "—",
    "6": clean(inquiry.projectCity) || "Not provided",
  };

  const body = kind === "trade_application"
    ? [
      "🚨 *New Trade Account Request on Maison Affluency*",
      "",
      `• *Studio:* ${clean(inquiry.company) || "(not provided)"}`,
      `• *Applicant:* ${clean(inquiry.name) || "(unknown)"}`,
      `• *Email:* ${clean(inquiry.email)}`,
      `• *Phone:* ${clean(inquiry.phone) || "—"}`,
      "",
      "Open the internal Admin Dashboard panel at /trade/admin/trade-review to review and approve.",
    ].join("\n")
    : [
      "🚨 *New Quote Request on Maison Affluency*",
      "",
      `• *Company:* ${vars["1"]}`,
      `• *Product:* ${vars["2"]}`,
      `• *Finish:* ${vars["3"]}`,
      `• *Client Email:* ${vars["4"]}`,
      `• *Client Phone:* ${vars["5"]}`,
      `• *Project City:* ${vars["6"]}`,
      "",
      "Open the internal Admin Dashboard panel at /trade/admin/trade-review to review and reply.",
    ].join("\n");

  const statusCallback = getWhatsAppStatusCallback();

  try {
    // Only use the template once Meta/WhatsApp has approved it; otherwise the
    // template send is rejected and wastes a request. Freeform stays the path
    // until approval flips to "approved". The approved template is quote-shaped,
    // so trade applications always go out freeform.
    let approval: { approved: boolean; status: string };
    let usedTemplate: boolean;
    let firstError: string | null = null;
    let result: any;
    if (kind === "trade_application") {
      const r = await sendTradeRequestWhatsApp({
        body,
        studio: inquiry.company ?? "",
        applicant: inquiry.name,
        email: inquiry.email,
        phone: inquiry.phone,
      });
      approval = { approved: r.templateStatus === "approved", status: r.templateStatus };
      usedTemplate = r.usedTemplate;
      result = r;
    } else {
      const cityApproval = await isTemplateApproved(lovableKey, twilioKey, QUOTE_CITY_TEMPLATE_SID);
      const contentSid = cityApproval.approved ? QUOTE_CITY_TEMPLATE_SID : QUOTE_TEMPLATE_SID;
      approval = cityApproval.approved ? cityApproval : await isTemplateApproved(lovableKey, twilioKey, contentSid);
      usedTemplate = approval.approved;
      firstError = approval.approved ? null : `template not used (status: ${approval.status})`;
      result = usedTemplate
        ? await sendAdminWhatsApp({ body, contentSid, contentVariables: quoteTemplateVariables(vars, contentSid === QUOTE_CITY_TEMPLATE_SID), statusCallback })
        : await sendAdminWhatsApp({ body, statusCallback });
      if (!result.ok && usedTemplate) {
        firstError = result.error ?? "template send failed";
        usedTemplate = false;
        result = await sendAdminWhatsApp({ body, statusCallback });
      }
    }

    if (!result.ok) {
      console.error(`Quote WhatsApp alert failed: ${result.error}`);
      await supabase.from("admin_alert_log").insert({
        channel: "twilio_whatsapp",
        event: eventName,
        status: "failed",
        payload: { inquiry_id: inquiry.id, product: inquiry.productName, email: inquiry.email, used_template: usedTemplate },
        error: [firstError, result.error].filter(Boolean).join(" | "),
      });
      return;
    }

    // Twilio accepts the request (HTTP 201) even when WhatsApp later refuses
    // it, so record the queued status and any immediate error code.
    await supabase.from("admin_alert_log").insert({
      channel: "twilio_whatsapp",
      event: eventName,
      status: "sent",
      provider_message_id: result.sid,
      payload: {
        inquiry_id: inquiry.id,
        used_template: usedTemplate,
        template_status: approval.status,
        twilio_status: result.status,
      },
      error: null,
    });
  } catch (err) {
    console.error("Quote WhatsApp alert error:", err);
    try {
      await supabase.from("admin_alert_log").insert({
        channel: "twilio_whatsapp",
        event: eventName,
        status: "failed",
        payload: { inquiry_id: inquiry.id, product: inquiry.productName, email: inquiry.email },
        error: String(err instanceof Error ? err.message : err).slice(0, 2000),
      });
    } catch (_) { /* non-fatal */ }
  }
}


async function verifyTurnstile(token: string | undefined, ip: string): Promise<boolean> {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!secret) {
    console.warn("TURNSTILE_SECRET_KEY not configured — skipping verification");
    return true;
  }
  if (!token) return false;
  try {
    const form = new FormData();
    form.append("secret", secret);
    form.append("response", token);
    if (ip && ip !== "unknown") form.append("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
    });
    const data = await res.json();
    if (!data.success) console.warn("Turnstile verification failed:", data["error-codes"]);
    return !!data.success;
  } catch (err) {
    console.error("Turnstile verify error:", err);
    return false;
  }
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // Rate limiting
  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (isRateLimited(clientIp)) {
    return new Response(
      JSON.stringify({ error: "Too many requests. Please try again later." }),
      { status: 429, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }

  try {
    const body = await req.json();
    const parsed = InquirySchema.safeParse(body);

    if (!parsed.success) {
      const errors = parsed.error.issues.map((i) => i.message).join(", ");
      return new Response(
        JSON.stringify({ error: `Validation failed: ${errors}` }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const {
      name, firm, company, email, phone, message, subject, turnstileToken,
      productId, productSlug, productName, designerName, selectedFinish, source, websiteOrIg,
      attachmentPath, viewingRoomCredential,
    } = parsed.data;

    // Signed-in callers (e.g. the trade registration form, which submits right
    // after sign-up) are already authenticated, so the bot check is skipped.
    let isAuthenticated = false;
    let authUserId: string | null = null;
    const authHeader = req.headers.get("authorization") || "";
    const bearer = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7) : "";
    if (bearer && bearer !== Deno.env.get("SUPABASE_ANON_KEY")) {
      try {
        const authClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
        const { data: claimsData } = await authClient.auth.getClaims(bearer);
        authUserId = (claimsData?.claims?.sub as string | undefined) ?? null;
        isAuthenticated = !!authUserId;
      } catch (_e) {
        isAuthenticated = false;
      }
    }

    if (!isAuthenticated) {
      const turnstileOk = await verifyTurnstile(turnstileToken, clientIp);
      if (!turnstileOk) {
        return new Response(
          JSON.stringify({ error: "Bot check failed. Please retry." }),
          { status: 403, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
    }


    console.log("Received inquiry submission");

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Verified trade members: resolve the registered business entity title from
    // their profile (falling back to the approved trade application) so the
    // concierge alert never reads "Not provided" for a known studio.
    let companyName = (firm || company || "").trim();
    if (!companyName && authUserId) {
      try {
        const { data: profileRow } = await supabase
          .from("profiles")
          .select("company, trade_status")
          .eq("id", authUserId)
          .maybeSingle();
        companyName = (profileRow?.company || "").trim();
        if (!companyName) {
          const { data: appRow } = await supabase
            .from("trade_accounts")
            .select("studio_name")
            .eq("user_id", authUserId)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          companyName = (appRow?.studio_name || "").trim();
        }
      } catch (e) {
        console.error("Trade profile company lookup failed:", e);
      }
    }

    // Active finish: the client sends the highlighted canvas selection. If it
    // is still missing (legacy callers), read the piece's own default finish
    // so the alert carries a real configuration string.
    let resolvedFinish = (selectedFinish || "").trim();
    if (!resolvedFinish && (productId || productSlug)) {
      try {
        const q = supabase
          .from("designer_curator_picks")
          .select("size_variants, materials")
          .limit(1);
        const { data: pickRow } = productId
          ? await q.eq("id", productId).maybeSingle()
          : await q.eq("slug", productSlug!).maybeSingle();
        const variants = (pickRow?.size_variants || []) as Array<{ label?: string; base?: string; top?: string }>;
        const first = variants[0];
        resolvedFinish =
          [first?.base, first?.top, first?.label].filter(Boolean).join(" / ").trim() ||
          (pickRow?.materials || "").trim();
      } catch (e) {
        console.error("Default finish lookup failed:", e);
      }
    }

    const idStem = crypto.randomUUID();

    // Build a signed link for any uploaded attachment so concierge can review it.
    // Only honour paths matching the upload pattern for a file uploaded in the
    // last hour, so a caller cannot obtain a link to someone else's older file.
    let attachmentUrl: string | null = null;
    let verifiedAttachmentPath: string | null = null;
    if (attachmentPath) {
      const m = /^([A-Za-z0-9_-]{1,80})\/(\d{13})-([0-9a-f]{8})\.([A-Za-z0-9]{1,10})$/.exec(attachmentPath);
      if (m && Math.abs(Date.now() - Number(m[2])) < 60 * 60 * 1000) {
        const fileName = attachmentPath.slice(m[1].length + 1);
        const { data: listed } = await supabase.storage
          .from("bespoke-attachments")
          .list(m[1], { search: fileName, limit: 5 });
        const obj = (listed || []).find((o: any) => o.name === fileName);
        const createdMs = obj?.created_at ? Date.parse(obj.created_at) : NaN;
        if (obj && Number.isFinite(createdMs) && Date.now() - createdMs < 60 * 60 * 1000) {
          verifiedAttachmentPath = attachmentPath;
        }
      }
      if (!verifiedAttachmentPath) console.warn("Rejected unverified attachment path");
    }
    if (verifiedAttachmentPath) {
      const { data: signedData, error: signedErr } = await supabase.storage
        .from("bespoke-attachments")
        .createSignedUrl(verifiedAttachmentPath, 60 * 60 * 24 * 7);
      if (signedErr) {
        console.error("Failed to create signed URL for attachment:", signedErr);
      } else if (signedData) {
        attachmentUrl = signedData.signedUrl;
      }
    }

    const resolvedMessage = attachmentUrl
      ? `${message}\n\nAttachment (7-day link): ${attachmentUrl}`
      : message;

    // Persist the inquiry so it appears in the admin side, not just email.
    const userAgent = req.headers.get("user-agent") || null;
    const resolvedSource = source || (productId || productSlug ? "public_product" : "contact_form");
    const { error: insertErr } = await supabase.from("inquiries").insert({
      id: idStem,
      name,
      company: companyName || null,
      email,
      phone: phone || null,
      subject: subject || null,
      message: resolvedMessage,
      source: resolvedSource,
      product_id: productId || null,
      product_slug: productSlug || null,
      product_name: productName || null,
      designer_name: designerName || null,
      selected_finish: resolvedFinish || null,
      attachment_path: verifiedAttachmentPath,
      status: "new",
      ip_address: clientIp === "unknown" ? null : clientIp,
      user_agent: userAgent,
    });
    if (insertErr) {
      console.error("Inquiry insert failed:", insertErr);
      throw new Error(`Inquiry insert failed: ${insertErr.message}`);
    }

    // Google-access requests remain inquiries, never applications. Wait for the
    // bounded send and per-recipient audit so the runtime cannot discard it on return.
    const googleAlert = googleAccessInquiryAlert({ source: resolvedSource, subject, message, name, email });
    if (googleAlert) {
      try {
        const recipients = await getAdminWhatsAppRecipients();
        const templateStatus = await getTemplateApprovalStatus(GOOGLE_ACCESS_TEMPLATE_SID);
        const usedTemplate = templateStatus === "approved";
        const results = await Promise.all((recipients.length ? recipients : [null]).map(async recipient => {
          const result = await sendAdminWhatsApp({
            body: googleAlert.body,
            recipients: recipient ? [recipient] : [],
            statusCallback: getWhatsAppStatusCallback(),
            ...(usedTemplate ? { contentSid: GOOGLE_ACCESS_TEMPLATE_SID, contentVariables: googleAlert.contentVariables } : {}),
          });
          return {
            channel: "twilio_whatsapp", event: googleAlert.event,
            status: result.ok ? "queued" : "failed",
            provider_message_id: result.sid,
            payload: { inquiry_id: idStem, recipient, used_template: usedTemplate, template_status: templateStatus, twilio_status: result.status },
            error: result.error,
          };
        }));
        const { error: alertError } = await supabase.from("admin_alert_log").insert(results);
        if (alertError) console.error("Google-access WhatsApp audit failed:", alertError.message);
      } catch (err) {
        await supabase.from("admin_alert_log").insert({
          channel: "twilio_whatsapp", event: googleAlert.event, status: "failed",
          payload: { inquiry_id: idStem }, error: err instanceof Error ? err.message : "Google-access alert failed",
        });
      }
    }

    // WhatsApp alert for product quote requests — intentionally not awaited so
    // the visitor sees the thank-you state instantly.
    const isTradeApplication =
      resolvedSource === "trade_application" ||
      /^new trade application/i.test(subject || "");
    if (
      isTradeApplication ||
      resolvedSource === "public_product" ||
      productId ||
      productName
    ) {
      sendQuoteWhatsAppAlert(supabase, {
        id: idStem,
        name,
        email,
        phone,
        company: companyName,
        productName,
        selectedFinish: resolvedFinish,
        projectCity: submittedProjectCity(message),
        subject,
        kind: isTradeApplication ? "trade_application" : "quote",
      }).catch((err) => console.error("Inquiry WhatsApp alert unhandled:", err));
    }




    // Inbound Applications: every trade application and cart / product quote
    // request also lands in trade_accounts as pending_review, then the managed
    // visual reader builds the 3x2 evidence matrix in the background.
    if (isTradeApplication || resolvedSource === "public_product" ||
        resolvedSource === "bespoke_configuration" || productId || productName) {
      try {
        const lowerEmail = email.trim().toLowerCase();
        const domain = lowerEmail.split("@")[1] ?? "";
        const { data: personal } = await supabase.from("personal_email_domains")
          .select("domain").eq("domain", domain).maybeSingle();
        const fromMessage = /(?:^|\n)(?:Website|Instagram):\s*(\S+)/i.exec(message || "")?.[1];
        const reference = (websiteOrIg || fromMessage || (!personal && domain ? domain : "")).trim() || null;
        const cleanPhone = (phone || "").trim();
        const phoneOk = cleanPhone.length >= 7 && cleanPhone.length <= 30;
        const { data: existingAcct } = await supabase.from("trade_accounts")
          .select("id, status, studio_name, contact_name, phone_number, website_or_ig")
          .ilike("email", lowerEmail).maybeSingle();
        let acctId: string | null = existingAcct?.id ?? null;
        if (existingAcct) {
          // Public request: never modify an existing trade account (the caller
          // has not proven ownership of this email). Just link to it.
        } else {
          const { data: created, error: acctErr } = await supabase.from("trade_accounts").insert({
            email: lowerEmail,
            studio_name: companyName || null,
            contact_name: name || null,
            phone_number: phoneOk ? cleanPhone : null,
            website_or_ig: reference,
            status: "pending_review",
            admin_notes: `Source: ${isTradeApplication ? "trade application" : "cart / product inquiry"}${productName ? ` — ${productName}` : ""}`,
          }).select("id").single();
          if (acctErr) console.error("trade_accounts insert failed", acctErr);
          acctId = created?.id ?? null;
        }
        if (acctId && reference) {
          await supabase.from("studio_aesthetic_dna").upsert(
            { trade_account_id: acctId, status: "pending" },
            { onConflict: "trade_account_id", ignoreDuplicates: true },
          );
          // Paid website analysis is admin-triggered from the applications
          // queue — never started by a public form submission.
        }
      } catch (e) {
        console.error("Inbound Applications sync failed", e);
      }
    }

    // 1. Admin notification → concierge + owner inbox
    for (const adminEmail of ADMIN_EMAILS) {
      const { error: notifyErr } = await supabase.functions.invoke(
        "send-transactional-email",
        {
          body: {
            templateName: "inquiry-notification",
            recipientEmail: adminEmail,
            idempotencyKey: `inquiry-notify-${idStem}-${adminEmail}`,
            templateData: {
              name,
              company: companyName,
              email,
              phone,
              message: resolvedMessage,
              subject,
              productName,
              designerName,
              selectedFinish: resolvedFinish,
              attachmentUrl,
            },
          },
        }
      );
      if (notifyErr) console.error(`Notification enqueue failed for ${adminEmail}:`, notifyErr);
    }

    // Private-room buyers also notify the advisor who owns the linked project.
    // This is a direct advisor email, not another staff-copy loop. A queue
    // failure is reported honestly while the stored inquiry and concierge copy
    // remain intact.
    let advisorNotified = false;
    if (viewingRoomCredential) {
      try {
        const advisor = await resolveViewingRoomAdvisor(supabase, viewingRoomCredential);
        if (advisor) {
          const context = {
            developerName: /(?:^|\n)Private Viewing Room:\s*([^\n]+)/i.exec(message)?.[1]?.trim(),
            residence: /(?:^|\n)Residence:\s*([^\n]+)/i.exec(message)?.[1]?.trim(),
            collection: /(?:^|\n)Collection:\s*([^\n]+)/i.exec(message)?.[1]?.trim(),
          };
          const requestDetails = message.split(/\n\s*\n/).slice(1).join("\n\n").trim() || message;
          const { data: advisorSend, error: advisorError } = await supabase.functions.invoke("send-transactional-email", {
            body: {
              templateName: "viewing-room-advisor-request",
              recipientEmail: advisor.email,
              idempotencyKey: `viewing-room-advisor-${idStem}`,
              templateData: {
                advisorName: advisor.name,
                buyerName: name,
                buyerEmail: email,
                developerName: context.developerName,
                projectName: advisor.projectName,
                residence: context.residence,
                collection: context.collection,
                productName,
                designerName,
                selectedFinish: resolvedFinish,
                requestDetails,
              },
            },
          });
          advisorNotified = !advisorError && advisorSend?.success === true;
          if (!advisorNotified) console.error("Private-room advisor notification was not queued", { inquiryId: idStem });
        }
      } catch (error) {
        console.error("Private-room advisor notification failed", { inquiryId: idStem, error: error instanceof Error ? error.message : String(error) });
      }
    }

    // 2. Visitor emails: product/contact inquiries get NO confirmation email —
    // a public form must not be usable to deliver caller-written content to an
    // arbitrary address. Trade applications still receive the dedicated
    // fixed-content Trade Program receipt (no caller-controlled message body).
    const { error: confirmErr } = !isTradeApplication ? { error: null } : await supabase.functions.invoke(
      "send-transactional-email",
      {
        body: {
          templateName: "trade-program-invitation",
          recipientEmail: email,
          idempotencyKey: `trade-program-application-${idStem}`,
          templateData: { firstName: name.trim().split(/\s+/)[0], name, email, companyName },
        },
      }
    );
    if (confirmErr) {
      const errorMessage = String(confirmErr.message || confirmErr).slice(0, 2000);
      console.error("Trade/application confirmation enqueue failed", {
        inquiryId: idStem,
        templateName: isTradeApplication ? "trade-program-invitation" : "inquiry-confirmation",
        recipientEmail: email,
        error: errorMessage,
      });
      if (isTradeApplication) {
        const { error: alertError } = await supabase.from("admin_alert_log").insert({
          channel: "email",
          event: "trade_program_application_email_failed",
          status: "failed",
          application_id: null,
          payload: {
            inquiry_id: idStem,
            recipient_email: email,
            template_name: "trade-program-invitation",
            stage: "enqueue",
          },
          error: errorMessage,
        });
        if (alertError) {
          console.error("Trade Program email admin alert insert failed", {
            inquiryId: idStem,
            error: alertError.message,
          });
        }
      }
    }


    return new Response(JSON.stringify({ success: true, ...(viewingRoomCredential ? { advisorNotified } : {}) }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error in send-inquiry function:", error);
    return new Response(
      JSON.stringify({ error: "An unexpected error occurred. Please try again later." }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
