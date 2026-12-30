import { pdfCopy, pdfTemplate, setPdfLanguage } from "./frenchDocumentCopy";
import { registerChinesePdfFont } from "./chinesePdfFont";
/**
 * Quote PDF Generator
 * -------------------
 * Produces a clean, branded multi-page PDF of a Maison Affluency quote.
 * Pure client-side via jsPDF — bypasses the browser print dialog so no
 * URL / date / page-number headers and footers are injected by Chrome/Safari.
 *
 * Includes:
 *   • Affluency logo + full company address block
 *   • Product thumbnails (first gallery image, fetched as data URL)
 *   • Insurance & coverage tier descriptions
 *   • Bank transfer details (IBAN / BIC)
 *   • Terms & Conditions paragraph
 *
 * Used from the "Download PDF" button on the QuoteDetail screen.
 */
import jsPDF from "jspdf";
import { productAttribution } from "./productAttribution";
import affluencyLogoUrlAsset from "@/assets/affluency-quote-logo.jpg.asset.json";
import { optimizeImageUrl } from "@/lib/cloudinary-optimize";
import { appendHkDapPage, type HkDapPageArgs } from "@/lib/hkDapPdf";
import { appendUkDdpPage, type UkDdpPageArgs } from "@/lib/ukDdpPdf";
import { formatFxSnapshotLine } from "@/lib/fxSnapshot";
import { splitFinishAndDimensions, formatDimensionsMultiline, formatImperialDimensions } from "@/lib/formatDimensions";
import { calculateCeilingBudget, type CeilingBudgetInput } from "@/lib/ceilingBudget";
import { formatPdfDate, formatPdfMoney, type PdfLocalePreset } from "@/lib/pdfFormatting";
import { getQuoteBankTransfer } from "@/config/quoteBankTransfer";
import { displayNameForContact } from "@/lib/quoteContact";
import type { QuoteFreightAudit } from "@/lib/quoteFreightBreakdown";

const affluencyLogoUrl = affluencyLogoUrlAsset.url;

// Maison palette — matches studio-guide / UK DDP PDFs
const JADE = [12, 49, 47] as const;        // #0C312F
const JADE_SOFT = [70, 99, 96] as const;
const RULE = [200, 198, 192] as const;
const FG = [40, 40, 40] as const;
const MUTED = [115, 115, 115] as const;

export interface QuotePdfLine {
  productName: string;
  brandName: string;
  designerName?: string | null;
  houseName?: string | null;
  dimensions?: string | null;
  materials?: string | null;
  edition?: string | null;
  variantLabel?: string | null;
  /** Formatted upholstery fabric line (e.g. "Fabric: ADA 08 Naturel · CAT B — +€300 (3 m)"). Rendered on its own meta line under Finish. */
  fabricLabel?: string | null;
  /** Formatted wood finish line (e.g. "Wood finish: Walnut"). */
  woodFinishLabel?: string | null;
  leadTime?: string | null;
  notes?: string | null;
  quantity: number;
  unitPriceCents: number | null;     // already in quote currency
  lineTotalCents: number | null;     // already in quote currency
  /** Optional: unit price in the item's source currency (e.g. EUR catalog
   *  price). When set, the PDF renders UNIT PRICE in the source currency
   *  and keeps AMOUNT in the display currency so the trade user can audit
   *  the FX conversion at a glance. */
  sourceUnitPriceCents?: number | null;
  sourceCurrency?: string | null;
  imageUrl?: string | null;          // optional product thumbnail
  finishSwatchUrl?: string | null;
  finishSwatches?: Array<{ name?: string | null; imageUrl?: string | null }>;
  finishSwatchLabel?: string | null;
  fabricSwatchUrl?: string | null;
  shipOriginCountry?: string | null;
  shipMode?: string | null;
  shipCbm?: number | null;
  shipWeightKg?: number | null;
}

export interface QuotePdfArgs {
  /** Display language only; does not change values or money/date presets. */
  language?: "en" | "fr" | "zh-CN";
  quoteNumber: string;
  status: string;                    // raw status, e.g. "priced"
  statusLabel: string;               // human label, e.g. "Priced"
  createdAt: Date;
  expiryAt: Date;
  clientName?: string | null;
  billingNameToConfirm?: boolean;
  /** Optional structured client billing — used when a client_id is linked. Falls back to clientName. */
  clientCompany?: string | null;
  clientBilling?: {
    line1?: string | null;
    line2?: string | null;
    city?: string | null;
    region?: string | null;
    postalCode?: string | null;
    country?: string | null;
  } | null;
  clientContact?: {
    name?: string | null;
    role?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null;
  projectName?: string | null;
  currency: string;                  // SGD | USD | EUR | GBP
  lines: QuotePdfLine[];
  subtotalCents: number;
  tradeDiscountPct: number;          // 0..1 (e.g. 0.08)
  tradeDiscountApplied: boolean;
  /** Custom concession label; suppresses the member-tier ladder. */
  discountLabel?: string | undefined;
  /**
   * Exact discount total shown on screen (sum of per-line, brand-capped
   * discounts). When provided it wins over `subtotalCents × pct`, so a quote
   * containing a margin-capped supplier prints the same figure as the editor.
   */
  tradeDiscountCents?: number | null;
  /** Active tier label (e.g. "Silver"). When provided, shown in the discount row + ladder. */
  tierLabel?: string | null;
  /** Tier ladder rendered under totals so the client understands why this rate applied. */
  tierBreakdown?: Array<{ label: string; pct: number; minSpendCents: number; active: boolean }>;
  gstEnabled: boolean;
  gstRate: number;                   // percent
  insurancePremiumCents?: number;
  /** Freight estimate in quote currency; included in Order total and 60/40 split. */
  shippingEstimateCents?: number;
  shippingShipmentCount?: number;
  /** Freight unknown and deliberately left out: the totals say so instead of staying silent. */
  shippingQuotedSeparately?: boolean;
  freightAudit?: QuoteFreightAudit;
  /** When all shipments share a single mode, the totals row reflects it
   *  (e.g. "Air freight estimate", "Sea LCL estimate"). Falls back to
   *  "Shipping estimate" when mixed or unknown. */
  shippingModeLabel?: string | null;
  /** When a quote consolidates multiple shipping modes (e.g. air + sea),
   *  this breaks the shipping estimate down per mode in the totals block. */
  shippingModeBreakdown?: Array<{
    modeLabel: string;
    cents: number;
    shipmentCount: number;
  }>;
  insuranceLabel?: string | null;
  insuranceRateBps?: number;
  insuranceEnabled?: boolean;
  /** Additional fixed charges (crating, hand-loading, surcharges) from
   *  trade_quote_extras. Rendered as muted "+ amount" lines just before the
   *  shipping estimate and folded into the Order total. */
  extras?: Array<{ label: string; amountCents: number }>;
  notes?: string | null;
  /** Optional ship-to block (only rendered when shipToSameAsBill === false). */
  shipToSameAsBill?: boolean;
  incoterm?: string | null;
  shipTo?: {
    name?: string | null;
    attention?: string | null;
    address1?: string | null;
    address2?: string | null;
    city?: string | null;
    state?: string | null;
    postalCode?: string | null;
    country?: string | null;
    phone?: string | null;
    email?: string | null;
    notes?: string | null;
  } | null;
  /** Optional UK Landed Cost (GBP DDP London) breakdown — rendered after the main totals block when provided. */
  gbpLanded?: {
    ready: boolean;
    fxEurGbp: number | null;
    fxIsFallback: boolean;
    goodsGbpCents: number;
    shippingGbpCents: number;
    dutyGbpCents: number;
    vatGbpCents: number;
    totalGbpCents: number;
    /** Per-origin breakdown so the PDF can show shipping mode (air/sea/etc.) per consolidation. */
    origins?: { country: string; modeLabel: string; gbpCents: number }[];
  } | null;
  /** Optional HK Landed Cost (HKD DAP Hong Kong) breakdown — rendered after the GBP block when provided. */
  hkdLanded?: {
    ready: boolean;
    fxEurHkd: number | null;
    fxIsFallback: boolean;
    goodsHkdCents: number;
    shippingHkdCents: number;
    dutyHkdCents: number;
    vatHkdCents: number;
    totalHkdCents: number;
    goodsEurCents?: number;
    shippingEurCents?: number;
    totalEurCents?: number;
    /** Per-origin breakdown so the PDF can show shipping mode (air/sea/etc.) per consolidation. */
    origins?: { country: string; modeLabel: string; hkdCents: number; eurCents: number }[];
  } | null;
  /** Full HK DAP estimate appended as a dedicated final page when provided. */
  hkDapPage?: Omit<HkDapPageArgs, "quoteTotals"> | null;
  /** Full UK DDP estimate appended as a dedicated final page when provided. */
  ukDdpPage?: UkDdpPageArgs | null;
  /** Weighted deposit fraction (0..1). Defaults to 0.6. When 1, balance row is hidden. */
  depositPct?: number;
  /** Document kind — drives the header title. Defaults to "quote". */
  documentKind?: "quote" | "tax_invoice" | "proforma_net_buy";
  /** Render a "FOR RESALE — NOT FOR RESALE TO END CONSUMERS" notice on page 1 (net_buy). */
  forResaleNotice?: boolean;
  /** Resale certificate reference shown in the meta block (net_buy, US). */
  resaleCertNumber?: string | null;
  /** FX snapshot used to convert source-currency line prices into the quote
   *  currency. When provided, the PDF renders a compliance line under the
   *  totals block: "FX applied {date} — EUR→SGD 1.4762, USD→SGD 1.34". */
  fxSnapshot?: {
    appliedAt: Date;
    pairs: Array<{ src: string; tgt: string; rate: number; source?: string | null }>;
  } | null;
  /** Replaces itemized products and ordinary totals with a top-down budget matrix. */
  ceilingBudget?: CeilingBudgetInput | null;
  formatting?: { locale: PdfLocalePreset };
}




const fmtMoney = (cents: number | null | undefined, currency: string, locale?: string) =>
  formatPdfMoney(cents, currency, locale);

const fmtDate = (d: Date, locale?: string) => formatPdfDate(d, locale);

const CURRENCY_CODES = new Set(["HKD", "USD", "EUR", "GBP", "SGD", "AED", "CHF", "AUD", "CAD", "JPY", "CNY"]);

/** Prevent a currency selector value from leaking into a postal address. */
const cleanPostalCode = (value?: string | null): string => {
  const postal = (value || "").trim();
  if (!postal) return "";
  const parts = postal.split(/\s+/);
  while (parts.length > 0 && CURRENCY_CODES.has((parts.at(-1) || "").toUpperCase())) parts.pop();
  return parts.join(" ");
};

/**
 * Fetch an image URL and return a base64 data URL suitable for jsPDF.addImage.
 * Uses Cloudinary auto-optimization for non-Cloudinary URLs (proxy → CORS-safe).
 * Returns null on any failure (network, CORS, missing) so the PDF still renders.
 */
async function fetchImageDataUrl(url: string): Promise<{ data: string; w: number; h: number } | null> {
  try {
    // Inject a small Cloudinary thumbnail transform — fast + CORS-friendly via fetch proxy
    const optimized = optimizeImageUrl(url, "w_400,h_400,c_fill,q_auto:good,f_jpg");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 6_000);
    const res = await fetch(optimized, { mode: "cors", signal: controller.signal });
    window.clearTimeout(timeout);
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl: string = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
    // Decode dimensions
    const dims: { w: number; h: number } = await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
      img.onerror = () => resolve({ w: 1, h: 1 });
      img.src = dataUrl;
    });
    return { data: dataUrl, w: dims.w, h: dims.h };
  } catch {
    return null;
  }
}

