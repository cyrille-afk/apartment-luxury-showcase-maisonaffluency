import { useCallback, useEffect, useMemo, useRef, useState, createContext, useContext } from "react";
import { useLocation, useNavigate, Link } from "@/lib/router-compat";
import { Elements, PaymentElement, AddressElement, ExpressCheckoutElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { Lock, Check, Loader2, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { hasConsent } from "@/lib/consent/consentStore";

import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getCart, clearCart, rehydrateCart, useCart, repriceCartLine, formatMoney } from "@/lib/cart";
import { CheckoutRecoveryPanel } from "@/components/checkout/CheckoutRecoveryPanel";
import { readFunctionFailure, acceptRecoveredPrice, findRecoveryLine, type CheckoutRecovery } from "@/lib/checkout/checkoutRecovery";
import { readSecureBasket, writeSecureBasket, clearSecureBasket, subscribeSecureBasketStorage } from "@/lib/checkout/secureBasket";
import type { PairingReference } from "@/lib/pairingFinishPricing";
import { useAccountDiscount } from "@/hooks/useAccountDiscount";
import { useBrandDiscountCaps, effectiveDiscountForBrand } from "@/lib/brandDiscountCap";
import { useAuth } from "@/hooks/useAuth";
import { Helmet } from "react-helmet-async";
import Navigation from "@/components/Navigation";
import { AccountPricingBadge } from "@/components/product/AccountPricingBadge";
import StripeBankTransferPanel from "@/components/checkout/StripeBankTransferPanel";
import { saveTransferConfirmation } from "@/lib/checkout/transferConfirmations";
import { OrderSummarySkeleton } from "@/components/checkout/OrderSummarySkeleton";
import { VisaMark, MastercardMark, BankTransferMark } from "@/components/checkout/PaymentMarks";
import { TransferReferenceNote } from "@/components/checkout/TransferReferenceNote";
import { useEstimatedShipping, ESTIMATED_SHIPPING_NOTE } from "@/hooks/useShippingCountry";
import { useIncoterm } from "@/hooks/useIncoterm";
import type { Incoterm } from "@/config/shippingZones";
import { getCurrentDestination, useShippingDestination } from "@/lib/shippingDestination";
import RegionalLogisticsNote from "@/components/trade/RegionalLogisticsNote";
import RegionalPaymentPanel from "@/components/checkout/RegionalPaymentPanel";
import { useRegionalLogistics, mapCountryToRegionTier } from "@/hooks/useRegionalLogistics";
import { ArrowLeft, ChevronDown } from "lucide-react";
import {
  TAX_RULES,
  resolveTaxRule,
  resolveTaxTreatment,
  businessToggleLabel,
  isBuyerTaxIdValid,
  normaliseBuyerTaxId,
  computeTaxCents,
  taxRowLabel,
  taxRegistrationLine,
  isSingaporeUenValid,
  B2B_TAX_LABEL,
  type BuyerType,
  type TaxTreatment,
  type CustomsLine,
} from "@/config/taxRules";
import { useVatVerification } from "@/lib/tax/useVatVerification";

import {
  assertCheckoutCopy,
  buildVerifiedTotals,
  lineQuantity,
  lineTotalCents,
  reconcileBackendAmount,
} from "@/lib/checkoutGuardrails";
import { checkSgdThreshold } from "@/lib/checkout/checkSgdThreshold";
import { isHighTicketEuropeanFulfillment } from "@/lib/europeanLogistics";
import { useUsdToSgdRate } from "@/hooks/useUsdToSgdRate";
import { useTradeDiscount } from "@/hooks/useTradeDiscount";
import { trackOrderFinalized } from "@/lib/analytics/checkoutTelemetry";
import { CORPORATE_IDENTITY } from "@/config/tradePaymentChannels";
import { convertCents, useFxRates } from "@/components/trade/CurrencyToggle";
import { useCheckoutForm } from "@/contexts/CheckoutFormContext";
import { useCurrencyNormalizedLines, useSettlementCurrency } from "@/lib/checkout/multiCurrency";
import { CartFxLock, fxLockMinutesLeft } from "@/lib/checkout/fxLock";
import {
  DepositPct,
  cardPracticalLimitCents,
  depositAmountCents,
  isHighValueOrder,
  isUkCorporatePurchaseOrderEligible,
} from "@/config/highValuePayment";
import { getCustomsRegion } from "@/lib/checkout/customsRegions";
import { useCrossBorderInvoice } from "@/hooks/useCrossBorderInvoice";
import {
  CrossBorderFreightBreakdown,
  CrossBorderTaxNotice,
} from "@/components/checkout/CrossBorderInvoiceNotice";
import { isReverseChargeExempt, logInvoiceIncident } from "@/lib/checkout/crossBorderInvoice";
import { FrenchText } from "@/components/FrenchText";


const CONCIERGE_WHATSAPP = "https://wa.me/6591393850";


export type ConfirmedShipping = { cents: number; label: string };

export type CheckoutLine = {
  pairing?: PairingReference | null;
  title: string;
  designer?: string | null;
  finishLabel?: string | null;
  imageUrl?: string | null;
  unitCents: number;
  currency: string;
  leadTime?: string | null;
  productPath?: string | null;
  quantity?: number;
  /** Catalogue pick id — lets the cross-border matrix read crating metrics. */
  pickId?: string | null;
  /** Freight class hints — drive the shipping estimate multiplier. */
  category?: string | null;
  shippingModifier?: number | null;
  /** Product provenance — used to trigger region-specific logistics copy. */
  origin?: string | null;
  pickupCountry?: string | null;
  /** Customs classification bound to the line for landed-cost accuracy. */
  hs6Code?: string | null;
  dutyRate?: number | null;
};

/* All amounts below are derived only from cart line items — see checkoutGuardrails. */
const lineQty = (line: CheckoutLine) => lineQuantity(line);
const lineSubtotal = (line: CheckoutLine) => lineTotalCents(line);
const orderSubtotal = (lines: CheckoutLine[]) => buildVerifiedTotals(lines).totalCents;
const orderCurrency = (lines: CheckoutLine[]) => lines[0]?.currency || "usd";

/* Intl already prefixes the ISO code for currencies without a unique symbol
 * (SGD, AED…) — don't print it twice. */
const withIso = (formatted: string, code: string) =>
  formatted.startsWith(code) ? formatted : `${code} ${formatted}`;

/* Exact amounts (cents shown only when non-zero) with an explicit ISO code. */
const money = (cents: number, currency: string) => {
  const code = (currency || "usd").toUpperCase();
  const c = Math.round(cents);
  return withIso(
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      currencyDisplay: "symbol",
      minimumFractionDigits: c % 100 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(c / 100),
    code,
  );
};

/** Explicit two-decimal currency display for zero-rated B2B tax lines. */
const moneyDecimal = (cents: number, currency: string) => {
  const code = (currency || "usd").toUpperCase();
  return withIso(
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      currencyDisplay: "symbol",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Math.round(cents) / 100),
    code,
  );
};


/**
 * Destination in force for tax purposes. Provided once by the page so the
 * buyer-type block and the summary read the same rule without prop drilling.
 */
const CheckoutTaxCountryContext = createContext<string | null>(null);
const useTaxCountry = () => useContext(CheckoutTaxCountryContext);

/* ------------------------------------------------------------------ */
/* Order summary math — gross prices, one cart-level discount row      */
/* ------------------------------------------------------------------ */
export type CheckoutSummary = {
  currency: string;
  subtotalCents: number;
  discountCents: number;
  discountLabel: string | null;
  shippingCents: number;
  shippingLabel: string | null;
  /** Base freight estimated from the buyer's country. 0 when unknown. */
  estimatedShippingCents: number;
  /** True when freight was capped at 15% of the order value. */
  freightCapped: boolean;
  /** Advisor-validation copy shown when the freight cap applied. */
  freightNotice: string | null;
  /** Display name of the matched shipping zone (e.g. "Asia Pacific"). */
  shippingZoneLabel: string | null;
  /** Estimated import duty at the destination border (DDP), minor units. */
  importDutyCents: number;
  /** Estimated import VAT/GST at the destination border, minor units. */
  importVatCents: number;
  /** Estimated customs clearance / brokerage fee, minor units. */
  importClearanceCents: number;
  /** Duty + import VAT + clearance. 0 when the destination needs no clearance. */
  importTotalCents: number;
  /** Name of the destination import tax, e.g. "UK VAT". */
  importTaxName: string | null;
  /** Plain-language explanation of the landed-cost estimate. */
  importNote: string | null;
  /** Delivery term in force: DDP (we prepay) or DDU (buyer pays at border). */
  incoterm: Incoterm;
  /** True when the destination clears customs, so the choice is offered. */
  incotermSelectable: boolean;
  /** Prepaid customs handling included in the delivery line under DDP. */
  ddpHandlingCents: number;
  /** Import charges the buyer settles with the carrier under DDU. 0 for DDP. */
  deferredImportCents: number;
  /** Consumption tax (GST/VAT) due per the configurable rules. 0 otherwise. */
  taxCents: number;
  /** Row label for the tax line, e.g. "GST (9%)". */
  taxLabel: string | null;
  /** Merchant tax registration line, e.g. "GST Reg. No. UEN 201717288Z". */
  taxRegistrationLine: string | null;
  /** Tax rate as a fraction (0.09 = 9%); 0 when zero-rated. */
  taxRate: number;
  /** Amount the rate is applied to (discounted goods + taxable freight). */
  taxableBaseCents: number;
  /** Whether a tax rule matched the destination/currency pair. */
  taxApplied: boolean;
  /** Human explanation of the zero-rated / applied status. */
  taxStatusNote: string;
  /** Destination country code driving the rule, when known. */
  taxCountry: string | null;
  /** Whether freight is inside the taxable base. */
  taxShipping: boolean;
  /** How the supply is treated: standard, reverse charge, export, etc. */
  taxTreatment: TaxTreatment;
  /** Invoice-grade statement printed on documents and confirmations. */
  taxStatement: string;
  /** Buyer's own VAT/GST registration, when valid for the destination. */
  buyerTaxId: string | null;
  /** True only when VIES / HMRC confirmed that registration. */
  buyerTaxIdVerified: boolean;
  /** Our identifier stamped on the invoice for this routing (UEN/VAT/IOSS). */
  merchantTaxIdentifier: string | null;
  /** True when the consignment must be tendered to the carrier as DDP. */
  requiresDdpClearance: boolean;
  /** Flat carrier customs-clearance fee charged on DDP consignments. */
  clearanceFeeCents: number;
  /** Ad-valorem duty estimated from the HS6 manifest. */
  estimatedDutyCents: number;
  /** ISO-2 country the consignment ships from, when resolvable. */
  shipFromCountry: string | null;
  /** Per-line customs manifest sent to the server and stored on the order. */
  customsLines: CustomsLine[];
  /** Delivery shown in the summary: confirmed freight, else the estimate. */
  deliveryCents: number;
  /** THE Order Total: goods − discount + delivery + tax. Used by every UI block. */
  totalCents: number;
  /** Row-consistent display total (each row rounded to dollars, then summed). */
  displayTotalCents: number;
  /** Amount collected now; identical to the row-consistent displayed total. */
  chargeTotalCents: number;
};

/**
 * Single source of truth for checkout money. Every figure rendered anywhere on
 * the checkout page — summary rows, sticky mobile bar, and the action button —
 * must come from here. No block may re-derive or adjust a total on its own.
 */
export const deriveCheckoutTotals = (input: {
  subtotalCents: number;
  discountCents: number;
  /** Advisor-confirmed freight. 0 until confirmed. */
  shippingCents: number;
  /** Country-based freight estimate, used only when nothing is confirmed. */
  estimatedShippingCents: number;
  /** Tax due on goods (+ confirmed freight when the rule taxes shipping). */
  taxCents: number;
  /** Flat carrier customs-clearance fee on DDP consignments. 0 otherwise. */
  clearanceFeeCents?: number;
}) => {
  const goodsCents = Math.max(0, input.subtotalCents - input.discountCents);
  const deliveryCents = input.shippingCents > 0 ? input.shippingCents : input.estimatedShippingCents;
  const taxCents = Math.max(0, input.taxCents);
  const clearanceFeeCents = Math.max(0, input.clearanceFeeCents ?? 0);
  // FX conversion can leave fractional cents (e.g. 10,187.55). Every summary
  // row displays Math.round(cents/100) dollars, so the displayed ORDER TOTAL
  // must be the sum of those displayed rows — otherwise the page shows
  // 10,188 + 1,471 + 917 ≠ 12,575. Round each component to whole dollars
  // first, then add: displayTotal is ALWAYS row-consistent.
  // Rows display exact cents, so the total is their exact sum — identical to
  // the amount create-payment-intent sends to Stripe.
  const rowSum = Math.round(goodsCents + deliveryCents + taxCents + clearanceFeeCents);
  return {
    goodsCents,
    deliveryCents,
    taxCents,
    clearanceFeeCents,
    /** Displayed everywhere: subtotal + delivery + tax + DDP clearance. */
    totalCents: goodsCents + deliveryCents + taxCents + clearanceFeeCents,
    /**
     * Row-consistent display total: every component rounded to whole dollars
     * first, so the total always equals the sum of the rows the buyer sees.
     * Use this for ORDER TOTAL and every action-button amount.
     */
    displayTotalCents: rowSum,
    /** Collected now: exactly matches the total promised throughout checkout. */
    chargeTotalCents: rowSum,
  };
};

/* Tax rules live in src/config/taxRules.ts and are mirrored server-side. */
export const isTaxableOrder = (country: string | null, currency: string) =>
  resolveTaxRule(country, currency) !== null;


