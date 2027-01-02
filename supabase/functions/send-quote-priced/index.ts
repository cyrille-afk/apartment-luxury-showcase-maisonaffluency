import { buildPricedQuoteEmail } from "../_shared/pricedQuoteEmail.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] || char)
  );

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }
    const token = authHeader.replace("Bearer ", "");
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );
    const { data: claims, error: authError } = await supabaseClient.auth.getClaims(token);
    if (authError || !claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const { quoteId, language } = await req.json();
    if (language !== undefined && language !== "en" && language !== "fr" && language !== "zh-CN") {
      return new Response(JSON.stringify({ error: "Unsupported language" }), {
        status: 400, headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }
    if (!quoteId) {
      return new Response(JSON.stringify({ error: "Missing quoteId" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } }
    );

    const { data: quote } = await adminClient
      .from("trade_quotes")
      .select("*")
      .eq("id", quoteId)
      .single();
    if (!quote) {
      return new Response(JSON.stringify({ error: "Quote not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }
    const callerId = (claims.claims as { sub?: string } | undefined)?.sub;
    if (!callerId || quote.user_id !== callerId) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const { data: requesterProfile } = await adminClient
      .from("profiles")
      .select("first_name, last_name, email, company")
      .eq("id", quote.user_id)
      .single();

    const { data: items } = await adminClient
      .from("trade_quote_items")
      .select("quantity, unit_price_cents, trade_products(product_name, brand_name)")
      .eq("quote_id", quoteId);

    const quoteNumber = `QU-${quoteId.slice(0, 6).toUpperCase()}`;
    const userName = requesterProfile
      ? `${requesterProfile.first_name || ""} ${requesterProfile.last_name || ""}`.trim() || requesterProfile.email
      : (language === "fr" || language === "zh-CN" ? "" : "there");
    const currency = quote.currency || "SGD";
    const adminNotes = quote.admin_notes || "";

    let subtotalCents = 0;
    const itemRows = (items || []).map((item: any) => {
      const product = Array.isArray(item.trade_products) ? item.trade_products[0] : item.trade_products;
      const name = product?.product_name || (language === "fr" ? "Non renseigné" : language === "zh-CN" ? "未填写" : "Unknown");
      const brand = product?.brand_name || "";
      const unitPrice = item.unit_price_cents || 0;
      const lineTotal = unitPrice * item.quantity;
      subtotalCents += lineTotal;
      const priceStr = unitPrice > 0 ? `${currency} ${(unitPrice / 100).toFixed(2)}` : "—";
      const totalStr = lineTotal > 0 ? `${currency} ${(lineTotal / 100).toFixed(2)}` : "—";
      return `<tr>
        <td style="padding:8px 12px;border-bottom:1px solid #eee;font-size:13px;color:#333;">${escapeHtml(name)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #eee;font-size:13px;color:#666;">${escapeHtml(brand)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #eee;font-size:13px;color:#333;text-align:center;">${item.quantity}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #eee;font-size:13px;color:#333;text-align:right;">${priceStr}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #eee;font-size:13px;color:#333;text-align:right;">${totalStr}</td>
      </tr>`;
    }).join("");

    const subtotalStr = `${currency} ${(subtotalCents / 100).toFixed(2)}`;
    const { subject, html } = buildPricedQuoteEmail({
      language: language === "fr" ? "fr" : language === "zh-CN" ? "zh-CN" : "en", quoteNumber, userName, currency,
      adminNotes, itemRows, subtotalStr,
    });

    // Recipients: requesting user + studio admins (super_admin role)
    const recipients = new Set<string>();
    if (requesterProfile?.email) recipients.add(requesterProfile.email);

    const { data: adminRoles } = await adminClient
      .from("user_roles")
      .select("user_id")
      .in("role", ["admin", "super_admin"]);
    const adminUserIds = [...new Set((adminRoles || []).map((r: any) => r.user_id))];
    if (adminUserIds.length > 0) {
      const { data: adminProfiles } = await adminClient
        .from("profiles")
        .select("email")
        .in("id", adminUserIds);
      for (const p of adminProfiles || []) {
        if ((p as any).email) recipients.add((p as any).email);
      }
    }

    for (const recipientEmail of recipients) {
      const messageId = `quote-priced-${quoteId}-${recipientEmail.split("@")[0]}`;
      const { error: enqueueError } = await adminClient.rpc("enqueue_email", {
        queue_name: "transactional_emails",
        payload: {
          to: recipientEmail,
          from: "Maison Affluency Trade <trade@notify.www.maisonaffluency.com>",
          sender_domain: "notify.www.maisonaffluency.com",
          subject,
          html,
          purpose: "transactional",
          label: "quote-priced",
          message_id: messageId,
          idempotency_key: messageId,
          queued_at: new Date().toISOString(),
        },
      });
      if (enqueueError) console.error("Email enqueue failed", { code: enqueueError.code });

      await adminClient.from("email_send_log").insert({
        message_id: messageId,
        template_name: "quote-priced",
        recipient_email: recipientEmail,
        status: "pending",
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (err: any) {
    console.error("send-quote-priced error:", err);
    return new Response(JSON.stringify({ error: "An unexpected error occurred" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
};

serve(handler);