export async function buildQuotePdf(args: QuotePdfArgs): Promise<jsPDF> {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  if (args.language === "fr") args = { ...args, formatting: { locale: "fr-FR" } };
  if (args.language === "zh-CN") {
    args = { ...args, formatting: { locale: "zh-CN" } };
    registerChinesePdfFont(doc);
  }
  setPdfLanguage(doc, args.language);
  // Compute all monetary state once. Page 1 and every appended annex receive
  // this exact immutable snapshot rather than reconstructing quote maths.
  const quoteTotals = computeQuoteTotals(args);
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const M = 48;
  const contentW = pageW - 2 * M;

  // Pre-fetch logo + product/finish swatch images in parallel (best-effort)
  // Parallel array of swatch names aligned with finishSwatchImages, so the
  // PDF renderer can caption each tile with its finish/fabric label — matches
  // the on-screen quote row.
  const finishSwatchNames: string[][] = args.lines.map((l) => {
    const swatches = (l.finishSwatches?.length
      ? l.finishSwatches
      : l.finishSwatchUrl
        ? [{ imageUrl: l.finishSwatchUrl, name: l.finishSwatchLabel || null }]
        : []
    ).filter((s) => s?.imageUrl);
    return swatches.slice(0, 4).map((s) => (s?.name || "").trim());
  });
  const [logo, productImages, finishSwatchImages, fabricSwatchImages] = await Promise.all([
    fetchImageDataUrl(affluencyLogoUrl),
    Promise.all(args.lines.map((l) => l.imageUrl ? fetchImageDataUrl(l.imageUrl) : Promise.resolve(null))),
    Promise.all(args.lines.map((l) => {
      const swatches = (l.finishSwatches?.length
        ? l.finishSwatches
        : l.finishSwatchUrl
          ? [{ imageUrl: l.finishSwatchUrl }]
          : []
      ).filter((s) => s?.imageUrl);
      return Promise.all(swatches.slice(0, 4).map((s) => fetchImageDataUrl(s.imageUrl!)));
    })),
    Promise.all(args.lines.map((l) => l.fabricSwatchUrl ? fetchImageDataUrl(l.fabricSwatchUrl) : Promise.resolve(null))),
  ]);

  drawHeader(doc, args, pageW, M, logo);

  let y = 168;

  // FOR-RESALE notice (net_buy only) — small stamp under the header.
  if (args.forResaleNotice) {
    doc.setDrawColor(JADE[0], JADE[1], JADE[2]);
    doc.setLineWidth(0.6);
    doc.setFillColor(245, 248, 246);
    doc.roundedRect(M, y - 4, contentW, 30, 4, 4, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(JADE[0], JADE[1], JADE[2]);
    doc.text(pdfCopy(doc, "FOR RESALE — NOT FOR RESALE TO END CONSUMERS"), M + 12, y + 9);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    const certLine = args.resaleCertNumber
      ? pdfTemplate(doc, "Sold to designer firm for resale. Resale certificate on file: __MA_VALUE_0__.", [args.resaleCertNumber])
      : pdfCopy(doc, "Sold to designer firm for resale under verified resale certificate on file.");
    doc.text(certLine, M + 12, y + 21);
    y += 40;
  }

  // ---- Company address block (left) + meta (right)
  y = drawCompanyAndMeta(doc, args, M, y, contentW);

  if (args.ceilingBudget) {
    // Ceiling-ledger documents intentionally replace the product table and
    // conventional totals; the rest of the branded document remains intact.
    y = ensureSpace(doc, y, 184, pageH);
    y = drawCeilingBudgetSummary(doc, args, M, y, contentW);
  } else {
    // ---- Line items table (with thumbnails)
    y = drawTable(doc, args, M, y, contentW, pageH, productImages, finishSwatchImages, fabricSwatchImages, finishSwatchNames);

    // ---- Totals block (right aligned)
    y = ensureSpace(doc, y, 220, pageH);
    y = drawTotals(doc, args, quoteTotals, M, y, contentW);
  }

  if (args.freightAudit) {
    const audit = args.freightAudit;
    const auditLines = [
      pdfCopy(doc, "Freight breakdown"),
      pdfTemplate(doc, "Destination used: __MA_VALUE_0__", [audit.destination]),
      pdfTemplate(doc, "Destination source: __MA_VALUE_0__", [audit.addressSource]),
      ...audit.shipments.flatMap((shipment) => [shipment.route, ...shipment.lines]),
      pdfTemplate(doc, "Total shipping estimate (before import tax): __MA_VALUE_0__", [audit.total]),
    ];
    const firstShipmentLines = [pdfCopy(doc, "Freight breakdown"), pdfTemplate(doc, "Destination used: __MA_VALUE_0__", [audit.destination]), pdfTemplate(doc, "Destination source: __MA_VALUE_0__", [audit.addressSource]), ...(audit.shipments[0] ? [audit.shipments[0].route, ...audit.shipments[0].lines] : [])];
    const firstBlockHeight = firstShipmentLines.reduce((height, line) => height + doc.splitTextToSize(line, contentW).length * 11 + 4, 12);
    y = ensureSpace(doc, y, firstBlockHeight, pageH);
    y += 12;
    for (const [index, line] of auditLines.entries()) {
      doc.setFont("helvetica", index === 0 ? "bold" : "normal");
      doc.setFontSize(index === 0 ? 10 : 8);
      const auditColor = index === 0 ? JADE : MUTED;
      doc.setTextColor(auditColor[0], auditColor[1], auditColor[2]);
      const wrapped = doc.splitTextToSize(line, contentW) as string[];
      y = ensureSpace(doc, y, wrapped.length * 11 + 6, pageH);
      doc.text(wrapped, M, y, { lineHeightFactor: 1.35 });
      y += wrapped.length * 11 + 4;
    }
  }

  // ---- FX audit line (compliance) — shown whenever a snapshot was passed,
  //      even if all rates are identity, so the client sees a timestamped
  //      reference for any conversion applied to their unit prices.
  if (args.fxSnapshot && args.fxSnapshot.pairs.length > 0) {
    const fxLine = formatFxSnapshotLine(args.fxSnapshot);
    y = ensureSpace(doc, y, 26, pageH);
    y += 10;
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    const wrappedFx = doc.splitTextToSize(fxLine, contentW);
    wrappedFx.forEach((ln: string) => { doc.text(ln, M, y); y += 10; });
    doc.setTextColor(FG[0], FG[1], FG[2]);
  }


  // ---- Trade Tiers ladder — separate card, explains the discount rate
  if (!args.discountLabel && !args.ceilingBudget && args.tradeDiscountApplied && args.tierBreakdown && args.tierBreakdown.length > 0) {
    const need = 30 + args.tierBreakdown.length * 13;
    y = ensureSpace(doc, y, need, pageH);
    y = drawTierBlock(doc, args, M, y, contentW);
  }

  // ---- UK Landed Cost (GBP DDP London) — inline summary only when a full
  //      dedicated UK DDP page isn't being appended at the end.
  if (!args.ukDdpPage && args.gbpLanded && args.gbpLanded.ready && args.gbpLanded.totalGbpCents > 0) {
    y = ensureSpace(doc, y, 150, pageH);
    y += 12;
    y = drawGbpLandedBlock(doc, args, M, y, contentW);
  }

  // ---- HK Landed Cost (HKD DAP Hong Kong) — inline summary only when a full
  //      dedicated HK DAP page isn't being appended at the end.
  if (!args.hkDapPage && args.hkdLanded && args.hkdLanded.ready && args.hkdLanded.totalHkdCents > 0) {
    y = ensureSpace(doc, y, 150, pageH);
    y += 12;
    y = drawHkdLandedBlock(doc, args, M, y, contentW);
  }

  // ---- Insurance & coverage (if enabled)
  if (args.insuranceEnabled) {
    y = ensureSpace(doc, y, 130, pageH);
    y += 18;
    y = drawInsuranceBlock(doc, args, M, y, contentW);
  }

  // ---- Notes
  if (args.notes && args.notes.trim()) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const wrapped = doc.splitTextToSize(args.notes.trim(), contentW);
    const notesBlockH = 18 /* title */ + 18 /* gap */ + wrapped.length * 12 + 8 /* trailing pad */;
    y = ensureSpace(doc, y, notesBlockH + 18, pageH);
    y += 18;
    sectionTitle(doc, pdfCopy(doc, "Project notes"), M, y);
    y += 18;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(FG[0], FG[1], FG[2]);
    doc.text(wrapped, M, y);
    y += wrapped.length * 12;
  }

  // ---- Payment terms + bank details
  y = ensureSpace(doc, y, 200, pageH);
  y += 22;
  y = drawPaymentTerms(doc, args, M, y, contentW);

  // ---- Terms & Conditions
  y = ensureSpace(doc, y, 90, pageH);
  y += 18;
  y = drawTermsAndConditions(doc, M, y, contentW);

  // ---- Branded signature / seal (status-aware)
  y = ensureSpace(doc, y, 160, pageH);
  y += 24;
  drawSignatureSeal(doc, args, M, y, contentW);

  // ---- Footer on every quote page (before appending landed-cost annexes,
  //      which carry their own self-contained footer).
  const mainPagesCount = doc.getNumberOfPages();
  drawFooterPages(doc, args, pageW, pageH, M, 1, mainPagesCount);

  // ---- Appended landed-cost annexes (each on its own fresh page)
  if (args.ukDdpPage) {
    appendUkDdpPage(doc, args.ukDdpPage);
  }
  if (args.hkDapPage) {
    // Page 3 receives the exact immutable cents used by Page 1. No conversion,
    // landed-cost model, or alternate arithmetic is permitted in the annex.
    appendHkDapPage(doc, {
      ...args.hkDapPage,
      quoteTotals: Object.freeze({
        currency: args.currency,
        netSubtotalCents: quoteTotals.afterDiscount,
        premiumPackingCents: quoteTotals.extrasTotalCents,
        orderTotalCents: quoteTotals.grand,
        fxLabel: args.fxSnapshot ? formatFxSnapshotLine(args.fxSnapshot) : null,
      }),
    });
  }

  return doc;
}

