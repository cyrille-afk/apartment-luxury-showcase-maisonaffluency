// Frictionless activation for pre-approved acquisition leads.
//
// Takes the activation token (an `acquisition_leads.id`), provisions/promotes the
// studio's trade workspace and returns a one-time magic-link token hash the
// browser exchanges for a session. No secrets ever reach the client.
import { completeTradeActivation } from "../_shared/tradeActivation.ts";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const TOKEN_RE = /^[0-9a-f]{64}$/i;
async function sha256Hex(v: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function splitName(full: string | null): { first: string; last: string } {
  const parts = String(full ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: "", last: "" };
  if (parts.length === 1) return { first: parts[0], last: "" };
  return { first: parts[0], last: parts.slice(1).join(" ") };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anon = Deno.env.get("SUPABASE_ANON_KEY");
    if (!url || !key || !anon) return json({ error: "Server configuration error" }, 500);
    const supabase = createClient(url, key, { auth: { persistSession: false } });
    if (body.action === "complete") {
      const bearer = req.headers.get("Authorization")?.replace(/^Bearer /, "");
      if (!bearer) return json({ error: "Unauthorized" }, 401);
      const verifier = createClient(url, anon);
      const { data, error } = await verifier.auth.getClaims(bearer);
      const id = data?.claims?.sub;
      if (error || !id) return json({ error: "Unauthorized" }, 401);
      try { return json(await completeTradeActivation(supabase, id)); }
      catch { return json({ error: "Could not activate approved trade access. Please retry or contact trade@maisonaffluency.com." }, 403); }
    }
    const token = String((body as { token?: unknown }).token ?? "").trim();
    if (!TOKEN_RE.test(token)) return json({ error: "invalid_token" }, 400);

    const { data: lead, error: leadErr } = await supabase
      .from("acquisition_leads")
      .select("id, studio_name, founder_name, business_email, country, activation_token_email, activation_token_expires_at, activation_token_used_at, campaign_status")
      .eq("activation_token_hash", await sha256Hex(token))
      .maybeSingle();

    if (leadErr) {
      console.error("lead lookup failed:", leadErr.message);
      return json({ error: "lookup_failed" }, 500);
    }
    // The link proves control of the mailbox it was emailed to and of nothing
    // else, so that mailbox is the only account this token may set up. Links
    // issued without a recorded mailbox are refused; a fresh one can be requested.
    const linkEmail = String(lead?.activation_token_email ?? "").trim().toLowerCase();
    if (!lead || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(linkEmail)) {
      return json({ error: "invalid_token" }, 404);
    }
    // Privileged-issuance check: token must be unexpired, unused, and the lead
    // must have been cleared for activation by the portal-key workflow.
    if (
      lead.activation_token_used_at ||
      !lead.activation_token_expires_at ||
      Date.parse(lead.activation_token_expires_at) < Date.now() ||
      !["replied_interested", "portal_activated", "activated"].includes(String(lead.campaign_status))
    ) {
      return json({ error: "invalid_token" }, 404);
    }
    // Burn the token before provisioning (single use, race-safe).
    const { data: burned } = await supabase
      .from("acquisition_leads")
      .update({ activation_token_used_at: new Date().toISOString(), activation_token_hash: null, activation_token_email: null })
      .eq("id", lead.id)
      .is("activation_token_used_at", null)
      .select("id");
    if (!burned?.length) return json({ error: "invalid_token" }, 404);

    const email = linkEmail;
    const { first, last } = splitName(lead.founder_name);

    // Provision (or reuse) the auth account.
    let userId: string | null = null;
    const created = await supabase.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: {
        first_name: first,
        last_name: last,
        company: lead.studio_name,
        activation_lead_id: lead.id,
      },
    });
    if (created.data?.user?.id) {
      userId = created.data.user.id;
    } else {
      // Already registered — resolve the existing id.
      const { data: existing } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", email)
        .maybeSingle();
      userId = existing?.id ?? null;
    }

    // Mint the one-time sign-in token (also resolves the user when unknown).
    const linked = await supabase.auth.admin.generateLink({
      type: "recovery",
      email,
    });
    if (linked.error || !linked.data?.properties?.hashed_token) {
      console.error("magic link failed:", linked.error?.message);
      return json({ error: "activation_failed" }, 500);
    }
    userId = userId ?? linked.data.user?.id ?? null;
    if (!userId) return json({ error: "activation_failed" }, 500);

    // Profile record — approved trade status.
    await supabase.from("profiles").upsert(
      {
        id: userId,
        email,
        first_name: first,
        last_name: last,
        company: lead.studio_name ?? "",
        country: lead.country ?? null,
        trade_status: "approved",
        // Force the introductory studio experience on first landing.
        has_seen_trade_intro: false,
      },
      { onConflict: "id" },
    );

    // Trade workspace — forced approved + tax exempt.
    await supabase.from("trade_profiles").upsert(
      {
        user_id: userId,
        approval_status: "approved",
        tax_exempt_status: true,
        activated_from_lead_id: lead.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

    await supabase
      .from("user_roles")
      .upsert({ user_id: userId, role: "trade_user" }, {
        onConflict: "user_id,role",
        ignoreDuplicates: true,
      });

    await supabase
      .from("acquisition_leads")
      .update({ campaign_status: "activated", verified_at: new Date().toISOString() })
      .eq("id", lead.id);

    return json({
      ok: true,
      email,
      token_hash: linked.data.properties.hashed_token,
      founder_name: lead.founder_name ?? null,
      studio_name: lead.studio_name ?? null,
    });
  } catch (e) {
    console.error("activate-trade-invite error:", e);
    return json({ error: "activation_failed" }, 500);
  }
});
