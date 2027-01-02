import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.57.2";
import { resolveAccountDiscount } from "../_shared/accountDiscount.ts";
import { verifyCatalogLines } from "../_shared/catalogPricing.ts";
import { resolveConfirmedShipping } from "../_shared/confirmedShipping.ts";
import { resolveBankTransferTax } from "../_shared/bankTransferTax.ts";
import { canReuseBankTransferOrder } from "../_shared/orderOwnership.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

/**
 * Currency → Stripe bank-transfer rail. Stripe generates a *virtual* account
 * for the buyer in the local rail, so the routing block shown at checkout is
 * always native to the checkout currency.
 */
function bankTransferOptions(currency: string): Record<string, unknown> | null {
  switch (currency) {
    case "eur":
      return { type: "eu_bank_transfer", eu_bank_transfer: { country: "DE" } };
    case "gbp":
      return { type: "gb_bank_transfer" };
    case "usd":
      return { type: "us_bank_transfer" };
    case "jpy":
      return { type: "jp_bank_transfer" };
    case "mxn":
      return { type: "mx_bank_transfer" };
    default:
      return null;
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    let userId: string | null = null;
    let userEmail: string | null = null;
    const authHeader = req.headers.get("Authorization");
    if (authHeader) {
      const supabaseAnon = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      );
      const { data: claimsData } = await supabaseAnon.auth.getClaims(
        authHeader.replace("Bearer ", ""),
      );
      const claims = claimsData?.claims as Record<string, unknown> | undefined;
      if (claims?.sub) {
        userId = String(claims.sub);
        userEmail = typeof claims.email === "string" ? claims.email : null;
      }
    }

    const body = await req.json().catch(() => ({}));
    const email =
      typeof body?.email === "string" && body.email.includes("@")
        ? body.email.trim().slice(0, 200)
        : userEmail;
    if (!email) return json({ error: "An email address is required to generate wire details." }, 400);

    const currency = (typeof body?.currency === "string" ? body.currency : "usd").toLowerCase();
    const transfer = bankTransferOptions(currency);
    if (!transfer) return json({ error: "unsupported_currency", currency }, 200);

    type Item = { title: string; designer: string; finish: string; unitAmount: number; quantity: number };
    const parseItem = (raw: any): Item | null => {
      const title = typeof raw?.title === "string" ? raw.title.trim() : "";
      const price = Number(raw?.price);
      if (!title || title.length > 200) return null;
      if (!Number.isFinite(price) || price <= 0) return null;
      return {
        title: title.slice(0, 200),
        designer: typeof raw?.designer === "string" ? raw.designer.trim().slice(0, 120) : "",
        finish: typeof raw?.selectedFinish === "string" ? raw.selectedFinish.trim().slice(0, 250) : "",
        unitAmount: Math.round(price * 100),
        quantity: Math.min(20, Math.max(1, Math.round(Number(raw?.quantity) || 1))),
      };
    };

    const rawItems = Array.isArray(body?.items) && body.items.length ? body.items : [body];
    if (rawItems.length > 20) return json({ error: "Too many items in one order." }, 400);
    const items: Item[] = [];
    for (const raw of rawItems) {
      const item = parseItem(raw);
      if (!item) return json({ error: "A valid product title and price are required." }, 400);
      items.push(item);
    }

    // ---- Catalogue price verification (never trust client prices) ----
    {
      const verifyAdmin = createClient(
        Deno.env.get("SUPABASE_URL") ?? "",
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      );
      const verified = await verifyCatalogLines(
        verifyAdmin,
        rawItems.map((raw: any, idx: number) => ({
          pickId: raw?.pickId,
          title: items[idx].title,
          designer: items[idx].designer,
          finishLabel: items[idx].finish,
          variant: raw?.variant ?? null,
          pairing: raw?.pairing ?? null,
          unitCents: items[idx].unitAmount,
          quantity: items[idx].quantity,
        })),
        currency,
        { maxQty: 20 },
      );
      if (!verified.ok) return json({ error: verified.error, recovery: verified.recovery ?? null }, verified.status);
      verified.lines.forEach((l, idx) => {
        items[idx].unitAmount = l.unit_price_cents;
        items[idx].quantity = l.quantity;
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );
    const { pct: discountPct, label: discountLabel } = await resolveAccountDiscount(
      supabaseAdmin,
      userId,
    );
    if (discountPct > 0) {
      for (const i of items) i.unitAmount = Math.round(i.unitAmount * (1 - discountPct));
    }

    const goodsAmount = items.reduce((sum, i) => sum + i.unitAmount * i.quantity, 0);
    const shippingConfirmed = body?.shippingConfirmed === true;
    const shipRes = await resolveConfirmedShipping(supabaseAdmin, {
      confirmed: shippingConfirmed,
      quoteRef: body?.shippingQuoteRef ?? body?.shippingLabel,
      currency,
      userId,
    });
    if (!shipRes.ok) return json({ error: shipRes.error }, 400);
    const shippingCents = shipRes.cents;
    let shippingCountry = typeof body?.shippingCountry === "string" ? body.shippingCountry.trim().toUpperCase() : "";
    if (shipRes.quoteId) {
      const { data: quote, error } = await supabaseAdmin.from("shipping_quotes").select("dest_country").eq("id", shipRes.quoteId).maybeSingle();
      if (error || !quote?.dest_country) return json({ error: "Shipping quote destination unavailable." }, 400);
      shippingCountry = String(quote.dest_country).trim().toUpperCase();
    }
    if (!/^[A-Z]{2}$/.test(shippingCountry)) return json({ error: "A delivery destination country is required." }, 400);
    const treatment = await resolveBankTransferTax({ country: shippingCountry, currency, buyerType: body?.buyerType, buyerTaxId: body?.buyerTaxId, goodsCents: goodsAmount, shippingCents });
    const taxCents = treatment.taxCents;
    const taxLabel = treatment.label;
    // Stop before payment creation if the checkout showed a tampered/stale tax.
    if (body?.taxCents !== undefined && Number(body.taxCents) !== taxCents) {
      return json({ error: "Your tax calculation has changed. Please refresh checkout.", taxCents, taxLabel, clearanceFeeCents: treatment.clearanceFeeCents }, 409);
    }
    const orderRef = userId && typeof body?.orderReference === "string" && /^[A-Za-z0-9-]{4,40}$/.test(body.orderReference)
      ? body.orderReference : `BT-${crypto.randomUUID()}`;
    let existingOrder: { id: string; user_id: string | null; payment_method: string; status: string } | null = null;
    if (orderRef && userId) {
      const { data, error } = await supabaseAdmin.from("shop_orders")
        .select("id, user_id, payment_method, status").eq("order_ref", orderRef).eq("user_id", userId).maybeSingle();
      if (error) {
        console.error("[create-bank-transfer-intent] order ownership lookup failed", error);
        return json({ error: "Unable to validate the order reference." }, 500);
      }
      existingOrder = data;
      if (!canReuseBankTransferOrder(existingOrder, userId)) {
        return json({ error: "Order reference already in use. Please start a new checkout." }, 409);
      }
    }
    const amount = goodsAmount + shippingCents + taxCents + treatment.clearanceFeeCents;
    if (amount < 100) return json({ error: "Price out of range." }, 400);

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) return json({ error: "Payments are not configured." }, 500);
    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    // Guest checkout must never attach to an existing customer by email alone.
    const customerId = (await stripe.customers.create({ email })).id;

    const description = items
      .map((i) => `${[i.designer, i.title].filter(Boolean).join(" — ")} ×${i.quantity}`)
      .join(" | ")
      .slice(0, 300);

    let intent: Stripe.PaymentIntent;
    try {
      intent = await stripe.paymentIntents.create({
        amount,
        currency,
        customer: customerId,
        description,
        payment_method_types: ["customer_balance"],
        payment_method_data: { type: "customer_balance" },
        payment_method_options: {
          customer_balance: {
            funding_type: "bank_transfer",
            bank_transfer: transfer as any,
          },
        },
        confirm: true,
        metadata: {
          payment_type: "onsite_bank_transfer",
          user_id: userId ?? "",
          discount_pct: String(discountPct),
          discount_label: discountLabel ?? "",
          shipping_cents: String(shippingCents),
          tax_cents: String(taxCents),
          clearance_fee_cents: String(treatment.clearanceFeeCents),
          tax_treatment: treatment.treatment,
          shipping_country: shippingCountry,
          order_ref: orderRef ?? "",
        },
      });
    } catch (err) {
      console.error("[create-bank-transfer-intent] stripe error", err);
      console.error("[create-bank-transfer-intent] stripe error", err);
      return json({ error: "bank_transfer_unavailable" }, 200);
    }

    const next = intent.next_action as any;
    const instructions = next?.display_bank_transfer_instructions;
    if (!instructions) return json({ error: "bank_transfer_unavailable" }, 200);

    if (orderRef) {
      const row = {
        order_ref: orderRef, user_id: userId, email, payment_method: "instant_bank_transfer",
        status: "awaiting_payment", currency, subtotal_cents: goodsAmount, discount_cents: 0,
        discount_pct: Math.round(discountPct * 100), discount_label: discountLabel ?? null,
        shipping_cents: shippingCents, tax_cents: taxCents, tax_label: taxLabel,
        buyer_tax_id: treatment.buyerTaxId,
        tax_treatment: treatment.treatment,
        tax_rate: treatment.rate,
        buyer_tax_country: shippingCountry,
        clearance_fee_cents: treatment.clearanceFeeCents,
        total_cents: amount, stripe_session_id: intent.id,
      };
      const existing = existingOrder;
      const { error: recErr } = !existing
        ? await supabaseAdmin.from("shop_orders").insert(row)
        : existing.payment_method === "instant_bank_transfer" && existing.status !== "paid"
          ? await supabaseAdmin.from("shop_orders").update(row).eq("id", existing.id).eq("user_id", userId)
          : { error: null };
      if (recErr) console.error("[create-bank-transfer-intent] order record failed", recErr);
    }

    return json({
      paymentIntentId: intent.id,
      orderReference: orderRef,
      amount,
      currency,
      reference: instructions.reference ?? null,
      hostedInstructionsUrl: instructions.hosted_instructions_url ?? null,
      financialAddresses: instructions.financial_addresses ?? [],
      amountRemaining: instructions.amount_remaining ?? amount,
      discountPct,
      discountLabel,
      taxCents, taxLabel, clearanceFeeCents: treatment.clearanceFeeCents,
    });
  } catch (err) {
    console.error("[create-bank-transfer-intent] error", err);
    return json({ error: "Unable to generate wire details." }, 500);
  }
});