// -------- Branded signature / seal --------------------------------------
/**
 * Status-aware seal placed on the last page. Renders three blocks:
 *   • Round wax-style seal stamped with the status (Priced / Confirmed / Submitted / Draft)
 *   • Authorised signatory line with name + title + dated stamp
 *   • Client acceptance line for counter-signature on confirmed/submitted quotes
 */
function drawSignatureSeal(
  doc: jsPDF,
  args: QuotePdfArgs,
  M: number,
  y: number,
  contentW: number,
) {
  const status = (args.status || "").toLowerCase();
  // Map status → seal copy + accent
  const seal: { label: string; sub: string; accent: readonly [number, number, number] } = (() => {
    if (status === "confirmed" || status === "paid" || status === "deposit_paid")
      return { label: pdfCopy(doc, "CONFIRMED"), sub: pdfCopy(doc, "Order accepted - production scheduled"), accent: [12, 49, 47] as const };
    if (status === "priced")
      return { label: pdfCopy(doc, "PRICED"), sub: pdfCopy(doc, "Issued for client review & acceptance"), accent: [12, 49, 47] as const };
    if (status === "submitted" || status === "sent")
      return { label: pdfCopy(doc, "SUBMITTED"), sub: pdfCopy(doc, "Awaiting client confirmation"), accent: [120, 92, 36] as const };
    return { label: pdfCopy(doc, "DRAFT"), sub: pdfCopy(doc, "Working draft - not for circulation"), accent: [115, 115, 115] as const };
  })();

  const blockH = 130;
  const colW = (contentW - 24) / 2;

  // ----- LEFT: round seal
  const cx = M + 60;
  const cy = y + blockH / 2;
  const r = 48;
  // outer ring
  doc.setDrawColor(seal.accent[0], seal.accent[1], seal.accent[2]);
  doc.setLineWidth(1.4);
  doc.circle(cx, cy, r);
  doc.setLineWidth(0.5);
  doc.circle(cx, cy, r - 4);
  // inner soft fill
  doc.setFillColor(250, 249, 246);
  doc.circle(cx, cy, r - 6, "F");

  // top arc text - "MAISON AFFLUENCY" (rendered as straight tagline above status)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(seal.accent[0], seal.accent[1], seal.accent[2]);
  doc.text("MAISON AFFLUENCY", cx, cy - 22, { align: "center" });

  // status label (bold, big)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(seal.accent[0], seal.accent[1], seal.accent[2]);
  doc.text(seal.label, cx, cy - 2, { align: "center" });

  // hairline under status
  doc.setDrawColor(seal.accent[0], seal.accent[1], seal.accent[2]);
  doc.setLineWidth(0.4);
  doc.line(cx - 24, cy + 4, cx + 24, cy + 4);

  // quote number + date inside seal
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text(args.quoteNumber, cx, cy + 14, { align: "center" });
  doc.text(fmtDate(args.createdAt, args.formatting?.locale).toUpperCase(), cx, cy + 22, { align: "center" });

  // caption under seal
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  const subWrap = doc.splitTextToSize(seal.sub, 130);
  doc.text(subWrap, cx, y + blockH + 12, { align: "center" });

  // ----- RIGHT: signatory + client acceptance lines
  const rx = M + colW + 24 + 20;
  const rWidth = contentW - (colW + 24 + 20);

  // Authorised signatory
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(seal.accent[0], seal.accent[1], seal.accent[2]);
  doc.text(pdfCopy(doc, "AUTHORISED BY"), rx, y + 6);
  doc.setDrawColor(seal.accent[0], seal.accent[1], seal.accent[2]);
  doc.setLineWidth(0.5);
  doc.line(rx, y + 9, rx + 28, y + 9);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(FG[0], FG[1], FG[2]);
  doc.text("Maison Affluency", rx, y + 26);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text(pdfCopy(doc, "Trade desk - hello@maisonaffluency.com"), rx, y + 38);
  // signature line
  doc.setDrawColor(RULE[0], RULE[1], RULE[2]);
  doc.setLineWidth(0.4);
  doc.line(rx, y + 56, rx + Math.min(rWidth, 220), y + 56);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text(pdfTemplate(doc, "Signed __MA_VALUE_0__", [fmtDate(args.createdAt, args.formatting?.locale)]), rx, y + 66);

  // Client acceptance (only for priced / submitted / confirmed; skip draft)
  if (status !== "draft") {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(seal.accent[0], seal.accent[1], seal.accent[2]);
    doc.text(pdfCopy(doc, "CLIENT ACCEPTANCE"), rx, y + 86);
    doc.setDrawColor(seal.accent[0], seal.accent[1], seal.accent[2]);
    doc.setLineWidth(0.5);
    doc.line(rx, y + 89, rx + 36, y + 89);

    // signature + date lines side by side
    const sigW = Math.min(rWidth - 90, 160);
    doc.setDrawColor(RULE[0], RULE[1], RULE[2]);
    doc.setLineWidth(0.4);
    doc.line(rx, y + 116, rx + sigW, y + 116);
    doc.line(rx + sigW + 20, y + 116, rx + sigW + 20 + 80, y + 116);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(pdfCopy(doc, "Signature & name"), rx, y + 126);
    doc.text(pdfCopy(doc, "Date"), rx + sigW + 20, y + 126);
  }
}


// -------- Header band ---------------------------------------------------
function drawHeader(
  doc: jsPDF,
  args: QuotePdfArgs,
  pageW: number,
  M: number,
  logo: { data: string; w: number; h: number } | null,
) {
  doc.setFillColor(JADE[0], JADE[1], JADE[2]);
  doc.rect(0, 0, pageW, 120, "F");

  // Logo (left of brand text), if available
  let textX = M;
  if (logo) {
    const logoSize = 56;
    try {
      doc.addImage(logo.data, "JPEG", M, 32, logoSize, logoSize);
      textX = M + logoSize + 14;
    } catch {
      /* ignore — fall back to text only */
    }
  }

  // Brand
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("MAISON AFFLUENCY", textX, 56);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(pdfCopy(doc, "Curated furniture, lighting and objects for trade"), textX, 72);
  doc.text("Affluency Etc Pte. Ltd. - Singapore", textX, 86);

  // Right side: doc title + ref
  const title =
    args.documentKind === "tax_invoice" ? pdfCopy(doc, "TAX INVOICE")
    : args.documentKind === "proforma_net_buy" ? pdfCopy(doc, "PROFORMA INVOICE")
    : pdfCopy(doc, "QUOTE");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(title.length > 6 ? 16 : 20);
  doc.text(title, pageW - M, 50, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(args.quoteNumber, pageW - M, 70, { align: "right" });

  // Status pill
  const label = args.statusLabel.toUpperCase();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  const pillW = doc.getTextWidth(label) + 18;
  const pillX = pageW - M - pillW;
  const pillY = 82;
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(pillX, pillY, pillW, 16, 8, 8, "F");
  doc.setTextColor(JADE[0], JADE[1], JADE[2]);
  doc.text(label, pillX + pillW / 2, pillY + 11, { align: "center" });

  // hairline below header
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.4);
  doc.line(M, 110, pageW - M, 110);
}

