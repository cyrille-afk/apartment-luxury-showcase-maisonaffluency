import { privateQuoteDiscountCents, PRIVATE_QUOTE_DISCOUNT_RATE } from "@/lib/privateQuoteDiscount";
import { usePublicLanguage } from "@/contexts/PublicLanguageValue";
import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { useProcurementStatus } from "@/hooks/useProcurementStatus";
import { quoteDocumentEditable } from "@/lib/procurementStatus";
import { reviseAdminQuote } from "@/lib/adminQuoteActions";
import { QuoteAuditTimeline } from "./QuoteAuditTimeline";
import { ProcurementStatusBadge } from "./ProcurementStatusBadge";
import { productAttribution } from "@/lib/productAttribution";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import { supabase } from "@/integrations/supabase/client";
import { displayNameForContact, resolveQuoteContact } from "@/lib/quoteContact";
import ManualFreightQuote from "@/components/trade/ManualFreightQuote";
import { packingMissing } from "@/lib/manualFreight";
import { getQuoteBankTransfer } from "@/config/quoteBankTransfer";
import { getDestinationTax } from "@/lib/destinationTax";
import { hydrateQuotePricesFromPicks } from "@/lib/hydrateQuotePricesFromPicks";
import { getFxRates, FALLBACK_RATES, getFxSource, getFxMeta, invalidateFxCache, summarizeFxSources, describeFxSource, type FxSource } from "@/lib/fxRates";
import { lockQuoteExchangeRate } from "@/lib/quoteFxLock";
import { formatFxSnapshotLine } from "@/lib/fxSnapshot";
import { FxSourceBadge } from "@/components/trade/FxSourceBadge";
import { FxAppliedRates } from "@/components/trade/FxAppliedRates";

import GuestPayLinkCard from "@/components/trade/GuestPayLinkCard";
import { useAuth } from "@/hooks/useAuth";
import { useStudio } from "@/hooks/useStudio";
import { useTradeDiscount } from "@/hooks/useTradeDiscount";
import { useBrandDiscountCaps, effectiveDiscountForBrand, MARGIN_CAP_TOOLTIP } from "@/lib/brandDiscountCap";
import { useClientSafeMode } from "@/lib/clientSafeMode";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Send, Trash2, Plus, Minus, Package, Printer, ChevronDown, CheckCircle, CreditCard, Loader2, Edit3, XCircle, FileSpreadsheet, Lock, FolderOpen, Layers, Eye, ExternalLink, Mail, History as HistoryIcon, Copy, AlertTriangle, Info, RefreshCw } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import QuoteReviewSummary from "@/components/trade/QuoteReviewSummary";
import ReviewedQuotePdfDownload from "@/components/trade/ReviewedQuotePdfDownload";
import { Link, useNavigate } from "@/lib/router-compat";
import CopyTearsheetLink from "@/components/trade/CopyTearsheetLink";
import QuoteWorkspaceInvite from "@/components/trade/QuoteWorkspaceInvite";
import QuoteWorkspaceClient from "@/components/trade/QuoteWorkspaceClient";
import type { WorkspaceClientProfile } from "@/contexts/ProjectWorkspaceContext";
import { quoteShipToFromClient } from "@/lib/quoteShipTo";
import { QuoteItemSkeleton } from "@/components/trade/skeletons";
import { ProjectPicker } from "@/components/trade/ProjectPicker";
import AlphabetProductPicker, { type PickerItem } from "@/components/trade/AlphabetProductPicker";
import { QuoteBrandingControl, QuoteBrandingHeader, useQuoteBranding } from "./QuoteBranding";
import { downloadProcurementWorkbook, autoPoNumber, type ProcurementLine } from "@/lib/procurementExcel";
import { downloadQuotePdf, previewQuotePdfUrl, type QuotePdfLine, type QuotePdfArgs } from "@/lib/quotePdf";
import { quotePdfDownloadArgs } from "@/lib/quotePdfDownload";
import { publishQuotePdf } from "@/lib/publishQuotePdf";
import { checkQuoteConsistency, summariseIssues } from "@/lib/quoteConsistency";
import { computePdfTotals } from "@/lib/quoteConsistency";
import { reconcileQuotePayment, type PaymentMismatch } from "@/lib/quotePaymentReconciliation";
import { downloadInvoicePdf, type InvoiceMode } from "@/lib/invoicePdf";
import { UkLandedCostPanel } from "@/components/trade/UkLandedCostPanel";
import { HkLandedCostPanel } from "@/components/trade/HkLandedCostPanel";
import QuoteExtrasEditor from "@/components/trade/QuoteExtrasEditor";
import QuoteChargeBreakdown from "@/components/trade/QuoteChargeBreakdown";
import PaymentSummaryDownload from "@/components/trade/PaymentSummaryDownload";
import type { PaymentSummaryInput } from "@/lib/paymentSummary";
import type { QuoteCharge } from "@/lib/quoteChargeBreakdown";
import { DEFAULT_HKD_LANDED_CBM, HKD_LANDED_KG_PER_CBM, useHkdLandedCost, type HkMode } from "@/hooks/useHkdLandedCost";
import { QuoteDisplayCurrencyToggle } from "@/components/trade/QuoteDisplayCurrencyToggle";
import { DEFAULT_GBP_LANDED_CBM, GBP_LANDED_KG_PER_CBM, useGbpLandedCost, fmtGbp, fetchFx, FX_BUFFER } from "@/hooks/useGbpLandedCost";
import { usePerLineShipping } from "@/hooks/usePerLineShipping";
import { toIsoCountry, computePerLineShipments } from "@/lib/perLineShipping";
import { inferInquiryCountry, requestedFinishSizeOptions, INQUIRY_COUNTRIES, type RequestedSizeOption } from "@/lib/inquiryQuoteDefaults";
import { parseCrateSpecs, cratesForSize, crateTotals } from "@/lib/crateSpecs";
import { prefillLineShippingFromCatalog } from "@/lib/prefillLineShipping";
import { labelForMode } from "@/lib/shippingEstimator";
import { buildProductFinishMap, resolveFinishImageIndex, resolveVariantImageIndex } from "@/lib/variantImageMap";
import { findQuoteFinishSwatches, type QuoteFinishSwatch, type QuoteFinishVariant } from "@/lib/quoteFinishSwatches";

import { PerOriginShippingRecap } from "@/components/trade/PerOriginShippingRecap";
import QuoteFreightBreakdown from "@/components/trade/QuoteFreightBreakdown";
import { buildQuoteFreightAudit, resolveQuoteFreightDestination } from "@/lib/quoteFreightBreakdown";
import { priceRugVariantFromLabel } from "@/lib/rugPricing";
import { computeWeightedDepositPct } from "@/lib/computeDepositPct";
import BillingModeCard from "@/components/trade/BillingModeCard";
import PrivateClientBillingCard from "@/components/trade/PrivateClientBillingCard";
import { resolveWoodFinishLabel } from "@/lib/resolveWoodFinishLabel";
import { splitFinishAndDimensions, formatDimensionsMultiline, formatImperialDimensions } from "@/lib/formatDimensions";
import { calculateCeilingBudget } from "@/lib/ceilingBudget";
import { PDF_LOCALE_LABELS, PDF_LOCALE_PRESETS, currencySymbol, formatPdfDate, formatPdfMoney, normalizePdfLocale, type PdfLocalePreset } from "@/lib/pdfFormatting";

// null = no override (fall back to product default); 0 = In Stock; >0 = explicit weeks
const getLeadWeeksOverride = (value: number | null): number | null =>
  value != null && value >= 0 ? value : null;

const CURRENCIES = ["SGD", "USD", "EUR", "GBP", "HKD", "CHF", "AED", "AUD", "CAD", "JPY"] as const;
type Currency = (typeof CURRENCIES)[number];

interface QuoteItemWithProduct {
  id: string;
  quote_id: string;
  product_id: string;
  image_url?: string | null;
  quantity: number;
  unit_price_cents: number | null;
  unit_price_currency: string | null;
  notes: string | null;
  po_number: string | null;
  cost_code: string | null;
  lead_time_weeks_override: number | null;
  deposit_pct_override: number | null;
  variant_label: string | null;
  room: string | null;
  // Per-line shipping (multi-origin support)
  ship_origin_country: string | null;
  ship_mode: string | null;
  ship_cbm: number | null;
  ship_weight_kg: number | null;
  /** Crating / packing charge carried over from the product's crate specs. */
  crating_cents?: number | null;
  crating_currency?: string | null;
  trade_products: {
    product_name: string;
    brand_name: string;
    designer_name?: string | null;
    house_name?: string | null;
    trade_price_cents: number | null;
    rrp_price_cents?: number | null;
    price_per_sqm_cents?: number | null;
    price_unit?: string | null;
    currency: string;
    image_url: string | null;
    dimensions: string | null;
    materials: string | null;
    lead_time: string | null;
    sku: string | null;
    origin: string | null;
    source_pick_id?: string | null;
    size_variants?: Array<{ label?: string | null; base?: string | null; top?: string | null; price_cents?: number | null }> | null;
  } | null;
  /** Enriched at load time from designer_curator_picks (limited-edition / edition note). */
  edition?: string | null;
  /** Resolved from the saved variant label so stale swatch IDs do not override the chosen finish. */
  variant_swatches?: { name: string; image_url: string; fabric_id?: string | null }[];
}

interface QuoteDetailProps {
  quoteId: string;
  quoteStatus: string;
  quoteCreatedAt: string;
  quoteNotes: string | null;
  onBack: () => void;
  onStatusChange: () => void;
}

