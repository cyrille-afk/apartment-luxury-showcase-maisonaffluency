import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { displayNameForContact } from "../_shared/quoteContactDisplay.ts";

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
    );

    const { data: claimsData, error: authError } = await supabaseClient.auth.getClaims(token);
    const claims = claimsData?.claims as { sub?: string } | undefined;
    const user = claims?.sub ? { id: claims.sub } : null;
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const { quoteId } = await req.json();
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

    const [quoteRes, profileRes, itemsRes] = await Promise.all([
      adminClient.from("trade_quotes").select("*").eq("id", quoteId).single(),
      adminClient.from("profiles").select("first_name, last_name, email, company").eq("id", user.id).single(),
      adminClient.from("trade_quote_items").select("quantity, trade_products(product_name, brand_name)").eq("quote_id", quoteId),
    ]);

    const quote = quoteRes.data;
    const profile = profileRes.data;
    const items = (itemsRes.data || []) as any[];

    if (!quote) {
      return new Response(JSON.stringify({ error: "Quote not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    // Ownership check: prevent IDOR — only the quote owner (or admins, who would
    // normally use a different flow) can trigger an admin notification.
    if (quote.user_id !== user.id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const quoteNumber = `QU-${quoteId.slice(0, 6).toUpperCase()}`;
    const userName = profile ? `${profile.first_name || ""} ${profile.last_name || ""}`.trim() : user.email;
    const company = profile?.company || "N/A";
    const currency = quote.currency || "SGD";
    const clientName = displayNameForContact(quote.client_name, quote.ship_to_email) || "";
    const notes = quote.notes || "";
    const itemCount = items.length;

    const itemRows = items.map((item: any) => {
      const product = Array.isArray(item.trade_products) ? item.trade_products[0] : item.trade_products;
      const name = product?.product_name || "Unknown";
      const brand = product?.brand_name || "";
      return `<tr>
        <td style="padding:8px 12px;border-bottom:1px solid #eee;font-size:13px;color:#333;">${escapeHtml(name)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #eee;font-size:13px;color:#666;">${escapeHtml(brand)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #eee;font-size:13px;color:#333;text-align:center;">${item.quantity}</td>
      </tr>`;
    }).join("");

    const subject = `📋 New Quote ${quoteNumber} — ${userName}${company !== "N/A" ? ` (${company})` : ""}`;

    const html = `
    <div style="font-family:Georgia,'Times New Roman',serif;max-width:600px;margin:0 auto;color:#333;">
      <div style="border-bottom:1px solid #e0dcd5;padding-bottom:20px;margin-bottom:24px;">
        <h1 style="font-size:22px;font-weight:normal;color:#1a1a1a;margin:0 0 4px;">New Quote Submitted</h1>
        <p style="font-size:13px;color:#888;margin:0;">${escapeHtml(quoteNumber)} · ${escapeHtml(currency)}</p>
      </div>

      <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">
        <tr>
          <td style="padding:6px 0;font-size:12px;color:#888;text-transform:uppercase;letter-spacing:0.05em;">Client</td>
          <td style="padding:6px 0;font-size:14px;color:#333;">${escapeHtml(userName)}${company !== "N/A" ? ` · ${escapeHtml(company)}` : ""}</td>
        </tr>
        ${clientName ? `<tr>
          <td style="padding:6px 0;font-size:12px;color:#888;text-transform:uppercase;letter-spacing:0.05em;">Project</td>
          <td style="padding:6px 0;font-size:14px;color:#333;">${escapeHtml(clientName)}</td>
        </tr>` : ""}
        <tr>
          <td style="padding:6px 0;font-size:12px;color:#888;text-transform:uppercase;letter-spacing:0.05em;">Items</td>
          <td style="padding:6px 0;font-size:14px;color:#333;">${itemCount}</td>
        </tr>
        ${notes ? `<tr>
          <td style="padding:6px 0;font-size:12px;color:#888;text-transform:uppercase;letter-spacing:0.05em;">Notes</td>
          <td style="padding:6px 0;font-size:14px;color:#333;font-style:italic;">"${escapeHtml(notes)}"</td>
        </tr>` : ""}
      </table>

      <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">
        <thead>
          <tr style="background:#f8f7f5;">
            <th style="padding:8px 12px;text-align:left;font-size:10px;color:#888;text-transform:uppercase;letter-spacing:0.08em;font-weight:normal;">Product</th>
            <th style="padding:8px 12px;text-align:left;font-size:10px;color:#888;text-transform:uppercase;letter-spacing:0.08em;font-weight:normal;">Brand</th>
            <th style="padding:8px 12px;text-align:center;font-size:10px;color:#888;text-transform:uppercase;letter-spacing:0.08em;font-weight:normal;">Qty</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>

      <div style="text-align:center;padding:16px 0;">
        <a href="https://apartment-luxury-showcase-maisonaffluency.lovable.app/trade/quotes-admin" style="display:inline-block;padding:10px 28px;background:#1a1a1a;color:#fff;text-decoration:none;font-size:12px;text-transform:uppercase;letter-spacing:0.1em;border-radius:4px;">
          Review Quote
        </a>
      </div>

      <p style="font-size:11px;color:#aaa;text-align:center;margin-top:32px;border-top:1px solid #e0dcd5;padding-top:16px;">
        Maison Affluency · Trade Portal
      </p>
    </div>`;

    // Fixed ops inbox. Admin profile emails include retired domains
    // (affluency.com / myaffluency.com) and test accounts that bounce, and
    // keying by local-part made all "gregoire@…" copies share one idempotency key.
    const adminEmails = ["cyrille@maisonaffluency.com", "gregoire@maisonaffluency.com"];

    // Enqueue one email per recipient
    for (const recipientEmail of adminEmails) {
      const messageId = `quote-submitted-${quoteId}-${recipientEmail.toLowerCase()}`;
      const { error: enqueueError } = await adminClient.rpc("enqueue_email", {
        queue_name: "transactional_emails",
        payload: {
          to: recipientEmail,
          from: "Maison Affluency Trade <trade@notify.www.maisonaffluency.com>",
          sender_domain: "notify.www.maisonaffluency.com",
          subject,
          html,
          purpose: "transactional",
          label: "quote-submitted",
          message_id: messageId,
          idempotency_key: messageId,
          queued_at: new Date().toISOString(),
        },
      });

      if (enqueueError) {
        console.error("Email enqueue failed", { code: enqueueError.code });
      }

      await adminClient.from("email_send_log").insert({
        message_id: messageId,
        template_name: "quote-submitted",
        recipient_email: recipientEmail,
        status: "pending",
      });
    }

    // Client acknowledgement: fixed-content receipt to the quote's client
    // (ship-to email, else linked inquiry email, else the submitting account).
    let clientEmail: string | null = (quote.ship_to_email || "").trim() || null;
    let clientRawName: string | null = quote.ship_to_name || quote.client_name || null;
    if (!clientEmail && quote.source_inquiry_id) {
      const { data: inq } = await adminClient.from("inquiries").select("email, name").eq("id", quote.source_inquiry_id).maybeSingle();
      clientEmail = (inq?.email || "").trim() || null;
      clientRawName = clientRawName || inq?.name || null;
    }
    if (!clientEmail) {
      clientEmail = (profile?.email || "").trim() || null;
      clientRawName = clientRawName || userName || null;
    }
    if (clientEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) {
      const { error: ackErr } = await adminClient.functions.invoke("send-transactional-email", {
        body: {
          templateName: "quote-received",
          recipientEmail: clientEmail,
          idempotencyKey: `quote-received-${quoteId}`,
          templateData: {
            name: displayNameForContact(clientRawName, clientEmail) || undefined,
            quoteNumber,
            items: items.map((item: any) => {
              const p = Array.isArray(item.trade_products) ? item.trade_products[0] : item.trade_products;
              return { name: p?.product_name || "Item", brand: p?.brand_name || "", quantity: item.quantity };
            }),
          },
        },
      });
      if (ackErr) console.error("Client acknowledgement enqueue failed", { quoteId, error: String(ackErr.message || ackErr) });
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (err) {
    console.error("Error:", err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
};

serve(handler);