// -------- Company address (left) + meta (right) -------------------------
function drawCompanyAndMeta(
  doc: jsPDF,
  args: QuotePdfArgs,
  M: number,
  y: number,
  contentW: number,
): number {
  const colW = contentW / 2;

  // Left: company address
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text("AFFLUENCY ETC PTE. LTD.", M, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(FG[0], FG[1], FG[2]);
  const addressLines = [
    "1 Grange Garden, #16-05",
    "The Grange, 249631",
    "Singapore",
  ];
  addressLines.forEach((ln, i) => {
    doc.text(ln, M, y + 14 + i * 11);
  });

  // Right: meta in 4 mini-columns (Date / Expiry / Client / Project)
  const metaX = M + colW;
  const metaColW = colW / 2;
  // Split CLIENT into person + company on common separators so they render on
  // two distinct lines (e.g. "Margot Watson — De Beers London").
  const splitClient = (raw: string | null | undefined): string[] => {
    const v = String(raw ?? "").trim();
    if (!v) return ["—"];
    const m = v.split(/\s+[—–\-/|]\s+|\s*,\s*/);
    return m.filter(Boolean).slice(0, 2);
  };
  // When we have structured company info, the CLIENT field shows ONLY the
  // company (the contact is rendered in its own CONTACT panel below to avoid
  // duplication). Falls back to legacy clientName parsing otherwise.
  const company = displayNameForContact((args.clientCompany ?? "").trim()) || "";
  let clientLines: string[];
  if (company) {
    clientLines = [company];
  } else {
    clientLines = splitClient(args.clientName);
  }
  const metaRows = [
    [[pdfCopy(doc, "DATE"), fmtDate(args.createdAt, args.formatting?.locale)], [pdfCopy(doc, "EXPIRY"), fmtDate(args.expiryAt, args.formatting?.locale)]],
    [[pdfCopy(doc, "CLIENT"), clientLines], [pdfCopy(doc, "PROJECT"), [args.projectName || "—"]]],
  ] as Array<Array<[string, string[] | string]>>;
  metaRows.forEach((row, rIdx) => {
    row.forEach(([label, value], cIdx) => {
      const x = metaX + cIdx * metaColW;
      const ry = y + rIdx * 32;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.text(label, x, ry);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(FG[0], FG[1], FG[2]);
      const values = Array.isArray(value) ? value : [value];
      const lines: string[] = [];
      values.forEach((v) => {
        const wrapped = doc.splitTextToSize(String(v), metaColW - 8);
        wrapped.forEach((w: string) => lines.push(w));
      });
      lines.slice(0, 2).forEach((ln: string, i: number) => {
        doc.text(ln, x, ry + 12 + i * 10);
      });
    });
  });

  let yEnd = y + 70;
  if (args.billingNameToConfirm) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text("Billing name to confirm", metaX, yEnd);
    yEnd += 14;
  }

  // ---- Optional BILL TO panel: full billing address (left) + contact details (right)
  const b = args.clientBilling || {};
  const c = args.clientContact || {};
  const addr: string[] = [];
  if (b.line1) addr.push(b.line1);
  if (b.line2) addr.push(b.line2);
  const cityRegion = [b.city, b.region].filter(Boolean).join(", ");
  // Guard against a currency code accidentally saved in the postal-code field
  // (e.g. "HKD" or "Kowloon Bay HKD") — never print it inside the address.
  const billingPostal = cleanPostalCode(b.postalCode);
  const cityLine = [
    cityRegion,
    billingPostal && billingPostal.toLowerCase() !== cityRegion.toLowerCase() ? billingPostal : "",
  ].filter(Boolean).join(" ");
  if (cityLine) addr.push(cityLine);
  if (b.country) addr.push(b.country);

  const cEmail = (c.email || "").trim();
  const cName = displayNameForContact((c.name || "").trim(), cEmail) || "";
  const cRole = (c.role || "").trim();
  const cPhone = (c.phone || "").trim();
  const hasContact = !!(cName || cRole || cEmail || cPhone);

  if (addr.length > 0 || hasContact) {
    const py = yEnd + 4;
    doc.setDrawColor(230, 228, 222);
    doc.setLineWidth(0.4);
    doc.line(M, py, M + contentW, py);
    const pyt = py + 14;
    // Left: bill to
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(pdfCopy(doc, "BILL TO"), M, pyt);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(FG[0], FG[1], FG[2]);
    const billHeader = company || displayNameForContact(clientLines[clientLines.length - 1], cEmail) || "";
    let lyL = pyt + 12;
    if (billHeader) {
      doc.setFont("helvetica", "bold");
      doc.text(doc.splitTextToSize(billHeader, colW - 8), M, lyL);
      lyL += 11;
      doc.setFont("helvetica", "normal");
    }
    addr.forEach((ln) => {
      const w = doc.splitTextToSize(ln, colW - 8);
      doc.text(w, M, lyL);
      lyL += w.length * 11;
    });
    // Right: contact — each field on its own line, name bold, role muted
    if (hasContact) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.text(pdfCopy(doc, "CONTACT"), metaX, pyt);
      let lyR = pyt + 12;
      const colWR = colW - 8;
      if (cName) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(FG[0], FG[1], FG[2]);
        const w = doc.splitTextToSize(cName, colWR);
        doc.text(w, metaX, lyR);
        lyR += w.length * 12;
      }
      if (cRole) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8.5);
        doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
        const w = doc.splitTextToSize(cRole, colWR);
        doc.text(w, metaX, lyR);
        lyR += w.length * 11;
      }
      if (cEmail || cPhone) lyR += 3;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(FG[0], FG[1], FG[2]);
      if (cEmail) {
        const w = doc.splitTextToSize(cEmail, colWR);
        doc.text(w, metaX, lyR);
        lyR += w.length * 11;
      }
      if (cPhone) {
        const w = doc.splitTextToSize(cPhone, colWR);
        doc.text(w, metaX, lyR);
        lyR += w.length * 11;
      }
      lyL = Math.max(lyL, lyR);
    }
    yEnd = lyL + 6;
  }

  // ---- Optional SHIP TO panel — only when ship-to differs from bill-to
  const s = args.shipTo || {};
  const shipDifferent = args.shipToSameAsBill === false;
  const shipAddr: string[] = [];
  if (s.address1) shipAddr.push(s.address1);
  if (s.address2) shipAddr.push(s.address2);
  const sCityRegion = [s.city, s.state].filter(Boolean).join(", ");
  const sCityLine = [sCityRegion, cleanPostalCode(s.postalCode)].filter(Boolean).join(" ");
  if (sCityLine) shipAddr.push(sCityLine);
  if (s.country) shipAddr.push(s.country);
  const shipHasAny = shipDifferent && (
    shipAddr.length > 0 || s.name || s.attention || s.phone || s.email || s.notes || args.incoterm
  );
  if (shipHasAny) {
    const py = yEnd + 4;
    doc.setDrawColor(230, 228, 222);
    doc.setLineWidth(0.4);
    doc.line(M, py, M + contentW, py);
    const pyt = py + 14;
    // Header row: SHIP TO (left) — INCOTERM pill (right)
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(pdfCopy(doc, "SHIP TO"), M, pyt);
    if (args.incoterm) {
      const label = pdfTemplate(doc, "INCOTERM · __MA_VALUE_0__", [args.incoterm]);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      const pillW = doc.getTextWidth(label) + 14;
      const pillX = M + contentW - pillW;
      doc.setFillColor(JADE[0], JADE[1], JADE[2]);
      doc.roundedRect(pillX, pyt - 10, pillW, 14, 7, 7, "F");
      doc.setTextColor(255, 255, 255);
      doc.text(label, pillX + pillW / 2, pyt, { align: "center" });
      doc.setTextColor(FG[0], FG[1], FG[2]);
    }
    // Body — two columns: address (left) + contact / notes (right)
    const colW2 = contentW / 2;
    const metaX2 = M + colW2;
    let lyL2 = pyt + 14;
    const headerName = (s.name || "").trim() || (args.clientCompany || "").trim();
    if (headerName) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(FG[0], FG[1], FG[2]);
      doc.text(doc.splitTextToSize(headerName, colW2 - 8), M, lyL2);
      lyL2 += 11;
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(FG[0], FG[1], FG[2]);
    shipAddr.forEach((ln) => {
      const w = doc.splitTextToSize(ln, colW2 - 8);
      doc.text(w, M, lyL2);
      lyL2 += w.length * 11;
    });
    // Right column: attention / phone / email / notes
    let lyR2 = pyt + 14;
    const colWR2 = colW2 - 8;
    if (s.attention) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.text(pdfCopy(doc, "ATTENTION"), metaX2, lyR2);
      lyR2 += 10;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(FG[0], FG[1], FG[2]);
      const w = doc.splitTextToSize(s.attention, colWR2);
      doc.text(w, metaX2, lyR2);
      lyR2 += w.length * 11 + 2;
    }
    if (s.phone) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(FG[0], FG[1], FG[2]);
      doc.text(doc.splitTextToSize(s.phone, colWR2), metaX2, lyR2);
      lyR2 += 11;
    }
    if (s.email) {
      doc.text(doc.splitTextToSize(s.email, colWR2), metaX2, lyR2);
      lyR2 += 11;
    }
    if (s.notes) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(8.5);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      const w = doc.splitTextToSize(s.notes, colWR2);
      doc.text(w, metaX2, lyR2);
      lyR2 += w.length * 10;
    }
    yEnd = Math.max(lyL2, lyR2) + 6;
  }

  return yEnd;
}