const formatPriceRaw = (cents: number | null, currency: string = "SGD") => {
  if (!cents) return null;
  return new Intl.NumberFormat("en-SG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
};

const catalogSourcePriceCents = (item: QuoteItemWithProduct) => {
  const product = item.trade_products;
  if (!product) return null;
  if (product.price_unit === "per_sqm" && product.price_per_sqm_cents) {
    return priceRugVariantFromLabel(item.variant_label || product.dimensions, product.price_per_sqm_cents);
  }
  return product.trade_price_cents;
};

const DIMENSION_TEXT_RE = /\b(?:cm|mm|in|inches?|\")\b/i;
const DIMENSION_SHAPE_RE = /[×xX]\s*\d|Ø\s*\d/i;
const DIMENSION_STOP_WORDS = new Set([
  "cat",
  "category",
  "fabric",
  "leather",
  "finish",
  "finishes",
  "wood",
  "stone",
  "marble",
  "base",
  "top",
  "com",
]);

const looksLikeDimensionText = (value: string | null | undefined) => {
  const text = String(value || "").trim();
  return DIMENSION_TEXT_RE.test(text) || DIMENSION_SHAPE_RE.test(text);
};

const extractVariantDimensions = (variant: { label?: string | null; base?: string | null; top?: string | null } | null | undefined) => {
  for (const field of [variant?.label, variant?.base, variant?.top]) {
    const value = String(field || "").trim();
    if (!value) continue;
    const { dims } = splitFinishAndDimensions(value);
    let dimension = (dims || "").trim();
    if (!dimension && looksLikeDimensionText(value)) dimension = value;
    dimension = dimension
      .replace(/^[^\d×xXØ]*?[-–—:]\s+(?=.*(?:cm|mm|in|\"|×|x|Ø))/i, "")
      .trim();
    if (dimension) return dimension;
  }
  return "";
};

const meaningfulTerms = (value: string | null | undefined) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .map((term) => term.trim())
    .filter((term) => term.length >= 3 && !/^\d+$/.test(term) && !DIMENSION_STOP_WORDS.has(term));

const labelMatchesVariant = (label: string, haystack: string) => {
  const terms = meaningfulTerms(label);
  if (terms.length === 0) return false;
  return terms.some((term) => haystack.includes(term));
};

const resolveSelectedVariantDimensions = (
  item: QuoteItemWithProduct,
  variants: Array<{ label?: string | null; base?: string | null; top?: string | null; price_cents?: number | null }> | null | undefined,
) => {
  if (!Array.isArray(variants) || variants.length === 0) return null;

  const selectedLabels = [
    ...String(item.variant_label || "")
      .split(/\s*[·•/]\s*/)
      .map((part) => part.trim())
      .filter((part) => part && !looksLikeDimensionText(part)),
    ...(((item as any).variant_swatches || []) as Array<{ name?: string | null }>)
      .map((swatch) => swatch?.name)
      .filter(Boolean) as string[],
    (item as any).wood_fabric?.name,
    (item as any).fabric?.name,
  ]
    .filter(Boolean)
    .map((label) => String(label).trim())
    .filter((label, index, arr) => arr.findIndex((other) => other.toLowerCase() === label.toLowerCase()) === index);

  const variantsWithDims = variants
    .map((variant) => ({
      variant,
      dims: extractVariantDimensions(variant),
      haystack: meaningfulTerms([variant.base, variant.top, variant.label].filter(Boolean).join(" ")).join(" "),
    }))
    .filter((row) => row.dims);

  if (variantsWithDims.length === 0) return null;

  const selectedWithTerms = selectedLabels.filter((label) => meaningfulTerms(label).length > 0);
  let matches = selectedWithTerms.length > 0
    ? variantsWithDims.filter((row) => selectedWithTerms.every((label) => labelMatchesVariant(label, row.haystack)))
    : [];

  if (matches.length === 0 && item.variant_label) {
    const raw = item.variant_label.toLowerCase();
    matches = variantsWithDims.filter((row) => raw.includes(row.dims.toLowerCase()) || row.haystack.includes(raw));
  }

  if (matches.length === 0) return null;

  const targetPrice = item.unit_price_cents ?? item.trade_products?.trade_price_cents ?? null;
  if (targetPrice != null) {
    const priceMatches = matches.filter((row) => typeof row.variant.price_cents === "number" && row.variant.price_cents === targetPrice);
    if (priceMatches.length === 1) return priceMatches[0].dims;
    if (priceMatches.length > 1) matches = priceMatches;
  }

  const uniqueDims = Array.from(new Set(matches.map((row) => row.dims)));
  // Several sizes fit the selection and nothing singles one out: show the
  // catalogue's full size list rather than presenting the first as chosen.
  if (uniqueDims.length > 1) return null;
  return uniqueDims[0] || null;
};

const itemPriceCurrency = (item: QuoteItemWithProduct, quoteCurrency: string) => (
  item.unit_price_cents != null
    ? (item.unit_price_currency || quoteCurrency)
    : (item.trade_products?.currency || quoteCurrency)
);

const resolveQuoteLineImageFromPick = (item: QuoteItemWithProduct, pick: any): string | null => {
  if (item.image_url) return item.image_url;
  const variantLabel = (item.variant_label || "").trim();
  if (!variantLabel) return null;

  const gallery = Array.isArray(pick?.gallery_images) ? pick.gallery_images.filter(Boolean) : [];
  const heroList = gallery.length > 0
    ? gallery
    : [pick?.image_url, item.trade_products?.image_url].filter(Boolean);
  if (!heroList.length) return null;

  const finishMap = buildProductFinishMap(pick?.variant_image_map);
  const variants = Array.isArray(pick?.size_variants) ? pick.size_variants : [];
  const isDualAxis = variants.some((v: any) => String(v?.base || "").trim() && String(v?.top || "").trim());
  const parts = variantLabel.split(/\s*(?:·|\/)\s*/).map((p) => p.trim()).filter(Boolean);

  if (finishMap) {
    let idx = resolveFinishImageIndex(finishMap, variantLabel, heroList.length);
    if (idx === undefined && parts.length >= 2) {
      idx = resolveVariantImageIndex(finishMap, {
        base: parts[0],
        top: parts[1],
        size: parts.slice(2).join(" · ") || null,
        label: variantLabel,
        variants,
        imageCount: heroList.length,
        requireCompletePair: isDualAxis,
      });
    }
    if (idx === undefined) {
      for (const part of parts) {
        idx = resolveFinishImageIndex(finishMap, part, heroList.length);
        if (idx !== undefined) break;
      }
    }
    if (idx !== undefined) return heroList[idx];
  }

  // Legacy fallback for rows where `variant_image_map` is empty: infer the
  // finish image from descriptive gallery filenames (e.g. walnut / travertino
  // silver / rosso). This keeps old Alinea quote rows from falling back to the
  // primary product photo when the selected finish photo is clearly present.
  const labels = [
    (item as any).wood_fabric?.name,
    (item as any).fabric?.name,
    ...parts,
    variantLabel,
  ].filter(Boolean).map((s) => String(s));
  const toTerms = (label: string) => label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((term) => term.length >= 4 && !["finish", "fabric", "marble", "wood", "ashwood"].includes(term));

  let best: { url: string; score: number } | null = null;
  heroList.forEach((url: string, index: number) => {
    const haystack = decodeURIComponent(url).toLowerCase().replace(/[^a-z0-9]+/g, " ");
    let score = 0;
    labels.forEach((label) => {
      const terms = toTerms(label);
      const hits = terms.filter((term) => haystack.includes(term)).length;
      if (hits > 0) score = Math.max(score, hits * 10 + terms.join(" ").length);
    });
    if (score > 0 && (!best || score > best.score || (score === best.score && index < heroList.indexOf(best.url)))) {
      best = { url, score };
    }
  });

  return (best as { url: string; score: number } | null)?.url ?? null;
};

const QuotePdfPreviewPages = ({ blobUrl }: { blobUrl: string | null }) => {
  const frenchCopy = useFrenchCopy();
  const hostRef = useRef<HTMLDivElement>(null);
  const renderTokenRef = useRef(0);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState(false);

  useEffect(() => {
    if (!blobUrl) {
      if (hostRef.current) hostRef.current.innerHTML = "";
      setRendering(false);
      setRenderError(false);
      return;
    }

    let cancelled = false;
    const token = renderTokenRef.current + 1;
    renderTokenRef.current = token;

    const renderPages = async () => {
      const host = hostRef.current;
      if (!host) return;
      host.innerHTML = "";
      setRendering(true);
      setRenderError(false);

      try {
        const pdfjsLib = await import("pdfjs-dist");
        try {
          const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
          pdfjsLib.GlobalWorkerOptions.workerSrc = worker.default;
        } catch {
          pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
        }

        const pdf = await pdfjsLib.getDocument({ url: blobUrl }).promise;
        if (cancelled || renderTokenRef.current !== token) return;

        for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
          const page = await pdf.getPage(pageNo);
          if (cancelled || renderTokenRef.current !== token) return;

          const baseViewport = page.getViewport({ scale: 1 });
          const availableWidth = Math.min(980, Math.max(320, host.clientWidth - 48));
          const scale = Math.max(1, Math.min(2.1, availableWidth / baseViewport.width));
          const viewport = page.getViewport({ scale });

          const wrapper = document.createElement("section");
          wrapper.className = "flex flex-col items-center gap-2";

          const label = document.createElement("div");
          label.className = "font-body text-[10px] uppercase tracking-[0.16em] text-muted-foreground";
          label.textContent = `Page ${pageNo} / ${pdf.numPages}`;

          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          canvas.className = "block max-w-full h-auto bg-background shadow-[0_14px_42px_rgba(0,0,0,0.18)]";

          wrapper.appendChild(label);
          wrapper.appendChild(canvas);
          host.appendChild(wrapper);

          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Canvas context unavailable");
          await page.render({ canvasContext: ctx, viewport }).promise;
        }
      } catch (error) {
        console.error("[QuotePdfPreviewPages] render failed", error);
        if (!cancelled) setRenderError(true);
      } finally {
        if (!cancelled) setRendering(false);
      }
    };

    void renderPages();
    return () => {
      cancelled = true;
    };
  }, [blobUrl]);

  return (
    <div className="relative flex-1 overflow-y-auto bg-muted/20">
      {(!blobUrl || rendering) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
          <DotCircleLoader size="sm" />
          <p className="font-body text-xs">{blobUrl ? frenchCopy("Rendering pages…") : frenchCopy("Generating PDF…")}</p>
        </div>
      )}
      {renderError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center font-body text-xs text-muted-foreground">
          <FrenchText text={"Preview could not render here. Use Download to open the PDF."} /></div>
      )}
      <div ref={hostRef} className="flex flex-col items-center gap-8 px-4 py-8" />
    </div>
  );
};

const QuoteDetail = ({ quoteId, quoteStatus: initialQuoteStatus, quoteCreatedAt, quoteNotes, onBack, onStatusChange }: QuoteDetailProps) => {
  const frenchTemplate = useFrenchTemplate();
  const { language } = usePublicLanguage();
  const frenchCopy = useFrenchCopy();
  const procurement = useProcurementStatus(quoteId);
  const quoteStatus = procurement.data?.status ?? initialQuoteStatus;
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const { currentStudio } = useStudio();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { discountPct: tradeDiscountPct, discountLabel: tradeDiscountLabel, tierLabel, tier: currentTier, config: tierConfig } = useTradeDiscount();
  const { clientSafe } = useClientSafeMode();
  const brandCaps = useBrandDiscountCaps();
  const [items, setItems] = useState<QuoteItemWithProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState(quoteNotes || "");
  const [adminNotes, setAdminNotes] = useState("");
  const [currency, setCurrency] = useState<Currency>("SGD");
  const bankTransfer = getQuoteBankTransfer(currency);
  const [quotePdfLocale, setQuotePdfLocale] = useState<PdfLocalePreset | null>(null);
  const [clientCompany, setClientCompany] = useState("");
  const [clientName, setClientName] = useState("");
  const [shipToNameEditing, setShipToNameEditing] = useState(false);
  const shipToNameBeforeEdit = useRef("");
  const [clientId, setClientId] = useState<string | null>(null);
  const [clientApproval, setClientApproval] = useState<{ approved: boolean; email: string | null; status: string | null }>({ approved: false, email: null, status: null });
  const [emailLog, setEmailLog] = useState<Array<{ id: string; recipient_email: string; sent_by_email: string | null; created_at: string; note: string | null }>>([]);
  const [emailLogOpen, setEmailLogOpen] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailPreviewOpen, setEmailPreviewOpen] = useState(false);
  const [emailPreviewUrl, setEmailPreviewUrl] = useState<string | null>(null);
  const [emailPreviewLoading, setEmailPreviewLoading] = useState(false);
  const [quoteReviewOpen, setQuoteReviewOpen] = useState(false);
  const [quoteReviewArgs, setQuoteReviewArgs] = useState<QuotePdfArgs | null>(null);
  const [reviewLineDiscounts, setReviewLineDiscounts] = useState<number[]>([]);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [submittingQuote, setSubmittingQuote] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [fxRates, setFxRates] = useState<Record<string, number>>({});
  const [fxSource, setFxSource] = useState<FxSource>("identity");
  const [fxPairs, setFxPairs] = useState<Array<{ src: string; tgt: string; rate: number; source: FxSource; fetchedAt: number; cacheTtlMs: number }>>([]);
  const [fxAppliedAt, setFxAppliedAt] = useState<Date | null>(null);
  const [fxRefreshTick, setFxRefreshTick] = useState(0);
  const [fxRefreshing, setFxRefreshing] = useState(false);

  const [tradeDiscount, setTradeDiscount] = useState(true);
  // MSRP-only quotes must never apply the trade discount — the whole point of
  // that billing mode is "full retail, no trade markdown". We derive this once
  // and gate the toggle + every downstream calc off it below.

  // GST defaults to ON only for SGD quotes; other currencies (EUR/USD/GBP) default OFF.
  // The user can still toggle it on manually if needed.
  const [gstEnabled, setGstEnabled] = useState(false);
  const [gstUserTouched, setGstUserTouched] = useState(false);
  /** Display the totals block in the quote currency or in GBP DDP landed cost. */
  const [displayCcy, setDisplayCcy] = useState<"quote" | "gbp">("quote");
  const [gstRate, setGstRate] = useState(9);
  const [taxLabel, setTaxLabel] = useState("GST");
  const [editingGstRate, setEditingGstRate] = useState(false);
  const [payingStripe, setPayingStripe] = useState(false);
  const [freightRevision, setFreightRevision] = useState(0);
  /** Admin's explicit choice to send while freight is unknown; the PDF then says so. */
  const [freightDeferred, setFreightDeferred] = useState(false);
  /** Quote drafted from a public request (Inquiries inbox). */
  const [fromInquiry, setFromInquiry] = useState(false);
  /** Set when the delivery country was read from the request, not an address. */
  const [inferredCountrySource, setInferredCountrySource] = useState<string | null>(null);
  const [sizeSaving, setSizeSaving] = useState<string | null>(null);
  useEffect(() => { setFreightDeferred(false); }, [quoteId]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const isQuoteAdmin = isAdmin || isSuperAdmin;
  const [previewTradeHeader, setPreviewTradeHeader] = useState(false);
  const quoteBranding = useQuoteBranding(quoteId, projectId, user?.id, currentStudio, !isQuoteAdmin || previewTradeHeader);
  const [projectName, setProjectName] = useState<string | null>(null);
  const [ceilingMode, setCeilingMode] = useState<"inherit" | "itemized" | "target_ceiling">("inherit");
  const [quoteCeilingCents, setQuoteCeilingCents] = useState<number | null>(null);
  const [quoteMarkupPct, setQuoteMarkupPct] = useState<number | null>(null);
  const [quoteCeilingDiscountPct, setQuoteCeilingDiscountPct] = useState<number | null>(null);
  const [quoteCeilingTierLabel, setQuoteCeilingTierLabel] = useState<string | null>(null);
  const [projectCeilingDefaults, setProjectCeilingDefaults] = useState<{
    enabled: boolean;
    targetCents: number | null;
    markupPct: number | null;
    discountPct: number | null;
    tierLabel: string | null;
  } | null>(null);
  // Ship-to / Incoterm (separate from Bill-to/Client)
  const INCOTERMS = ["EXW", "FCA", "FOB", "CIF", "CIP", "DAP", "DDP", "DPU"] as const;
  type Incoterm = (typeof INCOTERMS)[number];
  const [shipToSameAsBill, setShipToSameAsBill] = useState(true);
  const [workspaceClientProfile, setWorkspaceClientProfile] = useState<WorkspaceClientProfile | null>(null);
  const [useClientShippingAddress, setUseClientShippingAddress] = useState(false);
  const [shippingAddressSaving, setShippingAddressSaving] = useState(false);
  const [incoterm, setIncoterm] = useState<Incoterm | "">("");
  const [shipTo, setShipTo] = useState({
    name: "", attention: "", address1: "", address2: "",
    city: "", state: "", postal_code: "", country: "",
    phone: "", email: "", notes: "",
  });
  const [shipToOpen, setShipToOpen] = useState(false);
  // Add-product picker state
  const [productOptions, setProductOptions] = useState<PickerItem[]>([]);
  const [pendingProductId, setPendingProductId] = useState<string>("");
  const [addingProduct, setAddingProduct] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // Variant meta by product id — populated alongside productOptions so the
  // picker can prompt for size/finish selection before insert. Without this
  // step, adding e.g. Excess Chandelier silently defaults to the first row
  // of the variant matrix (10 Lights / cheapest price).
  const [variantsByProduct, setVariantsByProduct] = useState<
    Record<string, { variants: QuoteFinishVariant[]; currency: string | null; pickId: string | null }>
  >({});
  const [pendingVariantIdx, setPendingVariantIdx] = useState<number | null>(null);
  const [pendingSwatchLib, setPendingSwatchLib] = useState<QuoteFinishSwatch[]>([]);
  const [pendingSwatchLoading, setPendingSwatchLoading] = useState(false);

  const [issueDate, setIssueDate] = useState<string | null>(null);
  const [landedCostSettings, setLandedCostSettings] = useState<{ cbm: number; kg: number; mode: "road" | "courier" }>(() => ({
    cbm: DEFAULT_GBP_LANDED_CBM,
    kg: Math.round(DEFAULT_GBP_LANDED_CBM * GBP_LANDED_KG_PER_CBM.road),
    mode: "road",
  }));
  const [hkLandedSettings, setHkLandedSettings] = useState<{ cbm: number; kg: number; mode: HkMode }>(() => ({
    cbm: DEFAULT_HKD_LANDED_CBM,
    kg: Math.round(DEFAULT_HKD_LANDED_CBM * HKD_LANDED_KG_PER_CBM.sea_lcl),
    mode: "sea_lcl",
  }));

  // Insurance bundling
  type InsuranceTier = "standard" | "premium" | "all_risk";
  const INSURANCE_TIERS: { value: InsuranceTier; label: string; rateBps: number; description: string }[] = [
    { value: "standard", label: "Standard Transit", rateBps: 50, description: "Loss & damage in transit. Door-to-door coverage." },
    { value: "premium", label: "Premium Transit", rateBps: 100, description: "Adds handling, storage in-transit, partial loss." },
    { value: "all_risk", label: "All-Risk Fine Art", rateBps: 180, description: "Comprehensive incl. installation, storage 30 days, named perils." },
  ];
  const [insuranceEnabled, setInsuranceEnabled] = useState(false);
  const [insuranceTier, setInsuranceTier] = useState<InsuranceTier>("standard");
  const [insuranceRateBps, setInsuranceRateBps] = useState<number>(50);
  /** Sum of all rows in `trade_quote_extras` for this quote, in quote currency (cents). */
  const [extrasTotalCents, setExtrasTotalCents] = useState<number>(0);
  const [extraCharges, setExtraCharges] = useState<QuoteCharge[]>([]);
  const [chargesVerification, setChargesVerification] = useState<"loading" | "ready" | "error">("loading");
  const [insuranceNotes, setInsuranceNotes] = useState("");
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const [respondedAt, setRespondedAt] = useState<string | null>(null);
  const [confirmedAtTs, setConfirmedAtTs] = useState<string | null>(null);
  const [paymentDeadline, setPaymentDeadline] = useState<{ quoteId: string; dueAt: string | null } | null>(null);
  const [reviseOpen, setReviseOpen] = useState(false);
  const [reviseReason, setReviseReason] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  // Dual-billing meta (loaded async — drives the invoice/proforma button).
  const [billingMeta, setBillingMeta] = useState<{
    billing_mode: "agent_commission" | "net_buy" | "msrp_only";
    net_discount_pct: number | null;
    commission_pct: number | null;
    end_client_billing: Record<string, string> | null;
    resale_certificate_id: string | null;
    studio_id: string | null;
  } | null>(null);
  const [invoiceBusy, setInvoiceBusy] = useState(false);

  // MSRP-only billing mode forbids the trade discount entirely. Whenever the
  // quote lands (or is switched) into that mode, force the toggle off so the
  // subtotal, extras, landed-cost panels and PDF totals all show full retail.
  const isMsrpOnly = billingMeta?.billing_mode === "msrp_only";
  const [isPrivateQuote, setIsPrivateQuote] = useState(false);
  const [privateDiscountEnabled, setPrivateDiscountEnabled] = useState(false);
  const [privateDiscountSaving, setPrivateDiscountSaving] = useState(false);
  const privateDiscountApplies = isPrivateQuote && privateDiscountEnabled;
  const tradeDiscountApplies = !clientSafe && !isMsrpOnly && !isPrivateQuote && tradeDiscount;
  const discountApplies = privateDiscountApplies || tradeDiscountApplies;
  const appliedDiscountPct = privateDiscountApplies ? PRIVATE_QUOTE_DISCOUNT_RATE : tradeDiscountPct;
  useEffect(() => {
    if (isMsrpOnly && tradeDiscount) setTradeDiscount(false);
  }, [isMsrpOnly, tradeDiscount]);

  // Safety net: inline quote fields (ship-to, prices, quantities, notes, crate
  // costs) commit their value when the field loses focus. If the user closes
  // the quote, switches tab or reloads while a field is still focused, that
  // blur never fires and the edit is silently lost. Force a blur on unmount
  // and whenever the page is being hidden so every pending edit is written.
  useEffect(() => {
    const flushActiveField = () => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return;
      const tag = el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable) {
        el.blur();
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushActiveField();
    };
    window.addEventListener("pagehide", flushActiveField);
    window.addEventListener("beforeunload", flushActiveField);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      flushActiveField();
      window.removeEventListener("pagehide", flushActiveField);
      window.removeEventListener("beforeunload", flushActiveField);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);



  const quoteNumber = `QU-${quoteId.slice(0, 6).toUpperCase()}`;
  const isDraft = quoteStatus === "draft";
  const isPriced = quoteStatus === "priced";
  const isCancelled = quoteStatus === "cancelled";
  const isConfirmed = quoteStatus === "confirmed" || quoteStatus === "deposit_paid" || quoteStatus === "paid";
  const isDepositPaid = quoteStatus === "deposit_paid";
  const isFullyPaid = quoteStatus === "paid";
  const isArchive = procurement.state === "PROCUREMENT_REVIEW";
  const isReadOnly = !procurement.data || !quoteDocumentEditable(procurement.data.procurement_issued_at, quoteStatus, isSuperAdmin);
  const canEditLines = !isReadOnly;

  const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
    draft:        { label: "Draft",        cls: "bg-muted text-muted-foreground" },
    submitted:    { label: "Submitted",    cls: "bg-primary/10 text-primary" },
    reviewed:     { label: "Reviewed",     cls: "bg-emerald-500/10 text-emerald-600" },
    priced:       { label: "Priced",       cls: "bg-amber-500/10 text-amber-600" },
    confirmed:    { label: "Confirmed",    cls: "bg-blue-500/10 text-blue-600" },
    deposit_paid: { label: "Deposit Paid", cls: "bg-emerald-500/10 text-emerald-600" },
    paid:         { label: "Fully Paid",   cls: "bg-emerald-600 text-white" },
    cancelled:    { label: "Cancelled",    cls: "bg-destructive/10 text-destructive" },
  };
  const StatusBadge = ({ className = "" }: { className?: string }) => {
    const s = STATUS_BADGE[quoteStatus] ?? { label: quoteStatus, cls: "bg-muted text-muted-foreground" };
    return (
      <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-body uppercase tracking-wider ${s.cls} ${className}`}>
        {s.label}
      </span>
    );
  };

  // Issue date defaults to the creation day read in Singapore desk time, so a
  // quote raised late in the evening SGT doesn't show the previous UTC day.
  const sgtDay = (iso: string) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Singapore", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
  const createdDate = new Date(`${issueDate ?? sgtDay(quoteCreatedAt)}T00:00:00`);
  const expiryDate = new Date(createdDate);
  expiryDate.setMonth(expiryDate.getMonth() + 1);


  const effectivePdfLocale = quotePdfLocale ?? normalizePdfLocale(currentStudio?.pdf_locale);
  const formatDate = (d: Date) => formatPdfDate(d, effectivePdfLocale);

  /** Convert cents from `fromCurrency` to `toCurrency` using live rates */
  const convertCents = (cents: number | null, fromCurrency: string, toCurrency: string): number | null => {
    if (!cents) return null;
    if (fromCurrency === toCurrency) return cents;
    const key = `${fromCurrency}_${toCurrency}`;
    // Prefer live rates, fall back to the hardcoded table so a network
    // outage never causes prices to render in the wrong currency.
    const rate = fxRates[key] ?? FALLBACK_RATES[key];
    if (!rate) return cents;
    return Math.round(cents * rate);
  };

  // Fetch exchange rates via the resilient helper (frankfurter → open.er-api
  // → hardcoded fallback). Re-runs whenever the quote's currency or the set
  // of source currencies changes, so switching the header currency actually
  // reprices every line.
  useEffect(() => {
    const fetchRates = async () => {
      setFxRefreshing(true);
      // The FX target follows the display toggle: when the user flips to
      // GBP DDP the badge must reflect the GBP rate source, not the quote
      // currency's source.
      const targetCcy = displayCcy === "gbp" ? "GBP" : currency;
      const sourceCurrencies = new Set<string>();
      items.forEach((item) => {
        const sourceCurrency = item.unit_price_cents != null
          ? (item.unit_price_currency || currency)
          : item.trade_products?.currency;
        if (sourceCurrency && sourceCurrency !== targetCcy) {
          sourceCurrencies.add(sourceCurrency);
        }
      });
      // Always include quote→target so the badge reflects the display
      // conversion itself even when every line is already in `currency`.
      if (displayCcy === "gbp" && currency !== "GBP") sourceCurrencies.add(currency);
      if (sourceCurrencies.size === 0) { setFxRates({}); setFxSource("identity"); setFxPairs([]); setFxAppliedAt(null); setFxRefreshing(false); return; }
      const pairs = Array.from(sourceCurrencies).map((src) => ({ src, tgt: targetCcy }));
      const rates = await getFxRates(pairs);
      setFxRates(rates);
      setFxSource(summarizeFxSources(pairs.map((p) => getFxSource(p.src, p.tgt))));
      setFxPairs(
        pairs.map((p) => {
          const meta = getFxMeta(p.src, p.tgt);
          return {
            src: p.src,
            tgt: p.tgt,
            rate: rates[`${p.src}_${p.tgt}`] ?? 1,
            source: getFxSource(p.src, p.tgt),
            fetchedAt: meta?.fetchedAt ?? Date.now(),
            cacheTtlMs: meta?.cacheTtlMs ?? 10 * 60 * 1000,
          };
        }),
      );
      setFxAppliedAt(new Date());
      setFxRefreshing(false);
    };
    if (items.length > 0) fetchRates();
    else setFxRefreshing(false);
  }, [items, currency, displayCcy, fxRefreshTick]);

  /** Manual "Refresh FX rate": dump the 10-min cache and re-run the rate
   *  fetch, which reprices every converted line, shipping and the totals. */
  const refreshFxRates = () => {
    if (fxRefreshing) return;
    invalidateFxCache();
    setFxRefreshTick((t) => t + 1);
  };


  // Fetch items, currency, and profile
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [itemsRes, quoteRes, profileRes] = await Promise.all([
        supabase
          .from("trade_quote_items")
          .select("*, trade_products(product_name, brand_name, trade_price_cents, rrp_price_cents, price_per_sqm_cents, price_unit, currency, image_url, dimensions, materials, lead_time, sku, origin, stock_status_override, lead_weeks_min_override, lead_weeks_max_override, source_pick_id, size_variants), fabric:fabrics!fabric_id(name, tier, price_per_lm_cents, currency, image_url), wood_fabric:fabrics!wood_fabric_id(name, image_url)")
          .eq("quote_id", quoteId)
          .order("created_at", { ascending: true }),
        supabase.from("trade_quotes").select("felix_snapshot, currency, exchange_rate_at_creation, exchange_rate_base_currency, exchange_rate_locked_at, client_name, client_id, admin_notes, project_id, insurance_enabled, insurance_tier, insurance_rate_bps, insurance_notes, issue_date, submitted_at, responded_at, confirmed_at, landed_cost_cbm, landed_cost_kg, landed_cost_mode, ship_to_same_as_bill, incoterm, ship_to_name, ship_to_attention, ship_to_address1, ship_to_address2, ship_to_city, ship_to_state, ship_to_postal_code, ship_to_country, ship_to_phone, ship_to_email, ship_to_notes, ceiling_ledger_mode, target_ceiling_cents, client_markup_pct, ceiling_trade_discount_pct, ceiling_tier_label, pdf_locale, quote_kind, private_discount_enabled, status, source_inquiry_id, source_inquiry:inquiries!trade_quotes_source_inquiry_id_fkey(name, email, phone, message)").eq("id", quoteId).single(),
        user ? supabase.from("profiles").select("company, first_name, last_name").eq("id", user.id).single() : null,
      ]);
      let loadedItems = (itemsRes.data as QuoteItemWithProduct[]) || [];
      // Fallback: prefer freshest price from designer_curator_picks when the
      // mirror row is missing/stale (source of truth is the pick).
      loadedItems = await hydrateQuotePricesFromPicks(loadedItems, "trade_products");

      // NOTE: We intentionally do NOT fuzzy-match prices from other catalog rows.
      // Per project rule, products with NULL trade_price_cents must show
      // "Price upon Request" / TBD — fuzzy fallback caused wildly incorrect
      // prices (e.g. every "...Chandelier" inheriting an unrelated €47k price).

      try {
        const sourcePickIds = Array.from(
          new Set(
            loadedItems
              .map((i) => i.trade_products?.source_pick_id)
              .filter(Boolean) as string[]
          )
        );
        if (sourcePickIds.length > 0) {
          const { data: swRows } = await (supabase as any)
            .from("product_fabric_swatches_public")
            .select("pick_id, fabric_id, name, image_url, category, supplier, sort_order, is_active")
            .in("pick_id", sourcePickIds)
            .order("sort_order", { ascending: true });
          const byPick = new Map<string, { fabric_id?: string | null; name: string; image_url: string; category?: string | null; supplier?: string | null; sort_order?: number | null }[]>();
          for (const row of (swRows || []) as any[]) {
            if (!row || row.is_active === false || !row.pick_id || !row.name || !row.image_url) continue;
            const list = byPick.get(row.pick_id) || [];
            list.push({
              fabric_id: row.fabric_id ?? null,
              name: String(row.name),
              image_url: String(row.image_url),
              category: row.category ?? null,
              supplier: row.supplier ?? null,
              sort_order: row.sort_order ?? null,
            });
            byPick.set(row.pick_id, list);
          }
          loadedItems = loadedItems.map((item) => {
            const pickId = item.trade_products?.source_pick_id;
            const pickSwatches = pickId ? byPick.get(pickId) || [] : [];

            // Prefer explicitly-saved selections on the quote item over any
            // variant-label matching. Users pick specific finishes (e.g. "Light
            // Bronze Medal 0922") that share a generic axis token ("Bronze")
            // with sibling swatches — label matching would drag those siblings
            // in as false positives.
            // Track duplicates by fabric_id, image_url, AND normalized name
            // so the same swatch can never appear twice — regardless of which
            // channel surfaced it (explicit fabric_id / wood_fabric_id, the
            // joined fabric relation, or variant-label matching).
            const explicit: { name: string; image_url: string; fabric_id?: string | null }[] = [];
            const seenIds = new Set<string>();
            const seenUrls = new Set<string>();
            const seenNames = new Set<string>();
            const normName = (n: string | null | undefined) =>
              (n || "").trim().toLowerCase();
            const dedupePush = (swatch: { name?: string | null; image_url?: string | null; fabric_id?: string | null }) => {
              const url = swatch.image_url || "";
              if (!url) return;
              const fid = swatch.fabric_id || "";
              const nm = normName(swatch.name);
              if (fid && seenIds.has(fid)) return;
              if (url && seenUrls.has(url)) return;
              if (nm && seenNames.has(nm)) return;
              if (fid) seenIds.add(fid);
              if (url) seenUrls.add(url);
              if (nm) seenNames.add(nm);
              explicit.push({ name: swatch.name || "", image_url: url, fabric_id: swatch.fabric_id ?? null });
            };
            const pushExplicit = (id: string | null | undefined) => {
              if (!id) return;
              const hit = pickSwatches.find((s) => s.fabric_id === id);
              if (hit && hit.image_url) {
                dedupePush({ name: hit.name, image_url: hit.image_url, fabric_id: hit.fabric_id ?? id });
              }
            };
            pushExplicit((item as any).wood_fabric_id);
            pushExplicit((item as any).fabric_id);

            // Also fold in the joined `fabric` / `wood_fabric` relations
            // (from the fabrics!fabric_id / fabrics!wood_fabric_id joins).
            // dedupePush suppresses anything already covered by fabric_id /
            // image_url / name so nothing renders twice downstream.
            const joinedFabric: any = (item as any).fabric;
            if (joinedFabric?.image_url) {
              dedupePush({
                name: joinedFabric.name,
                image_url: joinedFabric.image_url,
                fabric_id: (item as any).fabric_id ?? null,
              });
            }
            const joinedWood: any = (item as any).wood_fabric;
            if (joinedWood?.image_url) {
              dedupePush({
                name: joinedWood.name,
                image_url: joinedWood.image_url,
                fabric_id: (item as any).wood_fabric_id ?? null,
              });
            }

            let swatches = explicit;
            if (swatches.length === 0) {
              for (const swatch of findQuoteFinishSwatches(item.variant_label, pickSwatches)) {
                dedupePush({
                  name: swatch.name,
                  image_url: swatch.image_url || "",
                  fabric_id: swatch.fabric_id ?? swatch.id ?? null,
                });
              }
              swatches = explicit;
            }
            if (swatches.length === 0) return item;
            const first = swatches[0];
            return {
              ...item,
              variant_swatches: swatches,
              wood_fabric: { ...((item as any).wood_fabric || {}), name: first.name, image_url: first.image_url },
            } as QuoteItemWithProduct;
          });
        }
      } catch {
        /* non-fatal — swatches are visual metadata */
      }

      // Enrich items with `edition` from designer_curator_picks (matched by title, normalized).
      try {
        const titles = Array.from(
          new Set(
            loadedItems
              .map((i) => i.trade_products?.product_name?.trim())
              .filter(Boolean) as string[]
          )
        );
        const sourcePickIds = Array.from(
          new Set(
            loadedItems
              .map((i) => i.trade_products?.source_pick_id)
              .filter(Boolean) as string[]
          )
        );
        if (titles.length > 0 || sourcePickIds.length > 0) {
          const pickSelect = "id, title, edition, edition_number, edition_signing, image_url, gallery_images, variant_image_map, size_variants, dimensions, designers(name, display_name, founder)";
          const [byTitleRes, byIdRes] = await Promise.all([
            titles.length > 0
              ? supabase.from("designer_curator_picks").select(pickSelect).in("title", titles)
              : Promise.resolve({ data: [] as any[] }),
            sourcePickIds.length > 0
              ? supabase.from("designer_curator_picks").select(pickSelect).in("id", sourcePickIds)
              : Promise.resolve({ data: [] as any[] }),
          ]);
          const picks = [...((byTitleRes.data as any[]) || []), ...((byIdRes.data as any[]) || [])];
          if (picks && picks.length > 0) {
            const norm = (s: string) =>
              s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
            const editionByTitle = new Map<string, string>();
            const pickByTitle = new Map<string, any>();
            const pickById = new Map<string, any>();
            for (const p of picks as Array<{ id?: string; title: string; edition: string | null }>) {
              if (p.id) pickById.set(p.id, p);
              if (p.title) pickByTitle.set(norm(p.title), p);
              if (p.edition && p.title) editionByTitle.set(norm(p.title), p.edition);
            }
            loadedItems = loadedItems.map((it) => {
              const t = it.trade_products?.product_name;
              if (!t) return it;
              const key = norm(t);
              const pick = (it.trade_products?.source_pick_id && pickById.get(it.trade_products.source_pick_id)) || pickByTitle.get(key);
              const owner = Array.isArray(pick?.designers) ? pick.designers[0] : pick?.designers;
              const credits = productAttribution({ title: pick?.title || t, designerName: owner?.display_name || owner?.name, brandName: it.trade_products?.brand_name, houseName: owner?.founder, edition: pick?.edition, edition_number: pick?.edition_number, edition_signing: pick?.edition_signing });
              const ed = credits.edition;
              const resolvedImage = resolveQuoteLineImageFromPick(it, pick);

              // Fallback dims: prefer the exact selected size from the saved
              // variant/finish swatches. Only if no selection can be resolved,
              // fall back to a generic catalogue dimensions value.
              const currentDims = (it.trade_products?.dimensions || "").trim();
              let dimsFromPick: string | null = null;
              const productVariants = Array.isArray((it.trade_products as any)?.size_variants)
                ? ((it.trade_products as any).size_variants as Array<{ label?: string | null; base?: string | null; top?: string | null; price_cents?: number | null }>)
                : [];
              const pickVariants = Array.isArray(pick?.size_variants)
                ? (pick.size_variants as Array<{ label?: string | null; base?: string | null; top?: string | null; price_cents?: number | null }>)
                : [];
              const selectedDims = resolveSelectedVariantDimensions(
                it,
                productVariants.length > 0 ? productVariants : pickVariants,
              );
              if (selectedDims) {
                dimsFromPick = selectedDims;
              } else if (!currentDims && pick) {
                const pd = (pick.dimensions || "").trim();
                if (pd) {
                  dimsFromPick = pd;
                } else if (pickVariants.length > 0) {
                  const variants = pickVariants;
                  // Prefer variants whose base/top/label match the item's
                  // selected variant_label. If nothing strict-matches, we
                  // still surface the pick's dims (showing something is far
                  // better than showing nothing) — dedup keeps the legend
                  // clean when several variants share the same size.
                  const selLabel = (it.variant_label || "").toLowerCase();
                  const selParts = selLabel.split(/\s*[·•/]\s*/).map((p) => p.trim()).filter(Boolean);
                  const matched = selParts.length
                    ? variants.filter((v) => {
                        const b = String(v?.base || "").toLowerCase();
                        const t = String(v?.top || "").toLowerCase();
                        const l = String(v?.label || "").toLowerCase();
                        const hay = `${b} ${t} ${l}`;
                        return selParts.every((p) => hay.includes(p));
                      })
                    : variants;
                  const pool = matched.length > 0 ? matched : variants;
                  const seen = new Set<string>();
                  const dimLabels: string[] = [];
                  for (const v of pool) {
                    const d = extractVariantDimensions(v);
                    if (d && !seen.has(d)) { seen.add(d); dimLabels.push(d); }
                  }
                  if (dimLabels.length > 0) {
                    dimsFromPick = dimLabels.join(" · ");
                  }
                }
              }
              const patchedProduct = it.trade_products
                ? { ...it.trade_products, designer_name: credits.designer, house_name: credits.house, ...(dimsFromPick ? { dimensions: dimsFromPick } : {}) }
                : it.trade_products;

              return {
                ...it,
                ...(ed ? { edition: ed } : {}),
                ...(resolvedImage ? { image_url: resolvedImage } : {}),
                ...(patchedProduct !== it.trade_products ? { trade_products: patchedProduct } : {}),
              };
            });
          }
        }
      } catch {
        /* non-fatal — edition is purely additive metadata */
      }

      setItems(loadedItems);
      if (quoteRes.data?.currency) setCurrency(quoteRes.data.currency as Currency);
      setQuotePdfLocale(quoteRes.data?.pdf_locale ? normalizePdfLocale(quoteRes.data.pdf_locale) : null);
      // Backfill the FX lock the first time an unstamped quote is opened, so
      // every quote carries the rate it was priced at.
      {
        const lockedRate = Number((quoteRes.data as { exchange_rate_at_creation?: number } | null)?.exchange_rate_at_creation);
        if (!Number.isFinite(lockedRate) || lockedRate <= 0) {
          void lockQuoteExchangeRate(quoteId, (quoteRes.data?.currency as string) || "SGD");
        }
      }
      if (quoteRes.data?.client_name) setClientName(quoteRes.data.client_name as string);
      if ((quoteRes.data as any)?.client_id) {
        const linkedClientId = (quoteRes.data as any).client_id as string;
        setClientId(linkedClientId);
        // The linked client record is the source of truth for the displayed
        // name: older quotes may still carry a name derived from the inquiry
        // (e.g. the email local-part) instead of the real company name.
        (supabase.from("clients" as any)
          .select("name")
          .eq("id", linkedClientId)
          .maybeSingle() as any
        ).then(({ data }: any) => {
          const realName = String(data?.name ?? "").trim();
          if (realName && realName !== String(quoteRes.data?.client_name ?? "").trim()) {
            setClientName(realName);
            supabase.from("trade_quotes").update({ client_name: realName } as any).eq("id", quoteId).then(() => {});
          }
        });
      }
      if ((quoteRes.data as any)?.admin_notes) setAdminNotes((quoteRes.data as any).admin_notes);
      if ((quoteRes.data as any)?.project_id !== undefined) setProjectId((quoteRes.data as any).project_id);
      const q = quoteRes.data as any;
      setIsPrivateQuote(q?.quote_kind === "public");
      setPrivateDiscountEnabled(q?.quote_kind === "public" && q?.private_discount_enabled === true);
      // Private concessions are separate from member-tier discounts.
      if (q?.felix_snapshot || q?.quote_kind === "public") setTradeDiscount(false);
      setFromInquiry(Boolean(q?.source_inquiry_id));
      setInferredCountrySource(null);
      // A request carries no address: read the delivery country from its
      // project location or the phone's dialing code, once, while still a draft.
      if (q && q.source_inquiry_id && q.status === "draft" && !q.ship_to_country && !q.client_id) {
        const inquiry = Array.isArray(q.source_inquiry) ? q.source_inquiry[0] : q.source_inquiry;
        const inferred = inferInquiryCountry({ message: inquiry?.message, phone: q.ship_to_phone || inquiry?.phone });
        if (inferred) {
          const { error: countryErr } = await supabase.from("trade_quotes")
            .update({ ship_to_country: inferred.name, ship_to_same_as_bill: false } as any).eq("id", quoteId);
          if (!countryErr) {
            q.ship_to_country = inferred.name;
            q.ship_to_same_as_bill = false;
            setInferredCountrySource(inferred.source);
          }
        }
      }
      setCeilingMode(q?.ceiling_ledger_mode === "itemized" || q?.ceiling_ledger_mode === "target_ceiling" ? q.ceiling_ledger_mode : "inherit");
      setQuoteCeilingCents(q?.target_ceiling_cents == null ? null : Number(q.target_ceiling_cents));
      setQuoteMarkupPct(q?.client_markup_pct == null ? null : Number(q.client_markup_pct));
      setQuoteCeilingDiscountPct(q?.ceiling_trade_discount_pct == null ? null : Number(q.ceiling_trade_discount_pct));
      setQuoteCeilingTierLabel(q?.ceiling_tier_label ?? null);
      if (q?.insurance_enabled !== undefined) setInsuranceEnabled(!!q.insurance_enabled);
      if (q?.insurance_tier) setInsuranceTier(q.insurance_tier as InsuranceTier);
      if (q?.insurance_rate_bps != null) setInsuranceRateBps(q.insurance_rate_bps);
      if (q?.insurance_notes) setInsuranceNotes(q.insurance_notes);
      if (q?.issue_date !== undefined) setIssueDate(q.issue_date ?? null);
      const mode = q?.landed_cost_mode === "courier" ? "courier" : "road";
      const cbm = Number(q?.landed_cost_cbm ?? DEFAULT_GBP_LANDED_CBM);
      const kg = Number(q?.landed_cost_kg ?? Math.round(cbm * GBP_LANDED_KG_PER_CBM[mode]));
      setLandedCostSettings({ cbm, kg, mode });
      if (q?.submitted_at !== undefined) setSubmittedAt(q.submitted_at ?? null);
      if (q?.responded_at !== undefined) setRespondedAt(q.responded_at ?? null);
      if (q?.confirmed_at !== undefined) setConfirmedAtTs(q.confirmed_at ?? null);
      // Ship-to / Incoterm
      if (q?.ship_to_same_as_bill !== undefined && q?.ship_to_same_as_bill !== null) {
        setShipToSameAsBill(!!q.ship_to_same_as_bill);
        if (!q.ship_to_same_as_bill) setShipToOpen(true);
      }
      if (q?.incoterm) setIncoterm(q.incoterm as Incoterm);
      const capturedContact = resolveQuoteContact({ name: q?.ship_to_name, email: q?.ship_to_email, phone: q?.ship_to_phone }, q?.source_inquiry);
      setShipTo({
        name: capturedContact.name,
        attention: q?.ship_to_attention ?? "",
        address1: q?.ship_to_address1 ?? "",
        address2: q?.ship_to_address2 ?? "",
        city: q?.ship_to_city ?? "",
        state: q?.ship_to_state ?? "",
        postal_code: q?.ship_to_postal_code ?? "",
        country: q?.ship_to_country ?? "",
        phone: capturedContact.phone,
        email: capturedContact.email,
        notes: q?.ship_to_notes ?? "",
      });
      if (profileRes?.data?.company) setClientCompany(profileRes.data.company);
      setLoading(false);
    };
    load();
  }, [quoteId, user, reloadKey]);

  // Load dual-billing meta separately (additive — keeps the main loader untouched).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("trade_quotes")
        .select("billing_mode, net_discount_pct, commission_pct, end_client_billing, resale_certificate_id, studio_id")
        .eq("id", quoteId)
        .maybeSingle();
      if (cancelled || !data) return;
      setBillingMeta({
        billing_mode: (data.billing_mode as any) ?? "agent_commission",
        net_discount_pct: data.net_discount_pct as number | null,
        commission_pct: data.commission_pct as number | null,
        end_client_billing: (data.end_client_billing as Record<string, string> | null) ?? null,
        resale_certificate_id: data.resale_certificate_id as string | null,
        studio_id: data.studio_id as string | null,
      });
    })();
    return () => { cancelled = true; };
  }, [quoteId, reloadKey]);


  // Fetch products for the in-quote "Add product" picker.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("trade_products")
        .select("id, product_name, brand_name, size_variants, currency, source_pick_id")
        .order("brand_name", { ascending: true })
        .order("product_name", { ascending: true })
        .limit(2000);
      if (cancelled || !data) return;
      const opts: PickerItem[] = data
        .filter((p: any) => p.product_name && p.brand_name)
        .map((p: any) => ({
          id: p.id as string,
          label: p.product_name as string,
          group: (p.brand_name as string).includes(" - ")
            ? (p.brand_name as string).split(" - ")[0].trim()
            : (p.brand_name as string),
        }));
      const meta: Record<string, { variants: Array<{ label: string; base: string | null; top: string | null; size: string | null; rawLabel: string | null; price_cents: number | null }>; currency: string | null; pickId: string | null }> = {};
      for (const p of data as any[]) {
        const raw = Array.isArray(p.size_variants) ? p.size_variants : [];
        const variants = raw
          .map((v: any) => {
            const base = v?.base ? String(v.base).trim() : null;
            const top = v?.top ? String(v.top).trim() : null;
            const size = v?.size ? String(v.size).trim() : null;
            const rawLabel = v?.label ? String(v.label).trim() : null;
            return {
              label: [base, top, size, rawLabel].filter(Boolean).join(" · "),
              base,
              top,
              size,
              rawLabel,
              price_cents: typeof v?.price_cents === "number" ? v.price_cents : null,
            };
          })
          .filter((v: any) => v.label);
        if (variants.length > 0) {
          meta[p.id as string] = { variants, currency: (p.currency as string) || null, pickId: (p.source_pick_id as string) || null };
        }
      }
      setProductOptions(opts);
      setVariantsByProduct(meta);
    })();
    return () => { cancelled = true; };
  }, []);

  // Reset the pending variant whenever the picked product changes.
  useEffect(() => { setPendingVariantIdx(null); }, [pendingProductId]);

  const pendingVariants = pendingProductId ? variantsByProduct[pendingProductId] : undefined;
  const pendingNeedsVariant = !!pendingVariants && pendingVariants.variants.length > 1;

  // Load the swatch library for the pending product so the "size / finish"
  // picker can show a swatch thumbnail beside each variant — matching the
  // visual affordance in the curator's pick lightbox.
  useEffect(() => {
    let cancelled = false;
    setPendingSwatchLib([]);
    setPendingSwatchLoading(false);
    const pickId = pendingVariants?.pickId;
    if (!pickId) return;
    setPendingSwatchLoading(true);
    (async () => {
      const { data } = await (supabase as any)
        .from("product_fabric_swatches_public")
        .select("fabric_id, name, image_url, category, supplier, sort_order, is_active")
        .eq("pick_id", pickId)
        .order("sort_order", { ascending: true });
      if (cancelled) return;
      setPendingSwatchLoading(false);
      if (!data) return;
      const lib = (data as any[])
        .filter((r) => r && r.is_active !== false && r.image_url && r.name)
        .map((r) => ({
          fabric_id: r.fabric_id ?? null,
          name: String(r.name),
          image_url: String(r.image_url),
          category: r.category ?? null,
          supplier: r.supplier ?? null,
          sort_order: r.sort_order ?? null,
        }));
      setPendingSwatchLib(lib);
    })();
    return () => { cancelled = true; };
  }, [pendingVariants?.pickId]);



  const handleAddProduct = async (productId: string) => {
    if (!productId || addingProduct) return;
    // Force variant selection when the product has a multi-row matrix — this
    // prevents the "1st size / cheapest price" silent default that shipped
    // wrong prices into quotes.
    if (pendingNeedsVariant && pendingVariantIdx === null) {
      toast({
        title: frenchCopy("Choose a size / finish first"),
        description: frenchCopy("This piece has multiple variants — pick one so the correct price and specs load."),
        variant: "destructive",
      });
      return;
    }
    setAddingProduct(true);
    try {
      const variantRow = pendingVariants && pendingVariantIdx !== null
        ? pendingVariants.variants[pendingVariantIdx]
        : null;
      const insertPayload: any = {
        quote_id: quoteId,
        product_id: productId,
        quantity: 1,
      };
      if (variantRow) {
        insertPayload.variant_label = variantRow.label;
        if (typeof variantRow.price_cents === "number" && variantRow.price_cents > 0) {
          insertPayload.unit_price_cents = variantRow.price_cents;
          if (pendingVariants?.currency) insertPayload.unit_price_currency = pendingVariants.currency;
        }
      }
      // Crate specs → packed volume / weight / crating charge for this line.
      // Size-specific crates win over generic ones; nothing is overwritten later
      // so the admin can still edit the figures by hand on the line.
      try {
        const { data: crateRow } = await (supabase as any)
          .from("trade_products")
          .select("crate_specs")
          .eq("id", productId)
          .maybeSingle();
        const crates = cratesForSize(parseCrateSpecs(crateRow?.crate_specs), variantRow?.label ?? null);
        if (crates.length) {
          const t = crateTotals(crates);
          if (t.cbm > 0) insertPayload.ship_cbm = t.cbm;
          if (t.weightKg > 0) insertPayload.ship_weight_kg = t.weightKg;
          if (t.priceCents > 0) {
            insertPayload.crating_cents = t.priceCents;
            insertPayload.crating_currency = t.currency || "EUR";
          }
        }
      } catch {
        // Crate data is optional — never block adding the product.
      }
      const { data: insertedRow, error } = await supabase
        .from("trade_quote_items")
        .insert(insertPayload)
        .select("id")
        .maybeSingle();
      if (error) throw error;
      // Safety net: fill packing/crating from the catalogue for any path that
      // skipped the inline lookup above.
      if (insertedRow?.id) await prefillLineShippingFromCatalog([insertedRow.id]);
      const picked = productOptions.find((p) => p.id === productId);
      toast({
        title: frenchCopy("Added to quote"),
        description: picked ? `${picked.label} — ${picked.group}${variantRow ? ` · ${variantRow.label}` : ""}` : undefined,
      });
      setPendingProductId("");
      setPendingVariantIdx(null);
      setReloadKey((k) => k + 1);
    } catch (err: any) {
      toast({
        title: frenchCopy("Couldn't add product"),
        description: err?.message ?? "Please try again.",
        variant: "destructive",
      });
    } finally {
      setAddingProduct(false);
    }
  };


  // Fetch project name when projectId changes
  useEffect(() => {
    if (!projectId) { setProjectName(null); setProjectCeilingDefaults(null); return; }
    (supabase.from as any)("projects").select("name, ceiling_ledger_enabled, target_ceiling_cents, client_markup_pct, ceiling_trade_discount_pct, ceiling_tier_label").eq("id", projectId).maybeSingle().then(({ data }: any) => {
      setProjectName(data?.name ?? null);
      setProjectCeilingDefaults(data ? {
        enabled: Boolean(data.ceiling_ledger_enabled),
        targetCents: data.target_ceiling_cents == null ? null : Number(data.target_ceiling_cents),
        markupPct: data.client_markup_pct == null ? null : Number(data.client_markup_pct),
        discountPct: data.ceiling_trade_discount_pct == null ? null : Number(data.ceiling_trade_discount_pct),
        tierLabel: data.ceiling_tier_label ?? null,
      } : null);
    });
  }, [projectId]);

  // Check whether the linked client's primary contact is an approved trade applicant
  useEffect(() => {
    if (!clientId) { setClientApproval({ approved: false, email: null, status: null }); return; }
    (supabase.rpc as any)("is_client_trade_approved", { _client_id: clientId }).then(({ data }: any) => {
      const row = Array.isArray(data) ? data[0] : data;
      setClientApproval({
        approved: !!row?.approved,
        email: row?.contact_email ?? null,
        status: row?.application_status ?? null,
      });
    });
  }, [clientId]);

  // Pull the linked client's billing country to gate destination-specific panels (e.g. UK DDP)
  const [clientCountry, setClientCountry] = useState<string | null>(null);
  useEffect(() => {
    if (!clientId) { setClientCountry(null); return; }
    (supabase.from("clients" as any).select("billing_country").eq("id", clientId).maybeSingle() as any)
      .then(({ data }: any) => setClientCountry((data?.billing_country as string) || null));
  }, [clientId]);
  const freightDestination = resolveQuoteFreightDestination(shipToSameAsBill, shipTo.country, clientCountry);
  const effectiveDestCountry = freightDestination.country;
  const isUkDestination = (() => {
    const c = effectiveDestCountry;
    return c === "uk" || c === "gb" || c === "united kingdom" || c === "great britain" || c === "england" || c === "scotland" || c === "wales" || c === "northern ireland";
  })();
  const isHkDestination = (() => {
    const c = effectiveDestCountry;
    return c === "hk" || c === "hong kong" || c === "hong kong sar" || c === "hong kong sar china" || c === "hksar";
  })();

  useEffect(() => {
    if (!isUkDestination && displayCcy === "gbp") setDisplayCcy("quote");
  }, [isUkDestination, displayCcy]);


  // Load email audit log for this quote
  const loadEmailLog = useCallback(async () => {
    const { data } = await (supabase as any)
      .from("quote_email_log")
      .select("id, recipient_email, sent_by_email, created_at, note")
      .eq("quote_id", quoteId)
      .order("created_at", { ascending: false });
    setEmailLog(data ?? []);
  }, [quoteId]);

  useEffect(() => { loadEmailLog(); }, [loadEmailLog]);

  // Auto-default tax label / rate / on-off from the delivery country, unless the
  // user has manually toggled it. Falls back to currency heuristics when the
  // destination country is unknown.
  useEffect(() => {
    if (gstUserTouched) return;
    const preset = getDestinationTax(effectiveDestCountry);
    if (preset) {
      setTaxLabel(preset.label);
      setGstRate(preset.rate);
      setGstEnabled(preset.rate > 0);
      return;
    }
    setTaxLabel(currency === "SGD" ? "GST" : "VAT");
    setGstRate(currency === "SGD" ? 9 : 20);
    setGstEnabled(currency === "SGD");
  }, [currency, gstUserTouched, effectiveDestCountry]);

  const [editingQtyId, setEditingQtyId] = useState<string | null>(null);
  const [editingQtyValue, setEditingQtyValue] = useState<string>("");
  const [editingQtyError, setEditingQtyError] = useState<string | null>(null);
  const qtyInputRef = useRef<HTMLInputElement | null>(null);

  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [editingNotesValue, setEditingNotesValue] = useState<string>("");
  const notesTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [editingInternalNotesId, setEditingInternalNotesId] = useState<string | null>(null);
  const [editingInternalNotesValue, setEditingInternalNotesValue] = useState<string>("");
  const internalNotesTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const startEditQty = (itemId: string, currentQty: number) => {
    setEditingQtyId(itemId);
    setEditingQtyValue(String(currentQty));
    setEditingQtyError(null);
    setTimeout(() => qtyInputRef.current?.select(), 0);
  };

  const commitEditQty = async (itemId: string) => {
    const raw = editingQtyValue.trim();
    const num = parseInt(raw, 10);
    if (Number.isNaN(num) || num < 1) {
      setEditingQtyError("Quantity must be at least 1");
      qtyInputRef.current?.select();
      return;
    }
    setEditingQtyError(null);
    setEditingQtyId(null);
    if (num !== items.find((i) => i.id === itemId)?.quantity) {
      await handleUpdateQuantity(itemId, num);
    }
  };

  const cancelEditQty = () => {
    setEditingQtyId(null);
    setEditingQtyValue("");
    setEditingQtyError(null);
  };

  // --- Manual unit price entry -------------------------------------------
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState<string>("");
  const priceInputRef = useRef<HTMLInputElement | null>(null);

  const startEditPrice = (itemId: string, currentCents: number | null) => {
    setEditingPriceId(itemId);
    setEditingPriceValue(currentCents != null ? String(currentCents / 100) : "");
    setTimeout(() => priceInputRef.current?.select(), 0);
  };

  const cancelEditPrice = () => {
    setEditingPriceId(null);
    setEditingPriceValue("");
  };

  const commitEditPrice = async (itemId: string) => {
    if (isReadOnly) return;
    const raw = editingPriceValue.trim().replace(/[^\d.,-]/g, "").replace(/,/g, "");
    setEditingPriceId(null);
    const cents = raw === "" ? null : Math.round(parseFloat(raw) * 100);
    if (raw !== "" && (cents == null || Number.isNaN(cents) || cents < 0)) {
      toast({ title: frenchCopy("Invalid price"), description: frenchCopy("Enter a number, or leave blank to clear."), variant: "destructive" });
      return;
    }
    const patch = {
      unit_price_cents: cents,
      unit_price_currency: cents == null ? null : currency,
    };
    setItems((prev) => prev.map((i) => (i.id === itemId ? { ...i, ...patch } as any : i)));
    const { error } = await supabase.from("trade_quote_items").update(patch as any).eq("id", itemId);
    if (error) toast({ title: frenchCopy("Save failed"), description: error.message, variant: "destructive" });
  };

  const startEditNotes = (itemId: string, currentNotes: string | null) => {
    setEditingNotesId(itemId);
    setEditingNotesValue(currentNotes || "");
    setTimeout(() => notesTextareaRef.current?.focus(), 0);
  };

  const commitEditNotes = async (itemId: string) => {
    const raw = editingNotesValue.trim();
    const v = raw || null;
    setEditingNotesId(null);
    setEditingNotesValue("");
    const current = items.find((i) => i.id === itemId)?.notes ?? null;
    if (v !== current) {
      await updateItemField(itemId, { notes: v });
    }
  };

  const cancelEditNotes = () => {
    setEditingNotesId(null);
    setEditingNotesValue("");
  };

  const startEditInternalNotes = (itemId: string, currentNotes: string | null) => {
    setEditingInternalNotesId(itemId);
    setEditingInternalNotesValue(currentNotes || "");
    setTimeout(() => internalNotesTextareaRef.current?.focus(), 0);
  };

  const commitEditInternalNotes = async (itemId: string) => {
    const raw = editingInternalNotesValue.trim();
    const v = raw || null;
    setEditingInternalNotesId(null);
    setEditingInternalNotesValue("");
    const current = (items.find((i) => i.id === itemId) as any)?.internal_notes ?? null;
    if (v !== current) {
      await updateItemField(itemId, { internal_notes: v } as any);
    }
  };

  const cancelEditInternalNotes = () => {
    setEditingInternalNotesId(null);
    setEditingInternalNotesValue("");
  };

  const handleCurrencyChange = async (c: Currency) => {
    if (isReadOnly) return;
    setCurrency(c);
    setCurrencyOpen(false);
    await supabase.from("trade_quotes").update({ currency: c }).eq("id", quoteId);
    // Re-lock the quote's FX rate from the server rate table so the printed
    // document and the on-screen totals can never drift apart later.
    await lockQuoteExchangeRate(quoteId, c);
  };

  const handleUpdateQuantity = async (itemId: string, newQty: number) => {
    if (isReadOnly) return;
    if (newQty < 1) return;
    const { error } = await supabase.from("trade_quote_items").update({ quantity: newQty }).eq("id", itemId);
    if (error) {
      toast({ title: frenchCopy("Could not update quantity"), description: error.message, variant: "destructive" });
      return;
    }
    setItems((prev) => prev.map((i) => (i.id === itemId ? { ...i, quantity: newQty } : i)));
  };

  const handleRemoveItem = async (itemId: string) => {
    if (isReadOnly) return;
    const { error } = await supabase.from("trade_quote_items").delete().eq("id", itemId);
    if (error) {
      toast({ title: frenchCopy("Could not remove item"), description: error.message, variant: "destructive" });
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== itemId));
    toast({ title: frenchCopy("Item removed") });
  };

  const handleSubmit = async () => {
    if (submittingQuote || isReadOnly) return;
    setSubmittingQuote(true);
    try {
      // Submission can be blocked by billing validation. Check it first so the
      // user sees the missing requirement instead of a false success toast.
      const { data: latestQuote, error: latestQuoteError } = await supabase
        .from("trade_quotes")
        .select("billing_mode, end_client_billing")
        .eq("id", quoteId)
        .maybeSingle();

      if (latestQuoteError) {
        toast({ title: frenchCopy("Could not verify quote"), description: latestQuoteError.message, variant: "destructive" });
        return;
      }

      const latestBilling = ((latestQuote as any)?.end_client_billing ?? billingMeta?.end_client_billing ?? {}) as Record<string, unknown>;
      const latestBillingMode = ((latestQuote as any)?.billing_mode ?? billingMeta?.billing_mode ?? "agent_commission") as string;
      const endClientName = String(latestBilling.name ?? "").trim();
      const endClientEmail = String(latestBilling.email ?? "").trim();
      const hasValidEndClientEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(endClientEmail);

      if (latestBillingMode === "agent_commission" && (!endClientName || !hasValidEndClientEmail)) {
        toast({
          title: frenchCopy("End-client billing required"),
          description: frenchCopy("Add the client name and invoice email in the billing section, then submit again."),
          variant: "destructive",
        });
        document.getElementById("quote-billing-mode")?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      // Persist and VERIFY the status flipped. Previously we ignored the update
      // result, so an RLS block or 0-row match would still show "Quote submitted"
      // while the row stayed a draft. Use .select() to confirm the write landed.
      const { data: updated, error: updateError } = await supabase
        .from("trade_quotes")
        .update({
          notes: notes || null,
          status: "submitted",
          submitted_at: new Date().toISOString(),
          landed_cost_cbm: landedCostSettings.cbm,
          landed_cost_kg: landedCostSettings.kg,
          landed_cost_mode: landedCostSettings.mode,
        } as any)
        .eq("id", quoteId)
        .select("id, status, procurement_issued_at, project_board_id");

      if (updateError) {
        console.error("Quote submit update failed:", updateError);
        const description = updateError.message.includes("end-client billing")
          ? "Add the client name and invoice email in the billing section, then submit again."
          : updateError.message;
        toast({ title: frenchCopy("Could not submit quote"), description, variant: "destructive" });
        if (updateError.message.includes("end-client billing")) {
          document.getElementById("quote-billing-mode")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }
      if (!updated || updated.length === 0 || updated[0].status !== "submitted" || !updated[0].procurement_issued_at) {
        console.error("Quote submit update matched 0 rows — likely RLS or missing quote id", { quoteId });
        toast({
          title: frenchCopy("Quote not submitted"),
          description: frenchCopy("The update didn't reach the database. Reload the page and try again — if it persists, this is a permissions issue."),
          variant: "destructive",
        });
        return;
      }

      procurement.acceptIssued(updated[0]);

      // Auto-apply any available credit (e.g. FF&E unlock)
      try {
        const { data: applied } = await supabase.rpc("apply_available_credit_to_quote", { _quote_id: quoteId });
        if (applied && (applied as number) > 0) {
          toast({ title: frenchCopy("Credit applied"), description: `$${((applied as number) / 100).toLocaleString()} credit applied to this quote.` });
        }
      } catch (err) { console.error("Credit apply failed:", err); }

      // Notify admin via email (fire-and-forget)
      supabase.functions.invoke("send-quote-submitted", {
        body: { quoteId },
      }).catch((err) => console.error("Quote notification email failed:", err));

      toast({ title: frenchCopy("In procurement review"), description: frenchCopy("The issued quote is now a read-only document.") });
      onStatusChange();
    } finally {
      setSubmittingQuote(false);
    }
  };

  const handleConfirmOrder = async () => {
    if (!await verifyPaymentBeforeAction()) return;
    await supabase.from("trade_quotes").update({
      status: "confirmed",
      confirmed_at: new Date().toISOString(),
    } as any).eq("id", quoteId);

    // Send confirmation notification email
    supabase.functions.invoke("send-quote-confirmed", {
      body: { quoteId },
    }).catch((err) => console.error("Order confirmation email failed:", err));

    toast({ title: frenchCopy("Order confirmed!"), description: frenchCopy("We'll be in touch with next steps.") });
    onStatusChange();
  };

  const handleCancelOrder = async () => {
    if (!confirm("Are you sure you want to cancel this confirmed order? This action will be tracked.")) return;
    await supabase.from("trade_quotes").update({
      status: "cancelled",
    } as any).eq("id", quoteId);
    toast({ title: frenchCopy("Order cancelled"), description: frenchCopy("This quote has been marked as cancelled.") });
    onStatusChange();
  };

  const appendAdminNote = (existing: string | null | undefined, header: string, body: string) => {
    const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
    const block = `[${header} — ${stamp}]\n${body.trim()}`;
    return existing && existing.trim() ? `${existing.trim()}\n\n${block}` : block;
  };

  const handleSubmitRevise = async () => {
    const reason = reviseReason.trim();
    if (!isSuperAdmin && !reason) {
      toast({ title: frenchCopy("Reason required"), description: frenchCopy("Please describe what you'd like changed."), variant: "destructive" });
      return;
    }
    const header = isSuperAdmin ? "Reopened as draft by admin" : "Client requested changes";
    const newNotes = reason ? appendAdminNote(adminNotes, header, reason) : adminNotes;
    let draftId = quoteId;
    let revisionCreated = false;
    try {
      if (isSuperAdmin) {
        const revision = await reviseAdminQuote(quoteId, newNotes || "");
        draftId = revision.draftId;
        revisionCreated = revision.created;
      } else {
        const { error, data } = await supabase.from("trade_quotes").update({
          status: "draft", submitted_at: null, responded_at: null, admin_notes: newNotes,
        } as any).eq("id", quoteId).select("id").single();
        if (error || !data) throw error || new Error("Quote was not reopened");
      }
    } catch {
      toast({ title: frenchCopy("Could not open draft"), description: frenchCopy("The issued quote is unchanged. Please ask your administrator for a draft revision."), variant: "destructive" });
      return;
    }
    if (isSuperAdmin) {
      window.__lovableEvents?.track?.("project.quote_revision_requested", { source: "quote_builder", has_reason: Boolean(reason) });
      if (revisionCreated) window.__lovableEvents?.track?.("project.quote_editable_revision_created", { source: "quote_builder" });
    }
    setAdminNotes(newNotes);
    setReviseOpen(false);
    setReviseReason("");
    toast({ title: draftId !== quoteId ? "Draft revision opened" : isSuperAdmin ? "Quote reopened as draft" : "Changes requested", description: draftId !== quoteId ? "The original issued quote is preserved." : "Quote reopened as draft with your note attached." });
    if (draftId !== quoteId) {
      navigate(`/trade/quotes?quote=${draftId}`, { replace: true });
      return;
    }
    onStatusChange();
  };

  const handleSubmitCancel = async () => {
    const reason = cancelReason.trim();
    if (!reason) {
      toast({ title: frenchCopy("Reason required"), description: frenchCopy("Please add a brief reason for cancellation."), variant: "destructive" });
      return;
    }
    const newNotes = appendAdminNote(adminNotes, "Cancelled by client", reason);
    await supabase.from("trade_quotes").update({
      status: "cancelled",
      admin_notes: newNotes,
    } as any).eq("id", quoteId);
    setAdminNotes(newNotes);
    setCancelOpen(false);
    setCancelReason("");
    toast({ title: frenchCopy("Quote cancelled"), description: frenchCopy("Your reason has been recorded.") });
    onStatusChange();
  };

  const [recreating, setRecreating] = useState(false);
  const handleCancelAndRecreate = async () => {
    if (!user) return;
    if (!confirm("Cancel this quote and start a fresh draft with the same lines, client, ship-to and Incoterm?")) return;
    setRecreating(true);
    try {
      // 1) Fetch the full source row (no relations) + items
      const [srcRes, itemsRes] = await Promise.all([
        supabase.from("trade_quotes").select("*").eq("id", quoteId).single(),
        supabase.from("trade_quote_items").select("product_id, image_url, quantity, unit_price_cents, unit_price_currency, notes, po_number, cost_code, lead_time_weeks_override, deposit_pct_override, variant_label, room, fabric_id, wood_fabric_id, fabric_meters, fabric_upcharge_cents, fabric_currency, axonometric_image_url").eq("quote_id", quoteId),
      ]);
      if (srcRes.error || !srcRes.data) throw srcRes.error || new Error("Source quote not found");
      const src: any = srcRes.data;

      // 2) Insert new draft, copying everything that defines the quote
      const draft: any = {
        user_id: user.id,
        studio_id: src.studio_id ?? null,
        status: "draft",
        currency: src.currency,
        client_id: src.client_id ?? null,
        client_name: src.client_name ?? null,
        project_id: src.project_id ?? null,
        notes: src.notes ?? null,
        insurance_enabled: src.insurance_enabled ?? false,
        insurance_tier: src.insurance_tier ?? null,
        insurance_rate_bps: src.insurance_rate_bps ?? null,
        insurance_notes: src.insurance_notes ?? null,
        landed_cost_cbm: src.landed_cost_cbm ?? null,
        landed_cost_kg: src.landed_cost_kg ?? null,
        landed_cost_mode: src.landed_cost_mode ?? null,
        ship_to_same_as_bill: src.ship_to_same_as_bill ?? true,
        incoterm: src.incoterm ?? null,
        ship_to_name: src.ship_to_name ?? null,
        ship_to_attention: src.ship_to_attention ?? null,
        ship_to_address1: src.ship_to_address1 ?? null,
        ship_to_address2: src.ship_to_address2 ?? null,
        ship_to_city: src.ship_to_city ?? null,
        ship_to_state: src.ship_to_state ?? null,
        ship_to_postal_code: src.ship_to_postal_code ?? null,
        ship_to_country: src.ship_to_country ?? null,
        ship_to_phone: src.ship_to_phone ?? null,
        ship_to_email: src.ship_to_email ?? null,
        ship_to_notes: src.ship_to_notes ?? null,
      };
      const insertRes = await supabase.from("trade_quotes").insert(draft).select("id").single();
      if (insertRes.error || !insertRes.data) throw insertRes.error || new Error("Could not create new draft");
      const newId = insertRes.data.id as string;

      // Lock the FX rate for the new revision from the server rate table.
      await lockQuoteExchangeRate(newId, (draft as { currency?: string }).currency || currency);

      // 3) Copy line items
      const lines = (itemsRes.data || []).map((it: any) => ({ ...it, quote_id: newId }));
      if (lines.length > 0) {
        const itemsInsert = await supabase.from("trade_quote_items").insert(lines);
        if (itemsInsert.error) throw itemsInsert.error;
      }

      // 4) Mark source cancelled with traceability note
      const newSrcNotes = appendAdminNote(adminNotes, "Cancelled & recreated", `Replaced by draft QU-${newId.slice(0, 6).toUpperCase()}`);
      await supabase.from("trade_quotes").update({ status: "cancelled", admin_notes: newSrcNotes } as any).eq("id", quoteId);

      toast({ title: frenchCopy("New draft created"), description: `${lines.length} line${lines.length === 1 ? "" : "s"} carried over. Original quote cancelled.` });

      // 5) Navigate to the new draft (parent re-syncs from ?quote=)
      const sp = new URLSearchParams();
      sp.set("quote", newId);
      if (src.project_id) sp.set("project", src.project_id);
      navigate(`/trade/quotes?${sp.toString()}`, { replace: true });
    } catch (err: any) {
      toast({ title: frenchCopy("Could not recreate"), description: err?.message || "Please try again.", variant: "destructive" });
    } finally {
      setRecreating(false);
    }
  };



  const handleSaveNotes = async () => {
    if (isReadOnly) return;
    await supabase.from("trade_quotes").update({ notes: notes || null }).eq("id", quoteId);
    toast({ title: frenchCopy("Notes saved") });
  };

  const handleDelete = async () => {
    await supabase.from("trade_quotes").delete().eq("id", quoteId);
    window.dispatchEvent(new Event("concierge:artifacts-changed"));
    await queryClient.invalidateQueries({ queryKey: ["sales-funnel"] });
    toast({ title: frenchCopy("Quote deleted") });
    onStatusChange();
  };

  const handleStripePayment = async (paymentType: "deposit" | "balance" = "deposit") => {
    if (!await verifyPaymentBeforeAction()) return;
    setPayingStripe(true);
    try {
      const shippingQuoteCents = (fxQuoteEur && perLine.totalShippingEurCents > 0)
        ? Math.round(perLine.totalShippingEurCents / fxQuoteEur)
        : 0;
      const { data, error } = await supabase.functions.invoke("create-quote-payment", {
        body: { quoteId, paymentType, shippingCents: shippingQuoteCents },
      });
      if (error) throw error;
      if (data?.url) {
        window.open(data.url, "_blank");
      }
    } catch (err: any) {
      toast({ title: frenchCopy("Payment error"), description: err.message || "Could not initiate payment", variant: "destructive" });
    } finally {
      setPayingStripe(false);
    }
  };

  const subtotalCents = items.reduce((sum, item) => {
    const rawPrice = item.unit_price_cents ?? catalogSourcePriceCents(item) ?? 0;
    const converted = convertCents(rawPrice, itemPriceCurrency(item, currency), currency) ?? 0;
    return sum + converted * item.quantity;
  }, 0);
  /**
   * Per-line discount: the member's tier rate, but never above the supplier's
   * `max_trade_discount` safety cap. Lines whose rate was suppressed are
   * flagged so the UI can badge them.
   */
  const lineDiscounts = items.map((item) => {
    const rawPrice = item.unit_price_cents ?? catalogSourcePriceCents(item) ?? 0;
    const lineCents = (convertCents(rawPrice, itemPriceCurrency(item, currency), currency) ?? 0) * item.quantity;
    const brand = item.trade_products?.brand_name || null;
    const eff = effectiveDiscountForBrand(tradeDiscountPct, brand, brandCaps);
    return {
      id: item.id,
      lineCents,
      capped: eff.capped,
      capPct: eff.capPct,
      discountCents: tradeDiscountApplies && lineCents > 0 ? Math.round(lineCents * eff.pct) : 0,
    };
  });
  const cappedLineIds = new Set(lineDiscounts.filter((l) => l.capped && l.lineCents > 0).map((l) => l.id));
  const tradeDiscountCents = privateDiscountApplies
    ? privateQuoteDiscountCents(subtotalCents, true)
    : tradeDiscountApplies && subtotalCents > 0
      ? lineDiscounts.reduce((sum, l) => sum + l.discountCents, 0)
      : 0;
  const goodsAfterDiscountCents = subtotalCents - tradeDiscountCents;

  /**
   * Crating / packing charges carried on each line (from the product's crate
   * specs). Charged per unit, converted into the quote currency, never
   * discounted — it is a pass-through workshop cost.
   */
  const cratingTotalCents = items.reduce((sum, item) => {
    const raw = (item as any).crating_cents as number | null | undefined;
    if (!raw || raw <= 0) return sum;
    const ccy = ((item as any).crating_currency as string | null) || "EUR";
    const converted = convertCents(raw, ccy, currency) ?? 0;
    return sum + converted * Math.max(1, item.quantity);
  }, 0);

  const buildPdfArgs = async (): Promise<QuotePdfArgs> => {
    const lines: QuotePdfLine[] = items.map((item) => {
      const product = item.trade_products;
      const rawUnit = item.unit_price_cents ?? catalogSourcePriceCents(item) ?? null;
      const unit = convertCents(rawUnit, itemPriceCurrency(item, currency), currency);

      // Mirror the on-screen fabric + wood-finish rows onto dedicated PDF
      // meta lines so they render right below the Finish (variant) label,
      // instead of being folded into free-form Notes.
      const fabric: any = (item as any).fabric;
      const wood: any = (item as any).wood_fabric;
      const variantSwatches = ((item as any).variant_swatches || []) as Array<{ name: string; image_url: string }>;
      const finishSwatchLabel = variantSwatches.length > 0
        ? variantSwatches.map((swatch) => swatch.name).filter(Boolean).join(" · ")
        : wood?.name || null;
      const fabricCcy = ((item as any).fabric_currency as string | null) || fabric?.currency || "EUR";
      const fabricUpcharge = (item as any).fabric_upcharge_cents as number | null;
      const fabricMeters = (item as any).fabric_meters as number | null;
      const sym = fabricCcy === "EUR" ? "€" : fabricCcy === "USD" ? "$" : fabricCcy === "GBP" ? "£" : fabricCcy === "SGD" ? "S$" : `${fabricCcy} `;
      let fabricLabel: string | null = null;
      if (fabric?.name || fabricUpcharge) {
        let f = `Fabric: ${fabric?.name || "Selected"}${fabric?.tier ? ` · CAT ${fabric.tier}` : ""}`;
        if (fabricUpcharge) {
          f += ` — +${sym}${Math.round(fabricUpcharge / 100).toLocaleString()}`;
          if (fabricMeters) f += ` (${fabricMeters} m)`;
        }
        fabricLabel = f;
      }
      // Single source of truth (also covered by a regression test) — see
      // src/lib/resolveWoodFinishLabel.ts. Suppresses the dedicated
      // "Wood finish" row when the same swatch is already reflected in
      // the variant label or in variant_swatches (e.g. metal finishes
      // stored in wood_fabric_id on lamp items).
      const woodFinishLabel = resolveWoodFinishLabel(wood, item.variant_label, variantSwatches);

      return {
        productName: product?.product_name || "—",
        brandName: product?.brand_name || "",
        designerName: product?.designer_name,
        houseName: product?.house_name,
        dimensions: product?.dimensions ?? null,
        materials: product?.materials ?? null,
        edition: item.edition ?? null,
        variantLabel: item.variant_label ?? null,
        fabricLabel,
        woodFinishLabel,
        leadTime: product?.lead_time ? `Product Lead Time: ${product.lead_time}` : null,
        notes: item.notes ?? null,
        quantity: item.quantity,
        unitPriceCents: unit,
        lineTotalCents: unit != null ? unit * item.quantity : null,
        // Preserve the source-currency unit price so the PDF can show the
        // original catalogue figure (e.g. EUR) alongside the converted
        // AMOUNT column when the display currency differs.
        sourceUnitPriceCents: rawUnit,
        sourceCurrency: itemPriceCurrency(item, currency),
        imageUrl: item.image_url ?? product?.image_url ?? null,
        finishSwatchUrl: variantSwatches[0]?.image_url ?? wood?.image_url ?? null,
        finishSwatches: (variantSwatches.length > 0
          ? variantSwatches
          : wood?.image_url
            ? [{ name: wood.name, imageUrl: wood.image_url }]
            : []
        ).map((swatch: any) => ({ name: swatch.name, imageUrl: swatch.image_url || swatch.imageUrl })),
        finishSwatchLabel,
        // Suppress the standalone fabric swatch when it is already part of
        // finishSwatches (variantSwatches is deduped upstream via the
        // three-key guard). Prevents a duplicate fabric tile in the PDF.
        fabricSwatchUrl: (() => {
          const url = fabric?.image_url ?? null;
          if (!url) return null;
          const inVariant = variantSwatches.some((s: any) => (s.image_url || s.imageUrl) === url);
          return inVariant ? null : url;
        })(),
        // Only surface shipping meta when the user has explicitly picked a
        // shipping mode for this line. Otherwise leave fields null so the PDF
        // doesn't fabricate a "Shipping: FR" row from catalogue defaults.
        shipOriginCountry: item.ship_mode ? toIsoCountry(item.ship_origin_country ?? product?.origin ?? null, "FR") : null,
        shipMode: item.ship_mode || null,
        shipCbm: item.ship_mode && item.ship_cbm != null ? Number(item.ship_cbm) : null,
        shipWeightKg: item.ship_mode && item.ship_weight_kg != null ? Number(item.ship_weight_kg) : null,
      };
    });
    const statusEntry = STATUS_BADGE[quoteStatus] ?? { label: quoteStatus, cls: "" };
    const insLabel = INSURANCE_TIERS.find((t) => t.value === insuranceTier)?.label ?? null;

    // Compute shipping fresh at build time — avoids race where React state
    // is briefly empty after an item edit (perLine resets while async runs).
    let livePerLine = perLine;
    if (destIso && fxQuoteEur && perLineRawLines.length > 0) {
      try {
        livePerLine = await computePerLineShipments(perLineRawLines, destIso, fxQuoteEur);
      } catch {
        /* keep stale perLine */
      }
    }
    const shippingEstimateCents = (fxQuoteEur && livePerLine.totalShippingEurCents > 0)
      ? Math.round(livePerLine.totalShippingEurCents / fxQuoteEur)
      : 0;
    const uniqueModes = Array.from(new Set(livePerLine.shipments.map((s) => s.mode)));
    const shippingModeLabel = uniqueModes.length === 1 ? labelForMode(uniqueModes[0]) : null;
    const shippingModeBreakdown = uniqueModes.length > 1 && fxQuoteEur
      ? uniqueModes.map((mode) => {
          const group = livePerLine.shipments.filter((s) => s.mode === mode);
          const eurCents = group.reduce((sum, s) => sum + s.shippingEurCents, 0);
          return {
            modeLabel: labelForMode(mode),
            cents: Math.round(eurCents / fxQuoteEur),
            shipmentCount: group.length,
          };
        })
      : undefined;

    // Pull structured billing + primary contact from the linked client (if any)
    let clientCompanyName: string | null = null;
    let clientBilling: any = null;
    let clientContact: any = null;
    if (clientId) {
      try {
        const [{ data: cli }, { data: contacts }] = await Promise.all([
          supabase
            .from("clients" as any)
            .select("name, billing_address_line1, billing_address_line2, billing_city, billing_region, billing_postal_code, billing_country")
            .eq("id", clientId)
            .maybeSingle(),
          supabase
            .from("client_contacts" as any)
            .select("first_name, last_name, role_title, email, phone, is_primary")
            .eq("client_id", clientId)
            .order("is_primary", { ascending: false })
            .limit(1),
        ]);
        if (cli) {
          const c = cli as any;
          clientCompanyName = c.name ?? null;
          clientBilling = {
            line1: c.billing_address_line1,
            line2: c.billing_address_line2,
            city: c.billing_city,
            region: c.billing_region,
            postalCode: c.billing_postal_code,
            country: c.billing_country,
          };
        }
        const primary = (contacts as any[])?.[0];
        if (primary) {
          const fullName = [primary.first_name, primary.last_name].filter(Boolean).join(" ").trim();
          clientContact = {
            name: fullName || null,
            role: primary.role_title || null,
            email: primary.email || null,
            phone: primary.phone || null,
          };
        }
      } catch {
        /* non-fatal — fallback to clientName text */
      }
    }

    const privateBilling = isPrivateQuote ? billingMeta?.end_client_billing : null;
    if (privateBilling?.name) {
      clientCompanyName = privateBilling.name;
      clientContact = { ...clientContact, name: privateBilling.name, email: privateBilling.email || shipTo.email };
      if (privateBilling.address) clientBilling = { line1: privateBilling.address };
    }

    // Same-address quotes still need the captured client contact, even when
    // no address-book client or postal address has been recorded.
    if (shipToSameAsBill) {
      clientContact = {
        ...clientContact,
        ...resolveQuoteContact(clientContact ?? {}, shipTo),
      };
    }

    return {
      quoteNumber,
      status: quoteStatus,
      statusLabel: frenchCopy(statusEntry.label),
      createdAt: createdDate,
      expiryAt: expiryDate,
      clientName: clientName || null,
      billingNameToConfirm: !!privateBilling?.name && privateBilling.name_confirmation !== "confirmed",
      clientCompany: clientCompanyName,
      clientBilling,
      clientContact,
      projectName: projectName || null,
      currency,
      language: language === "fr" ? "fr" : language === "zh-CN" ? "zh-CN" : "en",
      formatting: { locale: effectivePdfLocale },
      lines,
      ceilingBudget: ceilingBudgetActive && effectiveCeilingCents > 0
        ? {
            targetCeilingCents: effectiveCeilingCents,
            clientMarkupPct: effectiveCeilingMarkupPct,
            tradeDiscountPct: effectiveCeilingDiscountPct,
            tierLabel: effectiveCeilingTierLabel,
          }
        : null,
      subtotalCents,
      tradeDiscountPct: appliedDiscountPct,
      discountLabel: privateDiscountApplies ? "Special private-client discount (5%)" : undefined,
      tradeDiscountApplied: discountApplies,
      // Print the exact cap-aware per-line total the editor shows.
      tradeDiscountCents,
      tierLabel: privateDiscountApplies ? null : tierLabel,
      tierBreakdown: !privateDiscountApplies && tierConfig
        ? (["silver", "gold", "platinum"] as const).map((t) => {
            // Thresholds are stored in EUR — convert into the quote currency so
            // the printed ladder never mislabels EUR figures as HKD/USD/etc.
            const eur = tierConfig[t].min_spend_cents;
            const tgt = currency.toUpperCase();
            const conv = tgt === "EUR" ? eur : (convertCents(eur, "EUR", tgt) ?? eur);
            return {
              label: tierConfig[t].label,
              pct: tierConfig[t].discount_pct,
              minSpendCents: conv,
              active: t === currentTier,
            };
          })
        : undefined,
      gstEnabled,
      gstRate,
      insurancePremiumCents: (() => {
        // Recompute insurance premium fresh at PDF time so deposit/stock/shipping
        // changes are always reflected. CIF basis = (goods after discount) + freight.
        if (!insuranceEnabled) return 0;
        const liveFreightCents = (fxQuoteEur && livePerLine.totalShippingEurCents > 0)
          ? Math.round(livePerLine.totalShippingEurCents / fxQuoteEur)
          : 0;
        const cifBase = goodsAfterDiscountCents + liveFreightCents;
        return cifBase > 0 ? Math.round(cifBase * insuranceRateBps / 10000) : 0;
      })(),
      depositPct: ceilingBudgetActive ? 0.6 : computeWeightedDepositPct(
        items.map((it) => {
          const rawPrice = it.unit_price_cents ?? catalogSourcePriceCents(it) ?? 0;
          const lineCents = (convertCents(rawPrice, itemPriceCurrency(it, currency), currency) ?? 0) * it.quantity;
          const p = it.trade_products as any;
          return {
            lineCents,
            deposit_pct_override: it.deposit_pct_override,
            lead_weeks_override: getLeadWeeksOverride(it.lead_time_weeks_override),
            stock_status_override: p?.stock_status_override ?? null,
            lead_weeks_max_override: p?.lead_weeks_max_override ?? null,
          };
        }),
      ),
      shippingEstimateCents,
      shippingShipmentCount: livePerLine.shipments.length,
      shippingModeLabel,
      shippingModeBreakdown,
      // No estimate to explain when freight is deliberately left out.
      ...(freightDeferred && !(shippingEstimateCents > 0) ? {} : { freightAudit: buildQuoteFreightAudit(livePerLine, destIso, freightDestination.source, currency, fxQuoteEur, effectivePdfLocale) }),
      shippingQuotedSeparately: freightDeferred && !(shippingEstimateCents > 0),
      insuranceLabel: insuranceEnabled ? insLabel : null,
      insuranceRateBps: insuranceEnabled ? insuranceRateBps : 0,
      insuranceEnabled,
      extras: await (async () => {
        const { data, error } = await supabase
          .from("trade_quote_extras" as any)
          .select("label, amount_cents, currency, quantity, sort_order")
          .eq("quote_id", quoteId)
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true });
        if (error) throw error;
        const rows = ((data as any[]) || []).map((e) => {
          const qty = Math.max(1, Number(e.quantity) || 1);
          // Extras can be stored in their own currency (e.g. EUR packing on an
          // HKD quote) — convert into the quote currency before printing.
          const src = String(e.currency || currency).toUpperCase();
          const tgt = currency.toUpperCase();
          const raw = (Number(e.amount_cents) || 0) * qty;
          const conv = src === tgt ? raw : (convertCents(raw, src, tgt) ?? raw);
          return {
            label: qty > 1 ? `${e.label} × ${qty}` : (e.label as string),
            amountCents: conv,
          };
        });
        // Crating charges live on the lines, but read as one charge on the PDF.
        if (cratingTotalCents > 0) {
          rows.unshift({ label: "Crating & packing", amountCents: cratingTotalCents });
        }
        return rows;
      })(),
      notes: notes || null,
      // Compliance snapshot: FX pairs actually applied to convert source-currency
      // line prices into the quote currency, timestamped at PDF build time.
      fxSnapshot: fxPairs.length > 0
        ? { appliedAt: fxAppliedAt ?? new Date(), pairs: fxPairs.map((p) => ({ src: p.src, tgt: p.tgt, rate: p.rate, source: (p as any).source ?? null })) }
        : null,
      shipToSameAsBill,
      incoterm: incoterm || null,
      shipTo: !shipToSameAsBill ? {
        name: shipTo.name || null,
        attention: shipTo.attention || null,
        address1: shipTo.address1 || null,
        address2: shipTo.address2 || null,
        city: shipTo.city || null,
        state: shipTo.state || null,
        postalCode: shipTo.postal_code || null,
        country: shipTo.country || null,
        phone: shipTo.phone || null,
        email: shipTo.email || null,
        notes: shipTo.notes || null,
      } : null,
      gbpLanded: gbp.ready
        ? {
            ready: gbp.ready,
            fxEurGbp: gbp.fxEurGbp,
            fxIsFallback: gbp.fxIsFallback,
            goodsGbpCents: gbp.goodsGbpCents,
            shippingGbpCents: gbp.shippingGbpCents,
            dutyGbpCents: gbp.dutyGbpCents,
            vatGbpCents: gbp.vatGbpCents,
            totalGbpCents: gbp.totalGbpCents,
            // Per-origin so the PDF can show shipping mode (air / sea LCL / etc.) per consolidation.
            origins: livePerLine.shipments.length && gbp.fxEurGbp
              ? livePerLine.shipments.map((s) => ({
                  country: s.origin,
                  modeLabel: labelForMode(s.mode),
                  gbpCents: Math.round((s.shippingEurCents + s.dutyEurCents + s.vatEurCents) * (gbp.fxEurGbp || 0)),
                }))
              : undefined,
          }
        : null,
      hkdLanded: hkd.ready && isHkDestination
        ? {
            ready: hkd.ready,
            fxEurHkd: hkd.fxEurHkd,
            fxIsFallback: hkd.fxIsFallback,
            goodsHkdCents: hkd.goodsHkdCents,
            shippingHkdCents: hkd.shippingHkdCents,
            dutyHkdCents: hkd.dutyHkdCents,
            vatHkdCents: hkd.vatHkdCents,
            totalHkdCents: hkd.totalHkdCents,
            goodsEurCents: hkd.goodsEurCents,
            shippingEurCents: hkd.shippingEurCents,
            totalEurCents: hkd.totalEurCents,
            // Per-origin so the PDF can show shipping mode (air / sea LCL / etc.) per consolidation.
            origins: livePerLine.shipments.length && hkd.fxEurHkd
              ? livePerLine.shipments.map((s) => {
                  const eurCents = s.shippingEurCents + s.dutyEurCents + s.vatEurCents;
                  return {
                    country: s.origin,
                    modeLabel: labelForMode(s.mode),
                    hkdCents: Math.round(eurCents * (hkd.fxEurHkd || 0)),
                    eurCents,
                  };
                })
              : undefined,
          }
        : null,

      // Full dedicated annex pages — appended to the main quote PDF so the
      // client receives a single multi-page document (no separate downloads).
      ukDdpPage: isUkDestination && gbp.ready && gbp.totalGbpCents > 0
        ? {
            quoteRef: quoteNumber,
            clientName: clientName || null,
            quoteCurrency: currency,
            cbm: landedCostSettings.cbm,
            kg: landedCostSettings.kg,
            mode: landedCostSettings.mode,
            carrier: gbp.breakdown?.selected_carrier ?? null,
            transitDays: {
              min: gbp.breakdown?.transit_days_min ?? null,
              max: gbp.breakdown?.transit_days_max ?? null,
            },
            gbp,
          }
        : null,
      hkDapPage: isHkDestination && hkd.ready && hkd.totalHkdCents > 0
        ? {
            quoteRef: quoteNumber,
            clientName: clientName || null,
            quoteCurrency: currency,
            cbm: hkLandedSettings.cbm,
            kg: hkLandedSettings.kg,
            mode: hkLandedSettings.mode,
            carrier: hkd.breakdown?.selected_carrier ?? null,
            transitDays: {
              min: hkd.breakdown?.transit_days_min ?? null,
              max: hkd.breakdown?.transit_days_max ?? null,
            },
            shipmentCount: livePerLine.shipments.length || 1,
          }
        : null,
    };
  };

  const handleDownloadInvoice = async () => {
    if (!billingMeta) {
      toast({ title: frenchCopy("Loading billing details…"), description: frenchCopy("Please retry in a moment."), variant: "destructive" });
      return;
    }
    setInvoiceBusy(true);
    try {
      const base: QuotePdfArgs = await buildPdfArgs();
      const isNet = billingMeta.billing_mode === "net_buy";
      const mode: InvoiceMode = isNet ? "proforma_net_buy" : "tax_invoice";

      // Resolve recipient: end-client (agent) or designer firm / studio (net).
      let recipient: Parameters<typeof downloadInvoicePdf>[1]["recipient"];
      if (!isNet) {
        const ec = billingMeta.end_client_billing ?? {};
        if (!ec.email && !ec.name) {
          toast({ title: frenchCopy("End-client billing missing"), description: frenchCopy("Capture the client's billing details on the quote before issuing a tax invoice."), variant: "destructive" });
          setInvoiceBusy(false);
          return;
        }
        recipient = {
          company: ec.company ?? ec.name ?? null,
          name: ec.name ?? null,
          email: ec.email ?? null,
          phone: ec.phone ?? null,
          address: {
            line1: ec.address1 ?? null,
            line2: ec.address2 ?? null,
            city: ec.city ?? null,
            region: ec.state ?? null,
            postalCode: ec.postal_code ?? null,
            country: ec.country ?? null,
          },
        };
      } else {
        // Net-buy: pull designer firm from the user's studio.
        let studio: { name?: string | null } | null = null;
        if (billingMeta.studio_id) {
          const { data } = await supabase.from("studios").select("name").eq("id", billingMeta.studio_id).maybeSingle();
          studio = data as any;
        }
        recipient = {
          company: studio?.name ?? clientCompany ?? null,
          name: clientName ?? null,
          email: clientApproval.email ?? null,
          phone: null,
          address: null,
        };
      }

      // Look up the resale cert number for the FOR-RESALE stamp (net + US).
      let resaleCertNumber: string | null = null;
      if (isNet && billingMeta.resale_certificate_id) {
        const { data } = await supabase
          .from("studio_resale_certificates")
          .select("certificate_number, state_code")
          .eq("id", billingMeta.resale_certificate_id)
          .maybeSingle();
        if (data) {
          resaleCertNumber = data.certificate_number
            ? `${data.certificate_number} (${data.state_code})`
            : `On file — ${data.state_code}`;
        }
      }

      await downloadInvoicePdf(base, {
        mode,
        recipient,
        resaleCertNumber,
        netDiscountPct: isNet ? Number(billingMeta.net_discount_pct ?? 0) : 0,
      });
      toast({
        title: isNet ? "Proforma downloaded" : "Tax invoice downloaded",
        description: isNet
          ? "Net-buy proforma saved. Issue your own client invoice on studio paper."
          : "Tax invoice saved — addressed to the end client at full MSRP.",
      });
    } catch (err: any) {
      toast({ title: frenchCopy("Invoice failed"), description: err?.message || "Could not generate invoice.", variant: "destructive" });
    } finally {
      setInvoiceBusy(false);
    }
  };


  const handleDownloadPdf = async () => {
    try {
      const args = quotePdfDownloadArgs(await buildPdfArgs(), freightMissing);
      if (!(await runPreSendChecks(args, true))) return;
      await downloadQuotePdf(args);
      if (freightMissing && !freightDeferred && args.shippingQuotedSeparately) {
        toast({ title: frenchCopy("PDF downloaded"), description: "Shipping is quoted separately and not included. Nothing was sent to the client." });
        return;
      }
      try {
        await publishQuotePdf(quoteId, args);
      } catch (pubErr) {
        console.warn("Could not publish quote PDF", pubErr);
      }
      toast({
        title: frenchCopy("PDF downloaded"),
        description: frenchCopy("Saved to your device and published securely — client emails can now include its download link."),
      });
    } catch (err: any) {
      toast({ title: frenchCopy("PDF failed"), description: err?.message || "Could not generate PDF.", variant: "destructive" });
    }
  };

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const handlePreviewPdf = async () => {
    if (previewLoading) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewError(null);
    setPreviewOpen(true);
    setPreviewLoading(true);
    try {
      const args = quotePdfDownloadArgs(await buildPdfArgs(), freightMissing);
      // Preview is read-only: report problems but never block the preview.
      void runPreSendChecks(args, true);
      const url = await previewQuotePdfUrl(args);
      setPreviewUrl(url);
    } catch (err: any) {
      const message = err?.message || "Could not generate preview.";
      setPreviewError(message);
      toast({ title: frenchCopy("Preview failed"), description: message, variant: "destructive" });
    } finally {
      setPreviewLoading(false);
    }
  };
  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewError(null);
    setPreviewOpen(false);
  };


  /** Persist insurance fields. Optimistic — caller already updated local state. */
  const persistInsurance = async (patch: Partial<{ insurance_enabled: boolean; insurance_tier: InsuranceTier; insurance_rate_bps: number; insurance_notes: string | null }>) => {
    if (isReadOnly) return;
    const { error } = await supabase.from("trade_quotes").update(patch as any).eq("id", quoteId);
    if (error) toast({ title: frenchCopy("Save failed"), description: error.message, variant: "destructive" });
  };

  /** Insured goods base: subtotal minus any actually-applicable trade discount. */
  const insuredBaseCents = goodsAfterDiscountCents;

  /**
   * Per-line shipping: groups quote lines by (origin, mode), runs the
   * estimator per group, returns aggregated EUR totals. Feeds the
   * landed-cost panels as `overrideShipping` so multi-origin quotes
   * (e.g. one item from FR, another from DE) get a correct freight figure.
   */
  const destIso = toIsoCountry(effectiveDestCountry || "", "");
  const [fxQuoteEur, setFxQuoteEur] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetchFx(currency, "EUR").then((r) => { if (!cancelled) setFxQuoteEur(r.rate); });
    return () => { cancelled = true; };
  }, [currency]);
  const perLineRawLines = useMemo(() => items.map((it) => {
    const product = it.trade_products;
    const rawPrice = it.unit_price_cents ?? catalogSourcePriceCents(it) ?? 0;
    const lineCents = (convertCents(rawPrice, itemPriceCurrency(it, currency), currency) ?? 0) * it.quantity;
    return {
      id: it.id,
      qty: it.quantity,
      lineCents,
      productOrigin: product?.origin ?? null,
      shipOriginCountry: it.ship_origin_country,
      shipMode: it.ship_mode,
      shipCbm: it.ship_cbm != null ? Number(it.ship_cbm) : null,
      shipWeightKg: it.ship_weight_kg != null ? Number(it.ship_weight_kg) : null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [items]);
  const { result: perLine, loading: perLineLoading } = usePerLineShipping(
    perLineRawLines,
    destIso || null,
    fxQuoteEur,
    !!destIso && !!fxQuoteEur && items.length > 0,
  );
  const overrideShipping = perLine.shipments.length > 0 ? {
    shippingEurCents: perLine.totalShippingEurCents,
    dutyEurCents: perLine.totalDutyEurCents,
    vatEurCents: perLine.totalVatEurCents,
    shipmentCount: perLine.shipments.length,
    totalCbm: perLine.shipments.reduce((s, x) => s + x.totalCbm, 0),
    totalKg: perLine.shipments.reduce((s, x) => s + x.totalKg, 0),
  } : null;
  /** No freight rate matched this route — shipping would silently be zero. */
  const freightMissing = items.length > 0 && (!destIso
    || (!!fxQuoteEur && !perLineLoading && perLine.totalShippingEurCents <= 0));
  const freightRouteLabel = (() => {
    const origins = Array.from(new Set(items.map((it) => it.ship_origin_country || it.trade_products?.origin || "").filter(Boolean)));
    if (!destIso) return "No destination country — shipping can't be calculated. Add the client or ship-to country";
    return `No freight rate for ${origins.length ? origins.join(", ") : "origin"} → ${destIso || "destination"}`;
  })();

  /**
   * Insurance premium — calculated on CIF value (goods after discount + freight),
   * per the user's policy. Freight is converted from EUR to the quote currency.
   */
  const freightInQuoteCcyCents = (fxQuoteEur && perLine.totalShippingEurCents > 0)
    ? Math.round(perLine.totalShippingEurCents / fxQuoteEur)
    : 0;
  const insuranceBaseCents = insuredBaseCents + freightInQuoteCcyCents;
  const insurancePremiumCents = insuranceEnabled && insuranceBaseCents > 0
    ? Math.round(insuranceBaseCents * insuranceRateBps / 10000)
    : 0;

  /**
   * Single source of truth for the on-screen totals, built with exactly the
   * same order of operations as the PDF totals block (see `drawTotals` in
   * src/lib/quotePdf.ts). Crating + additional charges sit in the tax base,
   * and the deposit uses the weighted per-line percentage — never a flat 60%.
   */
  const depositPctLive = computeWeightedDepositPct(
    items.map((it) => {
      const rawPrice = it.unit_price_cents ?? catalogSourcePriceCents(it) ?? 0;
      const lineCents = (convertCents(rawPrice, itemPriceCurrency(it, currency), currency) ?? 0) * it.quantity;
      const p = it.trade_products as any;
      return {
        lineCents,
        deposit_pct_override: it.deposit_pct_override,
        lead_weeks_override: getLeadWeeksOverride(it.lead_time_weeks_override),
        stock_status_override: p?.stock_status_override ?? null,
        lead_weeks_max_override: p?.lead_weeks_max_override ?? null,
      };
    }),
  );
  const screenChargesCents = cratingTotalCents + extrasTotalCents;
  const screenTaxBaseCents = goodsAfterDiscountCents + insurancePremiumCents + screenChargesCents;
  const screenTaxCents = gstEnabled && screenTaxBaseCents > 0
    ? Math.round(screenTaxBaseCents * gstRate / 100)
    : 0;
  const screenShippingCents = freightInQuoteCcyCents;
  const ceilingBudgetActive = !isPrivateQuote && (ceilingMode === "target_ceiling" || (ceilingMode === "inherit" && Boolean(projectCeilingDefaults?.enabled)));
  const effectiveCeilingCents = quoteCeilingCents ?? projectCeilingDefaults?.targetCents ?? 0;
  const effectiveCeilingMarkupPct = quoteMarkupPct ?? projectCeilingDefaults?.markupPct ?? 15;
  const effectiveCeilingDiscountPct = quoteCeilingDiscountPct ?? projectCeilingDefaults?.discountPct ?? tradeDiscountPct * 100;
  const effectiveCeilingTierLabel = quoteCeilingTierLabel ?? projectCeilingDefaults?.tierLabel ?? tierLabel;
  const ceilingBudget = calculateCeilingBudget({
    targetCeilingCents: effectiveCeilingCents,
    clientMarkupPct: effectiveCeilingMarkupPct,
    tradeDiscountPct: effectiveCeilingDiscountPct,
    tierLabel: effectiveCeilingTierLabel,
  });
  const screenOrderTotalCents = screenTaxBaseCents + screenTaxCents + screenShippingCents;
  const screenDepositCents = Math.round(screenOrderTotalCents * depositPctLive);
  const paymentItemizedCharges: QuoteCharge[] = [
    ...(insurancePremiumCents > 0 ? [{ id: "quote-insurance", label: "Insurance", amountCents: insurancePremiumCents }] : []),
    ...(cratingTotalCents > 0 ? [{ id: "quote-crating", label: "Crating & packing", amountCents: cratingTotalCents }] : []),
    ...extraCharges,
  ];

  /** Sizes still to choose on lines where the request named a finish only. */
  const sizeOptionsFor = (item: QuoteItemWithProduct): RequestedSizeOption[] => {
    if (!fromInquiry || !isDraft) return [];
    const variants = (item.trade_products as any)?.size_variants;
    const options = requestedFinishSizeOptions(Array.isArray(variants) ? variants : [], item.variant_label);
    return options.length > 1 ? options : [];
  };
  const unresolvedSizeLines = items
    .filter((item) => sizeOptionsFor(item).length > 0)
    .map((item) => item.trade_products?.product_name?.trim() || "A line");

  /** Record the chosen size(s): label and that size's catalogue price for the requested finish. */
  const applyRequestedSizes = async (item: QuoteItemWithProduct, chosen: RequestedSizeOption[]) => {
    const [first, ...rest] = chosen;
    if (isReadOnly || sizeSaving || !first) return;
    setSizeSaving(item.id);
    try {
      const productCurrency = item.trade_products?.currency || null;
      const patchFor = (option: RequestedSizeOption) => ({
        variant_label: option.label,
        ...(option.priceCents != null ? { unit_price_cents: option.priceCents, unit_price_currency: productCurrency } : {}),
      });
      const { error } = await supabase.from("trade_quote_items").update(patchFor(first) as any).eq("id", item.id);
      if (error) throw error;
      if (rest.length > 0) {
        const { error: insertErr } = await supabase.from("trade_quote_items").insert(rest.map((option) => ({
          quote_id: quoteId,
          product_id: (item as any).product_id,
          quantity: item.quantity,
          notes: item.notes,
          ...patchFor(option),
        })) as any);
        if (insertErr) throw insertErr;
      }
      setReloadKey((k) => k + 1);
    } catch (err: any) {
      toast({ title: frenchCopy("Save failed"), description: err?.message || "Could not save the size.", variant: "destructive" });
    } finally {
      setSizeSaving(null);
    }
  };

  /**
   * Pre-send guard: recompute the PDF totals from the very arguments about to
   * be printed and compare them with the editor's numbers, plus tier ladder,
   * currency conversion and deposit integrity. Returns false when a blocking
   * problem was found (the caller aborts the download/publish/email).
   */
  const runPreSendChecks = async (args: QuotePdfArgs, forDownload = false): Promise<boolean> => {
    try {
      const { data: extraRowsRaw } = await supabase
        .from("trade_quote_extras" as any)
        .select("label, amount_cents, currency, quantity")
        .eq("quote_id", quoteId);
      if (unresolvedSizeLines.length > 0) {
        toast({
          title: frenchCopy("Size not selected — nothing sent"),
          description: `${unresolvedSizeLines.join(", ")}: the client named a finish but no size. Choose a size on the line, or quote every size.`,
          variant: "destructive",
        });
        return false;
      }
      if (freightMissing && !freightDeferred && !forDownload) {
        const manualFreight = ((extraRowsRaw as any[]) || []).some(
          (r) => /freight|shipping|transport|delivery/i.test(String(r.label || "")) && Number(r.amount_cents) > 0,
        );
        if (!manualFreight) {
          toast({
            title: frenchCopy("Freight missing — nothing sent"),
            description: `${freightRouteLabel}. Add the forwarder's freight amount under Additional charges (label it "Freight"), or tick "Send without freight" to state that shipping is quoted separately.`,
            variant: "destructive",
          });
          return false;
        }
      }
      const missingFxPairs: string[] = [];
      const seenPairs = new Set<string>();
      const notePair = (from: string) => {
        const src = (from || currency).toUpperCase();
        const tgt = currency.toUpperCase();
        const key = `${src}/${tgt}`;
        if (src === tgt || seenPairs.has(key)) return;
        seenPairs.add(key);
        const probe = convertCents(10_000, src, tgt);
        if (probe === 10_000) missingFxPairs.push(key);
      };
      items.forEach((it) => notePair(itemPriceCurrency(it, currency)));
      ((extraRowsRaw as any[]) || []).forEach((r) => notePair(String(r.currency || currency)));

      const result = checkQuoteConsistency({
        screen: {
          currency,
          subtotalCents,
          discountCents: tradeDiscountCents,
          extrasCents: screenChargesCents,
          insuranceCents: insurancePremiumCents,
          taxCents: screenTaxCents,
          shippingCents: screenShippingCents,
          orderTotalCents: screenOrderTotalCents,
        },
        pdf: args as any,
        extraRows: ((extraRowsRaw as any[]) || []).map((r) => ({
          label: r.label,
          currency: r.currency,
          amountCents: Number(r.amount_cents) || 0,
          quantity: Number(r.quantity) || 1,
        })),
        tierConfigEur: tierConfig
          ? (["silver", "gold", "platinum"] as const).map((t) => ({
              tier: t,
              label: tierConfig[t].label,
              pct: tierConfig[t].discount_pct,
              minSpendEurCents: tierConfig[t].min_spend_cents,
            }))
          : undefined,
        activeTier: currentTier ?? null,
        missingFxPairs,
      });

      if (result.issues.length === 0) return true;
      const blocking = result.issues.filter((i) => i.severity === "error");
      if (blocking.length > 0) {
        toast({
          title: frenchCopy("Quote checks failed — nothing sent"),
          description: summariseIssues(blocking),
          variant: "destructive",
        });
        return false;
      }
      toast({ title: frenchCopy("Quote checks — please review"), description: summariseIssues(result.issues) });
      return true;
    } catch (err) {
      console.warn("Quote consistency check could not run", err);
      return true; // never block on the checker itself failing
    }
  };

  /**
   * Keep the client-facing PDF in sync with the quote.
   *
   * Client emails carry a secure link to the published PDF, so any edit to the
   * quote would otherwise leave the client downloading a stale document. Once a
   * PDF has been published for this quote, every meaningful data change
   * re-renders and re-uploads it to the same path (the emailed link stays
   * valid). Debounced so typing doesn't thrash storage.
   */
  const [pdfSyncState, setPdfSyncState] = useState<"idle" | "syncing" | "synced" | "error">("idle");
  const lastPublishedSignature = useRef<string | null>(null);
  const pdfSignature = JSON.stringify([
    currency,
    subtotalCents,
    tradeDiscountCents,
    screenChargesCents,
    insurancePremiumCents,
    screenTaxCents,
    gstRate,
    gstEnabled,
    screenShippingCents,
    screenOrderTotalCents,
    screenDepositCents,
    clientName,
    billingMeta?.end_client_billing,
    destIso,
    freightDestination.source,
    perLine.shipments.map((shipment) => [shipment.origin, shipment.mode, shipment.breakdown?.rate_calculation, shipment.shippingEurCents]),
    items.map((it) => [it.id, it.quantity, it.unit_price_cents, it.unit_price_currency, it.variant_label, it.notes]),
  ]);

  const paymentCheckKey = JSON.stringify([quoteId, pdfSignature, paymentItemizedCharges, depositPctLive,
    ceilingBudgetActive, effectiveCeilingCents, effectiveCeilingMarkupPct, effectiveCeilingDiscountPct,
    chargesVerification, perLineLoading, loading, fxQuoteEur]);
  const paymentStage = isPriced || (isConfirmed && !isFullyPaid);
  const [paymentCheck, setPaymentCheck] = useState<{ key: string; ok: boolean; issues: string[]; mismatches?: PaymentMismatch[] } | null>(null);
  const paymentDataReady = !loading && !perLineLoading && chargesVerification === "ready"
    && fxQuoteEur != null && items.length > 0;
  const paymentCheckPassed = paymentDataReady && paymentCheck?.key === paymentCheckKey && paymentCheck.ok;
  const currentPaymentKey = useRef(paymentCheckKey);
  currentPaymentKey.current = paymentCheckKey;
  const summaryPaymentType = quoteStatus === "deposit_paid" ? "balance" : "deposit";
  useEffect(() => {
    if (summaryPaymentType !== "balance") return;
    let cancelled = false;
    supabase.from("order_timeline").select("balance_due_at").eq("quote_id", quoteId).maybeSingle()
      .then(({ data, error }) => {
        if (!cancelled) setPaymentDeadline({ quoteId, dueAt: error ? null : data?.balance_due_at ?? null });
      });
    return () => { cancelled = true; };
  }, [quoteId, summaryPaymentType]);
  const summaryDueCents = summaryPaymentType === "deposit" ? screenDepositCents : screenOrderTotalCents - screenDepositCents;
  const summaryFixedFees: Record<string, number> = { SGD: 50, USD: 30, EUR: 25, GBP: 20 };
  const summaryCardTotalCents = Math.ceil((summaryDueCents + (summaryFixedFees[currency] ?? 50)) / (1 - 0.034));
  const paymentSummary: PaymentSummaryInput = {
    quoteNumber, clientName: displayNameForContact(clientName, shipTo.email) || clientName,
    projectName, currency, locale: effectivePdfLocale, taxLabel, taxRate: gstEnabled ? gstRate : 0,
    goodsCents: goodsAfterDiscountCents, shippingCents: screenShippingCents, charges: paymentItemizedCharges,
    subtotalCents, discountCents: tradeDiscountCents, discountPct: appliedDiscountPct,
    taxCents: screenTaxCents, totalCents: screenOrderTotalCents, depositCents: screenDepositCents,
    balanceCents: screenOrderTotalCents - screenDepositCents, depositPct: depositPctLive,
    paymentType: summaryPaymentType, processingFeeCents: summaryCardTotalCents - summaryDueCents,
    cardTotalCents: summaryCardTotalCents,
    paymentDueAt: summaryPaymentType === "deposit" ? confirmedAtTs
      : paymentDeadline?.quoteId === quoteId ? paymentDeadline.dueAt : null,
  };

  const checkPaymentAmounts = async () => {
    if (!paymentDataReady) return { ok: false, issues: ["Quote charges are still being verified."] };
    const args = await buildPdfArgs();
    if (args.ceilingBudget) {
      // Ceiling quotes have a different PDF ledger; never expose itemized payments against it.
      return { ok: false, issues: ["This budget quote requires a reconciled itemized quote before payment."] };
    }
    const quoted = computePdfTotals(args);
    const result = reconcileQuotePayment({
      quoted: { chargesCents: quoted.extrasCents + quoted.insuranceCents, gstCents: quoted.taxCents,
        totalCents: quoted.grandTotalCents, depositCents: quoted.depositCents, balanceCents: quoted.balanceCents },
      displayed: { chargesCents: screenChargesCents + insurancePremiumCents, gstCents: screenTaxCents,
        totalCents: screenOrderTotalCents, depositCents: screenDepositCents, balanceCents: screenOrderTotalCents - screenDepositCents },
      goodsCents: goodsAfterDiscountCents, shippingCents: screenShippingCents,
      taxRate: gstEnabled ? gstRate : 0, depositPct: depositPctLive, charges: paymentItemizedCharges,
      quotedCharges: [...(quoted.insuranceCents > 0 ? [{ label: "Insurance", amountCents: quoted.insuranceCents }] : []), ...(args.extras || [])],
    });
    return result;
  };

  useEffect(() => {
    if (!paymentStage || !paymentDataReady) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      checkPaymentAmounts().then((result) => {
        if (!cancelled) setPaymentCheck({ key: paymentCheckKey, ...result });
      }).catch(() => {
        if (!cancelled) setPaymentCheck({ key: paymentCheckKey, ok: false, issues: ["Quote amounts could not be verified. Reload the quote or contact Maison Affluency."] });
      });
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
    // The key includes every monetary input; stale checks never unlock controls.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentCheckKey, paymentStage, paymentDataReady]);

  const verifyPaymentBeforeAction = async () => {
    if (!paymentCheckPassed) return false;
    try {
      const result = await checkPaymentAmounts();
      if (currentPaymentKey.current !== paymentCheckKey) return false;
      setPaymentCheck({ key: paymentCheckKey, ...result });
      if (!result.ok) toast({ title: frenchCopy("Payment paused — quote mismatch"), description: result.issues.join(" "), variant: "destructive" });
      return result.ok;
    } catch {
      setPaymentCheck({ key: paymentCheckKey, ok: false, issues: ["Quote amounts could not be verified. Reload the quote or contact Maison Affluency."] });
      return false;
    }
  };

  useEffect(() => {
    if (loading || perLineLoading || items.length === 0) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const { data } = await supabase
          .from("trade_quotes")
          .select("client_pdf_path")
          .eq("id", quoteId)
          .maybeSingle();
        const alreadyPublished = (data as { client_pdf_path?: string | null } | null)?.client_pdf_path;
        // Nothing attached to client emails yet — nothing to keep fresh.
        if (!alreadyPublished) return;
        if (lastPublishedSignature.current === pdfSignature) return;
        if (cancelled) return;
        setPdfSyncState("syncing");
        const args = await buildPdfArgs();
        await publishQuotePdf(quoteId, args);
        if (cancelled) return;
        lastPublishedSignature.current = pdfSignature;
        setPdfSyncState("synced");
      } catch (err) {
        console.warn("Could not refresh the client quote PDF", err);
        if (!cancelled) setPdfSyncState("error");
      }
    }, 2500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdfSignature, loading, perLineLoading, quoteId, items.length]);

  /** GBP DDP landed-cost amounts for the totals toggle (Paris → London). */
  const gbp = useGbpLandedCost({
    goodsAfterDiscountCents: isUkDestination ? insuredBaseCents : 0,
    quoteCurrency: currency,
    cbm: landedCostSettings.cbm,
    kg: landedCostSettings.kg,
    mode: landedCostSettings.mode,
    overrideShipping: isUkDestination ? overrideShipping : null,
  });

  const handleLandedCostSettingsChange = useCallback((settings: { cbm: number; kg: number; mode: "road" | "courier" }) => {
    if (isReadOnly) return;
    setLandedCostSettings((prev) => (
      prev.cbm === settings.cbm && prev.kg === settings.kg && prev.mode === settings.mode ? prev : settings
    ));
    void supabase.from("trade_quotes").update({
      landed_cost_cbm: settings.cbm,
      landed_cost_kg: settings.kg,
      landed_cost_mode: settings.mode,
    } as any).eq("id", quoteId);
  }, [quoteId, isReadOnly]);

  /** HKD DAP landed-cost amounts for the PDF (Paris → Hong Kong). */
  const hkd = useHkdLandedCost({
    goodsAfterDiscountCents: isHkDestination ? insuredBaseCents : 0,
    quoteCurrency: currency,
    cbm: hkLandedSettings.cbm,
    kg: hkLandedSettings.kg,
    mode: hkLandedSettings.mode,
    overrideShipping: isHkDestination ? overrideShipping : null,
  });

  const handleHkLandedSettingsChange = useCallback((settings: { cbm: number; kg: number; mode: HkMode }) => {
    setHkLandedSettings((prev) => (
      prev.cbm === settings.cbm && prev.kg === settings.kg && prev.mode === settings.mode ? prev : settings
    ));
  }, []);


  /** Optimistic patch: update one quote-line column and persist. */
  const updateItemField = async (
    itemId: string,
    patch: Partial<Pick<QuoteItemWithProduct,
      "po_number" | "cost_code" | "lead_time_weeks_override" | "deposit_pct_override" | "room"
      | "ship_origin_country" | "ship_mode" | "ship_cbm" | "ship_weight_kg" | "notes"
      | "crating_cents" | "crating_currency"
    >> & { internal_notes?: string | null },
  ) => {
    if (isReadOnly) return;
    setItems((prev) => prev.map((i) => (i.id === itemId ? { ...i, ...patch } : i)));
    const { error } = await supabase.from("trade_quote_items").update(patch as any).eq("id", itemId);
    if (error) toast({ title: frenchCopy("Save failed"), description: error.message, variant: "destructive" });
  };

  const parseLeadWeeks = (text: string | null): number | null => {
    if (!text) return null;
    // Match "14-16", "14 - 16", "18 to 20", "18 – 20" (en-dash), "18—20" (em-dash)
    const m = text.match(/(\d+)\s*(?:-|–|—|to)\s*(\d+)|\d+/i);
    if (!m) return null;
    if (m[2]) return parseInt(m[2], 10); // upper bound of a range
    const single = text.match(/\d+/);
    return single ? parseInt(single[0], 10) : null;
  };


  const [exportingExcel, setExportingExcel] = useState(false);
  const handleExportExcel = async () => {
    if (!items.length) return;
    setExportingExcel(true);
    try {
      const lines: ProcurementLine[] = items.map((item, idx) => {
        const product = item.trade_products;
        const rawUnit = item.unit_price_cents ?? catalogSourcePriceCents(item) ?? null;
        const unitTrade = convertCents(rawUnit, itemPriceCurrency(item, currency), currency);
        const unitRrp = convertCents(product?.rrp_price_cents ?? null, product?.currency || currency, currency);
        const lead = getLeadWeeksOverride(item.lead_time_weeks_override) ?? parseLeadWeeks(product?.lead_time || null);
        return {
          po_number: item.po_number || autoPoNumber(quoteNumber, idx + 1),
          cost_code: item.cost_code || "",
          room: item.room || clientName || "",
          item_code: product?.sku || "",
          designer: product?.brand_name || "",
          product_name: product?.product_name || "—",
          finish_or_com: [product?.dimensions, product?.materials].filter(Boolean).join(" · "),
          quantity: item.quantity,
          unit_rrp_cents: unitRrp,
          unit_trade_cents: unitTrade,
          currency,
          lead_time_weeks: lead,
          deposit_pct: item.deposit_pct_override ?? 0.6,
          status: quoteStatus,
          supplier: product?.brand_name || "",
          notes: item.notes || "",
        };
      });

      await downloadProcurementWorkbook({
        meta: {
          project_name: clientName || quoteNumber,
          client_name: clientName || "—",
          designer_studio: clientCompany || "—",
          address: "—",
          revision: "Rev 1",
          quote_refs: [quoteNumber],
        },
        lines,
        fileName: `${quoteNumber}-procurement-${new Date().toISOString().slice(0, 10)}.xlsx`,
      });
      toast({ title: frenchCopy("Excel export ready"), description: frenchCopy("Procurement workbook downloaded.") });
    } catch (err: any) {
      toast({ title: frenchCopy("Export failed"), description: err?.message || "Unable to generate workbook.", variant: "destructive" });
    } finally {
      setExportingExcel(false);
    }
  };


  return (
    <div className="max-w-4xl">
      {/* Back + Project + Print — hidden in print */}
      <div className="flex items-center justify-between gap-3 mb-4 md:mb-6 print:hidden">
        <button data-felix-target="quote-back" onClick={onBack} className="inline-flex items-center gap-1.5 font-body text-xs text-muted-foreground hover:text-foreground transition-colors shrink-0">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline"><FrenchText text={"All Quotes"} /></span>
          <span className="sm:hidden"><FrenchText text={"Back"} /></span>
        </button>
        <div data-felix-target="quote-document-actions" className="flex items-center gap-2 flex-wrap justify-end">
          {canEditLines && (
            <ProjectPicker
              value={projectId}
              onChange={async (id) => {
                setProjectId(id);
                await supabase.from("trade_quotes").update({ project_id: id } as any).eq("id", quoteId);
                toast({ title: id ? "Quote assigned to project" : "Removed from project" });
              }}
              compact
            />
          )}
          <button
            onClick={handleExportExcel}
            disabled={exportingExcel || items.length === 0}
            className="inline-flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 border border-border rounded-md font-body text-xs text-foreground hover:bg-muted transition-colors disabled:opacity-40"
            title={frenchCopy("Procurement-grade Excel with PO numbers, lead times, deposit schedule and cost codes")}
          >
            {exportingExcel ? <DotCircleLoader size="sm" className="h-3.5 w-3.5" /> : <FileSpreadsheet className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline"><FrenchText text={"Export Excel"} /></span>
            <span className="sm:hidden"><FrenchText text={"Excel"} /></span>
          </button>
          <button
            onClick={handlePreviewPdf}
            disabled={items.length === 0 || previewLoading}
            className="inline-flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 border border-border rounded-md font-body text-xs text-foreground hover:bg-muted transition-colors disabled:opacity-40"
            title={frenchCopy("Preview the branded PDF before downloading")}
          >
            {previewLoading ? <DotCircleLoader size="sm" className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline"><FrenchText text={"Preview PDF"} /></span>
            <span className="sm:hidden"><FrenchText text={"Preview"} /></span>
          </button>
          <button
            onClick={handleDownloadPdf}
            disabled={items.length === 0}
            className="inline-flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 border border-border rounded-md font-body text-xs text-foreground hover:bg-muted transition-colors disabled:opacity-40"
            title={frenchCopy("Download a branded PDF — clean, no browser headers/footers")}
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline"><FrenchText text={"Download PDF"} /></span>
            <span className="sm:hidden"><FrenchText text={"PDF"} /></span>
          </button>
          {pdfSyncState !== "idle" && (
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-1 font-body text-[11px] ${
                pdfSyncState === "error" ? "text-destructive" : "text-muted-foreground"
              }`}
              title={frenchCopy("The client's emailed download link always serves the latest version of this quote")}
            >
              {pdfSyncState === "syncing" && <DotCircleLoader size="sm" className="h-3 w-3" />}
              {pdfSyncState === "syncing"
                ? frenchCopy("Updating client PDF…")
                : pdfSyncState === "synced"
                  ? frenchCopy("Client PDF up to date")
                  : frenchCopy("Client PDF not updated")}
            </span>
          )}
          {(() => {
            // Invoice / Proforma button — visible once the quote is confirmed.
            // agent_commission → "Tax Invoice" (issued to end client at MSRP, requires end-client billing).
            // net_buy          → "Proforma" (issued to designer firm at net, "For Resale" stamp).
            const showInvoice =
              !!billingMeta &&
              (quoteStatus === "confirmed" || quoteStatus === "deposit_paid" || quoteStatus === "paid");
            if (!showInvoice) return null;
            const isNet = billingMeta!.billing_mode === "net_buy";
            const label = isNet ? "Proforma" : "Tax Invoice";
            const longLabel = isNet ? "Download Proforma" : "Download Tax Invoice";
            const tip = isNet
              ? "Net-buy proforma for your studio records (FOR RESALE stamp). Invoice your client on your own paper."
              : "Tax invoice addressed to the end client at full MSRP. Maison Affluency is the seller of record.";
            return (
              <button
                onClick={handleDownloadInvoice}
                disabled={items.length === 0 || invoiceBusy}
                className="inline-flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 border border-border rounded-md font-body text-xs text-foreground hover:bg-muted transition-colors disabled:opacity-40"
                title={tip}
              >
                {invoiceBusy ? <DotCircleLoader size="sm" className="h-3.5 w-3.5" /> : <Printer className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{longLabel}</span>
                <span className="sm:hidden">{label}</span>
              </button>
            );
          })()}
          {(() => {
            const openPreview = async () => {
              if (items.length === 0 || emailPreviewLoading) return;
              setEmailPreviewLoading(true);
              try {
                const args = await buildPdfArgs();
                setQuoteReviewArgs(args);
                setReviewLineDiscounts(lineDiscounts.map((line) => line.discountCents));
                setEmailSubject(`Quote ${quoteNumber} from Maison Affluency${projectName ? ` — ${projectName}` : ""}`);
                setEmailBody(
                  `Dear ${(displayNameForContact(clientName, shipTo.email) || "Client").split(" ")[0]},\n\n` +
                  `Please use the secure PDF download link below to view quote ${quoteNumber}${projectName ? ` for ${projectName}` : ""}.\n\n` +
                  `Do let us know if you have any questions or would like to proceed.\n\n` +
                  `With kind regards,\nMaison Affluency`
                );
                setQuoteReviewOpen(true);
              } catch (err: any) {
                toast({ title: frenchCopy("Preview failed"), description: err?.message || "Could not build preview.", variant: "destructive" });
              } finally {
                setEmailPreviewLoading(false);
              }
            };
            return (
              <Button variant="outline" size="sm"
                onClick={openPreview}
                disabled={items.length === 0 || sendingEmail || emailPreviewLoading}
                className="font-body text-xs"
                title={frenchCopy("Review selected pieces, quantities and pricing")}
              >
                {emailPreviewLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
                <FrenchText text={"Review quote"} /></Button>
            );
          })()}
          {emailLog.length > 0 && (
            <button
              onClick={() => setEmailLogOpen((v) => !v)}
              className="inline-flex items-center gap-2 px-3 py-1.5 md:px-4 md:py-2 border border-border rounded-md font-body text-xs text-muted-foreground hover:bg-muted transition-colors"
              title={frenchCopy("View email send history")}
            >
              <HistoryIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline"><FrenchText text={"Email log ("} />{emailLog.length})</span>
              <span className="sm:hidden">{emailLog.length}</span>
            </button>
          )}
        </div>
      </div>

      {!isReadOnly && <QuoteBrandingControl branding={quoteBranding} adminPreview={isQuoteAdmin ? { active: previewTradeHeader, onChange: setPreviewTradeHeader } : undefined} />}

      {emailLogOpen && emailLog.length > 0 && (
        <div className="mb-4 md:mb-6 rounded-md border border-border bg-muted/30 px-4 py-3 print:hidden">
          <p className="font-body text-xs uppercase tracking-[0.12em] text-foreground mb-2"><FrenchText text={"Email send history"} /></p>
          <ul className="space-y-1.5">
            {emailLog.map((row) => (
              <li key={row.id} className="font-body text-xs text-muted-foreground flex flex-wrap gap-x-2">
                <span className="text-foreground">{new Date(row.created_at).toLocaleString()}</span>
                <span>→ {row.recipient_email}</span>
                <span><FrenchText text={"· by "} />{row.sent_by_email ?? frenchCopy("unknown admin")}</span>
                {row.note && <span className="italic">— {row.note}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Read-only mode banner */}
      {isReadOnly && (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 md:mb-6 flex items-start gap-3 rounded-md border border-border bg-muted/40 px-4 py-3 print:hidden"
        >
          <Lock className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0">
            <p className="font-body text-xs uppercase tracking-[0.12em] text-foreground">
              <FrenchText text={"Read-only mode"} /></p>
            <p className="font-body text-xs text-muted-foreground mt-1 leading-relaxed">
              {isCancelled
                ? frenchCopy("This quote has been cancelled and can no longer be edited.")
                : isFullyPaid
                ? frenchCopy("This quote is fully paid and locked. Procurement fields are preserved as a record.")
                : isDepositPaid
                ? frenchCopy("Deposit has been paid — line items, PO #, cost codes, lead times and deposit % are locked.")
                : isConfirmed
                ? frenchCopy("This quote has been confirmed. Edits are no longer permitted to keep procurement records consistent.")
                : isPriced
                ? frenchCopy("This quote has been priced and sent. Contact your concierge to request changes.")
                : frenchCopy("Editing is disabled for this quote.")}
            </p>
          </div>
        </div>
      )}

      {/* Quote document */}
      <fieldset disabled={isReadOnly || submittingQuote} className="min-w-0 w-full border border-border rounded-lg bg-background">
        {/* ===== HEADER — matches reference layout ===== */}
        <div className="border-b border-border p-4 md:p-6 lg:p-8">
          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto_247px] gap-4 md:gap-10">
            {/* Left: Title + Project + Client Name */}
            <div className="min-w-0">
              <h1 className="font-display text-2xl md:text-3xl lg:text-4xl text-foreground tracking-wide uppercase mb-2 md:mb-3">
                <FrenchText text={"Quote"} /></h1>
              <ProcurementStatusBadge state={procurement.state} />
              {projectName && (
                <div className="mb-2">
                  <span className="text-[10px] text-muted-foreground uppercase tracking-widest block"><FrenchText text={"Project"} /></span>
                  <p className="font-display text-sm text-foreground uppercase tracking-wider">{projectName}</p>
                  <QuoteWorkspaceClient quoteId={quoteId} projectId={projectId} onClientProfileChange={setWorkspaceClientProfile} />
                </div>
              )}
              <div className="my-3 max-w-sm print:hidden">
                {!projectName && <QuoteWorkspaceClient quoteId={quoteId} projectId={projectId} onClientProfileChange={setWorkspaceClientProfile} />}
                {!isReadOnly && <QuoteWorkspaceInvite projectId={projectId} quoteId={quoteId} label="Invite Collaborator to Review Invoice" showProjectLabel={false} />}
              </div>
              {!isDraft && (
                clientName && (
                  <div>
                    <span className="text-[10px] text-muted-foreground uppercase tracking-widest block"><FrenchText text={"Client"} /></span>
                    <p className="font-display text-sm text-foreground uppercase tracking-wider">
                      {displayNameForContact(clientName, shipTo.email)}
                    </p>
                  </div>
                )
              )}

              {!isDraft && shipToSameAsBill && (shipTo.email || shipTo.phone) && (
                <div className="mt-1 space-y-0.5 font-body text-xs text-foreground leading-relaxed break-words">
                  {shipTo.email && <p>{shipTo.email}</p>}
                  {shipTo.phone && <p><FrenchText text={"Tel: "} />{shipTo.phone}</p>}
                </div>
              )}
            </div>

              {/* Ship-to & Incoterm */}
              {isDraft ? (
                <div className="min-w-0 w-full pt-3 border-t border-border/60 md:col-span-3 md:order-4">
                  <label className="flex items-center gap-2 cursor-pointer mb-2">
                    <input
                      type="checkbox"
                      checked={useClientShippingAddress}
                      disabled={shippingAddressSaving || !workspaceClientProfile}
                      onChange={async (e) => {
                        const checked = e.target.checked;
                        const nextAddress = quoteShipToFromClient(checked, workspaceClientProfile);
                        const previousAddress = shipTo;
                        const previousSame = shipToSameAsBill;
                        const previousIncoterm = incoterm;
                        setUseClientShippingAddress(checked);
                        setShipTo(nextAddress);
                        setShipToSameAsBill(false);
                        setShipToOpen(true);
                        setShippingAddressSaving(true);
                        const patch = {
                          ship_to_same_as_bill: false,
                          ...Object.fromEntries(Object.entries(nextAddress).map(([key, value]) => [`ship_to_${key}`, value || null])),
                          ...(!incoterm ? { incoterm: "DAP" } : {}),
                        };
                        if (!incoterm) {
                          setIncoterm("DAP");
                        }
                        try {
                          const { error } = await supabase.from("trade_quotes").update(patch).eq("id", quoteId);
                          if (error) throw error;
                        } catch {
                          setUseClientShippingAddress(!checked);
                          setShipTo(previousAddress);
                          setShipToSameAsBill(previousSame);
                          setIncoterm(previousIncoterm);
                          toast({ title: frenchCopy("Delivery details not saved"), description: frenchCopy("Please try again."), variant: "destructive" });
                        } finally {
                          setShippingAddressSaving(false);
                        }
                      }}
                      className="h-3.5 w-3.5"
                    />
                    <span className="text-[10px] text-muted-foreground uppercase tracking-widest">
                      <FrenchText text={"Use client corporate address"} /></span>
                  </label>

                  {(
                    <div className="grid grid-cols-3 gap-x-4 gap-y-3">
                      <div className="min-w-0 col-span-3">
                        <span className="text-[10px] text-muted-foreground uppercase tracking-widest block mb-1"><FrenchText text={"Incoterm"} /></span>
                        <select
                          value={incoterm}
                          onChange={async (e) => {
                            const v = (e.target.value || "") as Incoterm | "";
                            setIncoterm(v);
                            await supabase.from("trade_quotes")
                              .update({ incoterm: v || null } as any)
                              .eq("id", quoteId);
                          }}
                          className="min-w-0 w-full h-8 rounded-sm border border-input bg-background px-2 text-xs font-body"
                        >
                          <option value="">—</option>
                          {INCOTERMS.map((ic) => (
                            <option key={ic} value={ic}>{ic}</option>
                          ))}
                        </select>
                      </div>

                      {(["name","attention","address1","address2","city","state","postal_code","country","phone","email","notes"] as const).map((key) => {
                        const labelMap: Record<string, string> = {
                          name: "Ship-to name / company",
                          attention: "Attention",
                          address1: "Address line 1",
                          address2: "Address line 2",
                          city: "City",
                          state: "State / region",
                          postal_code: "Postal code",
                          country: "Country",
                          phone: "Phone",
                          email: "Email",
                          notes: "Delivery notes",
                        };
                        const dbCol = `ship_to_${key}`;
                        return (
                          <div key={key} className={cn("min-w-0", key === "notes" ? "col-span-3" : key === "name" || key === "address1" ? "col-span-2" : "col-span-1")}>
                            <span className="text-[10px] text-muted-foreground uppercase tracking-normal block mb-0.5 break-words">{labelMap[key]}</span>
                            <input
                              type="text"
                              aria-label={labelMap[key]}
                              disabled={shippingAddressSaving}
                              value={key === "name" && !shipToNameEditing ? (displayNameForContact(shipTo.name, shipTo.email) || "") : (shipTo[key] || "")}
                              onFocus={() => {
                                if (key === "name") {
                                  shipToNameBeforeEdit.current = shipTo.name || "";
                                  setShipToNameEditing(true);
                                }
                              }}
                              onChange={(e) => {
                                setUseClientShippingAddress(false);
                                setShipTo((s) => ({ ...s, [key]: e.target.value }));
                                setShipToSameAsBill(false);
                              }}
                              onBlur={async (e) => {
                                if (key === "name") {
                                  setShipToNameEditing(false);
                                  // Merely focusing a formatted name must never rewrite the saved identity.
                                  if (e.target.value === shipToNameBeforeEdit.current) return;
                                }
                                const { error } = await supabase.from("trade_quotes")
                                  .update({ [dbCol]: e.target.value || null, ship_to_same_as_bill: false } as any)
                                  .eq("id", quoteId);
                                if (error) {
                                  console.error("ship_to save failed", dbCol, error);
                                  toast({ title: frenchCopy("Delivery details not saved"), description: error.message, variant: "destructive" });
                                }
                              }}
                              className="min-w-0 w-full h-8 rounded-sm border border-input bg-background px-2 text-xs font-body"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                !shipToSameAsBill && (
                  <div className="min-w-0 pt-3 border-t border-border/60 md:col-span-3 md:order-4">
                    <span className="text-[10px] text-muted-foreground uppercase tracking-widest block">
                      <FrenchText text={"Ship to "} />{incoterm ? `· ${incoterm}` : ""}
                    </span>
                    <p className="font-body text-xs text-foreground leading-relaxed">
                      {[displayNameForContact(shipTo.name, shipTo.email), shipTo.attention].filter(Boolean).join(" — ")}
                      {shipTo.address1 && <><br />{shipTo.address1}</>}
                      {shipTo.address2 && <><br />{shipTo.address2}</>}
                      {(shipTo.city || shipTo.postal_code) && <><br />{[shipTo.postal_code, shipTo.city].filter(Boolean).join(" ")}{shipTo.state ? `, ${shipTo.state}` : ""}</>}
                      {shipTo.country && <><br />{shipTo.country}</>}
                      {shipTo.country && inferredCountrySource && !shipTo.address1 && (
                        <span className="text-muted-foreground"> — <FrenchText text={`from the ${inferredCountrySource}; confirm with the client`} /></span>
                      )}
                      {shipTo.phone && <><br /><FrenchText text={"Tel: "} />{shipTo.phone}</>}
                      {shipTo.email && <><br />{shipTo.email}</>}
                    </p>
                    {shipTo.notes && (
                      <p className="font-body text-[11px] text-muted-foreground italic mt-1">{shipTo.notes}</p>
                    )}
                  </div>
                )
              )}
            {/* Middle: Date / Expiry / Number */}
            <div className="flex flex-wrap gap-x-6 gap-y-2 md:block md:space-y-2 text-sm font-body">
              <div>
                <span className="text-[10px] text-muted-foreground uppercase tracking-widest block"><FrenchText text={"Date"} /></span>
                {isDraft ? (
                  <input
                    type="date"
                    value={issueDate ?? sgtDay(quoteCreatedAt)}
                    onChange={(e) => setIssueDate(e.target.value || null)}
                    onBlur={async (e) => {
                      const v = e.target.value || null;
                      await supabase.from("trade_quotes").update({ issue_date: v } as any).eq("id", quoteId);
                    }}
                    className="bg-transparent border-b border-border focus:outline-hidden focus:border-primary text-foreground text-sm font-body py-0.5"
                  />
                ) : (
                  <span className="text-foreground">{formatDate(createdDate)}</span>
                )}
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground uppercase tracking-widest block"><FrenchText text={"Expiry"} /></span>
                <span className="text-foreground">{formatDate(expiryDate)}</span>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground uppercase tracking-widest block"><FrenchText text={"Quote Number"} /></span>
                <span className="text-foreground">{quoteNumber}</span>
              </div>
              <StatusBadge className="mt-1" />
              {(submittedAt || respondedAt || confirmedAtTs) && (
                <div className="mt-2 space-y-0.5 text-[10px] font-body text-muted-foreground print:hidden">
                  {submittedAt && (
                    <div><span className="uppercase tracking-widest"><FrenchText text={"Submitted"} /></span> · {formatDate(new Date(submittedAt))}</div>
                  )}
                  {respondedAt && (
                    <div><span className="uppercase tracking-widest"><FrenchText text={"Priced"} /></span> · {formatDate(new Date(respondedAt))}</div>
                  )}
                  {confirmedAtTs && (
                    <div><span className="uppercase tracking-widest"><FrenchText text={"Confirmed"} /></span> · {formatDate(new Date(confirmedAtTs))}</div>
                  )}
                </div>
              )}
            </div>

            {/* Right: Logo + Company details */}
            <QuoteBrandingHeader branding={quoteBranding} />
          </div>
        </div>

        {/* ===== Currency selector (draft only, hidden in print) ===== */}
        {isDraft && (
          <div className="border-b border-border px-4 md:px-6 lg:px-8 py-3 flex flex-wrap items-center gap-3 md:gap-6 print:hidden">
            <div className="flex items-center gap-3">
              <span className="font-body text-[10px] text-muted-foreground uppercase tracking-widest"><FrenchText text={"Currency"} /></span>
              <div className="relative">
                <button
                  data-testid="quote-currency-trigger"
                  onClick={() => setCurrencyOpen(!currencyOpen)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-md font-body text-xs text-foreground hover:bg-muted transition-colors"
                >
                  {currencySymbol(currency)} {currency}
                  <ChevronDown className="h-3 w-3 text-muted-foreground" />
                </button>
                {currencyOpen && (
                  <div className="absolute top-full left-0 mt-1 bg-background border border-border rounded-md shadow-lg z-10 min-w-[120px]">
                    {CURRENCIES.map((c) => (
                      <button
                        key={c}
                        data-testid={`quote-currency-option-${c}`}
                        onClick={() => handleCurrencyChange(c)}
                        className={`block w-full text-left px-3 py-2 font-body text-xs hover:bg-muted transition-colors ${
                          c === currency ? "text-primary font-medium" : "text-foreground"
                        }`}
                      >
                        {currencySymbol(c)} {c}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {fxSource !== "identity" && <FxSourceBadge source={fxSource} />}
            </div>
            {fxPairs.length > 0 && <FxAppliedRates pairs={fxPairs} className="mt-1" />}
            {fxPairs.length > 0 && !clientSafe && (
              <button
                onClick={refreshFxRates}
                disabled={fxRefreshing}
                className="mt-1 inline-flex items-center gap-1.5 font-body text-[10px] uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
                title={frenchCopy("Fetch the latest live FX rate and recalculate converted prices, shipping and totals")}
                aria-label={frenchCopy("Refresh FX rate and recalculate totals")}
              >
                <RefreshCw className={`h-3 w-3 ${fxRefreshing ? "animate-spin" : ""}`} />
                {fxRefreshing ? frenchCopy("Refreshing FX…") : frenchCopy("Refresh FX rate")}
              </button>
            )}



            {!clientSafe && <div className="flex items-center gap-4 flex-wrap">
              <button
                onClick={() => !isMsrpOnly && !isPrivateQuote && setTradeDiscount(!tradeDiscount)}
                disabled={isMsrpOnly || isPrivateQuote}
                title={isMsrpOnly ? frenchCopy("Trade discount is disabled on MSRP-only quotes") : undefined}
                className={`flex items-center gap-2 ${isMsrpOnly ? "opacity-50 cursor-not-allowed" : ""}`}
              >
                <div className={`relative w-8 h-[18px] rounded-full transition-colors ${tradeDiscountApplies ? "bg-foreground" : "bg-border"}`}>
                  <div className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-background shadow-sm transition-transform ${tradeDiscountApplies ? "translate-x-[14px]" : "translate-x-[2px]"}`} />
                </div>
                <span className="font-body text-[10px] text-muted-foreground uppercase tracking-widest">
                  <FrenchText text={"Trade discount"} /></span>
                {tradeDiscountApplies && <span className="font-body text-[10px] text-foreground uppercase tracking-widest">
                  · {isMsrpOnly ? frenchCopy("n/a — MSRP only") : `${tierLabel} ${tradeDiscountLabel}`}
                </span>}
              </button>

              {isPrivateQuote && <Button
                variant="outline"
                aria-pressed={privateDiscountEnabled}
                disabled={!isDraft || privateDiscountSaving}
                onClick={async () => {
                  const next = !privateDiscountEnabled;
                  setPrivateDiscountSaving(true);
                  try {
                    const { data, error } = await supabase.from("trade_quotes")
                      .update({ private_discount_enabled: next })
                      .eq("id", quoteId).eq("status", "draft").eq("quote_kind", "public")
                      .select("id").single();
                    if (error || !data) throw error || new Error("Quote not editable");
                    setPrivateDiscountEnabled(next);
                    setTradeDiscount(false);
                  } catch {
                    toast({ title: "Discount not saved", description: "Please try again. The saved quote is unchanged.", variant: "destructive" });
                  } finally { setPrivateDiscountSaving(false); }
                }}
              >{privateDiscountSaving ? "Saving discount…" : "Private-client discount — 5%"}{privateDiscountEnabled ? " · On" : " · Off"}</Button>}

              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setGstUserTouched(true); setGstEnabled(!gstEnabled); }}
                  className="flex items-center gap-2"
                >
                  <div className={`relative w-8 h-[18px] rounded-full transition-colors ${gstEnabled ? "bg-foreground" : "bg-border"}`}>
                    <div className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-background shadow-sm transition-transform ${gstEnabled ? "translate-x-[14px]" : "translate-x-[2px]"}`} />
                  </div>
                  <span className="font-body text-[10px] text-muted-foreground uppercase tracking-widest">{taxLabel}</span>
                </button>
                {gstEnabled && (
                  editingGstRate ? (
                    <input
                      type="number"
                      value={gstRate}
                      onChange={(e) => { setGstUserTouched(true); setGstRate(Math.max(0, Math.min(100, Number(e.target.value)))); }}
                      onBlur={() => setEditingGstRate(false)}
                      onKeyDown={(e) => e.key === "Enter" && setEditingGstRate(false)}
                      autoFocus
                      className="w-12 font-body text-[10px] text-foreground bg-transparent border-b border-foreground outline-hidden text-center"
                    />
                  ) : (
                    <button
                      onClick={() => setEditingGstRate(true)}
                      className="font-body text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                      title={frenchCopy("Click to edit tax rate")}
                    >
                      ({gstRate}%)
                    </button>
                  )
                )}
              </div>
            </div>}

            {!clientSafe && tradeDiscountApplies && tierConfig && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-body text-[10px] text-muted-foreground">
                <span className="uppercase tracking-widest"><FrenchText text={"Tiers:"} /></span>
                {(["silver","gold","platinum"] as const).map((t) => {
                  const c = tierConfig[t];
                  const pct = `${(c.discount_pct * 100).toFixed(c.discount_pct * 100 % 1 === 0 ? 0 : 1)}%`;
                  const min = c.min_spend_cents > 0
                    ? `from ${(c.min_spend_cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })} ${currency}`
                    : "entry";
                  const active = t === currentTier;
                  return (
                    <span key={t} className={active ? "text-foreground" : ""}>
                      <span className={active ? "font-medium" : ""}>{c.label}</span>{" "}
                      <span className="opacity-70">{pct} · {min}</span>
                      {active && <span className="ml-1 uppercase tracking-widest"><FrenchText text={"(you)"} /></span>}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {isDraft && !clientSafe && (
          <div className="border-b border-border px-4 py-4 md:px-6 lg:px-8 print:hidden">
            <div className="flex flex-wrap items-end gap-4">
              <label className="space-y-1">
                <span className="block font-body text-[10px] uppercase tracking-widest text-muted-foreground"><FrenchText text={"PDF locale"} /></span>
                <select
                  value={quotePdfLocale ?? "inherit"}
                  onChange={async (event) => {
                    const next = event.target.value === "inherit" ? null : normalizePdfLocale(event.target.value);
                    setQuotePdfLocale(next);
                    await supabase.from("trade_quotes").update({ pdf_locale: next }).eq("id", quoteId);
                  }}
                  className="h-9 min-w-56 rounded-md border border-input bg-background px-3 font-body text-xs text-foreground"
                >
                  <option value="inherit"><FrenchText text={"Studio default — "} />{PDF_LOCALE_LABELS[normalizePdfLocale(currentStudio?.pdf_locale)]}</option>
                  {PDF_LOCALE_PRESETS.map((preset) => <option key={preset} value={preset}>{PDF_LOCALE_LABELS[preset]}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="block font-body text-[10px] uppercase tracking-widest text-muted-foreground"><FrenchText text={"Proforma ledger"} /></span>
                <select
                  value={ceilingMode}
                  onChange={async (event) => {
                    const mode = event.target.value as "inherit" | "itemized" | "target_ceiling";
                    setCeilingMode(mode);
                    await supabase.from("trade_quotes").update({ ceiling_ledger_mode: mode }).eq("id", quoteId);
                  }}
                  className="h-9 min-w-44 rounded-md border border-input bg-background px-3 font-body text-xs text-foreground"
                >
                  <option value="inherit"><FrenchText text={"Project default"} /></option>
                  <option value="itemized"><FrenchText text={"Itemized products"} /></option>
                  <option value="target_ceiling"><FrenchText text={"Target ceiling"} /></option>
                </select>
              </label>
              {ceilingBudgetActive && (
                <>
                  <label className="space-y-1">
                    <span className="block font-body text-[10px] uppercase tracking-widest text-muted-foreground"><FrenchText text={"Target ceiling ("} />{currency})</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={effectiveCeilingCents ? effectiveCeilingCents / 100 : ""}
                      onChange={(event) => setQuoteCeilingCents(event.target.value ? Math.round(Number(event.target.value) * 100) : null)}
                      onBlur={async () => {
                        await supabase.from("trade_quotes").update({ target_ceiling_cents: quoteCeilingCents, ceiling_currency: currency }).eq("id", quoteId);
                      }}
                      className="h-9 w-40 rounded-md border border-input bg-background px-3 font-body text-xs text-foreground"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="block font-body text-[10px] uppercase tracking-widest text-muted-foreground"><FrenchText text={"Client markup %"} /></span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={effectiveCeilingMarkupPct}
                      onChange={(event) => setQuoteMarkupPct(Number(event.target.value))}
                      onBlur={async () => {
                        await supabase.from("trade_quotes").update({ client_markup_pct: quoteMarkupPct }).eq("id", quoteId);
                      }}
                      className="h-9 w-28 rounded-md border border-input bg-background px-3 font-body text-xs text-foreground"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="block font-body text-[10px] uppercase tracking-widest text-muted-foreground"><FrenchText text={"Trade discount %"} /></span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={effectiveCeilingDiscountPct}
                      onChange={(event) => setQuoteCeilingDiscountPct(Number(event.target.value))}
                      onBlur={async () => {
                        await supabase.from("trade_quotes").update({ ceiling_trade_discount_pct: quoteCeilingDiscountPct, ceiling_tier_label: effectiveCeilingTierLabel }).eq("id", quoteId);
                      }}
                      className="h-9 w-28 rounded-md border border-input bg-background px-3 font-body text-xs text-foreground"
                    />
                  </label>
                  {projectId && (
                    <button
                      type="button"
                      onClick={async () => {
                        const { error } = await supabase.from("projects").update({
                          ceiling_ledger_enabled: true,
                          target_ceiling_cents: effectiveCeilingCents,
                          ceiling_currency: currency,
                          client_markup_pct: effectiveCeilingMarkupPct,
                          ceiling_trade_discount_pct: effectiveCeilingDiscountPct,
                          ceiling_tier_label: effectiveCeilingTierLabel,
                        }).eq("id", projectId);
                        if (error) {
                          toast({ title: frenchCopy("Project default not saved"), description: error.message, variant: "destructive" });
                          return;
                        }
                        setProjectCeilingDefaults({
                          enabled: true,
                          targetCents: effectiveCeilingCents,
                          markupPct: effectiveCeilingMarkupPct,
                          discountPct: effectiveCeilingDiscountPct,
                          tierLabel: effectiveCeilingTierLabel,
                        });
                        toast({ title: frenchCopy("Project ceiling default saved") });
                      }}
                      className="h-9 rounded-md border border-border px-3 font-body text-[10px] uppercase tracking-widest text-foreground transition-colors hover:bg-muted"
                    >
                      <FrenchText text={"Save as project default"} /></button>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {ceilingBudgetActive && (
          <div className="border-b border-border bg-muted/20 px-4 py-6 md:px-6 lg:px-8 print:hidden" aria-live="polite">
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-3">
                <h2 className="font-body text-[11px] uppercase tracking-widest text-foreground"><FrenchText text={"Target Ceiling Budget Summary"} /></h2>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 font-body text-[9px] uppercase tracking-widest text-muted-foreground">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                  <FrenchText text={"Live PDF preview"} /></span>
              </div>
              <span className="font-body text-[10px] uppercase tracking-widest text-muted-foreground">{effectiveCeilingTierLabel} {effectiveCeilingDiscountPct.toFixed(2)}%</span>
            </div>
            {effectiveCeilingCents > 0 ? (
              <div className="ml-auto max-w-xl space-y-2 font-body text-xs font-light">
                {([
                  ["Target Client Ceiling Budget", ceilingBudget.targetCeilingCents],
                  [`Designer Net Profit Margin (${effectiveCeilingMarkupPct.toFixed(2)}%)`, ceilingBudget.designerNetProfitCents],
                  ["Max Allowed Designer Cost", ceilingBudget.maxDesignerCostCents],
                  [`Trade Sourcing Markdown (${effectiveCeilingTierLabel} ${effectiveCeilingDiscountPct.toFixed(2)}%)`, -ceilingBudget.tradeSourcingMarkdownCents],
                  ["Net Purchasing Sourcing Budget", ceilingBudget.netPurchasingBudgetCents],
                ] as [string, number][]).map(([label, value], index) => (
                  <div key={label} className={cn("flex justify-between gap-8", index === 0 && "pb-2 text-sm text-foreground", index === 4 ? "border-t border-foreground pt-3 text-foreground" : index !== 0 && "text-muted-foreground")}>
                    <span>{label}</span>
                    <span className="tabular-nums text-foreground">{value < 0 ? "- " : ""}{formatPdfMoney(Math.abs(value), currency, effectivePdfLocale)}</span>
                  </div>
                ))}
                <div className="mt-4 grid grid-cols-2 gap-4 border-t border-border pt-3 text-muted-foreground">
                  <div className="flex justify-between gap-4">
                    <span><FrenchText text={"Deposit (60%)"} /></span>
                    <span className="tabular-nums text-foreground">{formatPdfMoney(Math.round(ceilingBudget.targetCeilingCents * 0.6), currency, effectivePdfLocale)}</span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span><FrenchText text={"Balance (40%)"} /></span>
                    <span className="tabular-nums text-foreground">{formatPdfMoney(ceilingBudget.targetCeilingCents - Math.round(ceilingBudget.targetCeilingCents * 0.6), currency, effectivePdfLocale)}</span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="font-body text-xs text-muted-foreground"><FrenchText text={"Enter a target ceiling above to preview the ledger."} /></p>
            )}
          </div>
        )}

        {/* ===== Line items ===== */}
        <div className="p-4 md:p-6 lg:p-8">
          {loading ? (
            <div className="divide-y divide-border">
              {Array.from({ length: 3 }).map((_, i) => <QuoteItemSkeleton key={i} />)}
            </div>
          ) : items.length === 0 ? (
            <div className="border border-dashed border-border rounded-lg p-8 md:p-12 text-center">
              <Package className="h-6 w-6 text-muted-foreground/40 mx-auto mb-2" />
              <p className="font-body text-sm text-muted-foreground mb-1"><FrenchText text={"No items in this quote"} /></p>
              <p className="font-body text-[10px] text-muted-foreground mb-4">
                <FrenchText text={"Add a product below, or pick more from the Trade Gallery."} /></p>
              <div className="max-w-sm mx-auto print:hidden">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1 min-w-0">
                    <AlphabetProductPicker
                      items={productOptions}
                      value={pendingProductId}
                      onChange={setPendingProductId}
                      placeholder={productOptions.length === 0 ? frenchCopy("Loading catalogue…") : frenchCopy("Pick a product (A → Designer → Item)")}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAddProduct(pendingProductId)}
                    disabled={!pendingProductId || addingProduct || (pendingNeedsVariant && pendingVariantIdx === null)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-foreground text-background rounded-md font-body text-xs uppercase tracking-wider hover:bg-foreground/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                  >
                    {addingProduct ? <DotCircleLoader size="sm" className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    <FrenchText text={"Add"} /></button>
                </div>
                {pendingNeedsVariant && (
                  <div className="mt-2 text-left">
                    <label className="block font-body text-[10px] text-muted-foreground uppercase tracking-widest mb-1">
                      <FrenchText text={"Size / finish"} /></label>
                    <select
                      value={pendingVariantIdx === null ? "" : String(pendingVariantIdx)}
                      onChange={(e) => setPendingVariantIdx(e.target.value === "" ? null : Number(e.target.value))}
                      className="w-full rounded-md border border-border bg-background px-3 py-2 font-body text-xs"
                    >
                      <option value=""><FrenchText text={"Select a variant…"} /></option>
                      {pendingVariants!.variants.map((v, i) => (
                        <option key={`${v.label}-${i}`} value={i}>
                          {v.label}
                          {typeof v.price_cents === "number" && v.price_cents > 0
                            ? ` — ${(pendingVariants!.currency || currency)} ${(v.price_cents / 100).toLocaleString()}`
                            : ""}
                        </option>
                      ))}
                    </select>
                    {pendingVariantIdx !== null && (() => {
                      if (pendingSwatchLoading) {
                        return (
                          <div className="mt-2 flex items-center gap-2 text-muted-foreground">
                            <DotCircleLoader size="sm" />
                            <span className="font-body text-[10px] italic"><FrenchText text={"Loading swatches…"} /></span>
                          </div>
                        );
                      }
                      if (pendingSwatchLib.length === 0) return null;
                      const variant = pendingVariants!.variants[pendingVariantIdx];
                      const matched = findQuoteFinishSwatches(variant, pendingSwatchLib);
                      return (
                        <div className="mt-2">
                          {matched.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-2">
                              {matched.map((s, si) => (
                                <div key={`${s.name}-${si}`} className="flex items-center gap-1.5 rounded-full border border-border bg-background px-1.5 py-1">
                                  <img
                                    src={s.image_url ?? undefined}
                                    alt={s.name}
                                    className="h-6 w-6 rounded-full object-cover border border-border/60"
                                    loading="lazy"
                                  />
                                  <span className="font-body text-[10px] text-muted-foreground pr-1">{s.name}</span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="font-body text-[10px] text-muted-foreground/80 italic">
                              <FrenchText text={"No swatch thumbnails available for this finish."} /></p>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

            </div>
          ) : (
            <>
              {/* Table header */}
               <div className="hidden md:grid grid-cols-[minmax(0,1fr)_100px_120px_130px] gap-4 pb-3 border-b border-border">
                <span className="font-body text-[10px] text-muted-foreground uppercase tracking-widest"><FrenchText text={"Description"} /></span>
                <span className="font-body text-[10px] text-muted-foreground uppercase tracking-widest text-center"><FrenchText text={"Qty"} /></span>
                <span className="font-body text-[10px] text-muted-foreground uppercase tracking-widest text-right"><FrenchText text={"Unit Price"} /></span>
                <span className="font-body text-[10px] text-muted-foreground uppercase tracking-widest text-right"><FrenchText text={"Amount "} />{currency}</span>
              </div>

              {/* Datalist of existing rooms in this quote, for the per-line input. */}
              <datalist id={`rooms-${quoteId}`}>
                {Array.from(new Set(items.map((i) => (i.room || "").trim()).filter(Boolean))).map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>

              {/* Items — grouped by room. Items with no room go under "Unassigned". */}
              {(() => {
                const groups = new Map<string, typeof items>();
                for (const it of items) {
                  const k = (it.room || "").trim() || "Unassigned";
                  if (!groups.has(k)) groups.set(k, [] as any);
                  groups.get(k)!.push(it);
                }
                // Stable order: known rooms in first-appearance order, then "Unassigned" last.
                const keys = Array.from(groups.keys()).sort((a, b) => {
                  if (a === "Unassigned") return 1;
                  if (b === "Unassigned") return -1;
                  return 0;
                });
                // No rooms at all (e.g. a private client's single item): no room heading.
                const roomless = keys.length === 1 && keys[0] === "Unassigned";
                return keys.map((roomKey) => {
                  const groupItems = groups.get(roomKey)!;
                  const groupSubtotal = groupItems.reduce((sum, it) => {
                    const raw = it.unit_price_cents ?? catalogSourcePriceCents(it) ?? null;
                    const u = convertCents(raw, itemPriceCurrency(it, currency), currency);
                    return sum + (u ? u * it.quantity : 0);
                  }, 0);
                  return (
                    <div key={roomKey} className="border-t border-border first:border-t-0">
                      {!roomless && <div className="flex items-center justify-between gap-3 pt-4 pb-2">
                        <h3 className="font-display text-[11px] md:text-xs text-foreground uppercase tracking-widest">
                          {roomKey === "Unassigned" ? frenchCopy("Other items") : roomKey}
                          <span className="ml-2 font-body text-[10px] text-muted-foreground normal-case tracking-normal">
                            · {groupItems.length} {groupItems.length === 1 ? frenchCopy("item") : frenchCopy("items")}
                          </span>
                        </h3>
                        <span className="font-body text-[10px] md:text-[11px] text-muted-foreground tabular-nums">
                          {groupSubtotal > 0 ? `${currencySymbol(currency)} ${formatPriceRaw(groupSubtotal, currency)}` : ""}
                        </span>
                      </div>}
                      <div className="divide-y divide-border">
                        {groupItems.map((item) => {
                  const product = item.trade_products;
                  const rawUnitPrice = item.unit_price_cents ?? catalogSourcePriceCents(item) ?? null;
                  const credits = productAttribution({ title: product?.product_name || "Unknown Product", designerName: product?.designer_name, brandName: product?.brand_name, houseName: product?.house_name, edition: item.edition });
                  const unitPrice = convertCents(rawUnitPrice, itemPriceCurrency(item, currency), currency);
                  const lineTotal = unitPrice ? unitPrice * item.quantity : null;
                  // Brand margin cap actively suppressing this line's discount.
                  const marginCapped = discountApplies && cappedLineIds.has(item.id);
                  const lineImageUrl = item.image_url ?? product?.image_url ?? null;

                  return (
                    <div key={item.id} className="py-3 md:py-4 md:grid md:grid-cols-[minmax(0,1fr)_100px_120px_130px] md:gap-4 md:items-start">
                      <div className="flex gap-3 md:gap-4 min-w-0">
                        <div className="shrink-0 flex w-28 md:w-36 flex-col gap-2">
                          <div className="w-28 h-28 md:w-36 md:h-36 rounded bg-muted/30 overflow-hidden shrink-0">
                            {lineImageUrl ? (
                              <img src={lineImageUrl} alt={product?.product_name || frenchCopy("Quote item")} className="w-full h-full object-cover" loading="lazy" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <Package className="h-4 w-4 md:h-5 md:w-5 text-muted-foreground/30" />
                              </div>
                            )}
                          </div>
                          {/* Swatch thumbnails below main image — mirror the PDF layout */}
                          {(() => {
                            const swatchList = (item as any).variant_swatches?.length
                              ? (item as any).variant_swatches
                              : ((item as any).wood_fabric?.image_url ? [(item as any).wood_fabric] : []);
                            const hasFabricTile = (() => {
                              const fabric: any = (item as any).fabric;
                              if (!fabric?.image_url) return false;
                              const already = ((item as any).variant_swatches || []).some(
                                (s: any) =>
                                  (s?.image_url && s.image_url === fabric.image_url) ||
                                  (s?.fabric_id && (item as any).fabric_id && s.fabric_id === (item as any).fabric_id) ||
                                  (s?.name && fabric?.name && String(s.name).trim().toLowerCase() === String(fabric.name).trim().toLowerCase()),
                              );
                              return !already;
                            })();
                            if (swatchList.length === 0 && !hasFabricTile) return null;
                             return (
                               <p className="font-body text-[10px] text-muted-foreground">
                                 <FrenchText text={"Finishes:"} /></p>
                             );
                          })()}
                          <div className="grid w-28 md:w-36 grid-cols-2 gap-2 pb-3">
                            {((item as any).variant_swatches?.length
                              ? (item as any).variant_swatches
                              : ((item as any).wood_fabric?.image_url ? [(item as any).wood_fabric] : [])
                            ).map((swatch: any) => (
                              <div className="relative group min-w-0" key={swatch.image_url || swatch.name}>
                                <img
                                  src={swatch.image_url}
                                  alt={swatch.name || frenchCopy("Finish")}
                                  className="w-full aspect-square rounded object-cover ring-1 ring-border"
                                  loading="lazy"
                                />
                                {swatch.name && (
                                  <p className="mt-1 font-body text-[9px] leading-tight text-muted-foreground break-words">
                                    {swatch.name}
                                  </p>
                                )}
                              </div>
                            ))}
                            {(() => {
                              // Suppress this fabric tile when the same swatch
                              // is already present in variant_swatches (fabric_id
                              // is pushed into variant_swatches by pushExplicit),
                              // otherwise we render the fabric twice.
                              const fabric: any = (item as any).fabric;
                              if (!fabric?.image_url) return null;
                              const already = ((item as any).variant_swatches || []).some(
                                (s: any) =>
                                  (s?.image_url && s.image_url === fabric.image_url) ||
                                  (s?.fabric_id && (item as any).fabric_id && s.fabric_id === (item as any).fabric_id) ||
                                  (s?.name && fabric?.name && String(s.name).trim().toLowerCase() === String(fabric.name).trim().toLowerCase()),
                              );
                              if (already) return null;
                              return (
                                <div className="relative group min-w-0">
                                  <img
                                    src={fabric.image_url}
                                    alt={fabric?.name || frenchCopy("Fabric")}
                                    className="w-full aspect-square rounded object-cover ring-1 ring-border"
                                    loading="lazy"
                                  />
                                  {fabric?.name && (
                                    <p className="mt-1 font-body text-[9px] leading-tight text-muted-foreground break-words">
                                      {fabric.name}
                                    </p>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-body text-[10px] text-muted-foreground uppercase tracking-wider truncate">
                            {credits.designer}
                          </p>
                          <h4 className="font-display text-xs md:text-sm text-foreground leading-tight break-words mt-0.5">
                            {credits.title}
                          </h4>
                          {(() => {
                            // Split the variant label into finish tokens and
                            // dimension tokens so the legend renders on two
                            // clean lines with dual units (cm | in), matching
                            // the PDF composer.
                            const { finish: finishOnly, dims: dimsFromVariant } = splitFinishAndDimensions(item.variant_label);
                            const dimsSource = dimsFromVariant || (product?.dimensions ? String(product.dimensions).trim() : "");
                            const dimsMetric = dimsSource ? formatDimensionsMultiline(dimsSource) : "";
                            const dimsImp = dimsSource ? formatImperialDimensions(dimsSource) : null;
                            return (
                              <>
                                {finishOnly && (
                                  <p className="font-body text-[10px] md:text-[11px] text-foreground/90 mt-1 break-words">
                                    <span className="text-muted-foreground"><FrenchText text={"Finish:"} /></span> {finishOnly}
                                  </p>
                                )}
                                {(() => {
                                  const sizeOptions = sizeOptionsFor(item);
                                  if (sizeOptions.length === 0) return null;
                                  const busy = sizeSaving === item.id;
                                  const optionCcy = product?.currency || currency;
                                  return (
                                    <div role="alert" className="mt-2 rounded-md border border-destructive/40 bg-destructive/5 p-2 font-body text-[10px] md:text-[11px] text-foreground">
                                      <p className="font-medium"><FrenchText text={"Size not selected by the client"} /></p>
                                      <p className="text-muted-foreground"><FrenchText text={"The price shown is the piece's starting price, not this finish. Choose a size, or quote every size."} /></p>
                                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                                        {sizeOptions.map((option) => (
                                          <button
                                            key={option.label}
                                            type="button"
                                            disabled={busy}
                                            onClick={() => applyRequestedSizes(item, [option])}
                                            className="rounded-md border border-border bg-background px-2 py-1 text-left hover:border-foreground disabled:opacity-50"
                                          >
                                            {option.size}{option.priceCents != null ? ` · ${formatPriceRaw(option.priceCents, optionCcy)} ${optionCcy}` : ""}
                                          </button>
                                        ))}
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() => applyRequestedSizes(item, sizeOptions)}
                                          className="rounded-md border border-foreground bg-foreground px-2 py-1 text-background disabled:opacity-50"
                                        >
                                          <FrenchText text={`Quote all ${sizeOptions.length} sizes`} />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })()}
                                {dimsMetric && (
                                  <p className="font-body text-[10px] md:text-[11px] text-muted-foreground mt-1 break-words">
                                    <span className="text-muted-foreground"><FrenchText text={"Dimensions:"} /></span>{" "}
                                    <span className="whitespace-nowrap">{dimsMetric}</span>
                                    {dimsImp ? (
                                      <>
                                        {" "}<span className="text-muted-foreground/80 whitespace-nowrap">| {dimsImp}</span>
                                      </>
                                    ) : null}
                                  </p>
                                )}
                              </>
                            );
                          })()}
                          {((item as any).fabric_upcharge_cents) && (() => {
                            const upcharge = (item as any).fabric_upcharge_cents as number | null;
                            const f: any = (item as any).fabric;
                            const ccy = ((item as any).fabric_currency as string | null) || f?.currency || "EUR";
                            const meters = (item as any).fabric_meters as number | null;
                            const sym = ccy === "EUR" ? "€" : ccy === "USD" ? "$" : ccy === "GBP" ? "£" : ccy === "SGD" ? "S$" : ccy + " ";
                            if (!upcharge) return null;
                            return (
                              <p className="font-body text-[10px] md:text-[11px] text-foreground/90 mt-1 break-words">
                                <span className="text-muted-foreground"><FrenchText text={"Fabric upcharge:"} /></span>{" "}
                                <span className="text-primary font-medium">+{sym}{(upcharge / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                                {meters ? <span className="text-muted-foreground"> ({meters} m)</span> : null}
                                {f?.tier ? <span className="text-muted-foreground"> <FrenchText text={" · CAT "} />{f.tier}</span> : null}
                              </p>
                            );
                          })()}

                          {!item.variant_label && product?.materials && <p className="font-body text-[10px] md:text-[11px] text-muted-foreground break-words">{product.materials}</p>}
                          {item.edition && <p className="font-body text-[10px] md:text-[11px] text-foreground/80 italic mt-0.5 break-words"><FrenchText text={"Edition: "} />{String(item.edition).replace(/^edition\s*[:\-—]?\s*/i, "").trim()}</p>}
                          {(() => {
                            const ov = getLeadWeeksOverride(item.lead_time_weeks_override);
                            const cls = "font-body text-[10px] md:text-[11px] text-muted-foreground break-words mt-2";
                            if (ov === 0) return <p className="font-body text-[10px] md:text-[11px] text-emerald-700 font-medium break-words mt-2"><FrenchText text={"In stock"} /></p>;
                            if (ov && ov > 0) return <p className={cls}><FrenchText text={"Product Lead Time: "} />{ov} <FrenchText text={" weeks"} /></p>;
                            return product?.lead_time ? <p className={cls}><FrenchText text={"Product Lead Time: "} />{product.lead_time}</p> : null;
                          })()}
                          {editingNotesId === item.id ? (
                            <div className="mt-1.5" onClick={(e) => e.stopPropagation()}>
                              <textarea
                                ref={notesTextareaRef}
                                rows={2}
                                value={editingNotesValue}
                                onChange={(e) => setEditingNotesValue(e.target.value)}
                                onBlur={() => commitEditNotes(item.id)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                                    e.preventDefault();
                                    commitEditNotes(item.id);
                                  } else if (e.key === "Escape") {
                                    cancelEditNotes();
                                  }
                                }}
                                placeholder={frenchCopy("Exception or spec note…")}
                                className="w-full font-body text-[11px] text-foreground bg-background border border-border rounded px-2 py-1.5 focus:border-foreground/50 outline-hidden resize-y"
                                autoFocus
                              />
                              <span className="font-body text-[9px] text-muted-foreground/60"><FrenchText text={"Ctrl+Enter to save · Esc to cancel"} /></span>
                            </div>
                          ) : (
                            <>
                              {item.notes ? (
                                <button
                                  onClick={() => canEditLines ? startEditNotes(item.id, item.notes) : undefined}
                                  className={`block text-left w-full font-body text-[10px] md:text-[11px] text-muted-foreground/70 italic mt-1 break-words ${canEditLines ? "cursor-text hover:text-muted-foreground" : ""}`}
                                  title={canEditLines ? frenchCopy("Click to edit notes") : undefined}
                                >
                                  {item.notes}
                                </button>
                              ) : canEditLines ? (
                                <button
                                  onClick={() => startEditNotes(item.id, item.notes)}
                                  className="inline-flex items-center gap-1 font-body text-[10px] text-muted-foreground/60 hover:text-muted-foreground mt-1.5 transition-colors"
                                >
                                  <Edit3 className="h-3 w-3" /> <FrenchText text={" Add notes"} /></button>
                              ) : null}
                            </>
                          )}
                          {(() => {
                            const internalNotes = (item as any).internal_notes as string | null | undefined;
                            if (editingInternalNotesId === item.id) {
                              return (
                                <div className="mt-1.5 rounded border border-amber-500/30 bg-amber-500/5 p-1.5" onClick={(e) => e.stopPropagation()}>
                                  <div className="flex items-center gap-1 mb-1">
                                    <Lock className="h-2.5 w-2.5 text-amber-600" />
                                    <span className="font-body text-[9px] uppercase tracking-wider text-amber-700"><FrenchText text={"Internal note · not shown to client"} /></span>
                                  </div>
                                  <textarea
                                    ref={internalNotesTextareaRef}
                                    rows={2}
                                    value={editingInternalNotesValue}
                                    onChange={(e) => setEditingInternalNotesValue(e.target.value)}
                                    onBlur={() => commitEditInternalNotes(item.id)}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                                        e.preventDefault();
                                        commitEditInternalNotes(item.id);
                                      } else if (e.key === "Escape") {
                                        cancelEditInternalNotes();
                                      }
                                    }}
                                    placeholder={frenchCopy("Private exception, margin note, supplier issue…")}
                                    className="w-full font-body text-[11px] text-foreground bg-background border border-amber-500/30 rounded px-2 py-1.5 focus:border-amber-500/60 outline-hidden resize-y"
                                    autoFocus
                                  />
                                  <span className="font-body text-[9px] text-muted-foreground/60"><FrenchText text={"Ctrl+Enter to save · Esc to cancel"} /></span>
                                </div>
                              );
                            }
                            if (internalNotes) {
                              return (
                                <button
                                  onClick={() => canEditLines ? startEditInternalNotes(item.id, internalNotes) : undefined}
                                  className={`mt-1.5 flex items-start gap-1 text-left w-full rounded border border-amber-500/30 bg-amber-500/5 px-1.5 py-1 ${canEditLines ? "cursor-text hover:bg-amber-500/10" : ""}`}
                                  title={canEditLines ? frenchCopy("Internal note — click to edit") : frenchCopy("Internal note")}
                                >
                                  <Lock className="h-2.5 w-2.5 text-amber-600 mt-0.5 shrink-0" />
                                  <span className="font-body text-[10px] md:text-[11px] text-amber-900/80 italic break-words">{internalNotes}</span>
                                </button>
                              );
                            }
                            if (canEditLines) {
                              return (
                                <button
                                  onClick={() => startEditInternalNotes(item.id, null)}
                                  className="inline-flex items-center gap-1 font-body text-[10px] text-amber-700/70 hover:text-amber-700 mt-1.5 transition-colors"
                                >
                                  <Lock className="h-3 w-3" /> <FrenchText text={" Add internal note"} /></button>
                              );
                            }
                            return null;
                          })()}
                          {canEditLines && (
                            <button onClick={() => handleRemoveItem(item.id)} className="inline-flex items-center gap-1 font-body text-[10px] text-destructive hover:text-destructive/80 mt-1.5 md:mt-2 transition-colors">
                              <Trash2 className="h-3 w-3" /> <FrenchText text={" Remove"} /></button>
                          )}
                        </div>
                      </div>
                      {/* Mobile: qty + prices in a row */}
                      <div className="flex items-center justify-between mt-2 md:hidden">
                        <div className="flex items-center gap-1">
                          {canEditLines ? (
                            <>
                              <button onClick={() => item.quantity <= 1 ? handleRemoveItem(item.id) : handleUpdateQuantity(item.id, item.quantity - 1)} className="p-1 text-muted-foreground hover:text-foreground transition-colors" aria-label={item.quantity <= 1 ? frenchCopy("Remove item") : frenchCopy("Decrease quantity")} title={item.quantity <= 1 ? frenchCopy("Remove item") : frenchCopy("Decrease quantity")}>
                                {item.quantity <= 1 ? <Trash2 className="h-3 w-3 text-destructive" /> : <Minus className="h-3 w-3" />}
                              </button>
                              {editingQtyId === item.id ? (
                                <div className="flex flex-col items-center">
                                  <input
                                    ref={qtyInputRef}
                                    type="text"
                                    inputMode="numeric"
                                    value={editingQtyValue}
                                    onChange={(e) => { setEditingQtyValue(e.target.value.replace(/\D/g, "")); setEditingQtyError(null); }}
                                    onBlur={() => commitEditQty(item.id)}
                                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commitEditQty(item.id); } else if (e.key === "Escape") { cancelEditQty(); } }}
                                    className={`font-body text-xs text-foreground w-8 text-center bg-background border rounded px-1 py-0.5 focus:border-foreground/50 outline-hidden ${editingQtyError ? "border-destructive" : "border-border"}`}
                                    autoFocus
                                  />
                                  {editingQtyError && <span className="font-body text-[9px] text-destructive mt-0.5">{editingQtyError}</span>}
                                </div>
                              ) : (
                                <button onClick={() => startEditQty(item.id, item.quantity)} className="font-body text-xs text-foreground w-6 text-center cursor-text" title={frenchCopy("Click to edit quantity")}>
                                  {item.quantity}
                                </button>
                              )}
                              <button onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)} className="p-1 text-muted-foreground hover:text-foreground transition-colors">
                                <Plus className="h-3 w-3" />
                              </button>
                            </>
                          ) : (
                            <span className="font-body text-xs text-muted-foreground"><FrenchText text={"Qty: "} />{item.quantity}</span>
                          )}
                        </div>
                        <div className="text-right">
                          {canEditLines && editingPriceId === item.id ? (
                            <input
                              ref={priceInputRef}
                              type="text"
                              inputMode="decimal"
                              value={editingPriceValue}
                              onChange={(e) => setEditingPriceValue(e.target.value)}
                              onBlur={() => commitEditPrice(item.id)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") { e.preventDefault(); commitEditPrice(item.id); }
                                else if (e.key === "Escape") { cancelEditPrice(); }
                              }}
                              placeholder={`${currencySymbol(currency)} 0`}
                              className="w-24 font-body text-xs text-foreground tabular-nums text-right bg-background border border-border rounded px-2 py-0.5 focus:border-foreground/50 outline-hidden"
                              autoFocus
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => canEditLines && startEditPrice(item.id, item.unit_price_cents ?? unitPrice)}
                              title={canEditLines ? frenchCopy("Tap to enter unit price") : undefined}
                              className={`font-body text-xs text-foreground font-medium ${canEditLines ? "underline decoration-dotted decoration-border underline-offset-4" : ""}`}
                            >
                              {lineTotal
                                ? `${currencySymbol(currency)} ${formatPriceRaw(lineTotal, currency)}`
                                : canEditLines ? frenchCopy("Set price") : frenchCopy("TBD")}
                            </button>
                          )}
                          {marginCapped && (
                            <span
                              title={MARGIN_CAP_TOOLTIP}
                              aria-label={MARGIN_CAP_TOOLTIP}
                              className="mt-1 inline-flex items-center gap-1 rounded border border-border px-1.5 py-0.5 font-body text-[9px] uppercase tracking-wider text-muted-foreground print:hidden"
                            >
                              <Info className="h-2.5 w-2.5" /> <FrenchText text={" Margin cap"} /></span>
                          )}
                        </div>
                      </div>
                      {/* Desktop: standard columns */}
                      <div className="hidden md:flex items-center justify-center gap-1">
                        {canEditLines ? (
                          <>
                            <button onClick={() => item.quantity <= 1 ? handleRemoveItem(item.id) : handleUpdateQuantity(item.id, item.quantity - 1)} className="p-1 text-muted-foreground hover:text-foreground transition-colors" aria-label={item.quantity <= 1 ? frenchCopy("Remove item") : frenchCopy("Decrease quantity")} title={item.quantity <= 1 ? frenchCopy("Remove item") : frenchCopy("Decrease quantity")}>
                              {item.quantity <= 1 ? <Trash2 className="h-3 w-3 text-destructive" /> : <Minus className="h-3 w-3" />}
                            </button>
                            {editingQtyId === item.id ? (
                              <div className="flex flex-col items-center">
                                <input
                                  ref={qtyInputRef}
                                  type="text"
                                  inputMode="numeric"
                                  value={editingQtyValue}
                                  onChange={(e) => { setEditingQtyValue(e.target.value.replace(/\D/g, "")); setEditingQtyError(null); }}
                                  onBlur={() => commitEditQty(item.id)}
                                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commitEditQty(item.id); } else if (e.key === "Escape") { cancelEditQty(); } }}
                                  className={`font-body text-sm text-foreground w-10 text-center bg-background border rounded px-1 py-0.5 focus:border-foreground/50 outline-hidden ${editingQtyError ? "border-destructive" : "border-border"}`}
                                  autoFocus
                                />
                                {editingQtyError && <span className="font-body text-[9px] text-destructive mt-0.5">{editingQtyError}</span>}
                              </div>
                            ) : (
                              <button onClick={() => startEditQty(item.id, item.quantity)} className="font-body text-sm text-foreground w-8 text-center cursor-text" title={frenchCopy("Click to edit quantity")}>
                                {item.quantity}
                              </button>
                            )}
                            <button onClick={() => handleUpdateQuantity(item.id, item.quantity + 1)} className="p-1 text-muted-foreground hover:text-foreground transition-colors">
                              <Plus className="h-3 w-3" />
                            </button>
                          </>
                        ) : (
                          <span className="font-body text-sm text-foreground">{item.quantity}</span>
                        )}
                      </div>
                      <div className="hidden md:block text-right">
                        {(() => {
                          const srcCur = itemPriceCurrency(item, currency);
                          const showOrigin = rawUnitPrice != null && srcCur !== currency;
                          if (canEditLines && editingPriceId === item.id) {
                            return (
                              <input
                                ref={priceInputRef}
                                type="text"
                                inputMode="decimal"
                                value={editingPriceValue}
                                onChange={(e) => setEditingPriceValue(e.target.value)}
                                onBlur={() => commitEditPrice(item.id)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") { e.preventDefault(); commitEditPrice(item.id); }
                                  else if (e.key === "Escape") { cancelEditPrice(); }
                                }}
                                placeholder={`${currencySymbol(currency)} 0`}
                                className="w-full font-body text-sm text-foreground tabular-nums text-right bg-background border border-border rounded px-2 py-0.5 focus:border-foreground/50 outline-hidden"
                                autoFocus
                              />
                            );
                          }
                          return (
                            <>
                              <button
                                type="button"
                                onClick={() => canEditLines && startEditPrice(item.id, item.unit_price_cents ?? (showOrigin ? null : unitPrice))}
                                title={canEditLines ? frenchCopy("Click to enter unit price") : undefined}
                                className={`font-body text-sm text-foreground tabular-nums ${canEditLines ? "cursor-text hover:text-foreground/70 underline decoration-dotted decoration-border underline-offset-4" : ""}`}
                              >
                                {showOrigin
                                  ? `${srcCur} ${formatPriceRaw(rawUnitPrice, srcCur)}`
                                  : unitPrice
                                    ? `${currencySymbol(currency)} ${formatPriceRaw(unitPrice, currency)}`
                                    : canEditLines ? frenchCopy("Set price") : frenchCopy("TBD")}
                              </button>
                              {showOrigin && unitPrice ? (
                                <span className="block font-body text-[10px] text-muted-foreground tabular-nums">
                                  ≈ {currencySymbol(currency)} {formatPriceRaw(unitPrice, currency)}
                                </span>
                              ) : null}
                            </>
                          );
                        })()}
                      </div>


                      <div className="hidden md:block text-right">
                        <span className="font-body text-sm text-foreground font-medium tabular-nums">
                          {lineTotal ? `${currencySymbol(currency)} ${formatPriceRaw(lineTotal, currency)}` : frenchCopy("TBD")}
                        </span>
                        {marginCapped && (
                          <span
                            title={MARGIN_CAP_TOOLTIP}
                            aria-label={MARGIN_CAP_TOOLTIP}
                            className="mt-1 inline-flex items-center gap-1 rounded border border-border px-1.5 py-0.5 font-body text-[9px] uppercase tracking-wider text-muted-foreground print:hidden"
                          >
                            <Info className="h-2.5 w-2.5" /> <FrenchText text={" Margin cap"} /></span>
                        )}
                      </div>

                      {/* Procurement metadata — editable on draft/priced quotes, read-only otherwise */}
                      <div className="md:col-span-4 mt-2 md:mt-3 grid grid-cols-2 md:grid-cols-5 gap-2 md:gap-3 print:hidden">
                        <label className="flex flex-col gap-0.5">
                          <span className="font-body text-[9px] text-muted-foreground/70 uppercase tracking-widest"><FrenchText text={"Room"} /></span>
                          <input
                            type="text"
                            defaultValue={item.room || ""}
                            placeholder={frenchCopy("e.g. Living Room")}
                            disabled={isReadOnly}
                            readOnly={isReadOnly}
                            tabIndex={isReadOnly ? -1 : 0}
                            aria-disabled={isReadOnly}
                            list={`rooms-${quoteId}`}
                            onBlur={(e) => {
                              if (isReadOnly) return;
                              const v = e.target.value.trim();
                              if (v !== (item.room || "")) updateItemField(item.id, { room: v || null });
                            }}
                            className="font-body text-[11px] text-foreground bg-transparent border border-border rounded px-2 py-1 focus:border-foreground/50 outline-hidden disabled:opacity-60 disabled:cursor-not-allowed disabled:pointer-events-none"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="font-body text-[9px] text-muted-foreground/70 uppercase tracking-widest"><FrenchText text={"PO #"} /></span>
                          <input
                            type="text"
                            defaultValue={item.po_number || ""}
                            placeholder={frenchTemplate("__MA_VALUE_0__-auto", [quoteNumber])}
                            disabled={isReadOnly}
                            readOnly={isReadOnly}
                            tabIndex={isReadOnly ? -1 : 0}
                            aria-disabled={isReadOnly}
                            onBlur={(e) => {
                              if (isReadOnly) return;
                              const v = e.target.value.trim();
                              if (v !== (item.po_number || "")) updateItemField(item.id, { po_number: v || null });
                            }}
                            className="font-body text-[11px] text-foreground bg-transparent border border-border rounded px-2 py-1 focus:border-foreground/50 outline-hidden disabled:opacity-60 disabled:cursor-not-allowed disabled:pointer-events-none"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="font-body text-[9px] text-muted-foreground/70 uppercase tracking-widest"><FrenchText text={"Cost Code"} /></span>
                          <input
                            type="text"
                            defaultValue={item.cost_code || ""}
                            placeholder={frenchCopy("e.g. FF-LIV-001")}
                            disabled={isReadOnly}
                            readOnly={isReadOnly}
                            tabIndex={isReadOnly ? -1 : 0}
                            aria-disabled={isReadOnly}
                            onBlur={(e) => {
                              if (isReadOnly) return;
                              const v = e.target.value.trim();
                              if (v !== (item.cost_code || "")) updateItemField(item.id, { cost_code: v || null });
                            }}
                            className="font-body text-[11px] text-foreground bg-transparent border border-border rounded px-2 py-1 focus:border-foreground/50 outline-hidden disabled:opacity-60 disabled:cursor-not-allowed disabled:pointer-events-none"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="font-body text-[9px] text-muted-foreground/70 uppercase tracking-widest"><FrenchText text={"Lead (wks · 0 = stock)"} /></span>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              step={1}
                              key={`lead-${item.id}-${item.lead_time_weeks_override ?? "none"}`}
                              defaultValue={getLeadWeeksOverride(item.lead_time_weeks_override) ?? ""}
                              placeholder={parseLeadWeeks(product?.lead_time || null)?.toString() ?? "—"}
                              disabled={isReadOnly}
                              readOnly={isReadOnly}
                              tabIndex={isReadOnly ? -1 : 0}
                              aria-disabled={isReadOnly}
                              onBlur={(e) => {
                                if (isReadOnly) return;
                                const raw = e.target.value.trim();
                                const parsed = raw === "" ? null : parseInt(raw, 10);
                                const v = parsed != null && parsed >= 0 ? parsed : null;
                                if (v !== getLeadWeeksOverride(item.lead_time_weeks_override)) updateItemField(item.id, { lead_time_weeks_override: v });
                              }}
                              className="flex-1 min-w-0 font-body text-[11px] text-foreground bg-transparent border border-border rounded px-2 py-1 focus:border-foreground/50 outline-hidden disabled:opacity-60 disabled:cursor-not-allowed disabled:pointer-events-none tabular-nums"
                            />
                            <button
                              type="button"
                              disabled={isReadOnly}
                              onClick={() => {
                                if (isReadOnly) return;
                                const next = item.lead_time_weeks_override === 0 ? null : 0;
                                updateItemField(item.id, { lead_time_weeks_override: next });
                              }}
                              title={frenchCopy("Mark as in stock")}
                              className={cn(
                                "shrink-0 font-body text-[9px] uppercase tracking-widest px-1.5 py-1 rounded border transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
                                item.lead_time_weeks_override === 0
                                  ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                                  : "border-border text-muted-foreground hover:border-foreground/50 hover:text-foreground",
                              )}
                            >
                              <FrenchText text={"Stock"} /></button>
                          </div>
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="font-body text-[9px] text-muted-foreground/70 uppercase tracking-widest"><FrenchText text={"Deposit %"} /></span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={5}
                            defaultValue={item.deposit_pct_override != null ? Math.round(item.deposit_pct_override * 100) : ""}
                            placeholder="60"
                            disabled={isReadOnly}
                            readOnly={isReadOnly}
                            tabIndex={isReadOnly ? -1 : 0}
                            aria-disabled={isReadOnly}
                            onBlur={(e) => {
                              if (isReadOnly) return;
                              const raw = e.target.value.trim();
                              const v = raw === "" ? null : Math.max(0, Math.min(100, parseInt(raw, 10))) / 100;
                              if (v !== item.deposit_pct_override) updateItemField(item.id, { deposit_pct_override: v });
                            }}
                            className="font-body text-[11px] text-foreground bg-transparent border border-border rounded px-2 py-1 focus:border-foreground/50 outline-hidden disabled:opacity-60 disabled:cursor-not-allowed disabled:pointer-events-none tabular-nums"
                          />
                        </label>
                      </div>

                      {/* Per-line shipping — origin / mode / CBM / weight. Defaults inherit from product.origin and destination mode. */}
                      <div className="md:col-span-4 mt-2 grid grid-cols-2 md:grid-cols-5 gap-2 md:gap-3 print:hidden">
                        <label className="flex flex-col gap-0.5">
                          <span className="font-body text-[9px] text-muted-foreground/70 uppercase tracking-widest"><FrenchText text={"Ship From"} /></span>
                          <input
                            type="text"
                            maxLength={2}
                            defaultValue={item.ship_origin_country || ""}
                            placeholder={(product?.origin || "FR").toString().slice(0, 2).toUpperCase()}
                            disabled={isReadOnly}
                            readOnly={isReadOnly}
                            onBlur={(e) => {
                              if (isReadOnly) return;
                              const v = e.target.value.trim().toUpperCase().slice(0, 2);
                              const next = v || null;
                              if (next !== item.ship_origin_country) updateItemField(item.id, { ship_origin_country: next });
                            }}
                            className="font-body text-[11px] uppercase text-foreground bg-transparent border border-border rounded px-2 py-1 focus:border-foreground/50 outline-hidden disabled:opacity-60 disabled:cursor-not-allowed"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="font-body text-[9px] text-muted-foreground/70 uppercase tracking-widest"><FrenchText text={"Mode"} /></span>
                          <select
                            value={item.ship_mode || ""}
                            disabled={isReadOnly}
                            onChange={(e) => {
                              if (isReadOnly) return;
                              const v = e.target.value || null;
                              if (v !== item.ship_mode) updateItemField(item.id, { ship_mode: v });
                            }}
                            className="font-body text-[11px] text-foreground bg-transparent border border-border rounded px-2 py-1 focus:border-foreground/50 outline-hidden disabled:opacity-60 disabled:cursor-not-allowed"
                          >
                            <option value=""><FrenchText text={"Auto"} /></option>
                            <option value="road"><FrenchText text={"Road"} /></option>
                            <option value="sea_lcl"><FrenchText text={"Sea LCL"} /></option>
                            <option value="sea_fcl"><FrenchText text={"Sea FCL"} /></option>
                            <option value="air"><FrenchText text={"Air freight"} /></option>
                            <option value="courier"><FrenchText text={"Courier"} /></option>
                          </select>
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="font-body text-[9px] text-muted-foreground/70 uppercase tracking-widest"><FrenchText text={"CBM / unit"} /></span>
                          <input
                            type="number"
                            min={0}
                            step={0.01}
                            defaultValue={item.ship_cbm != null ? Number(item.ship_cbm) : ""}
                            placeholder="0.50"
                            disabled={isReadOnly}
                            readOnly={isReadOnly}
                            onBlur={(e) => {
                              if (isReadOnly) return;
                              const raw = e.target.value.trim();
                              const v = raw === "" ? null : Math.max(0, parseFloat(raw));
                              if (v !== (item.ship_cbm != null ? Number(item.ship_cbm) : null)) updateItemField(item.id, { ship_cbm: v });
                            }}
                            className="font-body text-[11px] text-foreground bg-transparent border border-border rounded px-2 py-1 focus:border-foreground/50 outline-hidden disabled:opacity-60 disabled:cursor-not-allowed tabular-nums"
                          />
                        </label>
                        <label className="flex flex-col gap-0.5">
                          <span className="font-body text-[9px] text-muted-foreground/70 uppercase tracking-widest"><FrenchText text={"Kg / unit"} /></span>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            defaultValue={item.ship_weight_kg != null ? Number(item.ship_weight_kg) : ""}
                            placeholder={frenchCopy("auto")}
                            disabled={isReadOnly}
                            readOnly={isReadOnly}
                            onBlur={(e) => {
                              if (isReadOnly) return;
                              const raw = e.target.value.trim();
                              const v = raw === "" ? null : Math.max(0, parseFloat(raw));
                              if (v !== (item.ship_weight_kg != null ? Number(item.ship_weight_kg) : null)) updateItemField(item.id, { ship_weight_kg: v });
                            }}
                            className="font-body text-[11px] text-foreground bg-transparent border border-border rounded px-2 py-1 focus:border-foreground/50 outline-hidden disabled:opacity-60 disabled:cursor-not-allowed tabular-nums"
                          />
                        </label>
                        {(() => {
                          const crateCcy = ((item as any).crating_currency as string | null) || product?.currency || "EUR";
                          const crateCents = (item as any).crating_cents as number | null | undefined;
                          const convertedTotal = crateCents && crateCents > 0
                            ? (convertCents(crateCents, crateCcy, currency) ?? 0) * Math.max(1, item.quantity)
                            : 0;
                          return (
                            <label className="flex flex-col gap-0.5">
                              <span className="font-body text-[9px] text-muted-foreground/70 uppercase tracking-widest">
                                <FrenchText text={"Crate / unit ("} />{crateCcy})
                              </span>
                              <input
                                type="number"
                                min={0}
                                step={1}
                                defaultValue={crateCents != null ? Math.round(crateCents / 100) : ""}
                                placeholder="0"
                                disabled={isReadOnly}
                                readOnly={isReadOnly}
                                onBlur={(e) => {
                                  if (isReadOnly) return;
                                  const raw = e.target.value.trim();
                                  const v = raw === "" ? null : Math.max(0, Math.round(parseFloat(raw) * 100));
                                  if (v !== (crateCents ?? null)) {
                                    updateItemField(item.id, { crating_cents: v, crating_currency: v == null ? null : crateCcy } as any);
                                  }
                                }}
                                className="font-body text-[11px] text-foreground bg-transparent border border-border rounded px-2 py-1 focus:border-foreground/50 outline-hidden disabled:opacity-60 disabled:cursor-not-allowed tabular-nums"
                              />
                              <span className="font-body text-[9px] text-muted-foreground/70 tabular-nums">
                                {convertedTotal > 0
                                  ? `= ${formatPriceRaw(convertedTotal, currency)}${item.quantity > 1 ? ` (${item.quantity} ×)` : ""}`
                                  : frenchCopy("From product crate specs")}
                              </span>
                            </label>
                          );
                        })()}
                      </div>
                      {(() => {
                        const crateCcy = ((item as any).crating_currency as string | null) || product?.currency || "EUR";
                        const crateCents = (item as any).crating_cents as number | null | undefined;
                        if (!crateCents || crateCents <= 0) return null;
                        const qty = Math.max(1, item.quantity);
                        const unitConverted = convertCents(crateCents, crateCcy, currency);
                        const totalConverted = unitConverted != null ? unitConverted * qty : null;
                        return (
                          <div className="md:col-span-4 mt-1.5 flex flex-wrap items-center justify-between gap-2 border border-border/60 bg-muted/30 rounded px-3 py-2">
                            <span className="font-body text-[10px] uppercase tracking-widest text-muted-foreground">
                              <FrenchText text={"Crating & packing"} /></span>
                            <span className="font-body text-[11px] text-foreground tabular-nums">
                              {crateCcy} {formatPriceRaw(crateCents * qty, crateCcy)}
                              {qty > 1 && <span className="text-muted-foreground/70"> ({qty} × {crateCcy} {formatPriceRaw(crateCents, crateCcy)})</span>}
                              {totalConverted != null && crateCcy !== currency && (
                                <span className="text-muted-foreground"> <FrenchText text={"  =  "} />{currency} {formatPriceRaw(totalConverted, currency)}</span>
                              )}
                            </span>
                          </div>
                        );
                      })()}
                      <ManualFreightQuote
                        quoteId={quoteId} itemId={item.id}
                        productName={product?.product_name || "Product"} brandName={product?.brand_name || ""}
                        sku={product?.sku || ""} quantity={item.quantity}
                        origin={item.ship_origin_country || product?.origin || ""}
                        destination={effectiveDestCountry || shipTo.country || ""} currency={currency}
                        packingMissing={packingMissing(item.ship_cbm, item.ship_weight_kg)}
                        locked={isConfirmed || isCancelled}
                        onRecorded={() => setFreightRevision(v => v + 1)}
                      />
                    </div>
                  );
                        })}
                      </div>
                    </div>
                  );
                });
              })()}

              {/* Add another product to this quote */}
              <div className="border-t border-dashed border-border mt-3 pt-4 print:hidden">
                <div className="flex flex-col sm:flex-row sm:items-end gap-2 sm:gap-3">
                  <div className="flex-1 min-w-0">
                    <label className="block font-body text-[10px] text-muted-foreground uppercase tracking-widest mb-1">
                      <FrenchText text={"Add another product"} /></label>
                    <AlphabetProductPicker
                      items={productOptions}
                      value={pendingProductId}
                      onChange={setPendingProductId}
                      placeholder={productOptions.length === 0 ? frenchCopy("Loading catalogue…") : frenchCopy("Pick a product (A → Designer → Item)")}
                    />
                  </div>
                  {pendingNeedsVariant && (
                    <div className="flex-1 min-w-0">
                      <label className="block font-body text-[10px] text-muted-foreground uppercase tracking-widest mb-1">
                        <FrenchText text={"Size / finish"} /></label>
                      <select
                        value={pendingVariantIdx === null ? "" : String(pendingVariantIdx)}
                        onChange={(e) => setPendingVariantIdx(e.target.value === "" ? null : Number(e.target.value))}
                        className="w-full rounded-md border border-border bg-background px-3 py-2 font-body text-xs"
                      >
                        <option value=""><FrenchText text={"Select a variant…"} /></option>
                        {pendingVariants!.variants.map((v, i) => (
                          <option key={`${v.label}-${i}`} value={i}>
                            {v.label}
                            {typeof v.price_cents === "number" && v.price_cents > 0
                              ? ` — ${(pendingVariants!.currency || currency)} ${(v.price_cents / 100).toLocaleString()}`
                              : ""}
                          </option>
                        ))}
                      </select>
                      {/* Swatch preview for the selected variant — mirrors the curator lightbox affordance. */}
                      {pendingVariantIdx !== null && (() => {
                        if (pendingSwatchLoading) {
                          return (
                            <div className="mt-2 flex items-center gap-2 text-muted-foreground">
                              <DotCircleLoader size="sm" />
                              <span className="font-body text-[10px] italic"><FrenchText text={"Loading swatches…"} /></span>
                            </div>
                          );
                        }
                        if (pendingSwatchLib.length === 0) return null;
                        const variant = pendingVariants!.variants[pendingVariantIdx];
                        const matched = findQuoteFinishSwatches(variant, pendingSwatchLib);
                        return (
                          <div className="mt-2">
                            {matched.length > 0 ? (
                              <div className="flex flex-wrap items-center gap-2">
                                {matched.map((s, si) => (
                                  <div key={`${s.name}-${si}`} className="flex items-center gap-1.5 rounded-full border border-border bg-background px-1.5 py-1">
                                    <img
                                      src={s.image_url ?? undefined}
                                      alt={s.name}
                                      className="h-6 w-6 rounded-full object-cover border border-border/60"
                                      loading="lazy"
                                    />
                                    <span className="font-body text-[10px] text-muted-foreground pr-1">{s.name}</span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="font-body text-[10px] text-muted-foreground/80 italic">
                                <FrenchText text={"No swatch thumbnails available for this finish."} /></p>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => handleAddProduct(pendingProductId)}
                    disabled={!pendingProductId || addingProduct || (pendingNeedsVariant && pendingVariantIdx === null)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-foreground text-background rounded-md font-body text-xs uppercase tracking-wider hover:bg-foreground/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                  >
                    {addingProduct ? <DotCircleLoader size="sm" className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    <FrenchText text={"Add to quote"} /></button>
                </div>
                <p className="font-body text-[10px] text-muted-foreground/70 mt-1.5">
                  <FrenchText text={"Forgot a piece? Add it here without leaving the quote — quantity, price and PO can be edited above."} />{pendingNeedsVariant && frenchCopy(" This piece has multiple sizes/finishes — pick one so the correct price and specs load.")}
                </p>
              </div>


              {/* Insurance bundling */}
              <div className="border-t border-border mt-2 pt-4">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <div>
                    <div className="font-display text-xs uppercase tracking-[0.15em] text-foreground"><FrenchText text={"Coverage & Insurance"} /></div>
                    <div className="font-body text-[11px] text-muted-foreground mt-0.5">
                      {isMsrpOnly
                        ? frenchCopy("Bundle transit & all-risk coverage with this quote. Premium is calculated on full MSRP.")
                        : frenchCopy("Bundle transit & all-risk coverage with this quote. Premium is calculated on net value after trade discount.")}
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none shrink-0">
                    <input
                      type="checkbox"
                      checked={insuranceEnabled}
                      disabled={isReadOnly}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setInsuranceEnabled(next);
                        persistInsurance({ insurance_enabled: next });
                      }}
                      className="h-4 w-4 accent-foreground"
                    />
                    <span className="font-body text-xs text-foreground"><FrenchText text={"Include"} /></span>
                  </label>
                </div>

                {insuranceEnabled && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      {INSURANCE_TIERS.map((opt) => {
                        const active = insuranceTier === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            disabled={isReadOnly}
                            onClick={() => {
                              setInsuranceTier(opt.value);
                              setInsuranceRateBps(opt.rateBps);
                              persistInsurance({ insurance_tier: opt.value, insurance_rate_bps: opt.rateBps });
                            }}
                            className={`text-left rounded-md border px-3 py-2.5 transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${
                              active
                                ? "border-foreground bg-foreground/5"
                                : "border-border hover:border-foreground/40"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display text-[11px] uppercase tracking-wider text-foreground">{opt.label}</span>
                              <span className="font-body text-[11px] tabular-nums text-foreground/80">{(opt.rateBps / 100).toFixed(2)}%</span>
                            </div>
                            <div className="font-body text-[10px] text-muted-foreground mt-1 leading-snug">{opt.description}</div>
                          </button>
                        );
                      })}
                    </div>
                    {!isReadOnly ? (
                      <textarea
                        value={insuranceNotes}
                        onChange={(e) => setInsuranceNotes(e.target.value)}
                        onBlur={() => persistInsurance({ insurance_notes: insuranceNotes || null })}
                        placeholder={frenchCopy("Coverage notes — declared value, certificate holder, named insured, installation site…")}
                        rows={2}
                        className="w-full px-3 py-2 bg-background border border-border rounded-md font-body text-xs text-foreground placeholder:text-muted-foreground/50 focus:outline-hidden focus:ring-1 focus:ring-primary/30 resize-none transition-colors"
                      />
                    ) : insuranceNotes ? (
                      <p className="font-body text-[11px] text-muted-foreground italic"><FrenchText text={"Coverage notes: "} />{insuranceNotes}</p>
                    ) : null}
                    <p className="font-body text-[10px] text-muted-foreground/80 leading-relaxed">
                      <FrenchText text={"Indicative premiums underwritten by Maison Affluency partner brokers. Final certificate issued upon order confirmation."} /></p>
                  </div>
                )}
              </div>

              {freightMissing && (
                <div role="alert" className="flex gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
                  <div className="font-body text-xs text-foreground">
                    <p className="font-medium">{freightRouteLabel}</p>
                    <p className="text-muted-foreground"><FrenchText text={"Shipping is not included in this total. Add the forwarder's amount below as a \"Freight\" charge, or send without it."} /></p>
                    {!isReadOnly && (
                      <label className="mt-2 flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          className="mt-0.5"
                          checked={freightDeferred}
                          onChange={(e) => setFreightDeferred(e.target.checked)}
                        />
                        <span><FrenchText text={"Send without freight — the PDF states that shipping is quoted separately and not included in the total."} /></span>
                      </label>
                    )}
                  </div>
                </div>
              )}
              {/* Additional charges (crating, surcharges, manual fees) */}
              <QuoteExtrasEditor
                key={`extras-${quoteId}-${freightRevision}`}
                quoteId={quoteId}
                currency={currency}
                isReadOnly={isReadOnly}
                onTotalChange={setExtrasTotalCents}
                onChargesChange={setExtraCharges}
                onVerificationStateChange={setChargesVerification}
                convertCents={convertCents}
              />

              {/* Totals */}
              <div className="border-t border-border mt-2 pt-4">
                {subtotalCents > 0 && isUkDestination && (
                  <div className="flex justify-end">
                    <div className="w-72">
                      <QuoteDisplayCurrencyToggle
                        value={displayCcy}
                        onChange={setDisplayCcy}
                        quoteCurrency={currency}
                        disabled={displayCcy === "quote" ? false : !gbp.ready}
                      />
                    </div>
                  </div>
                )}
                <div className="flex justify-end">
                  {displayCcy === "gbp" && subtotalCents > 0 && isUkDestination ? (
                    <div className="w-72 space-y-1">
                      <div className="flex justify-between font-body text-xs text-muted-foreground">
                        <span>{discountApplies ? frenchCopy("Goods (after discount)") : frenchCopy("Goods (MSRP)")}</span>
                        <span>{gbp.ready ? fmtGbp(gbp.goodsGbpCents) : "…"}</span>
                      </div>
                      <div className="flex justify-between font-body text-xs text-muted-foreground">
                        <span><FrenchText text={"Shipping FR → GB"} /></span>
                        <span>{gbp.ready ? fmtGbp(gbp.shippingGbpCents) : "…"}</span>
                      </div>
                      {gbp.dutyGbpCents > 0 && (
                        <div className="flex justify-between font-body text-xs text-muted-foreground">
                          <span><FrenchText text={"Import duty"} /></span>
                          <span>{fmtGbp(gbp.dutyGbpCents)}</span>
                        </div>
                      )}
                      {gbp.vatGbpCents > 0 && (
                        <div className="flex justify-between font-body text-xs text-muted-foreground">
                          <span><FrenchText text={"UK VAT"} /></span>
                          <span>{fmtGbp(gbp.vatGbpCents)}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-display text-sm text-foreground pt-2 border-t border-border">
                        <span className="uppercase tracking-wider"><FrenchText text={"Total GBP · DDP London"} /></span>
                        <span className="font-medium">{gbp.ready ? fmtGbp(gbp.totalGbpCents) : "…"}</span>
                      </div>
                      <p className="font-body text-[10px] text-muted-foreground/80 leading-relaxed pt-1">
                        <FrenchText text={"Indicative. EUR→GBP @ "} />{gbp.fxEurGbp?.toFixed(4)} <FrenchText text={" (+2% FX buffer). DDP — UK customs, duty & VAT included. Payments & deposits remain in "} />{currency}.
                      </p>
                      {gbp.fxIsFallback && (
                        <p className="font-body text-[10px] text-amber-700 leading-relaxed">
                          <FrenchText text={"⚠ Live FX unavailable — figures use a fallback indicative rate. Treat the GBP total as approximate (≈)."} /></p>
                      )}
                    </div>
                  ) : (
                  <div className="w-72 space-y-1">
                    <div className="flex justify-between font-body text-xs text-muted-foreground">
                      <span><FrenchText text={"Subtotal"} /></span>
                      <span>{formatPriceRaw(subtotalCents, currency) || frenchCopy("TBD")}</span>
                    </div>
                    {discountApplies && subtotalCents > 0 && (
                      <>
                        <div className="flex justify-between font-body text-xs text-muted-foreground">
                          <span>{privateDiscountApplies ? "Special private-client discount (5%)" : <><FrenchText text={"Trade Discount"} />{tierLabel ? ` — ${tierLabel}` : ""} ({tradeDiscountLabel})</>}</span>
                          <span>-{formatPriceRaw(tradeDiscountCents, currency)}</span>
                        </div>
                        <div className="flex justify-between font-body text-xs text-foreground/80">
                          <span><FrenchText text={"Net subtotal"} /></span>
                          <span>{formatPriceRaw(goodsAfterDiscountCents, currency)}</span>
                        </div>
                      </>
                    )}

                    {insuranceEnabled && insurancePremiumCents > 0 && (
                      <div className="flex justify-between font-body text-xs text-muted-foreground">
                        <span>
                          <FrenchText text={"Insurance ("} />{INSURANCE_TIERS.find((t) => t.value === insuranceTier)?.label} · {(insuranceRateBps / 100).toFixed(2)}%)
                        </span>
                        <span>{formatPriceRaw(insurancePremiumCents, currency)}</span>
                      </div>
                    )}
                    {gstEnabled && subtotalCents > 0 && (
                      <div className="flex justify-between font-body text-xs text-muted-foreground">
                        <span>{taxLabel} ({gstRate}%)</span>
                        <span>{formatPriceRaw(screenTaxCents, currency)}</span>
                      </div>
                    )}
                    {(() => {
                      const shippingQuoteCents = screenShippingCents;
                      const total = screenOrderTotalCents;
                      const depositCents = screenDepositCents;
                      const balanceCents = total - depositCents;
                      return (
                        <>
                          {cratingTotalCents > 0 && (
                            <div className="flex justify-between font-body text-xs text-muted-foreground">
                              <span><FrenchText text={"Crating & packing"} /></span>
                              <span>{formatPriceRaw(cratingTotalCents, currency)}</span>
                            </div>
                          )}
                          {shippingQuoteCents > 0 && (
                            <div className="flex justify-between font-body text-xs text-muted-foreground">
                              <span><FrenchText text={"Shipping (estimate, "} />{perLine.shipments.length} <FrenchText text={" shipment"} />{perLine.shipments.length > 1 ? "s" : ""})</span>
                              <span>{formatPriceRaw(shippingQuoteCents, currency)}</span>
                            </div>
                          )}
                          {extrasTotalCents > 0 && (
                            <div className="flex justify-between font-body text-xs text-muted-foreground">
                              <span><FrenchText text={"Additional charges"} /></span>
                              <span>{formatPriceRaw(extrasTotalCents, currency)}</span>
                            </div>
                          )}
                          <div className="flex justify-between font-display text-sm text-foreground pt-2 border-t border-border">
                            <span className="uppercase tracking-wider"><FrenchText text={"Total "} />{currency}</span>
                            <span className="font-medium">
                              {currencySymbol(currency)}{" "}
                              {formatPriceRaw(total, currency) || frenchCopy("TBD")}
                            </span>
                          </div>

                          {/* FX audit — identical wording to the PDF compliance note (see src/lib/fxSnapshot.ts) */}
                          {fxPairs.length > 0 && fxAppliedAt && (
                            <div className="mt-3 pt-2 border-t border-dashed border-border/60">
                              <p className="font-body text-[10px] italic leading-snug text-muted-foreground whitespace-pre-wrap break-words">
                                {formatFxSnapshotLine({
                                  appliedAt: fxAppliedAt,
                                  pairs: fxPairs.map((p) => ({
                                    src: p.src,
                                    tgt: p.tgt,
                                    rate: p.rate,
                                    source: p.source ?? null,
                                  })),
                                })}
                              </p>
                            </div>
                          )}


                          {/* Milestone schedule — 60% due now (primary), 40% locked until shipment */}
                          {total > 0 && (
                            <div className="mt-3 pt-3 border-t border-dashed border-border space-y-1.5">
                              <div className="flex justify-between font-body text-xs">
                                <span className={isDepositPaid || isFullyPaid ? "text-emerald-600" : "text-foreground"}>
                                  {isDepositPaid || isFullyPaid ? "✓ " : ""}{Math.round(depositPctLive * 100)}<FrenchText text={"% Deposit Due Now"} /></span>
                                <span className={isDepositPaid || isFullyPaid ? "text-emerald-600 font-medium" : "text-foreground font-medium"}>
                                  {currencySymbol(currency)} {formatPriceRaw(depositCents, currency)}
                                </span>
                              </div>
                              <div className="flex justify-between font-body text-xs">
                                <span className={isFullyPaid ? "text-emerald-600" : "text-muted-foreground"}>
                                  {isFullyPaid ? "✓ " : "🔒 "}{Math.round((1 - depositPctLive) * 100)}<FrenchText text={"% Balance Before Shipment"} /></span>
                                <span className={isFullyPaid ? "text-emerald-600 font-medium" : "text-muted-foreground"}>
                                  {currencySymbol(currency)} {formatPriceRaw(balanceCents, currency)}
                                </span>
                              </div>
                              {shippingQuoteCents > 0 && (
                                <p className="font-body text-[10px] text-muted-foreground leading-relaxed pt-1.5 italic">
                                  <FrenchText text={"Shipping & FX are estimates valid today. Final freight is re-quoted with live carrier rates and FX ~2 weeks before delivery; any variance is settled with the balance invoice."} /></p>
                              )}
                            </div>
                          )}

                        </>
                      );
                    })()}
                  </div>
                  )}
                </div>
                {items.length > 0 && (
                  <div className="mt-4">
                    <QuoteFreightBreakdown
                      audit={buildQuoteFreightAudit(perLine, destIso, freightDestination.source, currency, fxQuoteEur, effectivePdfLocale)}
                      loading={perLineLoading}
                    />
                  </div>
                )}
                {subtotalCents > 0 && destIso && perLine.shipments.length > 0 && (
                  <div className="mt-4">
                    <PerOriginShippingRecap
                      result={perLine}
                      destCountry={destIso}
                      loading={perLineLoading}
                    />
                  </div>
                )}


                {/* UK landed cost (DDP, GBP) — only shown when the linked client's billing country is UK */}
                {subtotalCents > 0 && isUkDestination && (
                  <div className="mt-4">
                    <UkLandedCostPanel
                      goodsAfterDiscountCents={goodsAfterDiscountCents}
                      quoteCurrency={currency}
                      defaultExpanded={false}
                      quoteRef={quoteNumber}
                      clientName={displayNameForContact(clientName, shipTo.email)}
                      initialCbm={landedCostSettings.cbm}
                      initialKg={landedCostSettings.kg}
                      initialMode={landedCostSettings.mode}
                      onSettingsChange={handleLandedCostSettingsChange}
                      overrideShipping={overrideShipping}
                      extrasQuoteCents={extrasTotalCents}
                    />
                  </div>
                )}
                {subtotalCents > 0 && isHkDestination && (
                  <div className="mt-4">
                    <HkLandedCostPanel
                      goodsAfterDiscountCents={goodsAfterDiscountCents}
                      quoteCurrency={currency}
                      defaultExpanded={false}
                      quoteRef={quoteNumber}
                      clientName={displayNameForContact(clientName, shipTo.email)}
                      initialCbm={hkLandedSettings.cbm}
                      initialKg={hkLandedSettings.kg}
                      initialMode={hkLandedSettings.mode}
                      onSettingsChange={handleHkLandedSettingsChange}
                      overrideShipping={overrideShipping}
                      extrasQuoteCents={extrasTotalCents}
                      shipmentOrigins={perLine.shipments.map((s) => ({
                        country: s.origin,
                        modeLabel: labelForMode(s.mode),
                        totalCbm: s.totalCbm,
                        totalKg: s.totalKg,
                        eurCents: s.shippingEurCents + s.dutyEurCents + s.vatEurCents,
                      }))}
                    />
                  </div>
                )}
                {subtotalCents > 0 && !clientCountry && !isHkDestination && !isUkDestination && (
                  <div className="mt-4 rounded-md border border-dashed border-border bg-muted/30 p-4 text-sm text-muted-foreground">
                    <p className="font-medium text-foreground"><FrenchText text={"Select a delivery country"} /></p>
                    <p className="mt-1">
                      <FrenchText text={"Set a ship-to country to calculate landed costs (UK DDP in GBP, HK DAP in HKD, …). Until then, destination-specific duties and taxes can't be estimated."} /></p>
                    {isDraft ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <label className="text-[10px] uppercase tracking-widest text-muted-foreground">
                          <FrenchText text={"Delivery country"} /></label>
                        <select
                          value={toIsoCountry(shipTo.country || "", "")}
                          onChange={async (e) => {
                            const iso = e.target.value;
                            setShipTo((s) => ({ ...s, country: iso }));
                            setShipToSameAsBill(false);
                            if (iso) setShipToOpen(true);
                            const patch: any = {
                              ship_to_country: iso || null,
                              ship_to_same_as_bill: false,
                            };
                            if (iso && !incoterm) {
                              setIncoterm("DAP");
                              patch.incoterm = "DAP";
                            }
                            await supabase.from("trade_quotes").update(patch).eq("id", quoteId);
                          }}
                          className="h-8 rounded-md border border-input bg-background px-2 text-xs font-body text-foreground"
                        >
                          <option value=""><FrenchText text={"— Select —"} /></option>
                          <option value="GB"><FrenchText text={"United Kingdom (UK DDP, GBP)"} /></option>
                          <option value="HK"><FrenchText text={"Hong Kong (DAP, HKD)"} /></option>
                          <option value="FR"><FrenchText text={"France"} /></option>
                          <option value="DE"><FrenchText text={"Germany"} /></option>
                          <option value="IT"><FrenchText text={"Italy"} /></option>
                          <option value="ES"><FrenchText text={"Spain"} /></option>
                          <option value="BE"><FrenchText text={"Belgium"} /></option>
                          <option value="NL"><FrenchText text={"Netherlands"} /></option>
                          <option value="CH"><FrenchText text={"Switzerland"} /></option>
                          <option value="US"><FrenchText text={"United States"} /></option>
                          <option value="CA"><FrenchText text={"Canada"} /></option>
                          <option value="AE"><FrenchText text={"United Arab Emirates"} /></option>
                          <option value="SG"><FrenchText text={"Singapore"} /></option>
                          <option value="AU"><FrenchText text={"Australia"} /></option>
                          <option value="JP"><FrenchText text={"Japan"} /></option>
                          {INQUIRY_COUNTRIES
                            .filter((c) => !["GB", "HK", "FR", "DE", "IT", "ES", "BE", "NL", "CH", "US", "CA", "AE", "SG", "AU", "JP"].includes(c.iso))
                            .sort((a, b) => a.name.localeCompare(b.name))
                            .map((c) => <option key={c.iso} value={c.iso}>{c.name}</option>)}
                        </select>
                        <span className="text-[11px] text-muted-foreground">
                          <FrenchText text={"Or open the Ship-to panel above for a full address."} /></span>
                      </div>
                    ) : null}
                  </div>
                )}

              </div>
            </>
          )}
        </div>

        {/* Notes */}
        <div className="border-t border-border p-4 md:p-6 lg:p-8">
          <label className="font-body text-[10px] text-muted-foreground uppercase tracking-widest block mb-2">
            <FrenchText text={"Notes / Special Instructions"} /></label>
          {isDraft ? (
            <div className="space-y-2">
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                onBlur={handleSaveNotes}
                placeholder={frenchCopy("Add any special requirements…")}
                rows={3}
                className="w-full px-3 py-2 bg-background border border-border rounded-md font-body text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-hidden focus:ring-1 focus:ring-primary/30 resize-none transition-colors text-[16px] sm:text-sm"
              />
              <button onClick={handleSaveNotes} className="font-body text-[10px] text-muted-foreground hover:text-foreground uppercase tracking-wider transition-colors">
                <FrenchText text={"Save Notes"} /></button>
            </div>
          ) : (
            <p className="font-body text-sm text-muted-foreground italic">{notes || frenchCopy("No notes")}</p>
          )}
        </div>

        {/* Payment Terms & Banking Details */}
        <div className="border-t border-border p-4 md:p-6 lg:p-8 space-y-5 md:space-y-6">
          <details className="group" open>
            <summary className="flex items-center justify-between cursor-pointer list-none">
              <h3 className="font-display text-xs uppercase tracking-[0.15em] text-foreground"><FrenchText text={"Payment Terms"} /></h3>
              <span className="font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground group-open:hidden"><FrenchText text={"Open"} /></span>
              <span className="font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground hidden group-open:inline"><FrenchText text={"Close"} /></span>
            </summary>

            <div className="mt-4 space-y-5">
              {tradeDiscountApplies && <div>
                <p className="font-body text-[9px] md:text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-2"><FrenchText text={"Trade Tiers"} /></p>
                <div className="font-body text-[10px] md:text-[11px] leading-relaxed text-muted-foreground space-y-1">
                  {(["silver", "gold", "platinum"] as const).map((t, i) => {
                    const c = tierConfig?.[t];
                    const label = c?.label || (t === "silver" ? "Silver" : t === "gold" ? "Gold" : "Platinum");
                    const pct = c ? Math.round(c.discount_pct * 100) : t === "silver" ? 10 : t === "gold" ? 15 : 20;
                    const min = c ? c.min_spend_cents : t === "silver" ? 0 : t === "gold" ? 5_000_000 : 20_000_000;
                    const isCurrent = tierLabel === label;
                    return (
                      <div key={t} className={`flex justify-between${i < 2 ? " border-b border-border/50 pb-1" : ""}`}>
                        <span className={isCurrent ? "text-foreground" : ""}>{label}{isCurrent ? frenchCopy(" • current") : ""}</span>
                        <span>
                          {pct}% · {min > 0 ? frenchTemplate("from __MA_VALUE_0__ EUR rolling 12 months", [(min / 100).toLocaleString("en-US")]) : frenchCopy("entry")}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>}

              <ul className="font-body text-[10px] md:text-[11px] leading-relaxed text-muted-foreground space-y-1.5 list-disc list-inside">
                <li><FrenchText text={"60% deposit due on order confirmation; 40% balance due before shipment. Both instalments are calculated on the order total including the current shipping estimate."} /></li>
                <li><FrenchText text={"Shipping and FX are estimates at quote date and are locked in if the deposit is received within 7 days of issue. Otherwise, around 2 weeks before the end of the lead time, Maison Affluency re-quotes freight at live carrier rates and FX, then emails the balance invoice unless the admin overrides the schedule."} /></li>
                <li><FrenchText text={"Payment by bank transfer (no fee) or by card via Stripe (processing fee applies)."} /></li>
                <li><FrenchText text={"Lead times start from receipt of cleared deposit and finalised specifications."} /></li>
                <li><FrenchText text={"Quote valid until "} />{formatDate(expiryDate)}<FrenchText text={". Pricing in "} />{currency} <FrenchText text={" unless otherwise stated."} /></li>
                <li><FrenchText text={"Quotes are valid for 30 days based on live manufacturer data. Final verification required before purchase."} /></li>
              </ul>
            </div>
          </details>


          <div>
            <p className="font-body text-[10px] md:text-[11px] text-muted-foreground mb-2"><FrenchText text={"Payment by bank transfer to:"} /></p>
            <div className="font-body text-[10px] md:text-[11px] leading-relaxed text-foreground/80 space-y-0.5">
              <p className="font-medium text-foreground"><FrenchText text={"AFFLUENCY ETC PTE LTD"} /></p>
              <p><FrenchText text={"1 Grange Garden, #16-05, Singapore, 249631, Singapore"} /></p>
            </div>
            <div className={cn("grid grid-cols-1 gap-4 mt-3", bankTransfer.blocks.length > 1 && "md:grid-cols-2")}>
              {bankTransfer.blocks.map((block) => (
                <div key={block.title} className={cn("font-body text-[10px] md:text-[11px] leading-relaxed text-foreground/80 space-y-0.5", currency === "GBP" && "border-l-2 border-primary pl-3")}>
                  <p className="font-medium text-foreground uppercase tracking-wider text-[9px] md:text-[10px]">{block.title}</p>
                  {block.rows.map((row) => <p key={row.label}>{row.label}: {row.value}</p>)}
                </div>
              ))}
            </div>
            <p className="font-body text-[9px] md:text-[10px] text-muted-foreground italic mt-2">
              {bankTransfer.note}
            </p>
          </div>

          <div className="border-t border-border pt-4">
            <h3 className="font-display text-xs uppercase tracking-[0.15em] text-foreground mb-2"><FrenchText text={"Terms & Conditions"} /></h3>
            <p className="font-body text-[10px] md:text-[11px] text-muted-foreground leading-relaxed">
              <FrenchText text={"The terms and conditions will be given separately and shall apply to the quotation given for the supply of any items detailed herein. Please read carefully."} /></p>
          </div>
        </div>

        {/* Admin notes (shown when priced/confirmed) */}
        {adminNotes && (isPriced || isConfirmed) && (
          <div className="border-t border-border p-4 md:p-6 lg:p-8">
            <label className="font-body text-[10px] text-muted-foreground uppercase tracking-widest block mb-2"><FrenchText text={"Notes from Maison Affluency"} /></label>
            <p className="font-body text-sm text-foreground/80 italic whitespace-pre-wrap">"{adminNotes}"</p>
          </div>
        )}

        {/* Request changes / Cancel — shown for submitted or priced quotes */}
        {!isArchive && (quoteStatus === "submitted" || quoteStatus === "priced") && (
          <div className="border-t border-border p-4 md:p-6 lg:p-8 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <p className="font-body text-[10px] text-muted-foreground max-w-xs">
              {isSuperAdmin
                ? frenchCopy("Reopen as draft to edit lines directly on the client's behalf — the quote returns to draft and can be re-priced after.")
                : frenchCopy("Need adjustments? Request changes reopens the quote as a draft with your note attached for our team.")}
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setCancelOpen(true)}
                className="inline-flex items-center gap-2 px-3 py-2 border border-destructive/30 text-destructive font-body text-[10px] uppercase tracking-[0.1em] rounded-md hover:bg-destructive/10 transition-colors"
              >
                <XCircle className="h-3.5 w-3.5" /> <FrenchText text={" Cancel Quote"} /></button>
              <button
                onClick={handleCancelAndRecreate}
                disabled={recreating}
                title={frenchCopy("Cancel this quote and open a fresh draft pre-filled with the same lines, client, ship-to and Incoterm.")}
                className="inline-flex items-center gap-2 px-3 py-2 border border-border font-body text-[10px] uppercase tracking-[0.1em] rounded-md hover:bg-muted transition-colors text-foreground disabled:opacity-50"
              >
                {recreating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />}
                {recreating ? frenchCopy("Recreating…") : frenchCopy("Cancel & Recreate")}
              </button>
              <button
                onClick={() => setReviseOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 md:px-5 md:py-2.5 border border-border font-body text-xs uppercase tracking-[0.1em] rounded-md hover:bg-muted transition-colors text-foreground"
              >
                <Edit3 className="h-3.5 w-3.5" /> {isSuperAdmin ? frenchCopy("Reopen as Draft") : frenchCopy("Request Changes")}
              </button>
            </div>
          </div>
        )}

        {isSuperAdmin && paymentCheckPassed && (() => {
          const orderTotalCents = screenOrderTotalCents;
          return (
            <GuestPayLinkCard
              quoteId={quoteId}
              currency={currency}
              orderTotalCents={orderTotalCents}
              depositPct={depositPctLive}
              defaultEmail={shipTo.email || clientApproval.email}
            />
          );
        })()}

        {isPrivateQuote && (isDraft || isPriced) && (
          <PrivateClientBillingCard quoteId={quoteId} isEditable={!isReadOnly} onSaved={(billing) => setBillingMeta((prev) => prev ? { ...prev, end_client_billing: billing as Record<string, string> } : prev)} />
        )}

        {/* Billing mode selector — show whenever the quote is editable or being paid */}
        {tradeDiscountApplies && (isDraft || isPriced) && (
          <div id="quote-billing-mode">
            <BillingModeCard
              quoteId={quoteId}
              shipToCountry={shipTo.country}
              subtotalCents={subtotalCents}
              currency={currency}
              isEditable={!isReadOnly && (isDraft || isPriced)}
              onBillingModeChange={(next) => {
                setBillingMeta((prev) => ({
                  billing_mode: next.billing_mode,
                  net_discount_pct: next.net_discount_pct,
                  commission_pct: next.commission_pct,
                  end_client_billing: (next.end_client_billing as Record<string, string> | null) ?? null,
                  resale_certificate_id: next.resale_certificate_id,
                  studio_id: prev?.studio_id ?? null,
                }));
              }}
            />
          </div>
        )}

        {/* Actions — hidden in print */}
        {isDraft && (
          <div className="border-t border-border p-4 md:p-6 lg:p-8 flex items-center justify-between print:hidden">
            <button onClick={handleDelete} className="inline-flex items-center gap-1.5 font-body text-[10px] text-destructive hover:text-destructive/80 uppercase tracking-wider transition-colors">
              <Trash2 className="h-3.5 w-3.5" /> <span className="hidden sm:inline"><FrenchText text={"Delete Quote"} /></span><span className="sm:hidden"><FrenchText text={"Delete"} /></span>
            </button>
            <Button onClick={handleSubmit} disabled={items.length === 0 || submittingQuote || isReadOnly} className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 md:px-5 md:py-2.5 bg-foreground text-background font-body text-xs uppercase tracking-[0.1em] rounded-md hover:bg-foreground/90 transition-colors disabled:opacity-40">
              {submittingQuote ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              {submittingQuote ? frenchCopy("Finalizing…") : frenchCopy("Finalize & Issue Proforma")}
            </Button>
          </div>
        )}

        {paymentStage && !paymentCheckPassed && (
          <div role="alert" className="border-t border-border p-4 md:p-6 lg:p-8 print:hidden font-body text-xs">
            <p className="font-medium text-destructive flex items-center gap-2"><AlertTriangle className="h-4 w-4" />
              {chargesVerification === "error" || (paymentCheck?.key === paymentCheckKey && !paymentCheck.ok)
                ? frenchCopy("Payment paused — quote amounts need review") : frenchCopy("Checking quote amounts before payment…")}
            </p>
            <p className="text-muted-foreground mt-2">{chargesVerification === "error"
              ? frenchCopy("Additional charges could not be verified. Reload the quote or contact Maison Affluency.")
              : paymentCheck?.key === paymentCheckKey ? paymentCheck.issues.join(" ") : frenchCopy("Charges, GST, deposit and balance must match the quote exactly.")}</p>
            {paymentDataReady && chargesVerification === "ready" && paymentCheck?.key === paymentCheckKey && !!paymentCheck.mismatches?.length && (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <caption className="text-left text-muted-foreground mb-2"><FrenchText text={"Reconciliation differences · "} />{currency}</caption>
                  <thead className="border-b border-border text-muted-foreground">
                    <tr><th scope="col" className="py-2 pr-4 font-medium"><FrenchText text={"Value"} /></th><th scope="col" className="py-2 px-2 text-right font-medium"><FrenchText text={"Expected (quote)"} /></th><th scope="col" className="py-2 pl-2 text-right font-medium"><FrenchText text={"Displayed"} /></th></tr>
                  </thead>
                  <tbody>
                    {paymentCheck.mismatches.map((mismatch, index) => (
                      <tr key={`${mismatch.label}-${index}`} className="border-b border-border">
                        <th scope="row" className="py-2 pr-4 font-medium">{mismatch.label}</th>
                        <td className="py-2 px-2 text-right tabular-nums whitespace-nowrap">{formatPdfMoney(mismatch.expectedCents, currency, effectivePdfLocale, "Unavailable")}</td>
                        <td className="py-2 pl-2 text-right tabular-nums whitespace-nowrap">{formatPdfMoney(mismatch.displayedCents, currency, effectivePdfLocale, "Unavailable")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {isPriced && paymentCheckPassed && (() => {
          const afterDiscount = goodsAfterDiscountCents;
          const shippingQuoteCents = screenShippingCents;
          const orderTotal = screenOrderTotalCents;
          const depositCents = screenDepositCents;
          const fixedFees: Record<string, number> = { SGD: 50, USD: 30, EUR: 25, GBP: 20 };
          const fixedFee = fixedFees[currency] ?? 50;
          const chargeTotal = Math.ceil((depositCents + fixedFee) / (1 - 0.034));
          return (
            <div className="border-t border-border p-4 md:p-6 lg:p-8 print:hidden space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-display text-xs uppercase tracking-[0.15em] text-foreground"><FrenchText text={"Confirm & Pay"} /></p>
                    <StatusBadge />
                  </div>
                  <p className="font-body text-[11px] text-muted-foreground">
                    <FrenchText text={"Pay your 60% deposit by card to confirm this order, or click Confirm Order to pay later by bank transfer."} /></p>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                  {subtotalCents > 0 && (
                    <button
                      onClick={() => handleStripePayment("deposit")}
                      disabled={payingStripe}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-foreground text-background font-body text-xs uppercase tracking-[0.1em] rounded-md hover:bg-foreground/90 transition-colors disabled:opacity-50"
                    >
                      {payingStripe ? <DotCircleLoader size="sm" className="h-3.5 w-3.5" /> : <CreditCard className="h-3.5 w-3.5" />}
                      {payingStripe ? frenchCopy("Redirecting…") : frenchCopy("Pay 60% Deposit")}
                    </button>
                  )}
                  <button
                    onClick={handleConfirmOrder}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 border border-foreground text-foreground font-body text-xs uppercase tracking-[0.1em] rounded-md hover:bg-foreground/5 transition-colors"
                  >
                    <CheckCircle className="h-3.5 w-3.5" /> <FrenchText text={" Confirm Order"} /></button>
                </div>
              </div>
              {subtotalCents > 0 && (() => {
                const sym = currencySymbol(currency);
                const fmt = (c: number) => `${sym}${formatPriceRaw(c, currency)}`;
                const discountCents = tradeDiscountCents;
                const gstCents = gstEnabled ? Math.round(afterDiscount * gstRate / 100) : 0;
                const processingFee = chargeTotal - depositCents;
                const Row = ({ label, value, strong = false, muted = false }: { label: React.ReactNode; value: React.ReactNode; strong?: boolean; muted?: boolean }) => (
                  <div className={`flex items-baseline justify-between gap-4 ${strong ? "font-medium text-foreground" : muted ? "text-muted-foreground" : "text-foreground/80"}`}>
                    <span>{label}</span>
                    <span className="tabular-nums">{value}</span>
                  </div>
                );
                return (
                  <div className="rounded-md border border-border bg-muted/30 px-4 py-3">
                    <p className="font-display text-[10px] uppercase tracking-[0.15em] text-foreground/70 mb-2"><FrenchText text={"60% Deposit Breakdown"} /></p>
                    <div className="font-body text-[11px] space-y-1">
                      <Row label="Item subtotal" value={`${fmt(subtotalCents)} ${currency}`} />
                      {discountApplies && discountCents > 0 && (
                        <Row label={privateDiscountApplies ? "Special private-client discount (5%)" : `Trade discount (${Math.round(tradeDiscountPct * 100)}%)`} value={`− ${fmt(discountCents)} ${currency}`} muted />
                      )}
                      <Row label="Net subtotal" value={`${fmt(afterDiscount)} ${currency}`} />
                      {gstEnabled && (
                        <Row label={`${taxLabel} (${gstRate}%)`} value={`+ ${fmt(gstCents)} ${currency}`} muted />
                      )}
                      <QuoteChargeBreakdown
                        charges={paymentItemizedCharges}
                        goodsCents={afterDiscount}
                        taxRate={gstEnabled ? gstRate : 0}
                        taxLabel={taxLabel}
                        nonTaxableCents={shippingQuoteCents}
                        depositPct={depositPctLive}
                        format={(cents) => `${fmt(cents)} ${currency}`}
                      />
                      {shippingQuoteCents > 0 && (
                        <Row label={`Shipping estimate (${perLine.shipments.length} shipment${perLine.shipments.length > 1 ? "s" : ""})`} value={`+ ${fmt(shippingQuoteCents)} ${currency}`} muted />
                      )}
                      <div className="border-t border-border my-1.5" />
                      <Row label="Order total" value={`${fmt(orderTotal)} ${currency}`} strong />
                      <Row label={`${Math.round(depositPctLive * 100)}% deposit due now`} value={`${fmt(depositCents)} ${currency}`} strong />
                      <Row label={`${Math.round((1 - depositPctLive) * 100)}% balance`} value={`${fmt(orderTotal - depositCents)} ${currency}`} />
                      <div className="border-t border-border my-1.5" />
                      <Row label="Stripe processing fee (3.4% + fixed)" value={`+ ${fmt(processingFee)} ${currency}`} muted />
                      <Row label="Total charge to your card" value={`${fmt(chargeTotal)} ${currency}`} strong />
                    </div>
                    {shippingQuoteCents > 0 && (
                      <p className="font-body text-[10px] text-muted-foreground mt-2 leading-relaxed">
                        <strong className="text-foreground/70"><FrenchText text={"Note on shipping & FX:"} /></strong> <FrenchText text={" the freight figure above reflects today's carrier rates and FX. Production lead times run 18–20 weeks, during which rates and exchange rates will move. Two weeks before delivery we'll re-quote freight at the live rate and email you a balance invoice reflecting any difference. The 40% balance is therefore indicative until that point."} /></p>
                    )}
                    <p className="font-body text-[10px] text-muted-foreground mt-2 leading-relaxed">
                      <FrenchText text={"Card-denominated foreign transaction fees (~1–2%) may apply separately. To avoid the processing fee, pay "} />{fmt(depositCents)} {currency} <FrenchText text={" via bank transfer using the details above."} /></p>
                    <div className="mt-4"><PaymentSummaryDownload input={paymentSummary} /></div>
                  </div>
                );
              })()}
            </div>
          );
        })()}

        {isConfirmed && !isFullyPaid && paymentCheckPassed && (() => {
          const afterDiscount = goodsAfterDiscountCents;
          const shippingQuoteCents = screenShippingCents;
          const orderTotal = screenOrderTotalCents;

          const isPayingDeposit = quoteStatus === "confirmed";
          const isPayingBalance = quoteStatus === "deposit_paid";
          const portionCents = isPayingDeposit ? screenDepositCents : orderTotal - screenDepositCents;
          const fixedFees: Record<string, number> = { SGD: 50, USD: 30, EUR: 25, GBP: 20 };
          const fixedFee = fixedFees[currency] ?? 50;
          const chargeTotal = Math.ceil((portionCents + fixedFee) / (1 - 0.034));
          const feeDisplay = currency === "SGD" ? "S$0.50" : currency === "USD" ? "US$0.30" : currency === "EUR" ? "€0.25" : currency === "GBP" ? "£0.20" : "0.50";
          const paymentLabel = isPayingDeposit ? "Pay 60% Deposit" : "Pay 40% Balance";
          const paymentType = isPayingDeposit ? "deposit" : "balance";

          return (
            <div className="border-t border-border p-4 md:p-6 lg:p-8 print:hidden">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 font-body text-sm text-emerald-600">
                    <CheckCircle className="h-4 w-4" />
                    <span>{isPayingBalance ? frenchCopy("Deposit paid — balance due") : frenchCopy("Order confirmed")}</span>
                    <StatusBadge />
                  </div>
                  {isPayingBalance && (
                    <p className="font-body text-[10px] text-muted-foreground">
                      <FrenchText text={"60% deposit received. Please pay the remaining 40% balance to complete your order."} />{shippingQuoteCents > 0 && frenchCopy(" Freight has been re-quoted at live rates; the balance below reflects the final figure.")}
                    </p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1">
                  <button
                    onClick={() => handleStripePayment(paymentType)}
                    disabled={payingStripe}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-foreground text-background font-body text-xs uppercase tracking-[0.1em] rounded-md hover:bg-foreground/90 transition-colors disabled:opacity-50"
                  >
                    {payingStripe ? <DotCircleLoader size="sm" className="h-3.5 w-3.5" /> : <CreditCard className="h-3.5 w-3.5" />}
                    {payingStripe ? frenchCopy("Redirecting…") : paymentLabel}
                  </button>
                  {subtotalCents > 0 && (
                    <span className="font-body text-[10px] text-muted-foreground">
                      <FrenchText text={"Stripe charge: "} />{currencySymbol(currency)}{formatPriceRaw(chargeTotal, currency)} {currency} <FrenchText text={" (incl."} />{gstEnabled ? ` ${gstRate}% ${taxLabel} +` : ""} <FrenchText text={" processing fee)"} /></span>
                  )}
                </div>
              </div>

              {subtotalCents > 0 && (
                <div className="mt-4 rounded-md border border-border bg-muted/30 px-4 py-3 space-y-1.5">
                  <p className="font-body text-[11px] text-foreground/80 font-medium"><FrenchText text={"Payment Information"} /></p>
                  <QuoteChargeBreakdown
                    charges={paymentItemizedCharges}
                    goodsCents={afterDiscount}
                    taxRate={gstEnabled ? gstRate : 0}
                    taxLabel={taxLabel}
                    nonTaxableCents={shippingQuoteCents}
                    depositPct={depositPctLive}
                    format={(cents) => `${currencySymbol(currency)}${formatPriceRaw(cents, currency)} ${currency}`}
                  />
                  <ul className="font-body text-[10px] text-muted-foreground space-y-1 list-disc list-inside">
                    <li><FrenchText text={"You are paying the "} /><span className="font-medium text-foreground/70">{isPayingDeposit ? frenchCopy("60% deposit") : frenchCopy("40% balance")}</span> <FrenchText text={" of "} />{currencySymbol(currency)}{formatPriceRaw(portionCents, currency)} {currency} <FrenchText text={" (on an order total of "} />{currencySymbol(currency)}{formatPriceRaw(orderTotal, currency)} {currency}{shippingQuoteCents > 0 ? frenchCopy(", goods + shipping") : ""}).</li>
                    <li><FrenchText text={"A processing fee of 3.4% + "} />{feeDisplay} <FrenchText text={" is included in the Stripe charge above."} /></li>
                    {gstEnabled && <li>{gstRate}% {taxLabel} <FrenchText text={" is included."} /></li>}
                    {isPayingDeposit && shippingQuoteCents > 0 && (
                      <li><FrenchText text={"Shipping & FX shown are estimates. Two weeks before delivery we'll re-quote freight at live carrier rates and FX, then email you the adjusted balance invoice."} /></li>
                    )}
                    <li>
                      <FrenchText text={"If your card is denominated in a different currency, your bank may apply a foreign transaction fee of approximately "} /><span className="font-medium text-foreground/70">1–2%</span>.
                    </li>
                  </ul>
                  <div className="pt-3"><PaymentSummaryDownload input={paymentSummary} /></div>
                </div>
              )}

              <p className="font-body text-[10px] text-muted-foreground mt-3">
                <FrenchText text={"Or pay via bank transfer using the details above to avoid card processing fees."} /></p>
            </div>
          );
        })()}

        {isFullyPaid && (
          <div className="border-t border-border p-4 md:p-6 lg:p-8 print:hidden">
            <div className="flex items-center gap-2 font-body text-sm text-emerald-600">
              <CheckCircle className="h-4 w-4" />
              <span><FrenchText text={"Fully paid"} /></span>
              <StatusBadge />
            </div>
          </div>
        )}

        {isCancelled && (
          <div className="border-t border-border p-4 md:p-6 lg:p-8 print:hidden">
            <div className="flex items-center gap-2 font-body text-sm text-destructive">
              <XCircle className="h-4 w-4" />
              <span><FrenchText text={"This order has been cancelled"} /></span>
            </div>
          </div>
        )}

        {/* Admin cancel button for confirmed/deposit_paid quotes */}
        {isSuperAdmin && isConfirmed && !isFullyPaid && !isCancelled && (
          <div className="border-t border-border p-4 md:p-6 lg:p-8 print:hidden">
            <button
              onClick={handleCancelOrder}
              className="inline-flex items-center gap-2 px-4 py-2 border border-destructive/30 text-destructive font-body text-[10px] uppercase tracking-[0.1em] rounded-md hover:bg-destructive/10 transition-colors"
            >
              <XCircle className="h-3.5 w-3.5" /> <FrenchText text={" Cancel Order"} /></button>
          </div>
        )}
      </fieldset>

      {isQuoteAdmin && <QuoteAuditTimeline key={`${quoteId}:${quoteStatus}`} quoteId={quoteId} />}

      {isArchive && isSuperAdmin && (quoteStatus === "submitted" || quoteStatus === "priced") && (
        <div className="flex justify-end py-4 print:hidden">
          <Button variant="outline" onClick={() => setReviseOpen(true)}><Edit3 className="h-3.5 w-3.5" /><FrenchText text={"Open draft revision"} /></Button>
        </div>
      )}

      {/* Request changes dialog */}
      <Dialog open={reviseOpen} onOpenChange={setReviseOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-base">{isSuperAdmin ? isArchive ? frenchCopy("Open draft revision") : frenchCopy("Reopen as draft") : frenchCopy("Request changes")}</DialogTitle>
          </DialogHeader>
          <p className="font-body text-xs text-muted-foreground">
            {isSuperAdmin
              ? frenchCopy("Open an editable draft on the client's behalf. Issued quotes remain unchanged; their selections carry into a linked revision.")
              : frenchCopy("Tell our team what you'd like adjusted. The quote will be reopened as a draft and your note attached for the concierge.")}
          </p>
          <textarea
            value={reviseReason}
            onChange={(e) => setReviseReason(e.target.value)}
            rows={5}
            placeholder={isSuperAdmin
              ? frenchCopy("Optional — e.g. Client called to remove all items except Lady Bud side table.")
              : frenchCopy("e.g. Please swap the sofa for the linen variant and remove item 3…")}
            className="w-full border border-border rounded-md p-3 font-body text-sm focus:outline-hidden focus:border-primary"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setReviseOpen(false)} className="px-3 py-1.5 border border-border rounded-md font-body text-xs hover:bg-muted"><FrenchText text={"Cancel"} /></button>
            <button onClick={handleSubmitRevise} className="px-3 py-1.5 bg-foreground text-background rounded-md font-body text-xs hover:opacity-90">{isSuperAdmin ? frenchCopy("Reopen as draft") : frenchCopy("Send & reopen as draft")}</button>
          </div>
        </DialogContent>
      </Dialog>


      {/* Cancel quote dialog */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-base"><FrenchText text={"Cancel this quote?"} /></DialogTitle>
          </DialogHeader>
          <p className="font-body text-xs text-muted-foreground">
            <FrenchText text={"This marks the quote as cancelled. Please share a brief reason so our team can follow up appropriately."} /></p>
          <textarea
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            rows={4}
            placeholder={frenchCopy("e.g. Project on hold, client changed direction…")}
            className="w-full border border-border rounded-md p-3 font-body text-sm focus:outline-hidden focus:border-primary"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setCancelOpen(false)} className="px-3 py-1.5 border border-border rounded-md font-body text-xs hover:bg-muted"><FrenchText text={"Keep quote"} /></button>
            <button onClick={handleSubmitCancel} className="px-3 py-1.5 bg-destructive text-destructive-foreground rounded-md font-body text-xs hover:opacity-90"><FrenchText text={"Cancel quote"} /></button>
          </div>
        </DialogContent>
      </Dialog>

      {/* PDF preview dialog */}
      <Dialog open={previewOpen} onOpenChange={(o) => { if (!o) closePreview(); else setPreviewOpen(true); }}>
        <DialogContent className="max-w-5xl w-[95vw] h-[90vh] p-0 flex flex-col">
          <DialogHeader className="px-4 py-3 border-b border-border">
            <DialogTitle className="font-body text-sm"><FrenchText text={"PDF preview · "} />{quoteNumber}</DialogTitle>
          </DialogHeader>
          {previewError ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 px-6 text-center font-body text-xs text-muted-foreground bg-muted/20">
              <p className="text-destructive"><FrenchText text={"Preview failed."} /></p>
              <p>{previewError}</p>
            </div>
          ) : (
            <QuotePdfPreviewPages blobUrl={previewUrl} />
          )}
          <div className="px-4 py-3 border-t border-border flex justify-end gap-2">
            <button
              onClick={closePreview}
              className="px-3 py-1.5 border border-border rounded-md font-body text-xs text-foreground hover:bg-muted"
            >
              <FrenchText text={"Close"} /></button>
            <button
              onClick={async () => { await handleDownloadPdf(); }}
              className="px-3 py-1.5 bg-foreground text-background rounded-md font-body text-xs hover:opacity-90"
            >
              <FrenchText text={"Download"} /></button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={quoteReviewOpen} onOpenChange={setQuoteReviewOpen}>
        <DialogContent className="max-w-4xl w-[95vw] max-h-[90vh] p-0 flex flex-col">
          <DialogHeader className="px-5 py-4 border-b border-border">
            <DialogTitle className="font-display text-xl"><FrenchText text={"Review quote · "} />{quoteNumber}</DialogTitle>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {quoteReviewArgs && <QuoteReviewSummary args={quoteReviewArgs} lineDiscounts={reviewLineDiscounts} clientSafe={clientSafe} />}
          </div>
          <div className="px-5 py-4 border-t border-border space-y-3">
            {(!clientId || !clientApproval.email || !clientApproval.approved) && (
              <p role="status" className="font-body text-xs text-muted-foreground">
                {!clientId ? frenchCopy("Select a client in the quote editor before sending.") : !clientApproval.email ? frenchCopy("Add a contact email for this client before sending.") : frenchCopy("This client's Trade application must be approved before sending.")}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setQuoteReviewOpen(false)}><Edit3 className="h-3.5 w-3.5" /><FrenchText text={"Back to editing"} /></Button>
              {quoteReviewArgs && <ReviewedQuotePdfDownload args={quoteReviewArgs} freightMissing={freightMissing} validate={(args) => runPreSendChecks(args, true)} />}
              <Button size="sm" disabled={!quoteReviewArgs || !clientId || !clientApproval.email || !clientApproval.approved || emailPreviewLoading} onClick={async () => {
                if (!quoteReviewArgs || emailPreviewLoading) return;
                setEmailPreviewLoading(true);
                try {
                  if (!(await runPreSendChecks(quoteReviewArgs))) return;
                  const url = await previewQuotePdfUrl(quoteReviewArgs);
                  setEmailPreviewUrl(url);
                  try { await publishQuotePdf(quoteId, quoteReviewArgs); } catch (error) { console.warn("Could not publish quote PDF", error); }
                  setQuoteReviewOpen(false);
                  setEmailPreviewOpen(true);
                } catch (error) {
                  toast({ title: frenchCopy("Preview failed"), description: error instanceof Error ? error.message : "Could not build preview.", variant: "destructive" });
                } finally { setEmailPreviewLoading(false); }
              }}>
                {emailPreviewLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}<FrenchText text={"Continue to client email"} /></Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Email preview & confirm dialog */}
      <Dialog
        open={emailPreviewOpen}
        onOpenChange={(o) => {
          if (!o) {
            setEmailPreviewOpen(false);
            if (emailPreviewUrl) URL.revokeObjectURL(emailPreviewUrl);
            setEmailPreviewUrl(null);
          }
        }}
      >
        <DialogContent className="max-w-3xl w-[95vw] max-h-[90vh] p-0 flex flex-col">
          <DialogHeader className="px-4 py-3 border-b border-border">
            <DialogTitle className="font-body text-sm"><FrenchText text={"Send quote · "} />{quoteNumber}</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            <div className="grid grid-cols-[80px_1fr] gap-y-2 gap-x-3 items-baseline font-body text-xs">
              <span className="uppercase tracking-[0.12em] text-muted-foreground"><FrenchText text={"From"} /></span>
              <span className="text-foreground"><FrenchText text={"Maison Affluency <notify@maisonaffluency.com>"} /></span>
              <span className="uppercase tracking-[0.12em] text-muted-foreground"><FrenchText text={"To"} /></span>
              <div>
                <span className="text-foreground">{clientName ? `${displayNameForContact(clientName, clientApproval.email)} <${clientApproval.email ?? "—"}>` : (clientApproval.email ?? "—")}</span>
                {(() => {
                  const email = (clientApproval.email ?? "").trim();
                  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 255;
                  if (!email) return <p className="mt-1 text-destructive text-[11px]"><FrenchText text={"No recipient email on file for this client."} /></p>;
                  if (!ok) return <p className="mt-1 text-destructive text-[11px]"><FrenchText text={"Recipient email is not a valid address."} /></p>;
                  return null;
                })()}
              </div>
              <span className="uppercase tracking-[0.12em] text-muted-foreground"><FrenchText text={"Subject"} /></span>
              <input
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                className="w-full border border-border rounded-md px-2 py-1.5 text-foreground bg-background focus:outline-hidden focus:ring-1 focus:ring-ring"
              />
              <span className="uppercase tracking-[0.12em] text-muted-foreground pt-1"><FrenchText text={"Message"} /></span>
              <textarea
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                rows={7}
                className="w-full border border-border rounded-md px-2 py-1.5 text-foreground bg-background focus:outline-hidden focus:ring-1 focus:ring-ring font-body text-xs leading-relaxed resize-y"
              />
              <span className="uppercase tracking-[0.12em] text-muted-foreground"><FrenchText text={"Attachment"} /></span>
              <a
                href={emailPreviewUrl ?? "#"}
                target="_blank"
                rel="noreferrer"
                className="text-foreground underline underline-offset-2 hover:opacity-80 inline-flex items-center gap-1"
              >
                <Printer className="h-3.5 w-3.5" /> {quoteNumber}<FrenchText text={".pdf"} /></a>
            </div>
            <div className="border border-border rounded-md overflow-hidden bg-muted/20" style={{ height: "45vh" }}>
              {emailPreviewUrl ? (
                <iframe src={emailPreviewUrl} title={frenchCopy("Quote PDF preview")} className="w-full h-full" />
              ) : (
                <div className="flex items-center justify-center h-full text-xs text-muted-foreground"><FrenchText text={"Loading preview…"} /></div>
              )}
            </div>
          </div>
          <div className="px-4 py-3 border-t border-border flex justify-end gap-2">
            <button
              onClick={() => {
                setEmailPreviewOpen(false);
                if (emailPreviewUrl) URL.revokeObjectURL(emailPreviewUrl);
                setEmailPreviewUrl(null);
              }}
              className="px-3 py-1.5 border border-border rounded-md font-body text-xs text-foreground hover:bg-muted"
            >
              <FrenchText text={"Cancel"} /></button>
            <button
              disabled={(() => {
                const email = (clientApproval.email ?? "").trim();
                const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 255;
                return sendingEmail || !validEmail || !emailSubject.trim();
              })()}
              onClick={async () => {
                if (sendingEmail) return;
                setSendingEmail(true);
                try {
                  const { data: u } = await supabase.auth.getUser();
                  const uid = u?.user?.id;
                  const uemail = u?.user?.email ?? null;
                  if (!uid) throw new Error("Not authenticated");
                  const { error } = await (supabase as any).from("quote_email_log").insert({
                    quote_id: quoteId,
                    sent_by: uid,
                    sent_by_email: uemail,
                    recipient_email: clientApproval.email,
                    client_id: clientId,
                    note: `Subject: ${emailSubject}`,
                  });
                  if (error) throw error;
                  await loadEmailLog();
                  toast({
                    title: frenchCopy("Logged email send"),
                    description: `Recorded send of ${quoteNumber} to ${clientApproval.email}.`,
                  });
                  setEmailPreviewOpen(false);
                  if (emailPreviewUrl) URL.revokeObjectURL(emailPreviewUrl);
                  setEmailPreviewUrl(null);
                } catch (err: any) {
                  toast({ title: frenchCopy("Could not log email"), description: err?.message ?? "Unknown error", variant: "destructive" });
                } finally {
                  setSendingEmail(false);
                }
              }}
              className="px-3 py-1.5 bg-foreground text-background rounded-md font-body text-xs hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-2"
            >
              {sendingEmail ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              <FrenchText text={"Send"} /></button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Hidden debug panel — append ?debug=1 to the URL to reveal.
          Lists the exact swatch IDs resolved for each PDF line so we can
          audit the finish-resolution pipeline without opening devtools. */}
      {typeof window !== "undefined" && new URLSearchParams(window.location.search).get("debug") === "1" && (
        <details className="mt-8 print:hidden border border-dashed border-border rounded-md bg-muted/30" open>
          <summary className="cursor-pointer px-3 py-2 font-body text-[11px] uppercase tracking-wider text-muted-foreground">
            <FrenchText text={"Debug · resolved swatch IDs (PDF pipeline)"} /></summary>
          <div className="p-3 space-y-3 font-mono text-[10px] leading-relaxed text-foreground/80 overflow-x-auto">
            {items.length === 0 && <div className="text-muted-foreground"><FrenchText text={"No items on this quote."} /></div>}
            {items.map((item, idx) => {
              const product = item.trade_products;
              const variantSwatches = ((item as any).variant_swatches || []) as Array<{ name: string; image_url: string; fabric_id?: string | null }>;
              const wood: any = (item as any).wood_fabric;
              const fabric: any = (item as any).fabric;
              const woodLabel = resolveWoodFinishLabel(wood, item.variant_label, variantSwatches);
              return (
                <div key={item.id || idx} className="border-l-2 border-border pl-2">
                  <div className="text-foreground">
                    <span className="text-muted-foreground"><FrenchText text={"line "} />{idx + 1}:</span> {product?.brand_name || "—"} — {product?.product_name || "—"}
                  </div>
                  <div><span className="text-muted-foreground"><FrenchText text={"item.id:"} /></span> {item.id || frenchCopy("(unsaved)")}</div>
                  <div><span className="text-muted-foreground"><FrenchText text={"variant_label:"} /></span> {item.variant_label || "∅"}</div>
                  <div><span className="text-muted-foreground"><FrenchText text={"fabric_id:"} /></span> {(item as any).fabric_id || "∅"} {fabric?.name ? `→ ${fabric.name}` : ""}</div>
                  <div><span className="text-muted-foreground"><FrenchText text={"wood_fabric_id:"} /></span> {(item as any).wood_fabric_id || "∅"} {wood?.name ? `→ ${wood.name}` : ""}</div>
                  <div><span className="text-muted-foreground"><FrenchText text={"variant_swatches ("} />{variantSwatches.length}):</span></div>
                  {variantSwatches.length === 0 ? (
                    <div className="pl-3 text-muted-foreground">∅</div>
                  ) : (
                    <ul className="pl-3">
                      {variantSwatches.map((s, i) => (
                        <li key={i}>
                          [{i}<FrenchText text={"] id="} />{s.fabric_id || "∅"} <FrenchText text={" · name="} />{s.name || "∅"}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div>
                    <span className="text-muted-foreground"><FrenchText text={"→ PDF woodFinishLabel:"} /></span> {woodLabel ?? <span className="text-emerald-600"><FrenchText text={"null (suppressed)"} /></span>}
                  </div>
                </div>
              );
            })}
          </div>
        </details>
      )}
    </div>
  );
};

export default QuoteDetail;