/* Signed-in account confirmation — replaces blank email/name inputs.  */
function AccountBlock({ email, role, company }: { email: string; role: string; company?: string }) {
  return (
    <div className="border border-border bg-muted/30 px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        <span className="text-[11px] font-light uppercase tracking-[0.24em] text-muted-foreground"><FrenchText text={"Account"} /></span>
        <span className="truncate text-sm">
          {email} <span className="text-muted-foreground">({role})</span>
        </span>
      </div>
      {company && (
        <div className="mt-2 flex items-center justify-between gap-4">
          <span className="text-[11px] font-light uppercase tracking-[0.24em] text-muted-foreground"><FrenchText text={"Business"} /></span>
          <span className="truncate text-sm text-muted-foreground">{company}</span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Buyer type — destination-aware VAT / GST registration capture       */
/* ------------------------------------------------------------------ */
function BuyerTypeSection({
  buyerType,
  setBuyerType,
  buyerGstNumber,
  setBuyerGstNumber,
}: {
  buyerType: BuyerType;
  setBuyerType: (v: BuyerType) => void;
  buyerGstNumber: string;
  setBuyerGstNumber: (v: string) => void;
}) {
  // The destination decides which registration we ask for and how it reads.
  const taxCountry = useTaxCountry();
  const rule = useMemo(
    () => TAX_RULES.find((r) => r.country === (taxCountry || "").toUpperCase()) ?? null,
    [taxCountry],
  );
  const business = buyerType === "business";
  const valid = business && isBuyerTaxIdValid(rule, buyerGstNumber);
  const idLabel = rule?.buyerIdLabel ?? "VAT / GST Registration Number";
  const field =
    "h-14 w-full rounded-none border border-neutral-200 bg-background px-5 text-base font-light outline-hidden transition-colors hover:border-neutral-300 focus:border-foreground";

  return (
    <div className="space-y-3">
      <p className="text-[11px] font-light uppercase tracking-[0.24em] text-muted-foreground">
        <FrenchText text={"\n        Buyer type\n      "} /></p>
      <div
        role="radiogroup"
        aria-label="Buyer type"
        className="grid w-full grid-cols-2 border border-neutral-200"
      >
        {[
          { id: "private" as BuyerType, label: "Private Consumer" },
          { id: "business" as BuyerType, label: businessToggleLabel(rule) },
        ].map((opt, i) => {
          const active = buyerType === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setBuyerType(opt.id)}
              className={cn(
                "flex flex-col items-start gap-1 px-4 py-4 text-left transition-colors",
                i > 0 && "border-l border-neutral-200",
                active ? "bg-foreground text-background" : "hover:bg-muted/40",
              )}
            >
              <span className="flex items-center gap-2 text-[11px] font-light uppercase tracking-[0.18em]">
                <span
                  className={cn(
                    "h-2.5 w-2.5 flex-none rounded-full border",
                    active ? "border-background bg-background" : "border-border",
                  )}
                />
                {opt.label}
              </span>
            </button>
          );
        })}
      </div>

      {business && (
        <div className="space-y-1">
          <input
            type="text"
            inputMode="text"
            autoCapitalize="characters"
            maxLength={20}
            value={buyerGstNumber}
            onChange={(e) => setBuyerGstNumber(e.target.value.toUpperCase())}
            placeholder={idLabel}
            className={field}
          />
          <p
            className={cn(
              "text-[10px] font-light tracking-[0.04em]",
              valid ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {valid
              ? rule?.reverseCharge
                ? `Valid ${rule.name} number — this supply is reverse charged; you account for ${rule.name}.`
                : `Valid registration — tax will be B2B zero-rated.`
              : rule?.buyerIdHint ??
                "Enter your business VAT / GST registration number so it appears on your invoice."}
          </p>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Order summary — persistent sidebar showing the true unit prices,    */
/* the subtotal, one explicit discount row, and the final total.       */
/* ------------------------------------------------------------------ */


function OrderSummary({
  lines,
  summary,
  buyerType,
  buyerGstNumber,
  isLoading,
  onIncotermChange,
  fxLock,
  onRefreshFx,
}: {
  lines: CheckoutLine[];
  summary: CheckoutSummary;
  buyerType: BuyerType;
  buyerGstNumber: string;
  isLoading?: boolean;
  onIncotermChange?: (next: Incoterm) => void;
  /** Session-locked conversion rates the basket was priced at. */
  fxLock?: CartFxLock | null;
  /** Re-prices the basket at today's rates. */
  onRefreshFx?: () => void;
}) {
  const { currency } = summary;
  // The delivery-term store keeps the selector and the page maths in sync
  // whether this summary is the desktop aside or the mobile drawer.
  const [, setIncotermStore] = useIncoterm();
  const applyIncoterm = onIncotermChange ?? setIncotermStore;
  const fxRates = useFxRates();
  const usdSgd = useUsdToSgdRate();
  // Single source of truth — never re-derive a total in a UI block.
  const displayedTotalCents = summary.displayTotalCents;
  const sgdEquivalentCents =
    currency.toUpperCase() === "USD"
      ? Math.round(displayedTotalCents * usdSgd.rate)
      : convertCents(
          displayedTotalCents,
          currency.toUpperCase(),
          "SGD",
          fxRates,
        );
  const isB2BZeroRated = summary.taxTreatment === "b2b_zero_rated";
  const isReverseCharge = summary.taxTreatment === "reverse_charge";

  /* Cross-border matrix — background call, never blocks this summary. */
  const crossBorderItems = useMemo(
    () =>
      lines.map((line) => ({
        pickId: line.pickId ?? null,
        unitCents: line.unitCents,
        quantity: lineQty(line),
        originCountry: line.pickupCountry ?? line.origin ?? null,
        hs6Code: line.hs6Code ?? null,
        dutyRate: line.dutyRate ?? null,
      })),
    [lines],
  );
  const { invoice: crossBorder } = useCrossBorderInvoice(
    crossBorderItems,
    summary.taxCountry,
    currency,
  );
  /** Verified B2B registration — every local VAT line is withdrawn. */
  const crossBorderExempt = isReverseChargeExempt(crossBorder);
  useEffect(() => {
    if (crossBorderExempt && summary.taxCents > 0) {
      // Engine disagreement: keep the charged figure, record it quietly.
      logInvoiceIncident("exempt_status_with_charged_tax", {
        taxCents: summary.taxCents,
        destination: summary.taxCountry,
      });
    }
  }, [crossBorderExempt, summary.taxCents, summary.taxCountry]);


  const sgImportGstThreshold = useMemo(() => {
    if (summary.taxCountry !== "SG" || isB2BZeroRated || summary.taxApplied) return null;
    const usdAmount =
      currency.toUpperCase() === "USD"
        ? summary.subtotalCents / 100
        : currency.toUpperCase() === "SGD"
          ? (summary.subtotalCents / 100) / usdSgd.rate
          : 0;
    return checkSgdThreshold(usdAmount, usdSgd.rate);
  }, [summary, isB2BZeroRated, currency, usdSgd.rate]);

  /** SG-bound, over the S$400 low-value threshold — GST settled at the border. */
  const sgBorderGst = Boolean(sgImportGstThreshold && !sgImportGstThreshold.isLowValueGoods);

  /** Paris logistics advisory for high-ticket European pieces in the basket. */
  const showEuropeanLogisticsNotice = useMemo(
    () =>
      lines.some((line) =>
        isHighTicketEuropeanFulfillment(line.unitCents, line.origin, line.pickupCountry),
      ),
    [lines],
  );

  return (
    <OrderSummarySkeleton isLoading={Boolean(isLoading)}>
    <aside className="lg:sticky lg:top-[calc(var(--header-h)+2rem)] h-fit">
      <div className="border border-border/70 px-7 py-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-xl"><FrenchText text={"Order Summary"} /></h2>
          <AccountPricingBadge />
        </div>

        <ul className="mt-6 space-y-4">
          {lines.map((line, i) => (
            <li
              key={`${line.title}-${line.finishLabel || ""}-${i}`}
              className="flex gap-4 border-b border-border/60 pb-4 last:border-0 last:pb-0"
            >
              {/* No fixed height — tall pieces (table lamps) are never cropped. */}
              <div className="w-16 shrink-0 self-start bg-cream">
                {line.imageUrl ? (
                  <img
                    src={line.imageUrl}
                    alt={line.title}
                    loading="lazy"
                    className="w-full h-auto object-contain"
                  />
                ) : (
                  <div className="w-full aspect-square" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                {line.designer && (
                  <p className="font-body font-light text-[9px] uppercase tracking-[0.24em] text-muted-foreground">
                    {line.designer}
                  </p>
                )}
                <p className="font-display text-sm mt-1 truncate">{line.title}</p>
                {line.finishLabel && (
                  <p className="font-body text-[11px] text-muted-foreground mt-1 line-clamp-2">
                    {line.finishLabel}
                  </p>
                )}
                {line.leadTime && (
                  <p className="font-body text-[11px] text-muted-foreground mt-1">
                    <FrenchText text={"\n                    Lead time · "} />{line.leadTime}
                  </p>
                )}
                <p className="font-body text-[10px] font-light uppercase tracking-[0.24em] text-muted-foreground mt-1">
                  <FrenchText text={"\n                  Qty "} />{lineQty(line)}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-body text-sm tabular-nums whitespace-nowrap">
                  {money(lineSubtotal(line), line.currency)}
                </p>
                {(line as any).sourceCurrency && (
                  <p className="font-body text-[10px] italic text-muted-foreground mt-1 whitespace-nowrap">
                    <FrenchText text={"\n                    Converted from"} />{" "}
                    {money(
                      Math.round((line as any).sourceUnitCents ?? 0) * lineQty(line),
                      (line as any).sourceCurrency,
                    )}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>

        <dl className="mt-7 space-y-4 font-body text-sm border-t border-border pt-6">
          <div className="flex items-baseline justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="tabular-nums font-medium">{money(summary.subtotalCents, currency)}</dd>
          </div>
          {summary.discountCents > 0 && summary.discountLabel && (
            <div className="flex items-baseline justify-between gap-6">
              <dt className="text-muted-foreground">{summary.discountLabel}</dt>
              <dd className="tabular-nums text-foreground">
                −{money(summary.discountCents, currency)}
              </dd>
            </div>
          )}
          {summary.incotermSelectable && (
            <div className="border-t border-border/60 pt-4">
              <p className="font-light text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                <FrenchText text={"\n                Delivery Terms\n              "} /></p>
              <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Delivery terms">
                {(["DDP", "DDU"] as const).map((term) => {
                  const active = summary.incoterm === term;
                  return (
                    <button
                      key={term}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => applyIncoterm(term)}
                      className={cn(
                        "border px-3 py-2.5 text-left transition-colors",
                        active
                          ? "border-foreground bg-foreground/[0.04]"
                          : "border-border/70 hover:border-foreground/40",
                      )}
                    >
                      <span className="block font-body text-xs font-medium tracking-[0.08em]">
                        {term}
                      </span>
                      <span className="mt-0.5 block font-light text-[10px] leading-snug text-muted-foreground">
                        {term === "DDP"
                          ? <FrenchText text={"We prepay duties, invoiced separately"} />
                          : <FrenchText text={"Duties & import tax at the border"} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div>
            {/* Label + badge on the left, the amount as one unbreakable unit. */}
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
              <dt className="min-w-0 flex-1 text-muted-foreground">
                <span className="inline-flex flex-wrap items-baseline gap-2">
                  <span>{summary.shippingLabel || "Front Door Premium Delivery"}</span>
                  {summary.shippingZoneLabel && (
                    <span className="shrink-0 border border-border/70 px-1.5 py-px text-[9px] font-light uppercase tracking-[0.18em] text-muted-foreground/80">
                      {summary.shippingZoneLabel}
                    </span>
                  )}
                </span>
              </dt>
              {summary.shippingCents > 0 ? (
                <dd className="shrink-0 whitespace-nowrap tabular-nums font-medium">{money(summary.shippingCents, currency)}</dd>
              ) : summary.estimatedShippingCents > 0 ? (
                <dd className="shrink-0 whitespace-nowrap tabular-nums font-medium">{money(summary.estimatedShippingCents, currency)}</dd>
              ) : (
                <dd className="shrink-0 whitespace-nowrap text-right text-muted-foreground"><FrenchText text={"To be Quoted by Advisor"} /></dd>
              )}
            </div>
            <CrossBorderFreightBreakdown
              invoice={crossBorder}
              format={(cents) => money(cents, currency)}
            />
            {summary.ddpHandlingCents > 0 && (
              <p className="mt-1.5 font-light text-[10px] leading-relaxed tracking-[0.06em] text-muted-foreground">
                <FrenchText text={"\n                Includes "} />{money(summary.ddpHandlingCents, currency)} prepaid customs handling (DDP).
                Choose DDU to remove it and clear the goods yourself.
              </p>
            )}
            {showEuropeanLogisticsNotice && (
              <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500 italic">
                <FrenchText text={"\n                Note: For European fulfillments, this shipping fee serves as an initial transit deposit. Our Paris logistics team manually reviews every order within 24 hours to secure optimal white-glove courier routing.\n              "} /></p>
            )}
          </div>
          {summary.importTotalCents > 0 && (
            <div className="border-t border-border/60 pt-4">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <dt className="min-w-0 flex-1 text-muted-foreground">
                  <FrenchText text={"\n                  Estimated import duties &amp; "} />{summary.importTaxName || "VAT"} (DDP)
                </dt>
                <dd className="shrink-0 whitespace-nowrap text-right font-medium">
                  <FrenchText text={"\n                  Invoiced separately\n                "} /></dd>
              </div>
              <p className="mt-1.5 font-light text-[10px] leading-relaxed tracking-[0.06em] text-muted-foreground">
                <FrenchText text={"\n                Estimated "} />{money(summary.importTotalCents, currency)}. We prepay these at the border
                and invoice them separately — not part of the order total below.
              </p>
              <dl className="mt-1.5 space-y-1 font-light text-[10px] leading-relaxed tracking-[0.06em] text-muted-foreground">
                {summary.importDutyCents > 0 && (
                  <div className="flex items-baseline justify-between gap-6">
                    <dt><FrenchText text={"Import duty"} /></dt>
                    <dd className="tabular-nums">{money(summary.importDutyCents, currency)}</dd>
                  </div>
                )}
                <div className="flex items-baseline justify-between gap-6">
                  <dt>{summary.importTaxName || "Import VAT"}</dt>
                  <dd className="tabular-nums">{money(summary.importVatCents, currency)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-6">
                  <dt><FrenchText text={"Customs clearance"} /></dt>
                  <dd className="tabular-nums">{money(summary.importClearanceCents, currency)}</dd>
                </div>
                {summary.importNote && <p className="pt-1 italic">{summary.importNote}</p>}
              </dl>
            </div>
          )}
          {summary.deferredImportCents > 0 && (
            <div className="border-t border-border/60 pt-4">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <dt className="min-w-0 flex-1 text-muted-foreground">
                  <FrenchText text={"\n                  Import duties &amp; "} />{summary.importTaxName || "VAT"} (DDU)
                </dt>
                <dd className="shrink-0 whitespace-nowrap text-right font-medium">
                  <FrenchText text={"\n                  Not collected now\n                "} /></dd>
              </div>
              <p className="mt-1.5 font-light text-[10px] leading-relaxed tracking-[0.06em] text-muted-foreground">
                <FrenchText text={"\n                Estimated "} />{money(summary.deferredImportCents, currency)}, invoiced to you by the
                carrier before delivery. Not part of the order total below.
              </p>
              {summary.importNote && (
                <p className="mt-1 font-light text-[10px] leading-relaxed tracking-[0.06em] italic text-muted-foreground">
                  {summary.importNote}
                </p>
              )}
            </div>
          )}
          <div className="border-t border-border/60 pt-4">
            {crossBorderExempt ? (
              // Verified B2B registration — no local VAT / sales-tax line at all.
              <CrossBorderTaxNotice invoice={crossBorder} />
            ) : sgBorderGst ? (
              <>
                <div className="flex items-baseline justify-between gap-6">
                  <dt className="text-muted-foreground"><FrenchText text={"Tax (Import GST)"} /></dt>
                  <dd className="text-right font-medium"><FrenchText text={"Handled at Border Customs"} /></dd>
                </div>
                <p className="mt-1 font-light text-[10px] tracking-[0.06em] text-muted-foreground">
                  <FrenchText text={"\n                  Value exceeds S$400 threshold\n                "} /></p>
              </>
            ) : (
              <div className="flex items-baseline justify-between gap-6">
                <dt className="text-muted-foreground">
                  {summary.taxLabel || (summary.taxApplied ? "Tax" : "Tax (zero-rated)")}
                </dt>
                <dd className="tabular-nums font-medium">
                  {isB2BZeroRated || isReverseCharge
                    ? moneyDecimal(0, currency)
                    : summary.taxApplied
                      ? money(summary.taxCents, currency)
                      : <span className="text-muted-foreground">—</span>}
                </dd>
              </div>
            )}
            {/* DDP consignments carry a flat carrier clearance fee. */}
            {summary.clearanceFeeCents > 0 && (
              <div className="flex items-baseline justify-between gap-6">
                <dt className="text-muted-foreground"><FrenchText text={"Customs clearance (DDP)"} /></dt>
                <dd className="tabular-nums font-medium">
                  {money(summary.clearanceFeeCents, currency)}
                </dd>
              </div>
            )}
            {/* Every freight / customs / FX explanation lives behind one link. */}
            <details className="group mt-2">
              <summary className="flex cursor-pointer list-none items-center justify-between font-light text-[10px] uppercase tracking-[0.14em] text-muted-foreground [&::-webkit-details-marker]:hidden">
                <FrenchText text={"\n                View Shipping &amp; Import Tax Details\n                "} /><ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="mt-2 space-y-1.5 font-light text-[10px] leading-relaxed tracking-[0.06em] text-muted-foreground">
                {summary.freightCapped && summary.freightNotice && (
                  <p className="text-foreground">{summary.freightNotice}</p>
                )}
                {summary.shippingCents === 0 && summary.estimatedShippingCents > 0 && (
                  <p className="italic">{ESTIMATED_SHIPPING_NOTE}</p>
                )}
                <RegionalLogisticsNote compact />
                {getCustomsRegion(summary.taxCountry) && (
                  <p className="text-foreground">{getCustomsRegion(summary.taxCountry)!.notice}</p>
                )}

                {!sgBorderGst && (
                  <dl className="space-y-1">
                    <div className="flex items-baseline justify-between gap-6">
                      <dt><FrenchText text={"Rate"} /></dt>
                      <dd className="tabular-nums">
                        {isB2BZeroRated
                          ? <FrenchText text={"0% — B2B zero-rated"} />
                          : isReverseCharge
                            ? <FrenchText text={"0% — reverse charge"} />
                            : summary.taxApplied
                              ? `${Number((summary.taxRate * 100).toFixed(2))}%`
                              : <FrenchText text={"0% — zero-rated"} />}
                      </dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-6">
                      <dt><FrenchText text={"Taxable base"} />{summary.taxApplied && summary.taxShipping ? <FrenchText text={" (goods + delivery)"} /> : summary.taxApplied ? <FrenchText text={" (goods)"} /> : ""}</dt>
                      <dd className="tabular-nums">{money(summary.taxableBaseCents, currency)}</dd>
                    </div>
                    <div className="flex items-baseline justify-between gap-6">
                      <dt><FrenchText text={"Destination"} /></dt>
                      <dd>{summary.taxCountry ?? "—"} · {currency.toUpperCase()}</dd>
                    </div>
                  </dl>
                )}
                <p>{summary.taxStatusNote}</p>
                <p>
                  <FrenchText text={"\n                  (Equivalent to Approx. "} />{money(sgdEquivalentCents, "SGD")} <FrenchText text={" based on current rates)\n                "} /></p>
                <p className="text-muted-foreground/70">
                  {usdSgd.source === "live"
                    ? <FrenchText text={"Rates updated live via https://er-api.com"} />
                    : <FrenchText text={"Live rates unavailable — using baseline rate of 1.35 USD→SGD"} />}
                </p>
                {sgBorderGst && (
                  <>
                    <p>
                      <FrenchText text={"\n                      Because this item value exceeds the S$400 threshold upon SGD conversion, Singapore Import GST (9%) must be settled via the courier during border customs clearance rather than collected at checkout.\n                    "} /></p>
                    <p>
                      <FrenchText text={"\n                      Please note: The 9% Singapore Import GST applies to both the value of the imported merchandise and the international freight charges, to be billed collectively by your customs broker upon border declaration.\n                    "} /></p>
                  </>
                )}
                {summary.buyerTaxId ? (
                  <p>
                    <FrenchText text={"\n                    Buyer "} />{summary.taxCountry === "GB" ? "VAT" : "GST / UEN"} No.:{" "}
                    {summary.buyerTaxId}
                  </p>
                ) : null}
                {summary.taxRegistrationLine ? (
                  <p>{summary.taxRegistrationLine}</p>
                ) : null}
              </div>
            </details>
          </div>
          <div className="border-t border-border pt-4">

            <div className="flex items-baseline justify-between">
              <dt className="font-medium uppercase text-[11px] tracking-[0.2em]"><FrenchText text={"Order Total"} /></dt>
              <dd className="tabular-nums font-medium text-base">
                {money(
                  summary.displayTotalCents,
                  currency,
                )}
              </dd>
            </div>
            {summary.estimatedShippingCents > 0 && (
              <p className="mt-1.5 font-light text-[10px] tracking-[0.06em] text-muted-foreground">
                <FrenchText text={"\n                Includes estimated freight deposit — final freight confirmed by your advisor.\n              "} /></p>
            )}
            {fxLock && (
              <p className="mt-1.5 font-light text-[10px] tracking-[0.06em] text-muted-foreground">
                <FrenchText text={"\n                Exchange rate held for this order — "} />{fxLockMinutesLeft(fxLock)} <FrenchText text={" min remaining.\n                "} />{onRefreshFx && (
                  <button
                    type="button"
                    onClick={onRefreshFx}
                    className="ml-2 underline underline-offset-2 hover:text-foreground"
                  >
                    <FrenchText text={"\n                    Refresh rate\n                  "} /></button>
                )}
              </p>
            )}
          </div>
        </dl>

        <div
          aria-label="Accepted payment methods"
          className="mt-8 flex items-center justify-center gap-10 text-foreground/80 [&_svg]:h-6"
        >
          <VisaMark />
          <MastercardMark />
          <BankTransferMark />
        </div>

      </div>
    </aside>
    </OrderSummarySkeleton>
  );
}

function MobileCheckoutSummary({
  lines,
  summary,
  buyerType,
  buyerGstNumber,
  isLoading,
}: {
  lines: CheckoutLine[];
  summary: CheckoutSummary;
  buyerType: BuyerType;
  buyerGstNumber: string;
  isLoading: boolean;
}) {
  const [open, setOpen] = useState(false);
  // Single source of truth — never re-derive a total in a UI block.
  const displayedTotalCents = summary.displayTotalCents;

  return (
    <section className="fixed left-0 top-[var(--mobile-nav-height)] z-40 w-full border-b border-border bg-background md:top-[var(--header-h)] lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-checkout-summary"
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-14 w-full items-center justify-between gap-5 px-4 text-left sm:px-8"
      >
        <span className="inline-flex items-center gap-2 font-body text-[11px] font-light uppercase tracking-[0.18em]">
          {open ? <FrenchText text={"Hide Summary"} /> : <FrenchText text={"Show Summary"} />}
          <ChevronDown
            className={cn("h-4 w-4 transition-transform duration-300", open && "rotate-180")}
            aria-hidden="true"
          />
        </span>
        <span className="shrink-0 font-body text-sm font-medium tabular-nums">
          {isLoading ? "—" : money(displayedTotalCents, summary.currency)}
        </span>
      </button>

      <div
        id="mobile-checkout-summary"
        aria-hidden={!open}
        className={cn(
          "absolute inset-x-0 top-full overflow-y-auto overscroll-contain border-b border-border bg-background shadow-lg transition-[max-height,opacity] duration-300 ease-out",
          open
            ? "max-h-[calc(100dvh-var(--header-h)-3.5rem)] opacity-100"
            : "pointer-events-none max-h-0 opacity-0",
        )}
      >
        <div className="px-4 pb-5 sm:px-8">
          <OrderSummary
            lines={lines}
            summary={summary}
            buyerType={buyerType}
            buyerGstNumber={buyerGstNumber}
            isLoading={isLoading}
          />
        </div>
      </div>
    </section>
  );
}


/* ------------------------------------------------------------------ */
/* Conditional charges — shown so nothing is a surprise later          */
/* Every string passes the guardrail in @/lib/checkoutGuardrails.          */
/* ------------------------------------------------------------------ */
const CONDITIONAL_NOTES: { label: string; body: string }[] = [
  {
    label: "Delivery, installation & insurance",
    body: "quoted separately by your advisor once the destination is confirmed. Charged here only after you add the confirmed quote above.",
  },
  {
    label: "Duties, import taxes & VAT",
    body: "assessed by the destination country and billed at import. Not included above.",
  },
  {
    label: "Trade net pricing",
    body: "applies only to verified trade accounts, on the trade portal. Prices here are retail.",
  },
  {
    label: "Bank wire transfer",
    body: "applies only when you select it above; it changes the payment method, not the amount.",
  },
].map((n) => ({
  label: assertCheckoutCopy(n.label, "conditional note label"),
  body: assertCheckoutCopy(n.body, "conditional note body"),
}));

function ConditionalNotes() {
  return (
    <ul className="mt-3 space-y-1.5 text-[11px] leading-relaxed text-muted-foreground">
      {CONDITIONAL_NOTES.filter((n) => n.body).map((n) => (
        <li key={n.label}>
          <span className="text-foreground">{n.label}</span> — {n.body}
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Delivery & payment options — shipping module + payment method tabs  */
/* ------------------------------------------------------------------ */
type PaymentMethod = "card" | "wire" | "wallet" | "paynow" | "purchase_order";

const METHOD_TABS: { id: PaymentMethod; label: string; hint: string }[] = [
  { id: "card", label: "Secure Card Payment", hint: "Visa · Mastercard · Amex" },
  { id: "wire", label: "Bank Wire Transfer", hint: "Instructions within one business hour" },
  { id: "wallet", label: "Digital Wallet", hint: "Google Pay · Apple Pay · Link" },
];

/**
 * PayNow tab — shown only for SGD-priced orders. Stripe's virtual-account bank
 * transfers (customer_balance) are not offered to Singapore merchants, so SGD
 * trade orders settle through PayNow QR instead.
 */
const PAYNOW_TAB: { id: PaymentMethod; label: string; hint: string } = {
  id: "paynow",
  label: "PayNow",
  hint: "Scan with any Singapore banking app",
};

/**
 * High-value settlement routing.
 *
 * Shown only above the corporate-card ceiling for the settlement currency:
 * states plainly that a single card charge is unlikely to authorise, points to
 * the transfer rail (Faster Payments / SEPA / SWIFT, issued per currency), and
 * offers a deposit-by-card plan with the balance settled by transfer.
 */
function HighValueRouting({
  summary,
  method,
  setMethod,
  depositPct,
  setDepositPct,
  purchaseOrderEligible,
}: {
  summary: CheckoutSummary;
  method: PaymentMethod;
  setMethod: (m: PaymentMethod) => void;
  depositPct: DepositPct;
  setDepositPct: (p: DepositPct) => void;
  purchaseOrderEligible: boolean;
}) {
  const { currency, displayTotalCents } = summary;
  const limit = cardPracticalLimitCents(currency);
  const plans: { pct: DepositPct; label: string }[] = [
    { pct: 0, label: "Pay in full" },
    { pct: 0.3, label: "30% deposit" },
    { pct: 0.5, label: "50% deposit" },
  ];
  return (
    <section className="mt-6 w-full space-y-4 border border-foreground/15 bg-muted/20 px-5 py-5">
      <p className="text-[10px] font-light uppercase tracking-[0.24em] text-muted-foreground">
        <FrenchText text={"\n        Settlement for orders above "} />{money(limit, currency)}
      </p>
      <p className="text-xs font-light leading-relaxed text-muted-foreground">
        <FrenchText text={"\n        This order totals "} />{money(displayTotalCents, currency)}. Most corporate cards decline a
        single charge of this size. Bank transfer is the usual route — your dedicated{" "}
        {currency.toUpperCase()} account details are issued instantly on the transfer tab, and
        funds clear same day on local rails. You may also place a deposit by card and settle the
        balance by transfer.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setDepositPct(0);
            setMethod("wire");
          }}
          className={cn(
            "border px-4 py-2 text-[10px] font-light uppercase tracking-[0.22em] transition-colors",
            method === "wire"
              ? "border-foreground bg-foreground text-background"
              : "border-border hover:border-foreground",
          )}
        >
          <FrenchText text={"\n          Settle by transfer\n        "} /></button>
        {purchaseOrderEligible && (
          <Button
            type="button"
            variant={method === "purchase_order" ? "default" : "outline"}
            onClick={() => {
              setDepositPct(0);
              setMethod("purchase_order");
            }}
            className="h-auto rounded-none px-4 py-2 text-[10px] font-light uppercase tracking-[0.22em]"
          >
            <FrenchText text={"\n            Submit purchase order\n          "} /></Button>
        )}
        {plans
          .filter((p) => p.pct !== 0)
          .map((p) => (
            <button
              key={String(p.pct)}
              type="button"
              onClick={() => {
                setDepositPct(p.pct);
                setMethod("card");
              }}
              className={cn(
                "border px-4 py-2 text-[10px] font-light uppercase tracking-[0.22em] transition-colors",
                method === "card" && depositPct === p.pct
                  ? "border-foreground bg-foreground text-background"
                  : "border-border hover:border-foreground",
              )}
            >
              {p.label} <FrenchText text={" by card · "} />{money(depositAmountCents(displayTotalCents, p.pct), currency)}
            </button>
          ))}
      </div>
      {method === "card" && depositPct > 0 && (
        <p className="font-light text-[10px] leading-relaxed tracking-[0.06em] text-muted-foreground">
          <FrenchText text={"\n          You are charged "} />{money(depositAmountCents(displayTotalCents, depositPct), currency)} now.
          The balance of{" "}
          {money(displayTotalCents - depositAmountCents(displayTotalCents, depositPct), currency)}{" "}
          <FrenchText text={"\n          is invoiced with transfer instructions and due before despatch.\n        "} /></p>
      )}
      <p className="font-light text-[10px] leading-relaxed tracking-[0.06em] text-muted-foreground">
        Approved UK corporate buyers may submit a purchase order for review. Production is released
        only after identity, credit and final payment terms are approved.
      </p>
    </section>
  );
}


function DeliveryPaymentOptions({
  method,
  setMethod,
  paynowAvailable,
  purchaseOrderEligible,
}: {
  method: PaymentMethod;
  setMethod: (m: PaymentMethod) => void;
  paynowAvailable: boolean;
  purchaseOrderEligible: boolean;
}) {
  const tabs = [
    ...METHOD_TABS,
    ...(paynowAvailable ? [PAYNOW_TAB] : []),
    ...(purchaseOrderEligible
      ? [{ id: "purchase_order" as PaymentMethod, label: "Purchase Order", hint: "Corporate approval route" }]
      : []),
  ];
  return (
    <section className="mt-6 w-full space-y-5 border-t border-border pt-8">
      <h2 className="text-[11px] font-light uppercase tracking-[0.26em] text-muted-foreground">
        <FrenchText text={"\n        Delivery &amp; payment options\n      "} /></h2>
      <div
        role="radiogroup"
        aria-label="Payment method"
        className={cn(
          "grid w-full grid-cols-1 border border-neutral-200",
          tabs.length >= 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3",
        )}
      >
        {tabs.map((tab, i) => {
          const active = tab.id === method;
          return (
            <button
              key={tab.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setMethod(tab.id)}
              className={cn(
                "flex flex-col items-start gap-1 px-4 py-4 text-left transition-colors",
                i > 0 && "border-t border-neutral-200 sm:border-l sm:border-t-0",
                active ? "bg-foreground text-background" : "hover:bg-muted/40",
              )}
            >
              <span className="flex items-center gap-2 text-[11px] font-light uppercase tracking-[0.22em]">
                <span
                  className={cn(
                    "h-2.5 w-2.5 flex-none rounded-full border",
                    active ? "border-background bg-background" : "border-border",
                  )}
                />
                {tab.label}
              </span>
              <span
                className={cn(
                  "text-[10px] leading-relaxed",
                  active ? "text-background/70" : "text-muted-foreground",
                )}
              >
                {tab.hint}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

type PoTerms = "cia_stage" | "net_30" | "one_percent_10_net_30" | "net_60";

function PurchaseOrderForm({
  lines,
  summary,
  account,
  email,
  company,
  buyerVatId,
  buyerName,
  onDone,
  optionsSlot,
}: {
  lines: CheckoutLine[];
  summary: CheckoutSummary;
  account: { email: string; role: string; company?: string } | null;
  email: string;
  company: string;
  buyerVatId: string;
  buyerName: string;
  onDone: (reference: string) => void;
  optionsSlot: React.ReactNode;
}) {
  const draftKey = "ma_uk_corporate_po_draft";
  const [requestKey] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(draftKey) || "{}");
      return {
        companyName: String(saved.companyName || company),
        companyRegistrationNumber: String(saved.companyRegistrationNumber || ""),
        buyerVatId: String(saved.buyerVatId || buyerVatId),
        poNumber: String(saved.poNumber || ""),
        deliveryAddress: String(saved.deliveryAddress || ""),
        paymentTerms: (saved.paymentTerms || "cia_stage") as PoTerms,
        budgetApproved: Boolean(saved.budgetApproved),
      };
    } catch {
      return { companyName: company, companyRegistrationNumber: "", buyerVatId, poNumber: "", deliveryAddress: "", paymentTerms: "cia_stage" as PoTerms, budgetApproved: false };
    }
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  useEffect(() => {
    try { sessionStorage.setItem(draftKey, JSON.stringify(form)); } catch { /* private mode */ }
  }, [form]);
  useEffect(() => {
    if (buyerVatId) setForm((prev) => ({ ...prev, buyerVatId: prev.buyerVatId || buyerVatId }));
    if (company) setForm((prev) => ({ ...prev, companyName: prev.companyName || company }));
  }, [buyerVatId, company]);
  const update = (key: keyof typeof form, value: string | boolean) => setForm((prev) => ({ ...prev, [key]: value }));
  const validVat = isBuyerTaxIdValid(resolveTaxRule("GB", "gbp"), form.buyerVatId);
  const canSubmit = Boolean(account?.email && form.companyName.trim() && form.companyRegistrationNumber.trim() && validVat && form.poNumber.trim() && form.deliveryAddress.trim() && form.budgetApproved);
  const submit = async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const { data, error } = await supabase.functions.invoke("create-purchase-order", {
        body: {
          currency: summary.currency,
          shippingCountry: summary.taxCountry,
          buyerType: "business",
          buyerTaxId: form.buyerVatId,
          companyName: form.companyName,
          companyRegistrationNumber: form.companyRegistrationNumber,
          poNumber: form.poNumber,
          paymentTerms: form.paymentTerms,
          budgetApproved: form.budgetApproved,
          requestKey,
          buyer: { email, name: buyerName, address: form.deliveryAddress },
          lines: lines.map((line) => ({
            pickId: line.pickId ?? null,
            title: line.title,
            pairing: line.pairing ?? null,
            designer: line.designer,
            finishLabel: line.finishLabel,
            unitCents: line.unitCents,
            quantity: lineQty(line),
          })),
          discountCents: summary.discountCents,
          discountLabel: summary.discountLabel,
          shippingCents: summary.deliveryCents,
          shippingLabel: summary.shippingLabel,
          incoterm: summary.incoterm,
          importDutyCents: summary.importDutyCents,
          importVatCents: summary.importVatCents,
          importClearanceCents: summary.importClearanceCents,
          ddpHandlingCents: summary.ddpHandlingCents,
          importTotalCents: summary.importTotalCents,
          deferredImportCents: summary.deferredImportCents,
        },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message || "Unable to submit purchase order.");
      try { sessionStorage.removeItem(draftKey); } catch { /* private mode */ }
      toast.success("Purchase order submitted for review");
      onDone(data.orderRef);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Unable to submit purchase order.");
    } finally {
      setSubmitting(false);
    }
  };
  const fieldClass = "mt-2 h-12 w-full rounded-none border border-border bg-background px-4 text-sm outline-hidden focus:border-foreground";
  return (
    <div>
      {optionsSlot}
      <section className="mt-8 border border-border bg-cream/40 p-5 sm:p-7">
        <p className="text-[10px] uppercase tracking-[0.26em] text-muted-foreground"><FrenchText text={"UK corporate purchase order"} /></p>
        <h2 className="mt-3 font-display text-2xl font-normal"><FrenchText text={"Submit for credit and terms review"} /></h2>
        <p className="mt-3 max-w-2xl text-xs font-light leading-relaxed text-muted-foreground">
          <FrenchText text={"\n          Your PO reserves the request for review; it does not release production or constitute payment. Maison Affluency will verify corporate identity, credit, availability and the final settlement schedule.\n        "} /></p>
        {!account && <p className="mt-5 border border-destructive/30 p-3 text-xs text-destructive"><FrenchText text={"Sign in with an approved Trade account to submit a purchase order."} /></p>}
        <div className="mt-7 grid gap-5 sm:grid-cols-2">
          <label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground"><FrenchText text={"Legal company name"} /><input value={form.companyName} onChange={(e) => update("companyName", e.target.value)} className={fieldClass} autoComplete="organization" /></label>
          <label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground"><FrenchText text={"Companies House / registration number"} /><input value={form.companyRegistrationNumber} onChange={(e) => update("companyRegistrationNumber", e.target.value)} className={fieldClass} autoCapitalize="characters" /></label>
          <label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground"><FrenchText text={"UK VAT number"} /><input value={form.buyerVatId} onChange={(e) => update("buyerVatId", e.target.value)} className={cn(fieldClass, form.buyerVatId && !validVat && "border-destructive")} placeholder="GB123456789" /></label>
          <label className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground"><FrenchText text={"Your PO reference"} /><input value={form.poNumber} onChange={(e) => update("poNumber", e.target.value)} className={fieldClass} placeholder="PO-2026-001" /></label>
          <label className="sm:col-span-2 text-[10px] uppercase tracking-[0.2em] text-muted-foreground"><FrenchText text={"UK delivery address"} /><textarea value={form.deliveryAddress} onChange={(e) => update("deliveryAddress", e.target.value)} className="mt-2 min-h-24 w-full rounded-none border border-border bg-background px-4 py-3 text-sm normal-case tracking-normal outline-hidden focus:border-foreground" /></label>
          <label className="sm:col-span-2 text-[10px] uppercase tracking-[0.2em] text-muted-foreground"><FrenchText text={"Requested payment terms\n            "} /><select value={form.paymentTerms} onChange={(e) => update("paymentTerms", e.target.value)} className={fieldClass}>
              <option value="cia_stage"><FrenchText text={"Cash in advance / staged payments"} /></option>
              <option value="net_30"><FrenchText text={"Net 30 days"} /></option>
              <option value="one_percent_10_net_30"><FrenchText text={"1% 10 / Net 30"} /></option>
              <option value="net_60"><FrenchText text={"Net 60 days — verified enterprise only"} /></option>
            </select>
          </label>
        </div>
        <label className="mt-6 flex items-start gap-3 text-xs font-light leading-relaxed text-muted-foreground">
          <input type="checkbox" checked={form.budgetApproved} onChange={(e) => update("budgetApproved", e.target.checked)} className="mt-0.5 h-4 w-4" />
          <FrenchText text={"\n          I confirm that this purchase has received internal budget approval and that I am authorised to submit this PO for the company named above.\n        "} /></label>
        <p className="mt-5 text-[10px] leading-relaxed text-muted-foreground"><FrenchText text={"Requested terms are not automatic. Net 30/60 requires credit approval; Maison Affluency may require cash in advance, staged payments or a deposit before production."} /></p>
        {submitError && <p role="alert" className="mt-4 text-xs text-destructive">{submitError}</p>}
        <Button type="button" onClick={submit} disabled={!canSubmit || submitting} className="mt-6 h-12 w-full rounded-none text-[11px] uppercase tracking-[0.22em]">
          {submitting ? <><Loader2 className="animate-spin" /> <FrenchText text={" Submitting"} /></> : `Submit PO for review · ${money(summary.displayTotalCents, summary.currency)}`}
        </Button>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Card / express payment form                                         */
/* ------------------------------------------------------------------ */
function PaymentForm({
  summary,
  account,
  email,
  setEmail,
  onPaid,
  method,
  optionsSlot,
  onCountryChange,
  buyerType,
  setBuyerType,
  buyerGstNumber,
  setBuyerGstNumber,
  depositPct = 0,
}: {
  summary: CheckoutSummary;
  account: { email: string; role: string; company?: string } | null;
  email: string;
  setEmail: (v: string) => void;
  onPaid: (ref: string) => void;
  method: PaymentMethod;
  optionsSlot: React.ReactNode;
  depositPct?: DepositPct;
  onCountryChange?: (code: string | null) => void;
  buyerType: BuyerType;
  setBuyerType: (v: BuyerType) => void;
  buyerGstNumber: string;
  setBuyerGstNumber: (v: string) => void;
}) {
  // Show the registration field wherever a destination rule can change the
  // treatment (SG zero-rating, UK reverse charge, …).
  const sgB2BApplicable = Boolean(
    resolveTaxRule(summary.taxCountry, summary.currency) ||
      TAX_RULES.some((r) => r.country === summary.taxCountry),
  );
  const stripe = useStripe();
  const elements = useElements();
  // Header / "Shipping destination & currency" modal selection. Saving there
  // must immediately drive both the address field and the freight estimate.
  const destination = useShippingDestination();
  useEffect(() => {
    onCountryChange?.(destination.iso);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destination.iso]);
  const [submitting, setSubmitting] = useState(false);
  const [paymentReady, setPaymentReady] = useState(false);
  // Staged messaging so the wait for Stripe's iframe is legible, not a blank gap.
  const [loadStage, setLoadStage] = useState(0);
  useEffect(() => {
    if (paymentReady) return;
    const t = setTimeout(() => setLoadStage(1), 2500);
    return () => clearTimeout(t);
  }, [paymentReady]);

  const { chargeTotalCents: total, currency } = summary;
  const paynow = method === "paynow";
  // With a deposit plan the card is charged the deposit only; the balance is
  // invoiced with transfer instructions.
  const chargeNow = depositAmountCents(total, depositPct);


  const confirm = async () => {
    if (!paymentReady || !stripe || !elements) return;
    setSubmitting(true);
    try {
      const { error: submitError } = await elements.submit();
      if (submitError) throw new Error(submitError.message);
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        redirect: "if_required",
        confirmParams: { return_url: `${window.location.origin}/checkout` },
      });
      if (error) throw new Error(error.message);
      if (paymentIntent?.status === "succeeded" || paymentIntent?.status === "processing") {
        window.__lovableEvents?.track?.("project.order_paid", {
          order_value_cents: total, charged_cents: chargeNow, currency: String(currency).toUpperCase(),
          method: paynow ? "paynow" : "card", is_deposit: chargeNow < total, payment_status: paymentIntent.status,
        });
        onPaid(paymentIntent.id);
        return;
      }
      throw new Error(
        paynow
          ? "The PayNow QR was not completed. Please scan and approve it in your banking app, then try again."
          : "Payment could not be completed.",
      );
    } catch (err: any) {
      toast.error(err?.message || "Payment could not be completed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* 1 — Contact & delivery */}
      <section className="space-y-4 pb-12">
        <h2 className="text-[11px] font-light uppercase tracking-[0.26em] text-muted-foreground">
          <FrenchText text={"\n          Contact & delivery\n        "} /></h2>
        {account ? (
          <AccountBlock email={account.email} role={account.role} company={account.company} />
        ) : (
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="h-14 w-full rounded-none border border-neutral-200 bg-background px-5 text-base font-light outline-hidden transition-colors hover:border-neutral-300 focus:border-foreground"
          />
        )}

        {sgB2BApplicable && (
          <BuyerTypeSection
            buyerType={buyerType}
            setBuyerType={setBuyerType}
            buyerGstNumber={buyerGstNumber}
            setBuyerGstNumber={setBuyerGstNumber}
          />
        )}

        <AddressElement
          // Remount when the header/modal destination changes so the
          // "Country or Region" field snaps to the newly saved country.
          key={destination.iso}
          options={{
            mode: "shipping",
            display: { name: "full" },
            fields: { phone: "always" },
            autocomplete: { mode: "automatic" },
            // Carry the country chosen in the cart forward so freight stays consistent.
            defaultValues: { address: { country: destination.iso } },
          }}

          onChange={(e) => {
            onCountryChange?.(e.value?.address?.country || null);
          }}
        />
      </section>

      {/* 2 — Delivery & payment options */}
      {optionsSlot}

      {/* 3 — Selected payment panel. Both Stripe elements stay mounted; the
          inactive one is hidden with CSS so the Elements instance is never
          destroyed and re-created when tabs switch. */}
      <section className={cn("space-y-5 pt-10", method !== "wallet" && "hidden")}>
        <p className="text-[11px] font-light uppercase tracking-[0.24em] text-muted-foreground">
          <FrenchText text={"\n          Pay with your digital wallet\n        "} /></p>
        <ExpressCheckoutElement
          options={{ buttonHeight: 48, layout: { maxColumns: 1, maxRows: 3 } }}
          onConfirm={async () => {
            if (!stripe || !elements) return;
            const { error: submitError } = await elements.submit();
            if (submitError) {
              toast.error(submitError.message || "Payment could not be completed.");
              return;
            }
            const { error, paymentIntent } = await stripe.confirmPayment({
              elements,
              redirect: "if_required",
              confirmParams: { return_url: `${window.location.origin}/checkout` },
            });
            if (error) {
              toast.error(error.message || "Payment could not be completed.");
              return;
            }
            if (paymentIntent) {
              if (paymentIntent.status === "succeeded" || paymentIntent.status === "processing") {
                window.__lovableEvents?.track?.("project.order_paid", {
                  order_value_cents: total, charged_cents: chargeNow, currency: String(currency).toUpperCase(),
                  method: "wallet", is_deposit: chargeNow < total, payment_status: paymentIntent.status,
                });
              }
              onPaid(paymentIntent.id);
            }
          }}
        />
        <p className="text-xs font-light leading-relaxed text-muted-foreground">
          Wallet availability depends on your device and browser. Switch to secure card payment if
          no wallet appears.
        </p>
        <ConditionalNotes />
      </section>

      <div className={cn(method === "wallet" && "hidden")}>
          <section className="space-y-5 pt-10">

          <div className="relative min-h-32">
            {!paymentReady && (
              <div
                className="absolute inset-0 flex flex-col items-center justify-center gap-2 border border-neutral-200 bg-muted/20"
                role="status"
                aria-live="polite"
              >
                <span className="flex items-center gap-2 text-[11px] font-light uppercase tracking-[0.24em] text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {loadStage === 0
                    ? <FrenchText text={"Opening secure Stripe session"} />
                    : paynow ? <FrenchText text={"Preparing PayNow QR"} /> : <FrenchText text={"Preparing card fields"} />}
                </span>
                <span className="h-px w-28 overflow-hidden bg-border">
                  <span className="block h-full w-1/3 animate-pulse bg-foreground" />
                </span>
                <span className="text-[10px] font-light text-muted-foreground/70">
                  {paynow
                  ? <FrenchText text={"PayNow session loading — this takes a few seconds"} />
                  : <FrenchText text={"Secure card form loading — this takes a few seconds"} />}
                </span>
              </div>
            )}
            <div className={cn(!paymentReady && "invisible")}>
              <PaymentElement
                options={{ layout: "tabs", paymentMethodOrder: [paynow ? "paynow" : "card"] }}
                onReady={() => setPaymentReady(true)}
              />
            </div>
          </div>
        </section>

        {/* 4 — Sticky summary & CTA (disabled until card fields are mounted) */}
        <StickyTotals
          summary={summary}
          ready={paymentReady}
          cta={
            paymentReady
              ? paynow
                ? `Generate PayNow QR · ${money(chargeNow, currency)}`
                : depositPct > 0
                  ? `Pay ${Math.round(depositPct * 100)}% deposit ${money(chargeNow, currency)}`
                  : `Confirm & securely pay ${money(total, currency)}`
              : "Preparing secure payment…"
          }
          busy={submitting}
          onSubmit={confirm}
        />
      </div>


    </>
  );
}

/* ------------------------------------------------------------------ */
/* Sticky bottom summary                                               */
/* ------------------------------------------------------------------ */
function StickyTotals({
  summary,
  cta,
  busy,
  ready = true,
  onSubmit,
}: {
  summary: CheckoutSummary;
  cta: string;
  busy: boolean;
  ready?: boolean;
  onSubmit: () => void;
}) {
  const { currency } = summary;
  return (
    <div className="sticky bottom-0 z-30 mt-8 border-t border-border bg-background/95 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-4 backdrop-blur lg:static lg:border-0 lg:bg-transparent lg:backdrop-blur-none">
      <button
        type="button"
        disabled={busy || !ready}
        onClick={onSubmit}
        aria-disabled={!ready}
        className="mt-6 flex h-16 w-full items-center justify-center gap-3 rounded-none bg-[#0A0A0A] px-8 text-[11px] font-light uppercase tracking-[0.3em] text-white transition-colors hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
      >
        {(busy || !ready) && <Loader2 className="h-4 w-4 shrink-0 animate-spin" />}
        {cta}
      </button>
      <ConditionalNotes />
      <a
        href={CONCIERGE_WHATSAPP}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 block text-center text-xs text-muted-foreground underline underline-offset-4"
      >
        Card above your limit? Settle by bank transfer or pay a deposit above — or text a private
        concierge advisor
      </a>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Wire transfer form                                                  */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/* Bank details — replace placeholder values with live credentials.    */
/* ------------------------------------------------------------------ */
const BANK_DETAILS: { label: string; value: string; copyable?: boolean }[] = [
  { label: "Beneficiary Name", value: CORPORATE_IDENTITY.beneficiary },
  { label: "Beneficiary Bank", value: CORPORATE_IDENTITY.bank },
  { label: "Bank Address", value: CORPORATE_IDENTITY.bankAddress },
  { label: "Account Number", value: CORPORATE_IDENTITY.accountNumber, copyable: true },
  { label: "SWIFT / BIC Code", value: CORPORATE_IDENTITY.swift, copyable: true },
  { label: "Intermediary BIC", value: CORPORATE_IDENTITY.intermediaryBic, copyable: true },
];

function WireDetailsGrid({ reference }: { reference: string }) {
  return (
    <div className="w-full space-y-4">
      <div className="w-full border border-neutral-200">
        {BANK_DETAILS.map((row, i) => (
          <div
            key={row.label}
            className={cn(
              "flex items-center justify-between gap-x-6 gap-y-1 px-5 py-4",
              i > 0 && "border-t border-neutral-100",
            )}
          >
            <span className="flex-none text-[10px] font-light uppercase tracking-[0.22em] text-muted-foreground">
              {row.label}
            </span>
            <span className="flex min-w-0 items-center justify-end gap-3 text-right">
              <span className="truncate text-sm font-light">{row.value}</span>
              {row.copyable && <CopyButton value={row.value} label={row.label} />}
            </span>
          </div>
        ))}
      </div>
      <TransferReferenceNote value={reference} />
    </div>
  );
}

/**
 * Stable per-cart wire reference (e.g. TRADE-ORDER-#10243) so the buyer sees
 * the same string across reloads and our treasury can pre-match the transfer.
 */
function stableOrderReference(fingerprint: string): string {
  try {
    const saved = JSON.parse(window.localStorage.getItem("ma_trade_order_ref") || "null");
    if (saved?.hash === fingerprint && typeof saved?.ref === "string") return saved.ref;
  } catch { /* ignore corrupt storage */ }
  let h = 0;
  for (let i = 0; i < fingerprint.length; i++) h = (h * 31 + fingerprint.charCodeAt(i)) >>> 0;
  const ref = `TRADE-ORDER-#${10000 + (h % 90000)}`;
  try {
    window.localStorage.setItem("ma_trade_order_ref", JSON.stringify({ hash: fingerprint, ref }));
  } catch { /* storage unavailable — ref simply regenerates */ }
  return ref;
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copy ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          toast.success(`${label} copied`);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          toast.error("Unable to copy — please select the text manually.");
        }
      }}
      className={cn(
        "flex-none rounded-none border p-1.5 transition-colors",
        copied
          ? "border-foreground text-foreground"
          : "border-neutral-200 text-muted-foreground hover:border-foreground hover:text-foreground",
      )}
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Bank wire — payment by transfer, no card data collected             */
/* ------------------------------------------------------------------ */
function WireForm({
  lines,
  summary,
  account,
  email,
  setEmail,
  onDone,
  optionsSlot,
  buyerType,
  setBuyerType,
  buyerGstNumber,
  setBuyerGstNumber,
  onRecover,
  recoveryLines,
}: {
  lines: CheckoutLine[];
  summary: CheckoutSummary;
  account: { email: string; role: string; company?: string } | null;
  email: string;
  setEmail: (v: string) => void;
  onDone: (ref: string) => void;
  optionsSlot: React.ReactNode;
  buyerType: BuyerType;
  setBuyerType: (v: BuyerType) => void;
  buyerGstNumber: string;
  setBuyerGstNumber: (v: string) => void;
  onRecover: (recovery: CheckoutRecovery | null, chosenCents?: number) => boolean;
  recoveryLines: CheckoutLine[] | null;
}) {
  // Show the registration field wherever a destination rule can change the
  // treatment (SG zero-rating, UK reverse charge, …).
  const sgB2BApplicable = Boolean(
    resolveTaxRule(summary.taxCountry, summary.currency) ||
      TAX_RULES.some((r) => r.country === summary.taxCountry),
  );

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ message: string; recovery: CheckoutRecovery | null } | null>(null);
  // Resubmits once after a confirmed reprice has flowed into `lines`.
  const [pendingRetry, setPendingRetry] = useState(false);
  const recoveryRef = useRef<HTMLDivElement>(null);
  // The buyer pressed submit at the bottom of the form; bring the recovery step into view.
  useEffect(() => {
    if (failure) recoveryRef.current?.scrollIntoView({ block: "center" });
  }, [failure]);
  const { chargeTotalCents: total, currency } = summary;

  /* Region drives the settlement channel: the signed-in trade profile wins,
     otherwise we fall back to the chosen shipping destination.              */
  const destination = useShippingDestination();
  const destinationCountry = destination.name;
  const { regionTier: profileRegion } = useRegionalLogistics();
  const destinationRegion = mapCountryToRegionTier(destination.name);
  const regionTier = account ? profileRegion : destinationRegion;
  const orderRef = useMemo(
    () =>
      stableOrderReference(
        JSON.stringify({
          c: currency,
          i: lines.map((l) => [l.title, l.finishLabel || "", lineQty(l)]),
        }),
      ),
    [currency, lines],
  );

  const submit = async () => {
    if (!account && (!name.trim() || !email.includes("@"))) {
      toast.error("Please add your name and email.");
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      const first = lines[0];
      const { data, error } = await supabase.functions.invoke("request-wire-transfer", {
        body: {
          title: lines.length > 1
            ? `${first.title} + ${lines.length - 1} more`
            : first.title,
          designer: first.designer || "",
          selectedFinish: first.finishLabel || "",
          currency,
          quantity: lines.reduce((n, l) => n + lineQty(l), 0),
          amountCents: total,
          items: lines.map((l) => ({
            pickId: l.pickId ?? null,
            title: l.title,
            designer: l.designer || "",
            finish: l.finishLabel || "",
            pairing: l.pairing ?? null,
            unitCents: l.unitCents,
            quantity: lineQty(l),
            lineCents: lineSubtotal(l),
          })),
          name: account ? account.email : name,
          email: account ? account.email : email,
          phone,
          address,
          buyerType,
          buyerGstNumber,
          buyerTaxId: normaliseBuyerTaxId(buyerGstNumber),
        },
      });
      if (error || (data as any)?.error) {
        const f = await readFunctionFailure(error, data, "Unable to submit your request.");
        // Price/availability rejections get the recovery step; anything else stays a toast.
        if (f.recovery) { setFailure(f); return; }
        throw new Error(f.message);
      }
      onDone((data as any)?.reference || "");
    } catch (err: any) {
      toast.error(err?.message || "Unable to submit your request.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!pendingRetry) return;
    setPendingRetry(false);
    void submit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines]);

  const field = "h-14 w-full rounded-none border border-neutral-200 bg-background px-5 text-base font-light outline-hidden transition-colors hover:border-neutral-300 focus:border-foreground";

  return (
    <>
      <section className="space-y-4 pt-6">
        <h2 className="text-[11px] font-light uppercase tracking-[0.26em] text-muted-foreground">
          <FrenchText text={"\n          Bank wire — contact & delivery\n        "} /></h2>

        {account ? (
          <AccountBlock email={account.email} role={account.role} company={account.company} />
        ) : (
          <>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" autoComplete="name" className={field} />
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" type="email" inputMode="email" autoComplete="email" className={field} />
          </>
        )}
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" type="tel" inputMode="tel" autoComplete="tel" className={field} />
        <textarea value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Delivery address" rows={3} className="w-full rounded-none border border-neutral-200 bg-background p-5 text-base font-light outline-hidden transition-colors hover:border-neutral-300 focus:border-foreground" />

        {sgB2BApplicable && (
          <BuyerTypeSection
            buyerType={buyerType}
            setBuyerType={setBuyerType}
            buyerGstNumber={buyerGstNumber}
            setBuyerGstNumber={setBuyerGstNumber}
          />
        )}
      </section>

      {optionsSlot}

      <section className="space-y-5 pt-8">
        <RegionalPaymentPanel
          onRecover={onRecover}
          recoveryLines={recoveryLines}
          orderRef={orderRef}
          regionTier={regionTier}
          country={destinationCountry}
          countryIso={destination.iso}
          currency={currency}
          buyerType={buyerType}
          buyerTaxId={buyerGstNumber}
          buyer={{
            name: account ? account.email : name,
            email: account ? account.email : email,
            phone,
            address,
          }}
          lines={lines.map((l) => ({
            pickId: l.pickId ?? null,
            title: l.title,
            designer: l.designer || "",
            finishLabel: l.finishLabel || "",
            pairing: l.pairing ?? null,
            quantity: lineQty(l),
            unitCents: l.unitCents,
          }))}
          subtotalCents={summary.subtotalCents}
          discountCents={summary.discountCents}
          discountLabel={summary.discountLabel}
          shippingCents={summary.shippingCents}
          shippingLabel={summary.shippingLabel}
        />
        {failure && (
          <div ref={recoveryRef}><CheckoutRecoveryPanel
            key={`${failure.message}:${JSON.stringify(failure.recovery)}`}
            className="border border-border py-6"
            message={failure.message}
            recovery={failure.recovery}
            lines={recoveryLines}
            busy={busy}
            onConfirm={(chosen) => { if (onRecover(failure.recovery, chosen)) { setFailure(null); setPendingRetry(true); } }}
            onRetry={() => void submit()}
            onReselect={(path) => { window.location.assign(path); }}
          /></div>
        )}
      </section>

      <StickyTotals
        summary={summary}
        cta={`Request wire instructions · ${money(total, currency)}`}
        busy={busy}
        onSubmit={submit}
      />
    </>

  );
}


/* ------------------------------------------------------------------ */
/* Shipping quote — nothing is charged until an advisor quote is added */
/* ------------------------------------------------------------------ */
function ShippingQuoteCard({
  currency,
  shipping,
  busy,
  onConfirm,
  onClear,
}: {
  currency: string;
  shipping: ConfirmedShipping | null;
  busy: boolean;
  onConfirm: (s: ConfirmedShipping) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [label, setLabel] = useState("");

  const submit = () => {
    const value = Number(String(amount).replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(value) || value <= 0) {
      toast.error("Enter the shipping amount from your advisor quote.");
      return;
    }
    if (!/^[0-9a-f-]{36}$/i.test(label.trim())) {
      toast.error("Enter the shipping quote reference issued by your advisor.");
      return;
    }
    onConfirm({ cents: Math.round(value * 100), label: label.trim() });
    setOpen(false);
  };

  return (
    <section className="border border-neutral-200">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3.5">
        <div className="min-w-0">
          <p className="text-[10px] font-light uppercase tracking-[0.24em] text-muted-foreground">
            <FrenchText text={"\n            Delivery &amp; installation\n          "} /></p>
          <p className="mt-0.5 truncate text-sm">
            {shipping
              ? shipping.label || "Confirmed advisor quote"
              : <FrenchText text={"To be Quoted by Advisor"} />}
          </p>
        </div>
        <div className="flex flex-none items-center gap-4">
          <span className="text-sm">{shipping ? money(shipping.cents, currency) : "—"}</span>
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
          <button
            type="button"
            disabled={busy}
            onClick={() => (shipping ? onClear() : setOpen((v) => !v))}
            className="h-10 rounded-none border border-neutral-300 px-5 text-[10px] font-light uppercase tracking-[0.24em] transition-colors hover:border-foreground hover:bg-foreground hover:text-background disabled:opacity-40"
          >
            {shipping ? <FrenchText text={"Remove"} /> : open ? <FrenchText text={"Cancel"} /> : <FrenchText text={"Add confirmed shipping quote"} />}
          </button>
        </div>
      </div>


      {open && !shipping && (
        <div className="space-y-3 border-t border-border/60 px-4 py-4">
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={`Shipping amount (${(currency || "usd").toUpperCase()})`}
            inputMode="decimal"
            className="h-14 w-full rounded-none border border-neutral-200 bg-background px-5 text-base font-light outline-hidden transition-colors hover:border-neutral-300 focus:border-foreground"
          />
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Shipping quote reference (from your advisor)"
            className="h-14 w-full rounded-none border border-neutral-200 bg-background px-5 text-base font-light outline-hidden transition-colors hover:border-neutral-300 focus:border-foreground"
          />
          <button
            type="button"
            onClick={submit}
            className="h-12 w-full rounded-none bg-[#1A1A1A] text-[10px] font-light uppercase tracking-[0.28em] text-white"
          >
            <FrenchText text={"\n            Confirm shipping quote\n          "} /></button>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function Checkout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [rawLines, setLines] = useState<CheckoutLine[] | null>(null);
  const cartItems = useCart();
  // A mixed-currency cart (EUR chair + USD lamp) is converted into one base
  // currency with live FX before any subtotal / freight / tax / charge maths.
  // The header "Shipping destination & currency" modal locks the settlement
  // currency: pick Singapore/SGD and every figure — and the charge itself —
  // is converted into SGD before any subtotal / freight / tax maths runs.
  const settlementCurrency = useSettlementCurrency();
  const {
    lines: grossLines,
    ready: fxReady,
    fxLock,
    refreshFxLock,
  } = useCurrencyNormalizedLines(rawLines, settlementCurrency);
  // Account-level tier discount. The hook drives the first paint; the value
  // returned by the PaymentIntent is authoritative once it arrives, so the
  // displayed total always equals the amount Stripe will charge.
  const { pct: hookDiscountPct, label: discountRowLabel } = useAccountDiscount();
  const [serverDiscountPct, setServerDiscountPct] = useState<number | null>(null);
  const effectiveDiscountPct = serverDiscountPct ?? hookDiscountPct;
  // Supplier margin caps: a brand's `max_trade_discount` overrides the tier
  // rate whenever it is lower, so each line is discounted at min(tier, cap).
  const brandCaps = useBrandDiscountCaps();
  const cappedDiscountCents = useCallback(
    (lines: CheckoutLine[] | null | undefined) => {
      if (!lines?.length || effectiveDiscountPct <= 0) return 0;
      return lines.reduce((sum, line) => {
        const { pct } = effectiveDiscountForBrand(effectiveDiscountPct, line.designer, brandCaps);
        return sum + (pct > 0 ? Math.round(lineSubtotal(line) * pct) : 0);
      }, 0);
    },
    [effectiveDiscountPct, brandCaps],
  );
  // Tax returned by the PaymentIntent — authoritative over the local estimate.
  const [serverTax, setServerTax] = useState<{ cents: number; label: string | null } | null>(null);
  // Shipping stays "To be Quoted by Advisor" until the buyer confirms an
  // advisor-issued quote; only then is it added to the Stripe payload.
  const [shipping, setShipping] = useState<ConfirmedShipping | null>(null);
  // Country picked in the "Country or Region" field of the delivery address —
  // drives the estimated base freight row in the Order Summary.
  // Defaults to the globally chosen shipping destination so tax is resolved
  // even in wire mode, where no Stripe address element sets this.
  const checkoutForm = useCheckoutForm();
  const [formCountry, setFormCountry] = useState<string | null>(
    () => checkoutForm.projectCountry || getCurrentDestination()?.iso || null,
  );
  // Country stated earlier in the funnel is authoritative and sticky — the
  // shopper never specifies their project location twice.
  useEffect(() => {
    if (checkoutForm.projectCountry) setFormCountry(checkoutForm.projectCountry);
  }, [checkoutForm.projectCountry]);
  // Any country picked here (Stripe address element, wire mode) writes back.
  useEffect(() => {
    if (formCountry && formCountry !== checkoutForm.projectCountry) {
      checkoutForm.setProjectCountry(formCountry);
    }
  }, [formCountry]); // eslint-disable-line react-hooks/exhaustive-deps
  // Signed-in account — replaces blank email/name inputs with a confirmation.
  const { user, isAdmin, isSuperAdmin, isTradeUser, profile, tradeStatus } = useAuth();
  const tradeApproved = tradeStatus === "approved" || isTradeUser;
  const tradeCompany = tradeApproved ? profile?.company?.trim() || "" : "";
  const account = user?.email
    ? {
        email: user.email,
        role: isAdmin || isSuperAdmin ? "Admin" : isTradeUser ? "Trade" : "Member",
        company: tradeCompany || undefined,
      }
    : null;
  // Signed-in buyers never retype their email.
  useEffect(() => {
    if (user?.email && !checkoutForm.email) checkoutForm.setEmail(user.email);
  }, [user]);
  // Summary math: line items keep their standard catalogue prices; the tier
  // discount is applied once at cart level, exactly like the backend charge.
  const [incoterm, setIncoterm] = useIncoterm();
  const estimate = useEstimatedShipping(
    (grossLines ?? []).map((l) => ({
      title: l.title,
      category: l.category ?? null,
      shippingModifier: l.shippingModifier ?? null,
      quantity: lineQty(l),
      unitPriceCents: l.unitCents,
    })),
    formCountry,
    orderCurrency(grossLines ?? []),
    // Cap freight at 15% of the discounted goods value.
    grossLines?.length
      ? Math.max(0, orderSubtotal(grossLines) - cappedDiscountCents(grossLines))
      : 0,
    incoterm,
  );
  const [buyerType, setBuyerType] = useState<BuyerType>("private");
  const [buyerGstNumber, setBuyerGstNumber] = useState("");
  // A verified trade partner already gave us their VAT / GST registration on
  // their application — never ask a second time.
  const vatPrefilled = useRef(false);
  useEffect(() => {
    if (!user?.id || vatPrefilled.current) return;
    vatPrefilled.current = true;
    supabase
      .from("trade_accounts")
      .select("tax_vat_id, status")
      .eq("user_id", user.id)
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        const id = normaliseBuyerTaxId((data as any)?.tax_vat_id);
        if (id) {
          setBuyerGstNumber((prev) => prev || id);
          setBuyerType("business");
        }
      });
  }, [user?.id]);
  // Approved trade profiles are corporate buyers by definition.
  const businessPrefilled = useRef(false);
  useEffect(() => {
    if (tradeCompany && !businessPrefilled.current) {
      businessPrefilled.current = true;
      setBuyerType("business");
    }
  }, [tradeCompany]);
  // Live VIES / HMRC validation. Only a verified registration may trigger a
  // reverse charge or B2B zero-rating; anything else is destination VAT.
  const vatCheck = useVatVerification(buyerGstNumber, formCountry, buyerType === "business");
  const summary = useMemo<CheckoutSummary | null>(() => {
    if (!grossLines?.length) return null;
    const currency = orderCurrency(grossLines);
    const subtotalCents = orderSubtotal(grossLines);
    const discountCents = cappedDiscountCents(grossLines);
    const shippingCents = shipping?.cents ?? 0;
    // Country-based base freight is the checkout delivery amount until an
    // advisor replaces it with a confirmed quote.
    const estimatedShippingCents = shippingCents > 0 ? 0 : estimate.cents;
    // Tax follows the configurable rules (destination + currency + buyer
    // registration). One engine decides the rate, the label and the wording.
    const deliveryForTaxCents = shippingCents > 0 ? shippingCents : estimatedShippingCents;
    // Per-line customs manifest: HS6 + duty rate + origin, bound to the line
    // value so landed cost and the ship-from routing are reproducible.
    const goodsAfterDiscount = Math.max(0, subtotalCents - discountCents);
    const discountRatio = subtotalCents > 0 ? goodsAfterDiscount / subtotalCents : 1;
    const customsLines: CustomsLine[] = grossLines.map((l) => ({
      hs6Code: l.hs6Code ?? null,
      dutyRate: l.dutyRate ?? null,
      originCountry: l.pickupCountry ?? l.origin ?? null,
      lineTotalCents: Math.round(lineSubtotal(l) * discountRatio),
    }));
    const treatment = resolveTaxTreatment({
      country: formCountry,
      currency,
      buyerType,
      buyerTaxId: buyerGstNumber,
      // Reverse charge / B2B zero-rating only on an authority-verified number.
      buyerTaxIdVerified: vatCheck.verified,
      goodsCents: goodsAfterDiscount,
      shippingCents: deliveryForTaxCents,
      // The €150 gate is only exact when the order is priced in EUR; any other
      // currency falls back to the order value, which the server re-checks.
      goodsEurCents: currency.toUpperCase() === "EUR" ? goodsAfterDiscount : null,
      lines: customsLines,
    });
    // The PaymentIntent is authoritative: once the server has priced the order
    // the displayed tax and total equal the amount actually charged.
    const taxCents = serverTax !== null ? serverTax.cents : treatment.taxCents;
    // One derivation for every figure on the page.
    const totals = deriveCheckoutTotals({
      subtotalCents,
      discountCents,
      shippingCents,
      estimatedShippingCents,
      taxCents,
      clearanceFeeCents: treatment.clearanceFeeCents,
    });
    const destination = treatment.countryIso;
    return {
      currency,
      subtotalCents,
      discountCents,
      discountLabel: discountCents > 0 ? discountRowLabel : null,
      shippingCents,
      shippingLabel: shipping?.label ?? null,
      estimatedShippingCents,
      freightCapped: estimatedShippingCents > 0 && estimate.capped,
      freightNotice: estimatedShippingCents > 0 ? estimate.notice : null,
      shippingZoneLabel: estimate.zoneLabel ?? null,
      // Landed cost is shown only when the destination tax is NOT collected at
      // checkout — otherwise the buyer would see the same VAT twice.
      importDutyCents: treatment.charged ? 0 : estimate.landed.dutyCents,
      importVatCents: treatment.charged ? 0 : estimate.landed.vatCents,
      importClearanceCents: treatment.charged ? 0 : estimate.landed.clearanceCents,
      importTotalCents: treatment.charged ? 0 : estimate.landed.totalCents,
      importTaxName: treatment.charged ? null : estimate.landed.taxName,
      importNote: treatment.charged ? null : estimate.landed.note,
      incoterm,
      incotermSelectable: estimate.incotermSelectable && !treatment.charged,
      ddpHandlingCents: estimatedShippingCents > 0 ? estimate.ddpHandlingCents : 0,
      deferredImportCents: treatment.charged ? 0 : estimate.landed.deferredTotalCents,
      taxCents,
      taxLabel: serverTax?.label ?? treatment.label,
      taxRegistrationLine: treatment.registrationLine,
      taxRate: treatment.rate,
      taxableBaseCents: treatment.taxableBaseCents,
      taxApplied: treatment.charged,
      taxStatusNote: treatment.note,
      taxCountry: destination,
      taxShipping: Boolean(treatment.rule?.taxShipping),
      taxTreatment: treatment.treatment,
      taxStatement: treatment.statement,
      buyerTaxId: treatment.buyerTaxId,
      buyerTaxIdVerified: treatment.buyerTaxIdVerified,
      merchantTaxIdentifier: treatment.merchantTaxIdentifier,
      requiresDdpClearance: treatment.requiresDdpClearance,
      clearanceFeeCents: treatment.clearanceFeeCents,
      estimatedDutyCents: treatment.dutyCents,
      shipFromCountry: treatment.shipFromCountry,
      customsLines,
      deliveryCents: totals.deliveryCents,
      totalCents: totals.totalCents,
      displayTotalCents: totals.displayTotalCents,
      chargeTotalCents: totals.chargeTotalCents,
    };

  }, [grossLines, effectiveDiscountPct, discountRowLabel, shipping, estimate.cents, estimate.zoneLabel, estimate.capped, estimate.notice, estimate.ddpHandlingCents, estimate.incotermSelectable, estimate.landed, incoterm, formCountry, serverTax, buyerType, buyerGstNumber, vatCheck.verified]);

  const [stripePromise, setStripePromise] = useState<Promise<Stripe | null> | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  // Email is global checkout state: typed once on the identity step, it
  // pre-fills here and stays in sync so it reaches the purchase payload.
  const [email, setEmailLocal] = useState(checkoutForm.email);
  // If the email arrives after mount (restored session, identify step racing
  // a redirect) adopt it as long as the buyer hasn't typed anything.
  useEffect(() => {
    if (checkoutForm.email) {
      setEmailLocal((prev) => (prev ? prev : checkoutForm.email));
    }
  }, [checkoutForm.email]);
  const setEmail = useCallback(
    (next: string) => {
      setEmailLocal(next);
      checkoutForm.setEmail(next);
    },
    [checkoutForm],
  );
  // Wire mode can be pre-selected by the "Your Selection" drawer
  // ("Proceed to Wire Instructions") via a one-shot sessionStorage flag.
  const [method, setMethod] = useState<PaymentMethod>(() => {
    try {
      if (sessionStorage.getItem("ma_checkout_wire") === "1") {
        sessionStorage.removeItem("ma_checkout_wire");
        return "wire";
      }
    } catch {
      /* private mode — default to online */
    }
    return "card";
  });
  const wire = method === "wire";

  /**
   * Above a typical corporate card ceiling we lead with bank transfer and
   * offer a deposit plan, rather than letting the buyer meet a decline.
   */
  // `summary` is null until the basket and FX have hydrated, so every read
  // here must tolerate that first render — otherwise checkout throws before
  // the payment form can mount.
  const highValue = summary
    ? isHighValueOrder(summary.displayTotalCents, summary.currency)
    : false;
  const purchaseOrderEligible = summary
    ? isUkCorporatePurchaseOrderEligible({
        totalCents: summary.displayTotalCents,
        currency: summary.currency,
        destinationCountry: summary.taxCountry,
        buyerType,
        tradeApproved,
      })
    : false;
  const [depositPct, setDepositPct] = useState<DepositPct>(0);
  const routedHighValue = useRef(false);
  useEffect(() => {
    if (!highValue || routedHighValue.current) return;
    routedHighValue.current = true;
    setMethod((m) => (m === "card" ? "wire" : m));
  }, [highValue]);
  useEffect(() => {
    if (!highValue) setDepositPct(0);
  }, [highValue]);
  useEffect(() => {
    if (method === "purchase_order" && !purchaseOrderEligible) setMethod("wire");
  }, [method, purchaseOrderEligible]);

  // In wire mode there is no Stripe address element, so the global shipping
  // destination drives the tax country shown in the summary.
  const pageDestination = useShippingDestination();
  useEffect(() => {
    if (wire) setFormCountry(pageDestination.iso);
  }, [wire, pageDestination.iso]);

  const [confirmed, setConfirmed] = useState<string | null>(null);
  // Once payment (card or wire) succeeds the basket must be emptied, otherwise
  // the header bag keeps the purchased lines and re-entering /checkout would
  // rebuild — and re-charge — the same order.
  // Live transaction telemetry inputs (never allowed to affect the charge).
  const usdSgdForTelemetry = useUsdToSgdRate();
  const { tierLabel: telemetryTierLabel } = useTradeDiscount();
  const completeOrder = useCallback((reference: string) => {
    if (wire && summary && grossLines?.length) saveTransferConfirmation({
      reference, issuedAt: new Date().toISOString(), method: "wire", currency: summary.currency,
      lines: grossLines.map(l => ({ title: l.title, designer: l.designer || undefined, finishLabel: l.finishLabel || undefined, quantity: lineQty(l), unitCents: l.unitCents })),
      deliveryCents: summary.deliveryCents, taxLabel: summary.taxLabel || undefined, taxCents: summary.taxCents, totalCents: summary.totalCents,
      rails: [{ label: "International wire · SWIFT", rows: BANK_DETAILS.map(({ label, value }) => ({ label, value })) }],
    });
    clearCart();
    clearSecureBasket("order");
    setConfirmed(reference);

    // Analytics is strictly best-effort: any failure here must never block or
    // delay the confirmation route.
    try {
      if (!summary) throw new Error("Order summary unavailable for telemetry");
      const isTrade = Boolean(
        account && (isTradeUser || tradeStatus === "approved" || isAdmin || isSuperAdmin),
      );
      const accountGroup = isTrade
        ? `Trade Partner ${isAdmin || isSuperAdmin ? "Administrator" : telemetryTierLabel}`
        : "B2C Private";

      // Singapore low-value threshold: above S$400 the 9% import GST is
      // settled by the courier at the border rather than at checkout.
      let taxDeferred = false;
      if (summary.taxCountry === "SG" && !summary.taxApplied) {
        const code = summary.currency.toUpperCase();
        const usdAmount =
          code === "USD"
            ? summary.subtotalCents / 100
            : code === "SGD"
              ? summary.subtotalCents / 100 / usdSgdForTelemetry.rate
              : 0;
        taxDeferred = !checkSgdThreshold(usdAmount, usdSgdForTelemetry.rate).isLowValueGoods;
      } else if (!summary.taxApplied && summary.taxCents === 0 && summary.taxCountry) {
        taxDeferred = true;
      }

      trackOrderFinalized({
        orderReference: reference,
        currency: summary.currency,
        grossCents:
          summary.totalCents,
        accountGroup,
        destinationIso: summary.taxCountry ?? pageDestination.iso ?? null,
        destinationName: pageDestination.name ?? null,
        isTaxDeferredToBorder: taxDeferred,
        taxCents: summary.taxCents,
        freightDepositCents: summary.shippingCents || summary.estimatedShippingCents || 0,
        paymentMethod: method,
        lineCount: grossLines?.length ?? 0,
      });
    } catch {
      /* telemetry must never break order completion */
    }
  }, [
    summary,
    account,
    isTradeUser,
    tradeStatus,
    isAdmin,
    isSuperAdmin,
    telemetryTierLabel,
    usdSgdForTelemetry.rate,
    pageDestination.iso,
    pageDestination.name,
    method,
    grossLines,
    wire,
  ]);
  const [error, setError] = useState<string | null>(null);
  const [recovery, setRecovery] = useState<CheckoutRecovery | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const initialised = useRef(false);
  const intentIdRef = useRef<string>("");
  const clientSecretRef = useRef<string>("");
  const [syncing, setSyncing] = useState(false);

  // Resolve the order from router state, then the persisted secure basket
  // (session + durable localStorage mirror), then the saved cart — so Place
  // Order, Go to Checkout, a re-opened tab and a direct URL all load the same
  // contents instead of bouncing to the homepage.
  const resolveLines = useCallback((allowRedirect: boolean) => {
    const valid = (l: any): l is CheckoutLine => !!l && Number(l.unitCents) > 0;

    const fromState = (location.state as any)?.line as CheckoutLine | undefined;
    const fromStateMany = (location.state as any)?.lines as CheckoutLine[] | undefined;
    const stateLines = (fromStateMany?.filter(valid) ?? []).length
      ? fromStateMany!.filter(valid)
      : valid(fromState) ? [fromState!] : [];
    if (stateLines.length) {
      writeSecureBasket(stateLines);
      setLines(stateLines);
      return;
    }

    const stored = readSecureBasket<CheckoutLine>(valid);
    if (stored.length) {
      writeSecureBasket(stored);
      setLines(stored);
      return;
    }

    // Direct visit / new tab: rebuild the FULL cart, not just the first line.
    rehydrateCart();
    const cart = getCart();
    if (cart.length) {
      const fallback: CheckoutLine[] = cart.map((item) => ({
        title: item.title,
        designer: item.designerName,
        finishLabel: item.finishLabel,
        imageUrl: item.imageUrl,
        unitCents: item.unitPriceCents,
        currency: item.currency,
        leadTime: item.leadTime,
        productPath: item.designerSlug && item.productSlug
          ? `/designers/${item.designerSlug}/${item.productSlug}`
          : null,
        quantity: item.quantity,
        pickId: item.pickId ?? null,
        pairing: item.pairing ?? null,
        origin: item.origin ?? null,
        pickupCountry: item.pickupCountry ?? null,
      })).filter(valid);
      if (fallback.length) {
        writeSecureBasket(fallback);
        setLines(fallback);
        return;
      }
    }
    // Nothing anywhere: reflect the genuinely empty basket instead of holding
    // stale lines that were deleted in this or another tab.
    setLines([]);
    if (allowRedirect) navigate("/designers", { replace: true });
  }, [location.state, navigate]);

  useEffect(() => {
    resolveLines(true);
  }, [resolveLines]);

  // Returning from a background tab, a bfcache restore or another tab's write
  // must never surface an emptied checkout.
  useEffect(() => {
    const revive = () => resolveLines(false);
    const onVisible = () => {
      if (document.visibilityState === "visible") revive();
    };
    window.addEventListener("pageshow", revive);
    window.addEventListener("focus", revive);
    document.addEventListener("visibilitychange", onVisible);
    // Safari restores tabs and modal states without firing focus, so listen for
    // basket writes made anywhere else in the browser session and re-sync.
    const unsubscribeStorage = subscribeSecureBasketStorage(revive);
    const onCartStorage = (e: StorageEvent) => {
      if (e.key === null || (e.key && e.key.startsWith("ma_cart"))) revive();
    };
    window.addEventListener("storage", onCartStorage);
    return () => {
      window.removeEventListener("pageshow", revive);
      window.removeEventListener("focus", revive);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("storage", onCartStorage);
      unsubscribeStorage();
    };
  }, [resolveLines]);

  // Reactive cart guard: if the basket is emptied while the checkout is open
  // (e.g. the user removes the last line from the order summary), leave the
  // orphaned form and redirect back to the designer landing page.
  useEffect(() => {
    if (rawLines === null) return;
    if (cartItems.length === 0) {
      navigate("/designers", { replace: true });
    }
  }, [rawLines, cartItems.length, navigate]);



  // Creates (or re-prices) the PaymentIntent. Re-runs whenever the buyer
  // confirms or clears a shipping quote so Stripe always matches the UI total.
  const syncIntent = useCallback(
    async (nextShipping: ConfirmedShipping | null, intentMethod: "card" | "paynow" = "card") => {
      if (!grossLines?.length) return;
      const first = grossLines[0];
      setError(null);
      setRecovery(null);
      setSyncing(true);
      try {
        const piBody: Record<string, unknown> = {
          // Backward-compatible single-item fields (first line) …
          title: first.title,
          designer: first.designer || "",
          price: first.unitCents / 100,
          currency: orderCurrency(grossLines),
          selectedFinish: first.finishLabel || "",
          quantity: lineQty(first),
          // … plus the full order, which the function charges when present.
          // Gross prices — the tier rate is re-derived server-side.
          items: grossLines.map((l) => ({
            pickId: l.pickId ?? null,
            title: l.title,
            designer: l.designer || "",
            selectedFinish: l.finishLabel || "",
            pairing: l.pairing ?? null,
            price: l.unitCents / 100,
            quantity: lineQty(l),
          })),
          // Shipping is only ever sent once explicitly confirmed.
          shippingConfirmed: !!nextShipping,
          shippingCents: nextShipping?.cents ?? 0,
          shippingLabel: nextShipping?.label ?? "",
          // Country-based freight is included in the CIF total until an
          // advisor replaces it with a confirmed shipping quote.
          estimatedFreightCents: nextShipping ? 0 : estimate.cents,
          paymentIntentId: intentIdRef.current || undefined,
          paymentIntentClientSecret: intentIdRef.current ? clientSecretRef.current || undefined : undefined,
          // Destination country — drives Singapore GST server-side.
          shippingCountry: formCountry ?? "",
          incoterm: summary?.incoterm ?? incoterm,
          importDutyCents: summary?.importDutyCents ?? 0,
          importVatCents: summary?.importVatCents ?? 0,
          importClearanceCents: summary?.importClearanceCents ?? 0,
          ddpHandlingCents: summary?.ddpHandlingCents ?? 0,
          importTotalCents: summary?.importTotalCents ?? 0,
          deferredImportCents: summary?.deferredImportCents ?? 0,
          // B2B zero-rating: only applies to SG GST-registered businesses.
          buyerType,
          buyerGstNumber,
          // Only a VIES / HMRC-confirmed number may zero-rate; the server
          // re-validates before it prices the order.
          buyerTaxIdVerified: summary?.buyerTaxIdVerified ?? false,
          shipFromCountry: summary?.shipFromCountry ?? "",
          customsLines: summary?.customsLines ?? [],
          clearanceFeeCents: summary?.clearanceFeeCents ?? 0,
          // PayNow needs its own PaymentIntent: the payment method type is
          // fixed at creation and cannot be swapped on an existing intent.
          paymentMethod: intentMethod,
          // Session-locked conversion rates the shown total was priced at.
          fxLockedAt: fxLock?.lockedAt ?? "",
          fxLockedRates: fxLock?.rates ?? null,
          // Deposit plan for high-value orders (0, 0.3 or 0.5). The server
          // re-validates and charges only the deposit, invoicing the balance.
          depositPct,
        };


        const needsConfig = !stripePromise;
        const [cfgRes, piRes] = await Promise.all([
          needsConfig
            ? supabase.functions.invoke("stripe-config")
            : Promise.resolve({ data: null, error: null } as any),
          supabase.functions.invoke("create-payment-intent", { body: piBody }),
        ]);
        const cfg = (cfgRes as any)?.data;
        if (needsConfig && ((cfgRes as any)?.error || cfg?.error)) {
          throw new Error(cfg?.error || "Stripe is not configured.");
        }
        const pi = (piRes as any)?.data;
        if ((piRes as any)?.error || pi?.error) {
          const failure = await readFunctionFailure((piRes as any)?.error, pi, "Unable to start checkout.");
          setRecovery(failure.recovery);
          setError(failure.message);
          intentIdRef.current = "";
          clientSecretRef.current = "";
          setClientSecret(null);
          return;
        }

        // Guardrail: the amount Stripe will charge must equal the cart-derived
        // total. The tier rate is applied once at cart level — never per unit.
        const serverPct = Number(pi?.discountPct) || 0;
        setServerDiscountPct(serverPct);
        const serverShippingCents = Number(pi?.shippingCents) || 0;
        const serverTaxCents = Number(pi?.taxCents) || 0;
        setServerTax({
          cents: serverTaxCents,
          label: typeof pi?.taxLabel === "string" && pi.taxLabel ? pi.taxLabel : null,
        });
        const totals = buildVerifiedTotals(grossLines);
        const serverGoodsCents =
          totals.totalCents -
          (serverPct > 0 ? Math.round(totals.totalCents * serverPct) : 0);
        const serverDeliveryCents = serverShippingCents > 0 ? serverShippingCents : estimate.cents;
        const expectedCents = Math.round(
          serverGoodsCents + serverDeliveryCents + serverTaxCents,
        );
        const check = reconcileBackendAmount(
          { ...totals, totalCents: expectedCents },
          pi?.amount,
          pi?.currency,
        );
        if (check.ok === false) throw new Error(check.reason);

        intentIdRef.current = String(pi?.paymentIntentId || "");
        setShipping(
          serverShippingCents > 0
            ? { cents: serverShippingCents, label: String(pi?.shippingLabel || "") }
            : null,
        );
        if (needsConfig)
          setStripePromise(
            loadStripe(cfg.publishableKey, {
              // Stripe's advanced fraud telemetry is a marketing-category
              // third-party beacon: only enabled with explicit consent.
              advancedFraudSignals: hasConsent("marketing"),
            } as Parameters<typeof loadStripe>[1]),
          );

        clientSecretRef.current = String(pi.clientSecret || "");
        setClientSecret(pi.clientSecret);
      } catch (err: any) {
        setError(err?.message || "Unable to start checkout.");
      } finally {
        setSyncing(false);
      }
    },
    [grossLines, stripePromise, formCountry, estimate.cents, depositPct, summary, incoterm],
  );


  useEffect(() => {
    // Do not create the PaymentIntent from approximate first-render rates.
    // `fxReady` becomes true only after every required live provider request
    // has resolved (including the deliberate offline fallback path), keeping
    // Stripe's amount identical to the first payable total shown to the buyer.
    if (!fxReady || !grossLines?.length || initialised.current) return;
    initialised.current = true;
    void syncIntent(null, method === "paynow" ? "paynow" : "card");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fxReady, grossLines, syncIntent]);

  // Safe retry: runs once per explicit request, after any accepted price has
  // flowed into grossLines, so the configured pairing is re-sent unchanged.
  const handledRetry = useRef(0);
  useEffect(() => {
    if (!retryNonce || handledRetry.current === retryNonce || !grossLines?.length) return;
    handledRetry.current = retryNonce;
    void syncIntent(shipping, method === "paynow" ? "paynow" : "card");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryNonce, grossLines, syncIntent]);

  // Applies an explicitly confirmed price to the rejected line only — shared by
  // card and bank-wire checkout so pairings, finishes and quantities persist.
  const applyRecovery = useCallback((rec: CheckoutRecovery | null, chosen?: number) => {
    if (!rec || !rawLines) return false;
    const next = acceptRecoveredPrice(rawLines, rec, chosen);
    if (!next) return false;
    const idx = findRecoveryLine(rawLines, rec);
    writeSecureBasket(next);
    setLines(next);
    repriceCartLine(rec.pickId, rec.pairing ?? null, next[idx].unitCents);
    return true;
  }, [rawLines]);

  // The destination country changes the GST due, so the PaymentIntent must be
  // re-priced whenever it changes after the first sync.
  const taxCountryRef = useRef<string | null>(null);
  useEffect(() => {
    if (!initialised.current || !grossLines?.length) return;
    if (taxCountryRef.current === formCountry) return;
    taxCountryRef.current = formCountry;
    void syncIntent(shipping, method === "paynow" ? "paynow" : "card");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formCountry, grossLines]);



  // Switching between the card/wallet panes and PayNow requires a brand-new
  // PaymentIntent, so drop the old client secret and re-create it.
  const intentMethodRef = useRef<"card" | "paynow">(method === "paynow" ? "paynow" : "card");
  useEffect(() => {
    if (!initialised.current || !grossLines?.length) return;
    const next: "card" | "paynow" = method === "paynow" ? "paynow" : "card";
    if (next === intentMethodRef.current) return;
    intentMethodRef.current = next;
    intentIdRef.current = "";
    clientSecretRef.current = "";
    setClientSecret(null);
    void syncIntent(shipping, next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [method, grossLines, syncIntent]);

  // Changing the deposit plan changes the amount actually charged now, so the
  // PaymentIntent must be re-priced.
  const depositRef = useRef<DepositPct>(depositPct);
  useEffect(() => {
    if (!initialised.current || !grossLines?.length) return;
    if (depositRef.current === depositPct) return;
    depositRef.current = depositPct;
    void syncIntent(shipping, method === "paynow" ? "paynow" : "card");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depositPct, grossLines]);


  // Maison Affluency monochrome theme for Stripe Elements: sharp 0px corners,
  // pure-black focus/primary states, thin hairline borders, serif labels.
  const appearance = useMemo(
    () => ({
      theme: "flat" as const,
      variables: {
        colorPrimary: "#0A0A0A",
        colorBackground: "#FFFFFF",
        colorText: "#0A0A0A",
        colorTextSecondary: "#6B6B6B",
        colorTextPlaceholder: "#A3A3A3",
        colorDanger: "#B42318",
        colorIconCardCvc: "#6B6B6B",
        borderRadius: "0px",
        fontFamily: "'Lora', Georgia, serif",
        fontSizeBase: "15px",
        fontWeightNormal: "400",
        spacingUnit: "4px",
      },
      rules: {
        ".Input": {
          border: "1px solid #E7E5E1",
          borderRadius: "0px",
          boxShadow: "none",
          backgroundColor: "#FFFFFF",
          padding: "16px 20px",
        },
        ".Input:hover": { border: "1px solid #D6D3CD", boxShadow: "none" },
        ".Input:focus": {
          border: "1px solid #0A0A0A",
          boxShadow: "none",
          outline: "none",
        },
        ".Input--invalid": { borderColor: "#B42318", boxShadow: "none" },
        ".Label": {
          fontSize: "10px",
          fontWeight: "300",
          letterSpacing: "0.24em",
          textTransform: "uppercase",
          color: "#6B6B6B",

          marginBottom: "6px",
        },
        ".Tab": {
          border: "1px solid #E4E2DE",
          borderRadius: "0px",
          boxShadow: "none",
        },
        ".Tab:hover": { border: "1px solid #C9C6C0", boxShadow: "none" },
        ".Tab--selected": {
          border: "1px solid #0A0A0A",
          boxShadow: "none",
          backgroundColor: "#FFFFFF",
        },
        ".TabIcon--selected": { color: "#0A0A0A" },
        ".TabLabel--selected": { color: "#0A0A0A" },
        ".Block": {
          border: "1px solid #E4E2DE",
          borderRadius: "0px",
          boxShadow: "none",
        },
        ".Block:focus": { border: "1px solid #0A0A0A", boxShadow: "none" },
        ".PickerItem": { borderRadius: "0px" },
        ".MenuAction:hover": { backgroundColor: "#F5F4F2" },
        ".CheckboxInput": { borderRadius: "0px" },
        ".CheckboxInput--checked": {
          backgroundColor: "#0A0A0A",
          borderColor: "#0A0A0A",
        },
      },
    }),
    [],
  );

  // Load the site's serif into Stripe's iframe so inputs match the page type.
  const stripeFonts = useMemo(
    () => [
      {
        cssSrc:
          "https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;1,400&display=swap",
      },
    ],
    [],
  );

  if (!grossLines?.length || !summary) return null;
  const homePath = grossLines[0].productPath || "/";

  if (confirmed) {
    return (
      <main className="mx-auto flex min-h-[100dvh] max-w-lg flex-col items-center justify-center px-6 text-center">
        <Check className="h-8 w-8" />
        <h1 className="mt-6 text-2xl font-light"><FrenchText text={"Thank you"} /></h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {wire
            ? <FrenchText text={"Your wire instructions are on their way. Reference "} />
            : method === "purchase_order"
              ? <FrenchText text={"Your purchase order is awaiting corporate review. Reference "} />
            : <FrenchText text={"Your acquisition is confirmed. Reference "} />}
          <span className="text-foreground">{confirmed}</span>.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          <FrenchText text={"\n          A private advisor will contact you shortly to arrange delivery.\n        "} /></p>
        {summary.taxStatement && (
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{summary.taxStatement}</p>
        )}
        {summary.incoterm === "DDP" && (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            <FrenchText text={"\n            Delivered Duty Paid to "} />{summary.shippingZoneLabel || "your selected destination"}<FrenchText text={". The import and customs charges shown are prepaid by Maison Affluency.\n          "} /></p>
        )}
        {summary.incoterm === "DDU" && (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            <FrenchText text={"\n            Delivered Duty Unpaid to "} />{summary.shippingZoneLabel || "your selected destination"}<FrenchText text={". Estimated border charges are excluded from the order total and payable to the carrier or customs authority.\n          "} /></p>
        )}
        {summary.taxCents > 0 && summary.taxLabel && (
          <p className="mt-4 font-light text-[11px] tracking-[0.06em] text-muted-foreground">
            <FrenchText text={"\n            Includes "} />{summary.taxLabel} {money(summary.taxCents, summary.currency)}
            {summary.taxRegistrationLine ? ` · ${summary.taxRegistrationLine}` : ""}
          </p>
        )}
        {wire && <a href={`/order-confirmation?ref=${encodeURIComponent(confirmed)}&status=bank_transfer`} className="mt-8 inline-block text-[11px] uppercase tracking-[0.2em] underline underline-offset-4"><FrenchText text={"View transfer instructions &amp; order summary"} /></a>}
        <button
          onClick={() => navigate(homePath)}
          className="mt-8 h-12 w-full max-w-xs rounded-none border border-foreground text-[11px] uppercase tracking-[0.2em]"
        >
          <FrenchText text={"\n          Continue browsing\n        "} /></button>
      </main>
    );
  }

  return (
    <CheckoutTaxCountryContext.Provider value={summary.taxCountry}>
    <div className="min-h-screen bg-background text-foreground">
      <Helmet>
        <title>Secure Checkout — Maison Affluency</title>
        <meta name="description" content="Complete your Maison Affluency acquisition through our encrypted secure checkout." />
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>

      <Navigation borderless alwaysVisible />

      <MobileCheckoutSummary
        lines={grossLines}
        summary={summary}
        buyerType={buyerType}
        buyerGstNumber={buyerGstNumber}
        isLoading={!fxReady || rawLines === null}
      />

      <main className="mx-auto max-w-7xl px-4 pb-24 pt-[calc(var(--mobile-nav-height)+3.5rem)] sm:px-8 md:pt-[calc(var(--header-h)+3.5rem)] lg:px-12 lg:pt-[var(--header-h)]">
        <div className="pt-8">
          <Link
            to="/cart"
            className="-my-2 inline-flex min-h-[44px] min-w-[44px] items-center gap-2 py-2 pr-3 font-body text-[10px] uppercase tracking-[0.22em] text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3 w-3 shrink-0" />
            <FrenchText text={"\n            Back to cart\n          "} /></Link>
        </div>

        <div className="flex items-baseline justify-between gap-6 border-b border-border pb-6 pt-5">
          <h1 className="font-display font-normal text-[1.6rem] md:text-[2.25rem] tracking-[-0.01em]">
            <FrenchText text={"\n            Secure Checkout\n          "} /></h1>
          <span className="flex items-center gap-1.5 font-body text-[10px] font-light uppercase tracking-[0.24em] text-muted-foreground">
            <Lock className="h-3 w-3" /> <FrenchText text={" 256-bit Encrypted\n          "} /></span>
        </div>

        {/* Two-column split: actions left, persistent order summary right */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-12 lg:gap-16 pt-12">
        {/* Left — checkout actions */}
        <div className="min-w-0">
          {(() => {
            const optionsSlot = (
              <>
                {highValue && (
                  <HighValueRouting
                    summary={summary}
                    method={method}
                    setMethod={setMethod}
                    depositPct={depositPct}
                    setDepositPct={setDepositPct}
                    purchaseOrderEligible={purchaseOrderEligible}
                  />
                )}
                <DeliveryPaymentOptions
                  method={method}
                  setMethod={setMethod}
                  paynowAvailable={summary.currency.toLowerCase() === "sgd"}
                  purchaseOrderEligible={purchaseOrderEligible}
                />
              </>
            );
            if (method === "wire") {
              return (
                <WireForm
                  lines={grossLines}
                  summary={summary}
                  account={account}
                  email={email}
                  setEmail={setEmail}
                  onDone={completeOrder}
                  optionsSlot={optionsSlot}
                  buyerType={buyerType}
                  setBuyerType={setBuyerType}
                  buyerGstNumber={buyerGstNumber}
                  setBuyerGstNumber={setBuyerGstNumber}
                  onRecover={applyRecovery}
                  recoveryLines={rawLines}
                />
              );
            }
            if (method === "purchase_order") {
              return (
                <PurchaseOrderForm
                  lines={grossLines}
                  summary={summary}
                  account={account}
                  email={email}
                  company={tradeCompany}
                  buyerVatId={buyerGstNumber}
                  buyerName={checkoutForm.guestName || [profile?.first_name, profile?.last_name].filter(Boolean).join(" ")}
                  onDone={completeOrder}
                  optionsSlot={optionsSlot}
                />
              );
            }
            if (error) {
              return (
                <CheckoutRecoveryPanel
                  key={`${error}:${JSON.stringify(recovery)}`}
                  message={error}
                  recovery={recovery}
                  lines={rawLines}
                  busy={syncing}
                  onConfirm={(chosen) => { if (applyRecovery(recovery, chosen)) setRetryNonce((n) => n + 1); }}
                  onRetry={() => setRetryNonce((n) => n + 1)}
                  onReselect={(path) => navigate(path)}
                />
              );
            }
            if (stripePromise && clientSecret) {
              return (
                <Elements
                  key={clientSecret}
                  stripe={stripePromise}
                  options={{ clientSecret, appearance, fonts: stripeFonts }}
                >
                  <PaymentForm
                    summary={summary}
                    account={account}
                    email={email}
                    setEmail={setEmail}
                    onPaid={completeOrder}
                    onCountryChange={setFormCountry}
                    method={method}
                    optionsSlot={optionsSlot}
                    buyerType={buyerType}
                    setBuyerType={setBuyerType}
                    buyerGstNumber={buyerGstNumber}
                    setBuyerGstNumber={setBuyerGstNumber}
                  />
                </Elements>
              );
            }
            return (
              <div className="flex justify-center py-24">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            );
          })()}


        </div>

        {/* Right — persistent order summary */}
        <div className="hidden lg:block">
          <OrderSummary
            lines={grossLines}
            summary={summary}
            buyerType={buyerType}
            buyerGstNumber={buyerGstNumber}
            // Initial load only — re-syncing a PaymentIntent (payment method /
            // destination change) must never hide the totals the buyer is reading.
            isLoading={!fxReady || rawLines === null}
            fxLock={fxLock}
            onRefreshFx={refreshFxLock}
          />
        </div>
        </div>

        {/* Need Help? — support channels at the base of checkout */}
        <section className="mt-16 border border-border/70 bg-cream px-6 py-10 sm:px-8">
          <h2 className="font-display text-xl"><FrenchText text={"Need Help?"} /></h2>
          <p className="mt-3 font-body text-sm text-muted-foreground max-w-md leading-relaxed">
            A private advisor can assist with configuration, lead times, delivery planning and
            payment arrangements before you confirm your order.
          </p>
          <dl className="mt-8 grid gap-6 sm:grid-cols-3 font-body text-sm">
            <div>
              <dt className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Concierge</dt>
              <dd className="mt-2">
                <a href="mailto:concierge@maisonaffluency.com" className="hover:text-[hsl(var(--gold))] transition-colors">
                  concierge@maisonaffluency.com
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"><FrenchText text={"Trade Program"} /></dt>
              <dd className="mt-2">
                <a href="mailto:trade@maisonaffluency.com" className="hover:text-[hsl(var(--gold))] transition-colors">
                  trade@maisonaffluency.com
                </a>
              </dd>
              <dd className="mt-1">
                <Link to="/trade" className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground hover:text-foreground transition-colors">
                  <FrenchText text={"\n                  Discover the Trade Program\n                "} /></Link>
              </dd>
            </div>
            <div>
              <dt className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"><FrenchText text={"Direct Line"} /></dt>
              <dd className="mt-2 text-muted-foreground"><FrenchText text={"Chat with an Advisor on WhatsApp"} /></dd>
              <dd className="mt-1 text-muted-foreground space-y-0.5">
                <a
                  href="https://wa.me/6591393850"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block hover:text-[hsl(var(--gold))] transition-colors"
                >
                  • Singapore: +65 9139 3850
                </a>
                <a
                  href="https://wa.me/33616237460"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block hover:text-[hsl(var(--gold))] transition-colors"
                >
                  • Paris &amp; EU: +33 6 1623 7460
                </a>
              </dd>
              <dd className="mt-2">
                <a href="mailto:hello@maisonaffluency.com" className="text-muted-foreground hover:text-foreground transition-colors">
                  hello@maisonaffluency.com
                </a>
              </dd>
            </div>
          </dl>
        </section>
      </main>
    </div>
    </CheckoutTaxCountryContext.Provider>
  );
}