// -------- Items table ---------------------------------------------------
function drawTable(
  doc: jsPDF,
  args: QuotePdfArgs,
  M: number,
  y: number,
  contentW: number,
  pageH: number,
  images: (Awaited<ReturnType<typeof fetchImageDataUrl>>)[],
  finishSwatches: (Awaited<ReturnType<typeof fetchImageDataUrl>>)[][],
  fabricSwatches: (Awaited<ReturnType<typeof fetchImageDataUrl>>)[],
  finishSwatchNames: string[][],
): number {
  // Columns: Image | Description (flex) | Qty | Unit | Amount
  const colImg = 56;
  const colQty = 44;
  const colUnit = 80;
  const colAmt = 84;
  const colDesc = contentW - colImg - colQty - colUnit - colAmt;
  const xImg = M;
  const xDesc = xImg + colImg;
  const xQty = xDesc + colDesc;
  const xUnit = xQty + colQty;
  const xAmt = xUnit + colUnit;
  const rowRight = M + contentW;

  const drawHeaderRow = (yy: number) => {
    doc.setFillColor(245, 244, 240);
    doc.rect(M, yy, contentW, 22, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(JADE[0], JADE[1], JADE[2]);
    doc.text(pdfCopy(doc, "DESCRIPTION"), xDesc + 6, yy + 14);
    doc.text(pdfCopy(doc, "QTY"), xQty + colQty / 2, yy + 14, { align: "center" });
    doc.text(pdfCopy(doc, "UNIT PRICE"), xUnit + colUnit - 4, yy + 14, { align: "right" });
    doc.text(pdfTemplate(doc, "AMOUNT (__MA_VALUE_0__)", [args.currency]), rowRight - 4, yy + 14, { align: "right" });
  };

  drawHeaderRow(y);
  y += 28;

  // body rows
  doc.setTextColor(FG[0], FG[1], FG[2]);
  args.lines.forEach((line, idx) => {
    const credits = productAttribution({ title: line.productName, brandName: line.brandName, designerName: line.designerName, houseName: line.houseName, edition: line.edition });
    const editionLabel = credits.edition;

    // Split "Bronze · Chintz · W 15.5 × D 11 × H 57 cm" → finish + dims so the
    // legend is not a run-on. Dimensions are then always rendered on their own
    // line with both metric and imperial units.
    const { finish: finishOnly, dims: dimsFromVariant } = splitFinishAndDimensions(line.variantLabel);
    const variantLabel = finishOnly ? pdfTemplate(doc, "Finish: __MA_VALUE_0__", [finishOnly]) : null;
    const finishSwatchLabel = line.finishSwatchLabel ? pdfTemplate(doc, "Selected finishes: __MA_VALUE_0__", [line.finishSwatchLabel]) : null;

    // Prefer dimensions carried inside the variant label (customer-picked size)
    // over the catalogue's generic multi-size string. Fall back to the
    // product's own dimensions when the variant carries none.
    const dimsSource = dimsFromVariant || (line.dimensions ? String(line.dimensions).trim() : "");
    let dimensionsLabel: string | null = null;
    if (dimsSource) {
      // Glue the unit token (cm / mm / in) to its preceding number with a
      // non-breaking space so splitTextToSize never orphans "cm" onto its own
      // line when the row wraps.
      const glueUnits = (s: string) =>
        s.replace(/(\d)\s+(cm|mm|in)\b/gi, "$1\u00A0$2");
      const metric = glueUnits(formatDimensionsMultiline(dimsSource));
      const impRaw = formatImperialDimensions(dimsSource);
      const imp = impRaw ? glueUnits(impRaw) : null;
      dimensionsLabel = imp ? pdfTemplate(doc, "Dimensions: __MA_VALUE_0__\n__MA_VALUE_1__", [metric, imp]) : pdfTemplate(doc, "Dimensions: __MA_VALUE_0__", [metric]);
    }

    const showMaterials = !line.variantLabel;
    const hasSwatchStrip =
      (finishSwatches[idx]?.filter(Boolean).length || 0) + (fabricSwatches[idx] ? 1 : 0) > 0;
    // When the swatch strip renders below the image, it already carries the
    // finish/fabric labels — suppress the duplicate meta text on the right.
    const meta = [
      variantLabel,
      hasSwatchStrip ? null : finishSwatchLabel,
      hasSwatchStrip ? null : (line.fabricLabel ?? null),
      hasSwatchStrip ? null : (line.woodFinishLabel ?? null),
      dimensionsLabel,
      showMaterials ? line.materials : null,
      editionLabel,
      line.leadTime,
      // Shipping meta only when the user has explicitly picked a mode.
      line.shipMode
        ? pdfTemplate(doc, "Shipping: __MA_VALUE_0__ · __MA_VALUE_1____MA_VALUE_2____MA_VALUE_3__", [line.shipOriginCountry || "origin TBC", line.shipMode.replace("_", " ").toUpperCase(), line.shipCbm ? ` · ${line.shipCbm} CBM/unit` : "", line.shipWeightKg ? ` · ${line.shipWeightKg} kg/unit` : ""])
        : null,
      line.notes,
    ].filter(Boolean) as string[];

    // Title: split on the last " by " so the designer credit wraps onto its
    // own line and the product name never overflows into the QTY column.
    const titleMain = credits.title || "—";
    const titleBy = null;
    const titleMainWrap = doc.splitTextToSize(titleMain, colDesc - 12) as string[];
    const titleByWrap = titleBy ? (doc.splitTextToSize(titleBy, colDesc - 12) as string[]) : [];
    const titleLines = [...titleMainWrap, ...titleByWrap];
    const titleHeight = titleLines.length * 12;

    // Pre-wrap meta strings so multi-line materials/notes are not truncated.
    const metaWrapped = meta.flatMap((m) =>
      String(m)
        .split(/\n+/)
        .map((part) => doc.splitTextToSize(part, colDesc - 12) as string[]),
    );
    const metaLineCount = metaWrapped.reduce((sum, w) => sum + w.length, 0);
    const metaHeight = metaLineCount * 10;
    const swatchCount = (finishSwatches[idx]?.filter(Boolean).length || 0) + (fabricSwatches[idx] ? 1 : 0);
    const swatchRows = swatchCount > 0 ? Math.ceil(Math.min(swatchCount, 5) / 2) : 0;
    const hasSwatches = swatchCount > 0;
    // Row height accounts for: image (52) + caption (10) + swatch rows
    // (tile 20 + label 2 lines × 7 + gap 4 = 38 per row).
    const swatchBlockH = hasSwatches ? 10 + swatchRows * 38 + 10 : 0;
    const rowH = Math.max(hasSwatches ? 58 + swatchBlockH : 56, 12 /* brand */ + titleHeight + metaHeight + 14);

    // page break
    if (y + rowH > pageH - 90) {
      doc.addPage();
      y = 60;
      drawHeaderRow(y);
      y += 28;
      doc.setTextColor(FG[0], FG[1], FG[2]);
    }

    // image thumbnail (left)
    const img = images[idx];
    if (img) {
      try {
        const thumb = 48;
        const thumbY = y + 4;
        // square crop is already done by Cloudinary transform — draw centered
        doc.addImage(img.data, "JPEG", xImg + 2, thumbY, thumb, thumb);
      } catch {
        /* ignore */
      }
    } else {
      // placeholder block
      doc.setFillColor(248, 247, 243);
      doc.rect(xImg + 2, y + 4, 48, 48, "F");
    }

    const swatches = [...(finishSwatches[idx] || []), fabricSwatches[idx]].filter(Boolean) as NonNullable<Awaited<ReturnType<typeof fetchImageDataUrl>>>[];
    const swatchNames = finishSwatchNames[idx] || [];
    if (swatches.length > 0) {
      // "Finishes:" caption above the swatch grid — normal-case, matches
      // the on-screen quote line so users get parity between the two.
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.text(pdfCopy(doc, "Finishes:"), xImg + 2, y + 62);
    }
    swatches.slice(0, 5).forEach((swatch, swatchIdx) => {
      try {
        const size = 20;
        // 24pt column pitch keeps 2 swatches under the 48pt image without
        // overflowing into the description column. Labels wrap to 2 lines
        // (width 24pt at 6.5pt helvetica) so "Aries Pietra" isn't clipped.
        const sx = xImg + 2 + (swatchIdx % 2) * 24;
        const sy = y + 68 + Math.floor(swatchIdx / 2) * 38;
        doc.setDrawColor(RULE[0], RULE[1], RULE[2]);
        doc.setLineWidth(0.25);
        doc.rect(sx, sy, size, size);
        doc.addImage(swatch.data, "JPEG", sx, sy, size, size);
        const name = (swatchNames[swatchIdx] || "").trim();
        if (name) {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(6.5);
          doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
          const nameWrap = (doc.splitTextToSize(name, 24) as string[]).slice(0, 2);
          nameWrap.forEach((ln, lnIdx) => {
            doc.text(ln, sx, sy + size + 7 + lnIdx * 7);
          });
        }
      } catch {
        /* ignore swatch failures */
      }
    });

    // brand
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    const brand = credits.designer || "";
    if (brand) doc.text(brand.toUpperCase(), xDesc + 6, y + 8);

    // title (main line + optional "by Designer" wrapped below)
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(FG[0], FG[1], FG[2]);
    doc.text(titleLines, xDesc + 6, y + 20);

    // meta lines (full wrap, no truncation)
    let metaY = y + 20 + titleHeight + 2;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    metaWrapped.forEach((wrapped) => {
      wrapped.forEach((ln) => {
        doc.text(ln, xDesc + 6, metaY);
        metaY += 10;
      });
    });

    // qty / unit / amount
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(FG[0], FG[1], FG[2]);
    doc.text(String(line.quantity), xQty + colQty / 2, y + 20, { align: "center" });
    {
      // Dual-currency display: when the line's source currency differs from
      // the quote currency, show the source-currency unit price (e.g.
      // "EUR 1,155.00") so the trade user can audit the FX conversion at
      // a glance. AMOUNT remains in the quote currency.
      const srcCcy = (line.sourceCurrency || "").toUpperCase();
      const showSource =
        srcCcy &&
        srcCcy !== args.currency.toUpperCase() &&
        line.sourceUnitPriceCents != null;
      if (showSource) {
        doc.text(
          fmtMoney(line.sourceUnitPriceCents!, srcCcy, args.formatting?.locale),
          xUnit + colUnit - 4,
          y + 20,
          { align: "right" },
        );
      } else {
        doc.text(fmtMoney(line.unitPriceCents, args.currency, args.formatting?.locale), xUnit + colUnit - 4, y + 20, { align: "right" });
      }
    }
    doc.setFont("helvetica", "bold");
    doc.text(fmtMoney(line.lineTotalCents, args.currency, args.formatting?.locale), rowRight - 4, y + 20, { align: "right" });

    y += rowH;
    // separator
    doc.setDrawColor(RULE[0], RULE[1], RULE[2]);
    doc.setLineWidth(0.3);
    doc.line(M, y - 4, rowRight, y - 4);
  });

  return y + 8;
}

// -------- Totals block --------------------------------------------------
/**
 * Single source of truth for the money printed on page 1 — reused by the
 * landed-cost annex so both pages can never drift apart.
 */
export interface ComputedQuoteTotals {
  readonly extrasList: ReadonlyArray<{ label: string; amountCents: number }>;
  readonly extrasTotalCents: number;
  readonly discountCents: number;
  readonly afterDiscount: number;
  readonly insuranceCents: number;
  readonly gstCents: number;
  readonly shippingEstimateCents: number;
  readonly grand: number;
}

export function computeQuoteTotals(args: QuotePdfArgs): ComputedQuoteTotals {
  if (args.ceilingBudget) {
    const ceiling = calculateCeilingBudget(args.ceilingBudget);
    return Object.freeze({
      extrasList: Object.freeze([]),
      extrasTotalCents: 0,
      discountCents: ceiling.tradeSourcingMarkdownCents,
      afterDiscount: ceiling.netPurchasingBudgetCents,
      insuranceCents: 0,
      gstCents: 0,
      shippingEstimateCents: 0,
      grand: ceiling.targetCeilingCents,
    });
  }
  const extrasList = (args.extras || []).filter((e) => (e?.amountCents || 0) !== 0);
  const extrasTotalCents = extrasList.reduce((s, e) => s + (e.amountCents || 0), 0);
  const discountCents = args.tradeDiscountApplied
    ? (typeof args.tradeDiscountCents === "number"
        ? Math.round(args.tradeDiscountCents)
        : Math.round(args.subtotalCents * args.tradeDiscountPct))
    : 0;
  const afterDiscount = args.subtotalCents - discountCents;
  const insuranceCents = args.insurancePremiumCents || 0;
  const baseForGst = afterDiscount + extrasTotalCents + insuranceCents;
  const gstCents = args.gstEnabled ? Math.round(baseForGst * args.gstRate / 100) : 0;
  const shippingEstimateCents = Math.max(0, Math.round(args.shippingEstimateCents || 0));
  const grand = baseForGst + gstCents + shippingEstimateCents;
  return Object.freeze({
    extrasList: Object.freeze(extrasList.map((extra) => Object.freeze({ ...extra }))),
    extrasTotalCents,
    discountCents,
    afterDiscount,
    insuranceCents,
    gstCents,
    shippingEstimateCents,
    grand,
  });
}

function drawCeilingBudgetSummary(
  doc: jsPDF,
  args: QuotePdfArgs,
  M: number,
  y: number,
  contentW: number,
): number {
  if (!args.ceilingBudget) return y;
  const budget = calculateCeilingBudget(args.ceilingBudget);
  const rowH = 28;
  const paymentRowH = 22;
  const blockH = 42 + rowH * 5 + paymentRowH * 2 + 34;
  const right = M + contentW;

  doc.setFillColor(250, 249, 246);
  doc.rect(M, y, contentW, blockH, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(JADE[0], JADE[1], JADE[2]);
  doc.text(pdfCopy(doc, "TARGET CEILING BUDGET SUMMARY"), M + 16, y + 22, { charSpace: 1.1 });
  doc.setDrawColor(RULE[0], RULE[1], RULE[2]);
  doc.setLineWidth(0.35);
  doc.line(M + 16, y + 32, right - 16, y + 32);

  const tier = budget.tierLabel ? `${budget.tierLabel} ` : "";
  const rows = [
    { label: pdfCopy(doc, "Target Client Ceiling Budget"), value: budget.targetCeilingCents, primary: true },
    { label: pdfTemplate(doc, "Designer Net Profit Margin (__MA_VALUE_0__%)", [budget.clientMarkupPct.toFixed(2)]), value: budget.designerNetProfitCents },
    { label: pdfCopy(doc, "Max Allowed Designer Cost"), value: budget.maxDesignerCostCents },
    { label: pdfTemplate(doc, "Trade Sourcing Markdown (__MA_VALUE_0____MA_VALUE_1__%)", [tier, budget.tradeDiscountPct.toFixed(2)]), value: -budget.tradeSourcingMarkdownCents },
    { label: pdfCopy(doc, "Net Purchasing Sourcing Budget"), value: budget.netPurchasingBudgetCents, final: true },
  ];

  let cy = y + 54;
  for (const row of rows) {
    if (row.final) {
      doc.setDrawColor(JADE[0], JADE[1], JADE[2]);
      doc.setLineWidth(0.6);
      doc.line(M + 16, cy - 12, right - 16, cy - 12);
    }
    doc.setFont("helvetica", row.primary || row.final ? "bold" : "normal");
    doc.setFontSize(row.primary || row.final ? 10.5 : 9.5);
    doc.setTextColor(row.primary || row.final ? FG[0] : MUTED[0], row.primary || row.final ? FG[1] : MUTED[1], row.primary || row.final ? FG[2] : MUTED[2]);
    const labelLines = doc.splitTextToSize(row.label, contentW - 190) as string[];
    doc.text(labelLines, M + 16, cy - (labelLines.length > 1 ? 5 : 0));
    doc.setTextColor(row.final ? JADE[0] : FG[0], row.final ? JADE[1] : FG[1], row.final ? JADE[2] : FG[2]);
    const amount = row.value < 0
      ? `- ${fmtMoney(Math.abs(row.value), args.currency, args.formatting?.locale)}`
      : fmtMoney(row.value, args.currency, args.formatting?.locale);
    doc.text(amount, right - 16, cy, { align: "right" });
    cy += rowH;
  }

  const depositCents = Math.round(budget.targetCeilingCents * 0.6);
  const balanceCents = budget.targetCeilingCents - depositCents;
  doc.setDrawColor(RULE[0], RULE[1], RULE[2]);
  doc.setLineWidth(0.35);
  doc.line(M + 16, cy - 10, right - 16, cy - 10);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text(pdfCopy(doc, "60% deposit due on confirmation"), M + 16, cy + 6);
  doc.setTextColor(FG[0], FG[1], FG[2]);
  doc.text(fmtMoney(depositCents, args.currency, args.formatting?.locale), right - 16, cy + 6, { align: "right" });
  cy += paymentRowH;
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text(pdfCopy(doc, "40% balance before shipment"), M + 16, cy + 6);
  doc.setTextColor(FG[0], FG[1], FG[2]);
  doc.text(fmtMoney(balanceCents, args.currency, args.formatting?.locale), right - 16, cy + 6, { align: "right" });

  return y + blockH + 12;
}

function drawTotals(doc: jsPDF, args: QuotePdfArgs, totals: ComputedQuoteTotals, M: number, y: number, contentW: number): number {
  const blockW = 280;
  const x = M + contentW - blockW;
  let cy = y;

  // light fill
  doc.setFillColor(250, 249, 246);
  // dynamic height based on rows we're showing
  const rows: { label: string; value: string; strong?: boolean; muted?: boolean }[] = [];
  // Additional charges (crating, hand-loading, surcharges) are NOT discountable.
  // They render as full lines after the Net subtotal / before shipping.
  const extrasList = totals.extrasList;
  rows.push({ label: pdfCopy(doc, "Subtotal"), value: fmtMoney(args.subtotalCents, args.currency, args.formatting?.locale) });
  const discountCents = totals.discountCents;
  if (discountCents > 0) {
    const pctTxt = `${(args.tradeDiscountPct * 100).toFixed(args.tradeDiscountPct * 100 % 1 === 0 ? 0 : 1)}%`;
    rows.push({
      label: args.discountLabel || (args.tierLabel
        ? pdfTemplate(doc, "Trade discount — __MA_VALUE_0__ (__MA_VALUE_1__)", [args.tierLabel, pctTxt])
        : pdfTemplate(doc, "Trade discount (__MA_VALUE_0__)", [pctTxt])),
      value: `- ${fmtMoney(discountCents, args.currency, args.formatting?.locale)}`,
      muted: true,
    });
  }
  const afterDiscount = totals.afterDiscount;
  if (discountCents > 0) {
    rows.push({ label: pdfCopy(doc, "Net subtotal"), value: fmtMoney(afterDiscount, args.currency, args.formatting?.locale) });
  }
  // Additional charges (non-discountable) — rendered after Net subtotal as full lines.
  extrasList.forEach((e) => {
    rows.push({
      label: e.label || "Additional charge",
      value: `+ ${fmtMoney(e.amountCents, args.currency, args.formatting?.locale)}`,
    });
  });
  if ((args.insurancePremiumCents || 0) > 0) {
    rows.push({
      label: args.insuranceLabel
        ? pdfTemplate(doc, "Insurance — __MA_VALUE_0____MA_VALUE_1__", [args.insuranceLabel, args.insuranceRateBps ? ` (${(args.insuranceRateBps / 100).toFixed(2)}%)` : ""])
        : pdfCopy(doc, "Insurance"),
      value: `+ ${fmtMoney(args.insurancePremiumCents!, args.currency, args.formatting?.locale)}`,
      muted: true,
    });
  }
  const gstCents = totals.gstCents;
  if (args.gstEnabled) {
    rows.push({
      label: pdfTemplate(doc, "GST (__MA_VALUE_0__%)", [args.gstRate]),
      value: `+ ${fmtMoney(gstCents, args.currency, args.formatting?.locale)}`,
      muted: true,
    });
  }
  const shippingEstimateCents = totals.shippingEstimateCents;
  if (shippingEstimateCents <= 0 && args.shippingQuotedSeparately) {
    rows.push({
      label: pdfCopy(doc, "Shipping & delivery"),
      value: pdfCopy(doc, "Quoted separately — not included"),
      muted: true,
    });
  }
  if (shippingEstimateCents > 0) {
    const baseLabel = args.shippingModeLabel
      ? pdfTemplate(doc, "__MA_VALUE_0__ estimate", [args.shippingModeLabel])
      : pdfCopy(doc, "Shipping estimate");
    rows.push({
      label: `${baseLabel}${args.shippingShipmentCount && args.shippingShipmentCount > 1 ? pdfTemplate(doc, " (__MA_VALUE_0__ shipments)", [args.shippingShipmentCount]) : ""}`,
      value: `+ ${fmtMoney(shippingEstimateCents, args.currency, args.formatting?.locale)}`,
      muted: true,
    });
    // Per-mode breakdown — only when the quote mixes multiple modes.
    if (
      !args.shippingModeLabel &&
      args.shippingModeBreakdown &&
      args.shippingModeBreakdown.length > 1
    ) {
      args.shippingModeBreakdown.forEach((m) => {
        rows.push({
          label: `   · ${m.modeLabel}${m.shipmentCount > 1 ? pdfTemplate(doc, " (__MA_VALUE_0__ shipments)", [m.shipmentCount]) : ""}`,
          value: fmtMoney(m.cents, args.currency, args.formatting?.locale),
          muted: true,
        });
      });
    }
  }
  const grand = totals.grand;
  const depositPct = Math.max(0, Math.min(1, args.depositPct ?? 0.6));
  const deposit = Math.round(grand * depositPct);
  const balance = grand - deposit;
  const depositPctLabel = `${Math.round(depositPct * 100)}%`;
  const balancePctLabel = `${Math.round((1 - depositPct) * 100)}%`;
  const showBalanceRow = balance > 0;

  const rowH = 18;
  // Wrap long labels (e.g. "PREMIUM PACKING & CUSTOM WOOD CRATES × 4") so they
  // never run under the right-aligned amount. Measure each value, wrap the
  // label into the remaining width, and give multi-line rows extra height.
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const wrappedRows = rows.map((r) => {
    const valueW = doc.getTextWidth(r.value || "");
    const maxLabelW = blockW - 28 - valueW - 16;
    const labelLines = doc.splitTextToSize(r.label || "", Math.max(80, maxLabelW)) as string[];
    const height = rowH + (labelLines.length - 1) * 11;
    return { ...r, labelLines, height };
  });
  const rowsTotalH = wrappedRows.reduce((s, r) => s + r.height, 0);
  const disclaimer = shippingEstimateCents > 0 && showBalanceRow
    ? pdfCopy(doc, "Shipping & FX are estimates. Freight is re-quoted around 2 weeks before delivery using live carrier rates and FX; any variance is settled with the balance invoice.")
    : "";
  const disclaimerLines = disclaimer ? doc.splitTextToSize(disclaimer, blockW - 28) : [];
  const totalH = rowsTotalH + 80 + disclaimerLines.length * 9 + (disclaimerLines.length ? 10 : 0) - (showBalanceRow ? 0 : 14);
  doc.rect(x, cy, blockW, totalH, "F");

  cy += 16;
  wrappedRows.forEach((r) => {
    doc.setFont("helvetica", r.strong ? "bold" : "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(r.muted ? MUTED[0] : FG[0], r.muted ? MUTED[1] : FG[1], r.muted ? MUTED[2] : FG[2]);
    doc.text(r.labelLines, x + 14, cy, { lineHeightFactor: 1.25 });
    doc.setTextColor(FG[0], FG[1], FG[2]);
    doc.text(r.value, x + blockW - 14, cy, { align: "right" });
    cy += r.height;
  });

  // grand total
  doc.setDrawColor(JADE[0], JADE[1], JADE[2]);
  doc.setLineWidth(0.6);
  doc.line(x + 14, cy - 4, x + blockW - 14, cy - 4);
  cy += 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(JADE[0], JADE[1], JADE[2]);
  doc.text(pdfCopy(doc, "Order total"), x + 14, cy);
  doc.text(fmtMoney(grand, args.currency, args.formatting?.locale), x + blockW - 14, cy, { align: "right" });
  cy += 18;

  // deposit / balance
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(FG[0], FG[1], FG[2]);
  doc.text(pdfTemplate(doc, "__MA_VALUE_0__ deposit due now", [depositPctLabel]), x + 14, cy);
  doc.text(fmtMoney(deposit, args.currency, args.formatting?.locale), x + blockW - 14, cy, { align: "right" });
  cy += 14;
  if (showBalanceRow) {
    doc.text(pdfTemplate(doc, "__MA_VALUE_0__ balance before shipment", [balancePctLabel]), x + 14, cy);
    doc.text(fmtMoney(balance, args.currency, args.formatting?.locale), x + blockW - 14, cy, { align: "right" });
    cy += 16;
  } else {
    cy += 2;
  }

  if (disclaimerLines.length) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.2);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    disclaimerLines.forEach((ln: string) => { doc.text(ln, x + 14, cy); cy += 9; });
  }

  return y + totalH + 12;
}

// -------- Trade Tiers block — separate card explaining the discount ladder ---
function drawTierBlock(doc: jsPDF, args: QuotePdfArgs, M: number, y: number, contentW: number): number {
  if (args.discountLabel || !args.tradeDiscountApplied || !args.tierBreakdown || args.tierBreakdown.length === 0) return y;

  const blockW = 280;
  const x = M + contentW - blockW;
  const padTop = 14;
  const headerH = 18;
  const rowH = 13;
  const padBottom = 12;
  const blockH = padTop + headerH + (args.tierBreakdown.length * rowH) + padBottom;

  doc.setFillColor(250, 249, 246);
  doc.rect(x, y, blockW, blockH, "F");

  let cy = y + padTop + 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text(pdfCopy(doc, "TRADE TIERS"), x + 14, cy);
  cy += 6;

  doc.setDrawColor(220, 218, 210);
  doc.setLineWidth(0.3);
  doc.line(x + 14, cy, x + blockW - 14, cy);
  cy += 12;

  doc.setFontSize(8);
  args.tierBreakdown.forEach((t) => {
    const pctTxt = `${(t.pct * 100).toFixed(t.pct * 100 % 1 === 0 ? 0 : 1)}%`;
    const minTxt = t.minSpendCents > 0
      ? pdfTemplate(doc, "from __MA_VALUE_0__ __MA_VALUE_1__", [new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(t.minSpendCents / 100), args.currency])
      : "entry";
    const left = `${t.label}${t.active ? pdfCopy(doc, "  • current") : ""}`;
    const right = `${pctTxt} · ${minTxt}`;
    if (t.active) {
      doc.setFont("helvetica", "bold");
      doc.setTextColor(JADE[0], JADE[1], JADE[2]);
    } else {
      doc.setFont("helvetica", "normal");
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    }
    doc.text(left, x + 14, cy);
    doc.text(right, x + blockW - 14, cy, { align: "right" });
    cy += rowH;
  });

  return y + blockH + 12;
}

// -------- UK Landed Cost block (GBP DDP London) -------------------------
function drawGbpLandedBlock(doc: jsPDF, args: QuotePdfArgs, M: number, y: number, contentW: number): number {
  const g = args.gbpLanded!;
  const fmtG = (cents: number) =>
    new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 }).format((cents || 0) / 100);

  const blockW = 280;
  const x = M + contentW - blockW;
  let cy = y;

  const rows: { label: string; value: string }[] = [];
  rows.push({ label: pdfCopy(doc, "Goods (after discount)"), value: fmtG(g.goodsGbpCents) });
  if (g.origins && g.origins.length) {
    g.origins.forEach((o) => {
      rows.push({
        label: pdfTemplate(doc, "Shipping __MA_VALUE_0__ → GB · __MA_VALUE_1__", [o.country || "?", o.modeLabel]),
        value: fmtG(o.gbpCents),
      });
    });
  } else {
    rows.push({ label: pdfCopy(doc, "Shipping to GB"), value: fmtG(g.shippingGbpCents) });
  }
  if (g.dutyGbpCents > 0) rows.push({ label: pdfCopy(doc, "Import duty"), value: fmtG(g.dutyGbpCents) });
  if (g.vatGbpCents > 0) rows.push({ label: pdfCopy(doc, "UK VAT"), value: fmtG(g.vatGbpCents) });

  const rowH = 16;
  const fxNote = pdfTemplate(doc, "Indicative. EUR-GBP @ __MA_VALUE_0__ (+2% FX buffer). DDP - UK customs, duty & VAT included. Payments & deposits remain in __MA_VALUE_1__.", [g.fxEurGbp?.toFixed(4) ?? "-", args.currency]);
  const fxLines = doc.splitTextToSize(fxNote, blockW - 28);
  const fallbackLines = g.fxIsFallback
    ? doc.splitTextToSize(pdfCopy(doc, "Live FX unavailable - figures use a fallback indicative rate. Treat the GBP total as approximate."), blockW - 28)
    : [];
  const totalH = 28 + rows.length * rowH + 28 + fxLines.length * 10 + fallbackLines.length * 10 + 14;

  doc.setFillColor(250, 249, 246);
  doc.rect(x, cy, blockW, totalH, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(JADE[0], JADE[1], JADE[2]);
  doc.text(pdfCopy(doc, "UK LANDED COST · GBP DDP LONDON"), x + 14, cy + 14);
  cy += 28;

  rows.forEach((r) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(r.label, x + 14, cy);
    doc.setTextColor(FG[0], FG[1], FG[2]);
    doc.text(r.value, x + blockW - 14, cy, { align: "right" });
    cy += rowH;
  });


  doc.setDrawColor(JADE[0], JADE[1], JADE[2]);
  doc.setLineWidth(0.6);
  doc.line(x + 14, cy - 2, x + blockW - 14, cy - 2);
  cy += 12;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(JADE[0], JADE[1], JADE[2]);
  doc.text(pdfCopy(doc, "Total GBP · DDP London"), x + 14, cy);
  doc.text(fmtG(g.totalGbpCents), x + blockW - 14, cy, { align: "right" });
  cy += 14;

  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  fxLines.forEach((ln: string) => { doc.text(ln, x + 14, cy); cy += 9; });
  if (fallbackLines.length) {
    doc.setTextColor(178, 100, 30);
    fallbackLines.forEach((ln: string) => { doc.text(ln, x + 14, cy); cy += 9; });
  }

  return y + totalH + 12;
}

