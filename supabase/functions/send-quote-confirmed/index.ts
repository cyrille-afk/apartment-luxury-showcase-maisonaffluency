import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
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
      adminClient.from("trade_quote_items").select("quantity, unit_price_cents, trade_products(product_name, brand_name)").eq("quote_id", quoteId),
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

    let subtotalCents = 0;
    const itemRows = items.map((item: any) => {
      const product = Array.isArray(item.trade_products) ? item.trade_products[0] : item.trade_products;
      const name = product?.product_name || "Unknown";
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

    const subject = `✅ Order Confirmed ${quoteNumber} — ${userName}${company !== "N/A" ? ` (${company})` : ""}`;

    const html = `
    <div style="font-family:Georgia,'Times New Roman',serif;max-width:600px;margin:0 auto;color:#333;">
      <div style="border-bottom:1px solid #e0dcd5;padding-bottom:20px;margin-bottom:24px;">
        <h1 style="font-size:22px;font-weight:normal;color:#1a1a1a;margin:0 0 4px;">✅ Order Confirmed</h1>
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
            <th style="padding:8px 12px;text-align:right;font-size:10px;color:#888;text-transform:uppercase;letter-spacing:0.08em;font-weight:normal;">Unit</th>
            <th style="padding:8px 12px;text-align:right;font-size:10px;color:#888;text-transform:uppercase;letter-spacing:0.08em;font-weight:normal;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
          <tr style="background:#f8f7f5;">
            <td colspan="4" style="padding:8px 12px;font-size:12px;color:#888;text-transform:uppercase;letter-spacing:0.05em;text-align:right;">Subtotal</td>
            <td style="padding:8px 12px;font-size:14px;color:#1a1a1a;text-align:right;font-weight:bold;">${subtotalStr}</td>
          </tr>
        </tbody>
      </table>

      <div style="text-align:center;padding:16px 0;">
        <a href="https://apartment-luxury-showcase-maisonaffluency.lovable.app/trade/quotes-admin" style="display:inline-block;padding:10px 28px;background:#1a1a1a;color:#fff;text-decoration:none;font-size:12px;text-transform:uppercase;letter-spacing:0.1em;border-radius:4px;">
          View Order
        </a>
      </div>

      <p style="font-size:11px;color:#aaa;text-align:center;margin-top:32px;border-top:1px solid #e0dcd5;padding-top:16px;">
        Maison Affluency · Trade Portal
      </p>
    </div>`;

    // Fetch all admin emails to notify
    const { data: adminRoles } = await adminClient
      .from("user_roles")
      .select("user_id")
      .in("role", ["admin", "super_admin"]);

    const adminUserIds = [...new Set((adminRoles || []).map((r: any) => r.user_id))];
    let adminEmails: string[] = [];
    if (adminUserIds.length > 0) {
      const { data: adminProfiles } = await adminClient
        .from("profiles")
        .select("email")
        .in("id", adminUserIds);
      adminEmails = [...new Set((adminProfiles || []).map((p: any) => p.email).filter(Boolean))];
    }
    if (adminEmails.length === 0) {
      adminEmails = ["gregoire@maisonaffluency.com"];
    }

    // Enqueue one email per admin
    for (const recipientEmail of adminEmails) {
      const messageId = `quote-confirmed-${quoteId}-${recipientEmail.split("@")[0]}`;
      const { error: enqueueError } = await adminClient.rpc("enqueue_email", {
        queue_name: "transactional_emails",
        payload: {
          to: recipientEmail,
          from: "Maison Affluency Trade <trade@notify.www.maisonaffluency.com>",
          sender_domain: "notify.www.maisonaffluency.com",
          subject,
          html,
          purpose: "transactional",
          label: "quote-confirmed",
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
        template_name: "quote-confirmed",
        recipient_email: recipientEmail,
        status: "pending",
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (err) {
    console.error("Error:", err);
    return new Response(JSON.stringify({ error: "An unexpected error occurred" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
};

serve(handler);