// -------- HK Landed Cost block (HKD DAP Hong Kong) ----------------------
function drawHkdLandedBlock(doc: jsPDF, args: QuotePdfArgs, M: number, y: number, contentW: number): number {
  const h = args.hkdLanded!;
  const fmtH = (cents: number) =>
    new Intl.NumberFormat("en-HK", { style: "currency", currency: "HKD", maximumFractionDigits: 0 }).format((cents || 0) / 100);
  const fmtE = (cents: number | undefined) =>
    new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format((cents || 0) / 100);

  const blockW = 280;
  const x = M + contentW - blockW;
  let cy = y;

  // Each row carries its own height: rows with an EUR sub-line use two visual lines so the
  // EUR equivalent never overlaps the HKD value. Avoid the U+2248 (≈) glyph — jsPDF's default
  // helvetica encoding mangles it into garbage like `"H`. Use a plain ASCII `~` instead.
  type Row = { label: string; value: string; eur?: string };
  const rows: Row[] = [];
  rows.push({ label: pdfCopy(doc, "Goods (after discount)"), value: fmtH(h.goodsHkdCents), eur: `~ ${fmtE(h.goodsEurCents)}` });
  if (h.origins && h.origins.length) {
    h.origins.forEach((o) => {
      rows.push({
        label: pdfTemplate(doc, "Shipping __MA_VALUE_0__ → HK · __MA_VALUE_1__", [o.country || "?", o.modeLabel]),
        value: fmtH(o.hkdCents),
        eur: `~ ${fmtE(o.eurCents)}`,
      });
    });
  } else {
    rows.push({ label: pdfCopy(doc, "Shipping to HK"), value: fmtH(h.shippingHkdCents), eur: `~ ${fmtE(h.shippingEurCents)}` });
  }
  if (h.dutyHkdCents > 0) rows.push({ label: pdfCopy(doc, "Import duty"), value: fmtH(h.dutyHkdCents) });
  if (h.vatHkdCents > 0) rows.push({ label: pdfCopy(doc, "Sales tax / VAT"), value: fmtH(h.vatHkdCents) });

  const rowH = 16;
  const eurSubH = 10; // extra vertical space for the EUR sub-line beneath HKD value
  const rowsH = rows.reduce((s, r) => s + rowH + (r.eur ? eurSubH : 0), 0);
  const fxNote = pdfTemplate(doc, "Indicative. EUR-HKD @ __MA_VALUE_0__ (+2% FX buffer). DAP - Hong Kong is a free port: 0% duty & 0% VAT. Payments & deposits remain in __MA_VALUE_1__.", [h.fxEurHkd?.toFixed(4) ?? "-", args.currency]);
  const fxLines = doc.splitTextToSize(fxNote, blockW - 28);
  const fallbackLines = h.fxIsFallback
    ? doc.splitTextToSize(pdfCopy(doc, "Live FX unavailable - figures use a fallback indicative rate. Treat the HKD total as approximate."), blockW - 28)
    : [];
  const totalH = 28 + rowsH + 28 + fxLines.length * 10 + fallbackLines.length * 10 + 14;

  doc.setFillColor(250, 249, 246);
  doc.rect(x, cy, blockW, totalH, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(JADE[0], JADE[1], JADE[2]);
  doc.text(pdfCopy(doc, "HK LANDED COST · HKD DAP HONG KONG"), x + 14, cy + 14);
  cy += 28;

  rows.forEach((r) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(r.label, x + 14, cy);
    doc.setTextColor(FG[0], FG[1], FG[2]);
    doc.text(r.value, x + blockW - 14, cy, { align: "right" });
    cy += rowH;
    if (r.eur) {
      doc.setFont("helvetica", "italic");
      doc.setFontSize(7.5);
      doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      doc.text(r.eur, x + blockW - 14, cy - 4, { align: "right" });
      cy += eurSubH - 4;
    }
  });

  doc.setDrawColor(JADE[0], JADE[1], JADE[2]);
  doc.setLineWidth(0.6);
  doc.line(x + 14, cy - 2, x + blockW - 14, cy - 2);
  cy += 12;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(JADE[0], JADE[1], JADE[2]);
  doc.text(pdfCopy(doc, "Total HKD · DAP Hong Kong"), x + 14, cy);
  doc.text(fmtH(h.totalHkdCents), x + blockW - 14, cy, { align: "right" });
  cy += 11;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(8);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text(`~ ${fmtE(h.totalEurCents)}`, x + blockW - 14, cy, { align: "right" });
  cy += 6;


  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  fxLines.forEach((ln: string) => { doc.text(ln, x + 14, cy); cy += 9; });
  if (fallbackLines.length) {
    doc.setTextColor(178, 100, 30);
    fallbackLines.forEach((ln: string) => { doc.text(ln, x + 14, cy); cy += 9; });
  }

  return y + totalH + 12;
}


// -------- Insurance block -----------------------------------------------
function drawInsuranceBlock(doc: jsPDF, args: QuotePdfArgs, M: number, y: number, contentW: number): number {
  sectionTitle(doc, pdfCopy(doc, "Coverage & insurance"), M, y);
  y += 16;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(FG[0], FG[1], FG[2]);
  const intro = pdfCopy(doc, "Bundled transit & all-risk coverage with this quote. Premium is calculated on net value after trade discount.");
  const introWrap = doc.splitTextToSize(intro, contentW);
  doc.text(introWrap, M, y);
  y += introWrap.length * 11 + 6;

  // Tier descriptions table
  const tiers = [
    { label: pdfCopy(doc, "Standard transit"), rate: "0.50%", desc: pdfCopy(doc, "Loss & damage in transit. Door-to-door coverage.") },
    { label: pdfCopy(doc, "Premium transit"), rate: "1.00%", desc: pdfCopy(doc, "Adds handling, storage in-transit, partial loss.") },
    { label: pdfCopy(doc, "All-risk fine art"), rate: "1.80%", desc: pdfCopy(doc, "Comprehensive incl. installation, storage 30 days, named perils.") },
  ];
  const colW = contentW / 3;
  tiers.forEach((t, i) => {
    const x = M + i * colW;
    const isSelected = args.insuranceLabel && t.label.toLowerCase().includes(args.insuranceLabel.toLowerCase().split(" ")[0]);
    if (isSelected) {
      doc.setFillColor(245, 244, 240);
      doc.rect(x, y - 2, colW - 8, 56, "F");
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(JADE[0], JADE[1], JADE[2]);
    doc.text(t.label.toUpperCase(), x + 6, y + 10);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(FG[0], FG[1], FG[2]);
    doc.text(t.rate, x + 6, y + 24);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    const w = doc.splitTextToSize(t.desc, colW - 14);
    doc.text(w, x + 6, y + 36);
  });
  y += 64;

  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  const note = pdfCopy(doc, "Indicative premiums underwritten by Maison Affluency partner brokers. Final certificate issued upon order confirmation.");
  const w = doc.splitTextToSize(note, contentW);
  doc.text(w, M, y);
  y += w.length * 10;
  return y;
}

// -------- Payment terms + bank ------------------------------------------
function drawPaymentTerms(doc: jsPDF, args: QuotePdfArgs, M: number, y: number, contentW: number): number {
  sectionTitle(doc, pdfCopy(doc, "Payment terms"), M, y);
  y += 16;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(FG[0], FG[1], FG[2]);
  const depositPct = Math.max(0, Math.min(1, args.depositPct ?? 0.6));
  const depositLabel = `${Math.round(depositPct * 100)}%`;
  const balanceLabel = `${Math.round((1 - depositPct) * 100)}%`;
  const isFullUpfront = depositPct >= 0.999;
  const terms = [
    isFullUpfront
      ? pdfCopy(doc, "100% payment is due on order confirmation (applies to in-stock items, or when the admin overrides the schedule). The order total includes the current shipping estimate.")
      : pdfTemplate(doc, "__MA_VALUE_0__ deposit due on order confirmation; __MA_VALUE_1__ balance due before shipment. Both instalments are calculated on the order total including the current shipping estimate.", [depositLabel, balanceLabel]),
    isFullUpfront
      ? pdfCopy(doc, "Shipping and FX shown are estimates at quote date and are locked in if payment is received within 7 days of issue. After that, freight is re-quoted at live carrier rates and FX before dispatch, and any variance is settled via a separate adjustment invoice.")
      : pdfCopy(doc, "Shipping and FX are estimates at quote date and are locked in if the deposit is received within 7 days of issue. Otherwise, around 2 weeks before the end of the lead time, Maison Affluency re-quotes freight at live carrier rates and FX, then emails the balance invoice unless the admin overrides the schedule."),
    pdfCopy(doc, "Payment by bank transfer (no fee) or by card via Stripe (processing fee applies)."),
    pdfCopy(doc, "Lead times start from receipt of cleared deposit and finalised specifications."),
    pdfTemplate(doc, "Quote valid until __MA_VALUE_0__. Pricing in __MA_VALUE_1__ unless otherwise stated.", [fmtDate(args.expiryAt, args.formatting?.locale), args.currency]),
    pdfCopy(doc, "Quotes are valid for 30 days based on live manufacturer data. Final verification required before purchase."),
  ];
  terms.forEach((t) => {
    const wrapped = doc.splitTextToSize(`• ${t}`, contentW);
    doc.text(wrapped, M, y);
    y += wrapped.length * 11 + 2;
  });

  y += 10;
  // Bank box — currency-specific instructions shared with the quote screen.
  // The box is tall, so page-break before it rather than splitting it.
  y = ensureSpace(doc, y, 218, doc.internal.pageSize.getHeight());
  const rowH = 16;
  const bankTransfer = getQuoteBankTransfer(args.currency);
  const isGbp = args.currency.toUpperCase() === "GBP";
  const boxH = isGbp ? 210 : 170;
  doc.setFillColor(250, 249, 246);
  doc.rect(M, y, contentW, boxH, "F");
  doc.setDrawColor(RULE[0], RULE[1], RULE[2]);
  doc.setLineWidth(0.4);
  doc.rect(M, y, contentW, boxH);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(JADE[0], JADE[1], JADE[2]);
  doc.text(pdfCopy(doc, "PAYMENT BY BANK TRANSFER TO"), M + 12, y + 14);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(FG[0], FG[1], FG[2]);
  doc.text("AFFLUENCY ETC PTE LTD", M + 12, y + 28);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("1 Grange Garden, #16-05, Singapore, 249631, Singapore", M + 12, y + 40);

  const gutter = 20;
  const colW = isGbp ? contentW - 24 : (contentW - 24 - gutter) / 2;
  const leftX = M + 12;
  const rightX = leftX + colW + gutter;
  const labelW = isGbp ? 100 : 74;
  // Row renderer: muted small-caps label in a fixed-width column + value beside it.
  const drawRow = (rowX: number, rowY: number, label: string, value: string, muted = false) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(pdfCopy(doc, label).toUpperCase(), rowX, rowY);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(isGbp ? 8.5 : 7);
    doc.setTextColor(...(muted ? MUTED : FG) as [number, number, number]);
    doc.text(doc.splitTextToSize(value, colW - labelW), rowX + labelW, rowY);
  };
  const blockHeader = (rowX: number, rowY: number, label: string) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(JADE[0], JADE[1], JADE[2]);
    doc.text(label, rowX, rowY);
  };

  const ry = y + 62;
  bankTransfer.blocks.forEach((block, index) => {
    const rowX = index === 0 ? leftX : rightX;
    if (index > 0) doc.line(rightX - gutter / 2, ry - 10, rightX - gutter / 2, y + boxH - 12);
    blockHeader(rowX, ry, pdfCopy(doc, block.title));
    block.rows.forEach((row, rowIndex) => drawRow(rowX, ry + rowH * (rowIndex + 1), row.label, row.value, row.label === "Address"));
  });
  if (isGbp) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    doc.text(doc.splitTextToSize(pdfCopy(doc, bankTransfer.note), contentW - 24), leftX, ry + rowH * 6 + 8);
  }

  return y + boxH;
}

// -------- Terms & Conditions --------------------------------------------
function drawTermsAndConditions(doc: jsPDF, M: number, y: number, contentW: number): number {
  // Low-opacity divider separating the legal block from bank details above.
  doc.setDrawColor(RULE[0], RULE[1], RULE[2]);
  doc.setLineWidth(0.4);
  doc.line(M, y, M + contentW, y);
  y += 12;

  sectionTitle(doc, pdfCopy(doc, "Terms & conditions"), M, y);
  y += 20;

  const segments: { text: string; url?: string }[] = [
    { text: pdfCopy(doc, "By confirming this quotation, executing a bank transfer, or completing a digital payment via Stripe, the client explicitly agrees to the ") },
    { text: pdfCopy(doc, "Maison Affluency Trade Terms of Sale."), url: "https://www.maisonaffluency.com" },
    { text: pdfCopy(doc, " For any questions, please contact ") },
    { text: "hello@maisonaffluency.com", url: "mailto:hello@maisonaffluency.com" },
    { text: pdfCopy(doc, " or visit ") },
    { text: "maisonaffluency.com.", url: "https://www.maisonaffluency.com" },
  ];


  y = renderLinkedParagraph(doc, M, y, contentW, 8, segments, 11);
  return y;
}

function renderLinkedParagraph(
  doc: jsPDF,
  x: number,
  y: number,
  maxW: number,
  fontSize: number,
  segments: { text: string; url?: string }[],
  lineHeight: number,
): number {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(fontSize);

  type Word = { text: string; url?: string };
  type LinePiece = { text: string; url?: string; x: number };

  const words: Word[] = [];
  for (const seg of segments) {
    for (const word of seg.text.split(/\s+/)) {
      if (word) words.push({ text: word, url: seg.url });
    }
  }

  const spaceW = doc.getTextWidth(" ");
  const lines: LinePiece[][] = [];
  let current: Word[] = [];
  let lineWidth = 0;

  const flushLine = () => {
    if (current.length) {
      // Recompute x positions for a clean left-aligned line; each non-final
      // word carries a literal trailing space so text extraction keeps spaces.
      let cursor = 0;
      const pieces: LinePiece[] = current.map((p, idx) => {
        const px = x + cursor;
        const trailing = idx < current.length - 1 ? " " : "";
        cursor += doc.getTextWidth(p.text + trailing);
        return { ...p, x: px };
      });
      lines.push(pieces);
      current = [];
      lineWidth = 0;
    }
  };

  for (const word of words) {
    const wordW = doc.getTextWidth(word.text);
    const extra = lineWidth > 0 ? spaceW : 0;
    if (lineWidth + extra + wordW > maxW && current.length) {
      flushLine();
    }
    current.push({ text: word.text, url: word.url });
    lineWidth += (lineWidth > 0 ? spaceW : 0) + wordW;
  }
  flushLine();

  for (const line of lines) {
    for (let i = 0; i < line.length; i++) {
      const piece = line[i];
      const trailing = i < line.length - 1 ? " " : "";
      if (piece.url) {
        doc.setTextColor(JADE[0], JADE[1], JADE[2]);
      } else {
        doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
      }
      doc.text(piece.text + trailing, piece.x, y);
      if (piece.url) {
        const pieceW = doc.getTextWidth(piece.text);
        doc.setDrawColor(JADE[0], JADE[1], JADE[2]);
        doc.setLineWidth(0.25);
        doc.line(piece.x, y + 1.2, piece.x + pieceW, y + 1.2);
        doc.link(piece.x, y - fontSize + 1, pieceW, fontSize + 3, { url: piece.url });
      }
    }
    y += lineHeight;
  }

  return y;
}




// -------- Helpers -------------------------------------------------------
function sectionTitle(doc: jsPDF, label: string, x: number, y: number) {
  doc.setTextColor(JADE[0], JADE[1], JADE[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(label.toUpperCase(), x, y);
  doc.setDrawColor(JADE[0], JADE[1], JADE[2]);
  doc.setLineWidth(0.6);
  doc.line(x, y + 3, x + 32, y + 3);
  doc.setTextColor(FG[0], FG[1], FG[2]);
}

function ensureSpace(doc: jsPDF, y: number, needed: number, pageH: number): number {
  if (y + needed > pageH - 70) {
    doc.addPage();
    return 60;
  }
  return y;
}

function drawFooterPages(
  doc: jsPDF,
  args: QuotePdfArgs,
  pageW: number,
  pageH: number,
  M: number,
  fromPage: number,
  toPage: number,
) {
  const total = toPage - fromPage + 1;
  for (let p = fromPage; p <= toPage; p++) {
    const idx = p - fromPage + 1;
    doc.setPage(p);
    doc.setDrawColor(RULE[0], RULE[1], RULE[2]);
    doc.setLineWidth(0.4);
    doc.line(M, pageH - 56, pageW - M, pageH - 56);
    doc.setTextColor(JADE_SOFT[0], JADE_SOFT[1], JADE_SOFT[2]);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text("Maison Affluency - hello@maisonaffluency.com - maisonaffluency.com", M, pageH - 38);
    doc.text(
      pdfTemplate(doc, "__MA_VALUE_0__ - __MA_VALUE_1__ - Page __MA_VALUE_2__ of __MA_VALUE_3__", [args.quoteNumber, args.statusLabel, idx, total]),
      pageW - M,
      pageH - 38,
      { align: "right" },
    );
  }
}

/** Slugify a client name into a filesystem-safe PascalCase token. */
function slugifyClient(name?: string | null): string {
  if (!name) return "Client";
  const cleaned = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s-]/g, " ")
    .trim();
  if (!cleaned) return "Client";
  return cleaned
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join("");
}

/** Trigger a download in the browser using a blob URL (session-safe). */
export async function downloadQuotePdf(args: QuotePdfArgs) {
  const doc = await buildQuotePdf(args);
  const blob = doc.output("blob");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  a.download = `MaisonAffluency_Quote_${slugifyClient(args.clientName)}_${yyyy}-${mm}-${dd}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}


/**
 * Build the PDF and return a blob URL suitable for previewing in an iframe
 * (or `window.open`). Caller is responsible for revoking the URL when done.
 */
export async function previewQuotePdfUrl(args: QuotePdfArgs): Promise<string> {
  const doc = await buildQuotePdf(args);
  const blob = doc.output("blob");
  return URL.createObjectURL(blob);
}

