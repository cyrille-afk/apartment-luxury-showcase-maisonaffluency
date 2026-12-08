import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, ZoomIn, X, ImageOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { felixFinishLabel, type FelixQuoteFinish } from "@/lib/felixQuoteFinishes";

import { useIsMobile } from "@/hooks/use-mobile";
import { isPwaStandaloneDisplay } from "@/lib/pwaMode";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { translatePublicControlText } from "@/lib/publicLanguage";
import { FrenchText } from "@/components/FrenchText";

interface Fabric {
  id: string;
  name: string;
  image_url: string | null;
  category: string | null;
  supplier: string | null;
  /** Upholstery price-tier label for this product (from product_fabrics.price_tier_label). */
  price_tier_label?: string | null;
  /** Per-linear-meter price (in cents) for this fabric/leather. */
  price_per_lm_cents?: number | null;
  /** Fabric category tier (A–E). */
  tier?: string | null;
  /** Currency of price_per_lm_cents. */
  currency?: string | null;
  /** 1-based gallery image indices that depict this swatch on the linked product. */
  image_indices?: number[] | null;
  /** Wood-finish frame price override (product_fabrics.price_cents_a). */
  frame_price_cents?: number | null;
  /** Currency of frame_price_cents. */
  frame_price_currency?: string | null;
  /** Category exactly as stored (e.g. "Lacquer"), before UI normalisation. */
  raw_category?: string | null;
}

export interface SelectedFinishInfo {
  id: string;
  name: string;
  tier: string | null;
  price_per_lm_cents: number | null;
  currency: string;
  /**
   * Public URL of the swatch image. Consumed by Product3DViewer to apply the
   * swatch as a runtime baseColorTexture on the GLB fabric material.
   */
  image_url: string | null;
}

interface FinishSelectorProps {
  /** designer_curator_picks.id — required to look up linked fabrics. */
  pickId: string | null | undefined;
  className?: string;
  /** Optional product title shown in the zoom popup header. */
  productTitle?: string;
  /** Optional product category used to apply rug-specific finish grouping. */
  productCategory?: string | null;
  /**
   * Fires when the user picks a fabric/leather swatch (or COM/COL tile).
   * Receives the raw upholstery tier label (e.g. "ECART fabric", "Leather",
   * "COM fabric"). The product page uses this to auto-select the matching
   * row in the Size × Upholstery price matrix.
   */
  onUpholsteryTierChange?: (rawTier: string | null) => void;
  /**
   * Fires when the user picks a fabric/leather swatch with pricing details
   * (tier, per-LM price, currency). Used to compute the upholstery upcharge
   * added on top of the frame variant price.
   */
  onFabricChange?: (fabric: SelectedFinishInfo | null) => void;
  /**
   * Fires after the linked-fabric list is fetched. `true` when this product
   * has one or more real linked fabric/leather swatches (excludes the
   * synthetic COM/COL tiles). Product pages use this to hide the redundant
   * upholstery-finish dropdown when the swatch picker covers the same axis.
   */
  onHasFabricsChange?: (has: boolean) => void;
  /**
   * Fires when the user picks a wood-finish swatch. Receives the swatch
   * name (which must match the Frame axis value in size_variants) so the
   * product page can drive the Base × Top price matrix in sync.
   */
  onWoodFinishChange?: (woodName: string | null) => void;
  /**
   * Fires when the selected wood-finish swatch carries a frame-price override
   * (product_fabrics.price_cents_a). The product page uses it as the RRP base
   * and adds the fabric per-LM upcharge on top.
   */
  onWoodFinishPricingChange?: (info: { id: string; name: string; price_cents: number; currency: string; image_url: string | null } | null) => void;
  /** Fires with the list of linked wood-swatch names after fetch. */
  onWoodFinishesAvailable?: (names: string[]) => void;
  /**
   * Fires once after swatches load with the first fabric + first wood swatch
   * image URLs. Purely a preview signal for the 3D configurator; does NOT
   * alter selection or pricing state.
   */
  onPreviewSwatchesResolved?: (preview: { fabricImageUrl: string | null; woodImageUrl: string | null }) => void;
  /** Trade-only: include fabric price/tier fields for quote upcharge math. */
  includePricing?: boolean;
  /**
   * Fires when the user picks any swatch (fabric, leather, or wood) with
   * mapped image indices. Receives the 1-based gallery indices the product
   * page should jump the hero gallery to. Null clears the override.
   */
  onSwatchImagesChange?: (imageIndices: number[] | null, meta?: { committed?: boolean; restore?: boolean; swatchName?: string; jumpOnly?: boolean }) => void;
  /**
   * Fires once the per-finish gallery grouping has been resolved for this
   * product (either a default finish group was applied, or the product has no
   * grouping at all). Lets the product page hold the reel back until then so
   * users never see the full mixed set of finishes flash before it narrows.
   */
  onFinishGroupingResolved?: () => void;
  /**
   * Per-product override for the wood-swatch accordion label.
   * When omitted, falls back to "Select the Wood Finish of the Frame".
   */
  woodLabel?: string | null;
  /** Per-product override for the upholstery (fabric/leather) accordion label. */
  upholsteryLabel?: string | null;
  /**
   * Optional second upholstery axis using the same linked sample library.
   * Used when seat and backrest upholstery are selected independently.
   */
  secondaryUpholsteryLabel?: string | null;
  /** Fires when a sample is selected for the second upholstery axis. */
  onSecondaryUpholsteryTierChange?: (rawTier: string | null) => void;
  /**
   * When false, the upholstery (fabric/leather + COM/COL) accordion is hidden
   * and only the wood/finish swatch picker is rendered. Used on non-upholstered
   * products (e.g. wood/rattan benches) that still have linked frame finishes.
   */
  showUpholsterySection?: boolean;
  /**
   * When false, the wood/stone/metal frame-finish swatch accordion is hidden.
   * Used by product pages that already render an explicit Base × Top variant
   * dropdown pair covering the same axis (e.g. a pendant with "Rod Finish" ×
   * "Diffuser" dual-axis size_variants) — otherwise the swatch picker would
   * duplicate the dropdown.
   */
  showWoodSection?: boolean;
  /**
   * When true, suppresses the base/wood swatch accordion entirely (and any
   * orphan-swatch spillover into it) while keeping the top-axis accordion.
   * Used when the Base axis is a physical dimension (Size) so only the
   * Top-axis (Finish) swatch picker should render.
   */
  hideBaseAccordion?: boolean;
  /**
   * Optional filter restricting which wood-bucket swatches are shown in the
   * primary frame-finish group. Used by dual-axis products (e.g. pendant with
   * "Rod Finish" × "Diffuser") so the rod-finish group doesn't accidentally
   * pull in diffuser swatches like alabaster that also fall into the
   * catch-all non-upholstery bucket.
   * Return true to keep the swatch.
   */
  woodFilter?: (swatchName: string) => boolean;
  /**
   * Optional second swatch group for the Top axis on dual-axis products
   * (e.g. the diffuser on a pendant). When provided, swatches matching
   * `topFilter` render in their own accordion below the base group.
   */
  topFilter?: (swatchName: string) => boolean;
  /**
   * When Base and Top legitimately share the same finish palette (e.g. a
   * table whose base and top both come in the same woods), render the shared
   * swatches in BOTH groups instead of giving Top exclusive ownership.
   * Combination validity stays enforced by the size_variants matrix upstream.
   */
  sharedBaseTopSwatches?: boolean;
  /**
   * Swatch names in the Base group that are incompatible with the current
   * Top-axis selection (and vice versa for `disabledTopNames`). Rendered
   * greyed-out and non-clickable so Base ↔ Top pairing is bidirectional.
   */
  disabledBaseNames?: string[];
  disabledTopNames?: string[];
  /** Selected opposite-axis finishes used to explain unavailable pairings. */
  selectedBasePairing?: string | null;
  selectedTopPairing?: string | null;
  /** Label for the top-axis swatch accordion (e.g. "Select Your Diffuser"). */
  topLabel?: string | null;
  /** Fires when the user picks a top-axis swatch. */
  onTopFinishChange?: (name: string | null) => void;
  /** OOL 77: frame is the matrix Label axis, separate from Shelf (Base) and Drawer (Top). */
  frameOptions?: string[];
  onFrameFinishChange?: (name: string) => void;
  /**
   * Variant-matrix values of the Base / Top axes. When every linked swatch
   * maps onto one of them (name, colourway prefix or generic "Wood"), the
   * selector renders exactly one accordion per axis and emits the matrix
   * value on pick — no stray upholstery / duplicate accordions.
   */
  baseAxisOptions?: string[];
  topAxisOptions?: string[];
  /** Axis values with no valid matrix row for the opposite selection. */
  disabledBaseOptions?: string[];
  disabledTopOptions?: string[];
  /** Base accordion title used when axis-driven grouping is active. */
  axisBaseLabel?: string | null;
  /**
   * Mirrors the swatch names currently DISPLAYED in the accordion headers —
   * including the display-only highlight driven by the hero gallery image.
   * Callers use it so the cart / quote line reads the same finish the shopper
   * sees on the page (colourway), not just the variant axis reference.
   */
  onDisplayedFinishesChange?: (names: {
    upholstery: string | null;
    base: string | null;
    top: string | null;
  }) => void;
  /** Exact selected finish groups for quote snapshots; never includes ambiguous photo alternatives. */
  onQuoteFinishesChange?: (finishes: FelixQuoteFinish[]) => void;

  /**
   * Fires alongside onTopFinishChange with the swatch's image_url so callers
   * (product page 3D viewer) can feed it as the top-material texture.
   */
  onTopFinishSwatchChange?: (info: { name: string; image_url: string | null } | null) => void;
  /**
   * Fires whenever the currently-selected wood/top finish swatches change.
   * Receives the names of selected finishes that have NO mapped gallery
   * images (`image_indices` empty). The product page surfaces these on the
   * quote/bespoke message so designers know the visual was unmapped.
   */
  onFinishesMissingImagesChange?: (names: string[]) => void;
  /**
   * Currently-visible gallery image index (0-based). When provided, the
   * fabric accordion auto-selects the swatch whose `image_indices` includes
   * this image so the label always matches what the user sees in the hero
   * gallery on page load.
   */
  currentGalleryIndex?: number;
  /** Reflect only finishes mapped to the photo currently displayed. */
  photoLedFinishes?: boolean;
  /** Optional swatch name to select on first load, used by trade deep links. */
  preselectFabricName?: string | null;
}

const normalizeFabricCategory = (category: string | null | undefined) => {
  const raw = (category || "").trim().toLowerCase();
  if (raw === "rug finish" || raw === "rug finishes" || raw === "rug") {
    return "Rug Finish";
  }
  if (raw === "upholstery" || raw === "leather" || raw === "fabric" || raw === "fabric & leather") {
    return "Fabric & Leather";
  }
  // Woven natural covers (seat/back surface, not the frame) get their own group
  // so the picker can label them "Cover" instead of "Frame".
  if (raw === "rattan" || raw === "cane" || raw === "wicker" || raw === "cover") {
    return "Cover";
  }
  if (raw === "metal") return "Metal";
  if (raw === "glass") return "Glass";
  if (raw === "stone" || raw === "marble" || raw === "alabaster" || raw === "onyx") return "Stone";
  if (raw === "ceramic") return "Ceramic";
  if (raw === "wood" || raw === "rattan finish" || raw === "tinted rattan") return "Wood";
  if (raw) return "Other";
  return "Fabric & Leather";
};

const isFabricCategory = (fabric: Fabric) => {
  const category = normalizeFabricCategory(fabric.category);
  return category === "Fabric & Leather" || category === "Rug Finish";
};
const isCoverCategory = (fabric: Fabric) => normalizeFabricCategory(fabric.category) === "Cover";
const isFinishCategory = (fabric: Fabric) => !isFabricCategory(fabric) && !isCoverCategory(fabric);

// OOL Shelf's suede is a drawer finish, not upholstery. Keep the material's
// library category intact; only place this product's swatches on its Top axis.
const OOL_SHELF_PICK_ID = "4f0e7f97-024f-4fab-9ca5-e362ed4909b8";
export const OOL_MINIBAR_PICK_ID = "9dc4c49b-68cd-400a-9159-8f26764560eb";
const isOolDrawerLeather = (pickId: string | null | undefined, name: string) =>
  (pickId === OOL_SHELF_PICK_ID || pickId === OOL_MINIBAR_PICK_ID) && /^suede leather\s*[-—–]/i.test(name);

/**
 * OOL 77 Mini bar — curator-defined finish combinations shown as one-tap
 * preset chips above the Frame/Shelf/Drawer accordions. Names must match
 * linked swatch names (accent- and dash-insensitive matching is applied).
 */
const decodeMinibarConfig = (raw: string | null): { frame: string; drawer: string } | null => {
  if (!raw) return null;
  try {
    const b64 = raw.replace(/-/g, "+").replace(/_/g, "/");
    const [frame, drawer] = decodeURIComponent(escape(atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), "=")))).split("|");
    return frame && drawer ? { frame, drawer } : null;
  } catch {
    return null;
  }
};

const OOL77_PRESETS: { id: string; name: string; finishes: { frame: string; shelf: string; drawer: string } }[] = [
  { id: "preset-beige-wood", name: "Signature Beige & Wood", finishes: { frame: "Glossy Lacquer - Silky Beige", shelf: "Afrormosia", drawer: "Afrormosia" } },
  { id: "preset-chalk-hazel", name: "Editorial Chalk & Hazel", finishes: { frame: "Cement Stuc - Light Grey", shelf: "Maple", drawer: "Suede Leather - Dark Hazel" } },
  { id: "preset-charcoal-forest", name: "Moody Charcoal & Forest", finishes: { frame: "Cement Stuc - Black", shelf: "Afrormosia", drawer: "Suede Leather - Forest Green" } },
  { id: "preset-plum-nude", name: "Plum & Nude Boudoir", finishes: { frame: "Cement Stuc - Charming Plum", shelf: "Maple", drawer: "Suede Leather - Soft Violet" } },
];

/**
 * Axis-driven grouping: a swatch belongs to a variant axis when its name IS
 * one of that axis's matrix values, is a colourway of it ("Cement Stuc - Hay"
 * for "Cement Stuc"), or the value is the generic material "Wood" and the
 * swatch is a wood species. Accent-insensitive ("Suède" = "Suede").
 */
const foldAxisText = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
const GENERIC_WOOD_OPTION = /^(wood|woods|timber|solid wood|natural wood|wood veneer|veneer)$/;
const swatchMatchesAxisOption = (f: { name: string; category?: string | null; price_tier_label?: string | null }, option: string) => {
  const o = foldAxisText(option);
  const n = foldAxisText(f.name);
  if (!o) return false;
  if (n === o) return true;
  if (f.price_tier_label && foldAxisText(f.price_tier_label) === o) return true;
  if (n.startsWith(o) && /^[\s\-—–:,(/]/.test(n.slice(o.length))) return true;
  if (GENERIC_WOOD_OPTION.test(o)) return normalizeFabricCategory(f.category) === "Wood";
  return false;
};

/**
 * Pick the row icon (left of the accordion label) for a frame-finish group.
 * Falls back to the label hint when category alone is ambiguous (e.g. a
 * "Rod Finish" group that mixes metal patinas, or a "Diffuser" group that
 * mixes alabaster + frosted glass).
 */
const pickFinishGlyph = (
  tiles: Fabric[],
  label?: string | null,
): "wood" | "metal" | "stone" | "glass" | "finish" => {
  const cats = tiles
    .map((t) => (t.category || "").trim().toLowerCase())
    .filter(Boolean);
  const has = (k: string) => cats.some((c) => c === k);
  const every = (k: string) => cats.length > 0 && cats.every((c) => c === k);
  const lbl = (label || "").toLowerCase();

  // Label is the UI truth: force the visible row icon from the visible row text.
  if (/\bmetal\b|\brod\b|\bhardware\b/.test(lbl)) return "metal";
  if (/\bglass\b|\bdiffuser\b|\bshade\b|\bglobe\b/.test(lbl)) return "glass";

  if (every("wood")) return "wood";
  if (every("metal")) return "metal";
  if (every("stone")) return "stone";
  if (every("glass")) return "glass";

  // Mixed tiles → bias by the accordion label first, then by majority.
  if (/\brod\b|\bframe\b|\bbase\b|\bhardware\b/.test(lbl) && has("metal")) return "metal";
  if (/\bdiffuser\b|\bshade\b|\bglobe\b|\bbulb\b/.test(lbl) && (has("glass") || has("stone"))) {
    return has("glass") ? "glass" : "stone";
  }

  // Majority wins among recognised material categories.
  const tally: Record<string, number> = {};
  for (const c of cats) if (["wood", "metal", "stone", "glass"].includes(c)) tally[c] = (tally[c] || 0) + 1;
  const top = Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (top === "wood" || top === "metal" || top === "stone" || top === "glass") return top;

  return "finish";
};


/**
 * Fabric / finish selector accordion shown on upholstered products
 * (Trade + Public). Tiles are grouped by category (Upholstery, Wood, …)
 * with a COM ("Customer's Own Material") tile always offered.
 */
const FINISH_SELECTION_KEY = "ma-finish-selection-v1:";
export function readFinishSelection(pickId: string): Record<string, string> {
  try {
    const raw = window.sessionStorage.getItem(FINISH_SELECTION_KEY + pickId);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch { return {}; }
}
export function saveFinishSelection(pickId: string, axis: string, id: string) {
  try {
    const next = { ...readFinishSelection(pickId), [axis]: id };
    window.sessionStorage.setItem(FINISH_SELECTION_KEY + pickId, JSON.stringify(next));
  } catch { /* storage unavailable */ }
}

export default function FinishSelector({ pickId, className, productTitle, productCategory, onUpholsteryTierChange, onFabricChange, onHasFabricsChange, onWoodFinishChange, onWoodFinishPricingChange, onWoodFinishesAvailable, onPreviewSwatchesResolved, includePricing = false, onSwatchImagesChange, woodLabel, upholsteryLabel, secondaryUpholsteryLabel, onSecondaryUpholsteryTierChange, showUpholsterySection = true, showWoodSection = true, hideBaseAccordion = false, woodFilter, topFilter, sharedBaseTopSwatches = false, disabledBaseNames, disabledTopNames, selectedBasePairing, selectedTopPairing, topLabel, onTopFinishChange, onFrameFinishChange, frameOptions, baseAxisOptions, topAxisOptions, disabledBaseOptions, disabledTopOptions, axisBaseLabel, onTopFinishSwatchChange, onFinishesMissingImagesChange, currentGalleryIndex, photoLedFinishes = false, preselectFabricName, onFinishGroupingResolved, onDisplayedFinishesChange, onQuoteFinishesChange }: FinishSelectorProps) {
  const { language, t } = usePublicLanguage();

  const isRugProduct = /\brugs?\b/i.test(`${productTitle || ""} ${productCategory || ""}`);
  const isRugComponentSwatch = (fabric: Pick<Fabric, "name" | "category">) => {
    if (!isRugProduct) return false;
    return normalizeFabricCategory(fabric.category) === "Rug Finish"
      || /^\s*(wool|silk)\s*[—–-]/i.test(fabric.name || "");
  };

  const [open, setOpen] = useState(false);
  const [fabrics, setFabrics] = useState<Fabric[]>([]);
  const [selectedFabricId, setSelectedFabricId] = useState<string | null>(null);
  const [selectedSecondaryFabricId, setSelectedSecondaryFabricId] = useState<string | null>(null);
  const [selectedWoodId, setSelectedWoodId] = useState<string | null>(null);
  /**
   * Axes the user has explicitly clicked. The image-driven highlight below
   * must never overwrite an explicit choice: a fabric × frame pair that was
   * never photographed together would otherwise silently revert the frame to
   * whatever the visible photo happens to show.
   */
  const userPickedAxesRef = useRef<Record<string, boolean>>({});
  const pickHandlersRef = useRef<Map<string, () => void>>(new Map());
  const restoredSelectionRef = useRef<string | null>(null);
  // Replay finishes saved this browser session (survives preview reloads).
  useEffect(() => {
    if (!pickId || fabrics.length === 0 || restoredSelectionRef.current === pickId) return;
    if (Object.keys(userPickedAxesRef.current).length > 0) { restoredSelectionRef.current = pickId; return; }
    const saved = readFinishSelection(pickId);
    const entries = Object.entries(saved)
      .filter(([axis]) => !(preselectFabricName && axis === "fabric"))
      .filter(([, id]) => fabrics.some((x) => x.id === id));
    // Wait until every saved tile has rendered its handler.
    if (entries.some(([, id]) => !pickHandlersRef.current.has(id))) return;
    restoredSelectionRef.current = pickId;
    entries.forEach(([, id]) => pickHandlersRef.current.get(id)?.());
  });
  const [selectedTopId, setSelectedTopId] = useState<string | null>(null);
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(null);
  const [openFrame, setOpenFrame] = useState(false);
  const [selectedCoverId, setSelectedCoverId] = useState<string | null>(null);
  const [selectedRugComponentIds, setSelectedRugComponentIds] = useState<Record<string, string>>({});
  const [mobileBaseOpen, setMobileBaseOpen] = useState(false);
  const [mobileTopOpen, setMobileTopOpen] = useState(false);
  // Images the gallery is *locked* onto (last clicked swatch). Hover previews
  // are transient; leaving the selector restores this locked view.
  const lockedPreviewRef = useRef<{ indices: number[] | null; name: string } | null>(null);
  const hoverActiveRef = useRef(false);
  const restoreLockedPreview = () => {
    if (isMobile) return;
    if (!hoverActiveRef.current) return;
    hoverActiveRef.current = false;
    const locked = lockedPreviewRef.current;
    // No committed finish yet (or the committed finish has no mapped photos)
    // → restore the FULL reel rather than collapsing to a single image, which
    // would hide the thumbnail column entirely.
    onSwatchImagesChange?.(locked?.indices ?? null, {
      committed: false,
      restore: true,
      swatchName: locked?.name,
    });

  };

  const [zoomed, setZoomed] = useState<Fabric | null>(null);
  const [allowComCol, setAllowComCol] = useState<boolean>(true);

  // Fetch the per-product "allow customer's own material" flag from the public
  // mirror so we can suppress COM/COL tiles on products where they don't apply
  // (e.g. Alinea Twin Upholstered — leather seat is supplier-supplied only).
  useEffect(() => {
    if (!pickId) { setAllowComCol(true); return; }
    let cancelled = false;
    (async () => {
      const { data } = await (supabase as any)
        .from("designer_curator_picks_public")
        .select("allow_com_col")
        .eq("id", pickId)
        .maybeSingle();
      if (cancelled) return;
      setAllowComCol(data?.allow_com_col !== false);
    })();
    return () => { cancelled = true; };
  }, [pickId]);



  useEffect(() => {
    if (!pickId) {
      setFabrics([]);
      onHasFabricsChange?.(false);
      onFinishGroupingResolved?.();
      return;
    }
    let cancelled = false;
    (async () => {
      const query = includePricing
        ? (supabase as any)
            .from("product_fabrics")
            .select("sort_order, price_tier_label, image_indices, price_cents_a, fabric:fabrics(id, name, image_url, category, supplier, is_active, price_per_lm_cents, tier, currency)")
            .eq("pick_id", pickId)
            .order("sort_order", { ascending: true })
        : (supabase as any)
            .from("product_fabric_swatches_public")
            .select("sort_order, price_tier_label, image_indices, fabric_id, name, image_url, category, supplier, is_active")
            .eq("pick_id", pickId)
            .order("sort_order", { ascending: true });
      const { data, error } = await query;
      if (cancelled || error) { if (!cancelled) onFinishGroupingResolved?.(); return; }
      const list: Fabric[] = (data || [])
        .map((row: any) => includePricing
          ? row.fabric && {
              ...row.fabric,
              price_tier_label: row.price_tier_label ?? null,
              image_indices: row.image_indices ?? null,
              frame_price_cents: row.price_cents_a ?? null,
              frame_price_currency: row.fabric?.currency ?? "EUR",
            }
          : {
              id: row.fabric_id,
              name: row.name,
              image_url: row.image_url,
              category: row.category,
              supplier: row.supplier,
              is_active: row.is_active,
              price_tier_label: row.price_tier_label ?? null,
              image_indices: row.image_indices ?? null,
            })
        .filter((f: any) => f && f.is_active !== false)
        .map((f: any) => ({
          id: f.id,
          name: f.name,
          image_url: f.image_url,
          category: isOolDrawerLeather(pickId, f.name) ? "Other" : normalizeFabricCategory(f.category),
          raw_category: f.category ?? null,
          supplier: f.supplier,
          price_tier_label: f.price_tier_label ?? null,
          price_per_lm_cents: f.price_per_lm_cents ?? null,
          tier: f.tier ?? null,
          currency: f.currency ?? "EUR",
          image_indices: Array.isArray(f.image_indices) ? f.image_indices : null,
          frame_price_cents: f.frame_price_cents ?? null,
          frame_price_currency: f.frame_price_currency ?? "EUR",
        }));
      setFabrics(list);
      // If this product has no per-finish photo grouping, the reel is final as
      // soon as the swatches land — unblock the gallery immediately.
      {
        const grouped = list.filter((f) => Array.isArray(f.image_indices) && f.image_indices.length > 1);
        const hasDefaultGroup = grouped.length >= 2 && grouped.some((f) => (f.image_indices || []).includes(1));
        if (!hasDefaultGroup || photoLedFinishes) onFinishGroupingResolved?.();
      }
      onHasFabricsChange?.(isRugProduct ? list.some(isRugComponentSwatch) : list.some(isFabricCategory));
      onWoodFinishesAvailable?.(
        list
          .filter((f) => isRugProduct ? !isRugComponentSwatch(f) : isFinishCategory(f))
          .map((f) => f.name),
      );
      // Do NOT auto-select a default fabric swatch — the accordion label
      // should start empty so the user makes an intentional choice and we
      // don't mislead them with a name that doesn't match the gallery image.
      // We still notify the parent of the baseline upholstery tier so the
      // RRP math has a sensible default until the user picks a swatch.
      const defaultFabric = isRugProduct ? null : list.find(isFabricCategory) || null;
      setSelectedFabricId(null);
      if (defaultFabric) {
        onUpholsteryTierChange?.(defaultFabric.price_tier_label ?? null);
      }
      onFabricChange?.(null);

      // Do NOT auto-select a default wood/finish swatch — the dropdown should
      // start empty so the user makes an intentional choice (the product's
      // base price reflects an unselected state).
      setSelectedWoodId(null);
      onWoodFinishChange?.(null);
      onWoodFinishPricingChange?.(null);
      onTopFinishSwatchChange?.(null);

      setSelectedCoverId(null);
      setSelectedRugComponentIds({});

      // Preview signal for the 3D configurator: first fabric + first wood
      // swatch that carry image_url values, without touching selection.
      const defaultWood = list.find((f) => isFinishCategory(f) && f.image_url) || null;
      onPreviewSwatchesResolved?.({
        fabricImageUrl: defaultFabric?.image_url ?? null,
        woodImageUrl: defaultWood?.image_url ?? null,
      });




    })();
    return () => {
      cancelled = true;
    };
    }, [pickId, includePricing, onHasFabricsChange]);


  const grouped = fabrics.reduce<Record<string, Fabric[]>>((acc, f) => {
    // Merge legacy/blank fabric buckets into Fabric & Leather; only explicit Wood stays Wood.
    const key = normalizeFabricCategory(f.category);
    (acc[key] ||= []).push(f);
    return acc;
  }, {});
  const groupOrder = ["Rug Finish", "Fabric & Leather", "Wood", "Metal", "Glass", "Stone", "Ceramic", "Other", "Cover"];
  const sortedGroupKeys = Object.keys(grouped).sort((a, b) => {
    const ai = groupOrder.indexOf(a);
    const bi = groupOrder.indexOf(b);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });


  const comTile: Fabric = {
    id: "__com__",
    name: "COM — Customer's Own Fabric",
    image_url: null,
    category: "Fabric & Leather",
    supplier: null,
    price_tier_label: "COM fabric",
  };
  const colTile: Fabric = {
    id: "__col__",
    name: "COL — Customer's Own Leather",
    image_url: null,
    category: "Fabric & Leather",
    supplier: null,
    // No dedicated COL tier on most pieces — Customer's Own Leather is priced
    // at the standard Leather tier; the variant matrix already exposes that.
    price_tier_label: "Leather",
  };
  // Inject COM + COL at the end of the Fabric & Leather group so customers see
  // their "own material" options alongside the curated swatches — unless this
  // product opts out (designer_curator_picks.allow_com_col = false).
  if (allowComCol && showUpholsterySection && !isRugProduct) {
    if (grouped["Fabric & Leather"]) {
      grouped["Fabric & Leather"] = [...grouped["Fabric & Leather"], comTile, colTile];
    } else {
      grouped["Fabric & Leather"] = [comTile, colTile];
      if (!sortedGroupKeys.includes("Fabric & Leather")) sortedGroupKeys.unshift("Fabric & Leather");
    }
  }


  const selectedFabricItem =
    selectedFabricId === "__com__"
      ? comTile
      : selectedFabricId === "__col__"
      ? colTile
      : fabrics.find((f) => f.id === selectedFabricId) || null;
  const selectedWoodItem = fabrics.find((f) => f.id === selectedWoodId) || null;
  const selectedTopItem = fabrics.find((f) => f.id === selectedTopId) || null;
  const selectedFrameItem = fabrics.find((f) => f.id === selectedFrameId) || null;
  const selectedCoverItem = fabrics.find((f) => f.id === selectedCoverId) || null;

  // Report the displayed swatch names upward (see onDisplayedFinishesChange).
  useEffect(() => {
    onDisplayedFinishesChange?.({
      upholstery: selectedFabricItem?.name ?? null,
      base: selectedWoodItem?.name ?? null,
      top: selectedTopItem?.name ?? null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFabricItem?.name, selectedWoodItem?.name, selectedTopItem?.name]);

  useEffect(() => {
    if (!preselectFabricName || fabrics.length === 0 || selectedFabricId) return;
    const wanted = preselectFabricName.trim().toLowerCase();
    const match = fabrics.find((f) => {
      if (!isFabricCategory(f)) return false;
      const names = [f.name, f.price_tier_label].filter(Boolean).map((s) => String(s).trim().toLowerCase());
      return names.some((n) => n === wanted || n.includes(wanted) || wanted.includes(n));
    });
    if (!match) return;
    setSelectedFabricId(match.id);
    onUpholsteryTierChange?.(match.price_tier_label ?? null);
    if (match.id === "__com__" || match.id === "__col__") {
      onFabricChange?.(null);
    } else {
      onFabricChange?.({
        id: match.id,
        name: match.name,
        tier: match.tier ?? null,
        price_per_lm_cents: match.price_per_lm_cents ?? null,
        currency: match.currency || "EUR",
        image_url: match.image_url ?? null,
      });
    }
  }, [preselectFabricName, fabrics, selectedFabricId, onUpholsteryTierChange, onFabricChange]);

  // On landing, if the product's photos are split per finish, lock the gallery
  // onto the default group (the one mapped to image 1) instead of showing the
  // whole mixed reel. e.g. Clam Chair → Sheepskin Moonlight / Oiled Walnut.
  const defaultGroupAppliedRef = useRef(false);
  useEffect(() => {
    if (defaultGroupAppliedRef.current || photoLedFinishes) return;
    if (fabrics.length === 0 || selectedFabricId || selectedWoodId || selectedTopId) return;
    const grouped = fabrics.filter(
      (f) => Array.isArray(f.image_indices) && f.image_indices.length > 1,
    );
    if (grouped.length < 2) return;
    const first = grouped.find((f) => (f.image_indices || []).includes(1));
    if (!first) return;
    defaultGroupAppliedRef.current = true;
    lockedPreviewRef.current = { indices: first.image_indices!, name: first.name };
    onSwatchImagesChange?.(first.image_indices!, { committed: true, swatchName: first.name, jumpOnly: isRugProduct });
    onFinishGroupingResolved?.();
  }, [fabrics, selectedFabricId, selectedWoodId, selectedTopId, onSwatchImagesChange, photoLedFinishes]);

  // Notify parent when the user has selected wood/top finishes that lack
  // mapped gallery images, so quote/bespoke messages can flag them.
  useEffect(() => {
    if (!onFinishesMissingImagesChange) return;
    const missing: string[] = [];
    for (const item of [selectedWoodItem, selectedTopItem, selectedFrameItem]) {
      if (item && (!item.image_indices || item.image_indices.length === 0)) {
        missing.push(item.name);
      }
    }
    onFinishesMissingImagesChange(missing);
  }, [selectedWoodItem?.id, selectedTopItem?.id, selectedFrameItem?.id, onFinishesMissingImagesChange]);

  // Highlight the fabric/leather swatch whose mapped image_indices include
  // the image currently visible in the hero gallery. This is display-only:
  // gallery arrows must not emit selection/pricing callbacks, otherwise an
  // image-only navigation can trigger product-page variant sync and snap the
  // gallery back to the first image.
  // A slide mapped to every finish (brand logo / closing frame) is not
  // finish-specific — never let it drive the highlighted swatch.
  // Matches the Pictured Finishes strip: two finishes on every photo are both
  // genuinely pictured (e.g. Wood + Lacquer); only longer all-photo lists are
  // treated as non-specific.
  const isSharedSlide = (oneBased: number) => {
    const mapped = fabrics.filter((f) => Array.isArray(f.image_indices) && f.image_indices.length > 0);
    return mapped.length > 2 && mapped.every((f) => f.image_indices!.includes(oneBased));
  };

  // A photographed colourway can contain several finishes from the same
  // picker. Keep the single committed choice for pricing, but show every
  // linked finish in that photo until the visitor explicitly chooses one.
  const picturedMatches = (tiles: Fabric[], axis: string) => {
    if (!photoLedFinishes || currentGalleryIndex == null || userPickedAxesRef.current[axis] || isSharedSlide(currentGalleryIndex + 1)) return [];
    return tiles.filter((f) => f.image_indices?.includes(currentGalleryIndex + 1));
  };

  // Landing must show NO pre-selected swatch — the gallery-driven highlight
  // only engages after the visitor actually swipes/navigates the gallery.
  const initialGalleryIndexRef = useRef<number | null>(null);
  const galleryInteractedRef = useRef(false);
  const noteGalleryIndex = (idx: number | undefined | null) => {
    if (idx === undefined || idx === null) return;
    if (initialGalleryIndexRef.current === null) {
      initialGalleryIndexRef.current = idx;
      return;
    }
    if (idx !== initialGalleryIndexRef.current) galleryInteractedRef.current = true;
  };

  useEffect(() => {
    noteGalleryIndex(currentGalleryIndex);
    if (isRugProduct) {
      // Rugs: each Wool/Silk group mirrors the finish linked to the photo on
      // screen until the visitor picks one in that group.
      if (!photoLedFinishes || fabrics.length === 0 || currentGalleryIndex == null) return;
      const oneBased = currentGalleryIndex + 1;
      if (isSharedSlide(oneBased)) return;
      setSelectedRugComponentIds((prev) => {
        const next: Record<string, string> = {};
        for (const f of fabrics.filter(isRugComponentSwatch)) {
          const comp = getRugComponent(f.name);
          if (userPickedAxesRef.current[`rug:${comp}`]) { if (prev[comp]) next[comp] = prev[comp]; continue; }
          if (!next[comp] && f.image_indices?.includes(oneBased)) next[comp] = f.id;
        }
        for (const [comp, id] of Object.entries(prev)) if (userPickedAxesRef.current[`rug:${comp}`]) next[comp] = id;
        return next;
      });
      return;
    }
    if (fabrics.length === 0) return;
    if (currentGalleryIndex === undefined || currentGalleryIndex === null) return;
    if (!galleryInteractedRef.current && !photoLedFinishes) return;
    const oneBased = currentGalleryIndex + 1;
    if (isSharedSlide(oneBased) && pickId !== OOL_MINIBAR_PICK_ID) return;
    const match = fabrics.find(
      (f) => isFabricCategory(f) && Array.isArray(f.image_indices) && f.image_indices.includes(oneBased),
    );
    if (!match && !photoLedFinishes) return;
    if (userPickedAxesRef.current.fabric || selectedFabricId === match?.id) return;
    if (match || photoLedFinishes) setSelectedFabricId(match?.id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fabrics, currentGalleryIndex, photoLedFinishes]);


  const getRugComponent = (name: string) => {
    const m = (name || "").match(/^\s*([^—–-]+?)\s*[—–-]\s*/);
    return (m?.[1] || "Rug component").trim();
  };

  const renderTile = (
    f: Fabric,
    kindOverride?: "fabric" | "fabricSecondary" | "cover" | "base" | "top" | "rug" | "frame",
    rugComponent?: string,
    shape?: "tile" | "square",
    splitExtraKey?: string,
  ) => {

    const isCom = f.id === "__com__";
    const isCol = f.id === "__col__";
    const isRugGroup = kindOverride === "rug";
    const isFabricGroup = kindOverride ? kindOverride === "fabric" : isFabricCategory(f);
    const isSecondaryFabricGroup = kindOverride === "fabricSecondary";
    const isCoverGroup = kindOverride ? kindOverride === "cover" : isCoverCategory(f);
    const isTopGroup = kindOverride === "top";
    const isFrameGroup = kindOverride === "frame";
    const isBaseGroup = !isRugGroup && !isSecondaryFabricGroup && !isFabricGroup && !isCoverGroup && !isTopGroup && !isFrameGroup;
    const normName = (s: string) => s.trim().toLowerCase();
    const isDisabled = isTopGroup
      ? (axisModeActive ? axisTileDisabled(f, "top") : !!disabledTopNames?.some((n) => normName(n) === normName(f.name)))
      : isBaseGroup
      ? (axisModeActive ? axisTileDisabled(f, "base") : !!disabledBaseNames?.some((n) => normName(n) === normName(f.name)))
      : false;
    const pairingExplanation = isDisabled
      ? `Not available with the selected ${isTopGroup ? "base" : "top"} finish${(isTopGroup ? selectedBasePairing : selectedTopPairing) ? ` (${isTopGroup ? selectedBasePairing : selectedTopPairing})` : ""}. Choose a different ${isTopGroup ? "base" : "top"} finish to use this option.`
      : null;
    const selectedByChoice = isRugGroup
      ? selectedRugComponentIds[rugComponent || getRugComponent(f.name)] === f.id
      : isSecondaryFabricGroup
      ? selectedSecondaryFabricId === f.id
      : isFabricGroup
      ? selectedFabricId === f.id
      : isCoverGroup
      ? selectedCoverId === f.id
      : isFrameGroup
      ? selectedFrameId === f.id
      : splitExtraKey !== undefined
      ? (extraSplitIds[splitExtraKey] ?? null) === f.id
      : isTopGroup
      ? selectedTopId === f.id
      : selectedWoodId === f.id;
    const splitGroup = splitExtraKey !== undefined ? extraCategoryGroups.find((g) => g.key === splitExtraKey) : undefined;
    const picturedAxis = splitGroup ? `split:${splitGroup.key}` : isFabricGroup ? "fabric" : isCoverGroup ? "cover" : isFrameGroup ? "frame" : isTopGroup ? "top" : "wood";
    const picturedTiles = splitGroup ? splitGroup.tiles : isFabricGroup ? visibleFabricTiles : isCoverGroup ? visibleCoverTiles : isFrameGroup ? frameTiles : isTopGroup ? visibleTopTiles : visibleWoodTiles;
    const picturedIds = picturedMatches(picturedTiles, picturedAxis);
    const isSelected = picturedIds.length >= 1 ? picturedIds.some((item) => item.id === f.id) : selectedByChoice;
    const setSelected = isFrameGroup
      ? setSelectedFrameId
      : isSecondaryFabricGroup
      ? setSelectedSecondaryFabricId
      : isFabricGroup
      ? setSelectedFabricId
      : isCoverGroup
      ? setSelectedCoverId
      : isTopGroup
      ? setSelectedTopId
      : setSelectedWoodId;

    const restoreAxisKey = isRugGroup ? `rug:${rugComponent || getRugComponent(f.name)}` : picturedAxis;
    // Registered so a saved selection can be replayed through the exact
    // same handler (and parent callbacks) after a reload.
    pickHandlersRef.current.set(f.id, () => handlePick());
    const handlePick = () => {
      if (isDisabled) return;
      if (pickId) saveFinishSelection(pickId, restoreAxisKey, f.id);
      if (splitExtraKey !== undefined) {
        // Third-or-later category group on a category-split product (e.g.
        // Wood + Lacquer + Stone): mirrors the split-top behaviour — its own
        // selection highlight, and it drives the combined variant value.
        setExtraSplitIds((prev) => ({ ...prev, [splitExtraKey]: f.id }));
        userPickedAxesRef.current[`split:${splitExtraKey}`] = true;
        onWoodFinishChange?.(f.name);
      } else if (isRugGroup) {
        const component = rugComponent || getRugComponent(f.name);
        setSelectedRugComponentIds((prev) => ({ ...prev, [component]: f.id }));
        userPickedAxesRef.current[`rug:${component}`] = true;
      } else {
        setSelected(f.id);
        userPickedAxesRef.current[
          isFrameGroup ? "frame" : isSecondaryFabricGroup ? "fabricSecondary" : isFabricGroup ? "fabric" : isCoverGroup ? "cover" : isTopGroup ? "top" : "wood"
        ] = true;
      }
      const indices = Array.isArray(f.image_indices) && f.image_indices.length > 0 ? f.image_indices : null;
      // Only fabric/leather drives the upholstery price tier. Wood finishes
      // are decorative and don't change the variant matrix on this product.
      if (isRugGroup) {
        // Rug component swatches are visual finish choices, not upholstery
        // fabric upcharges; keep quote pricing on the size + hardware matrix.
      } else if (isSecondaryFabricGroup) {
        onSecondaryUpholsteryTierChange?.(f.price_tier_label ?? null);
      } else if (isFabricGroup) {
        onUpholsteryTierChange?.(f.price_tier_label ?? null);
        // Emit pricing details so the product page can add the per-LM upcharge
        // to the displayed total. COM/COL tiles have no per-LM price.
        if (isCom || isCol) {
          onFabricChange?.(null);
        } else {
          onFabricChange?.({
            id: f.id,
            name: f.name,
            tier: f.tier ?? null,
            price_per_lm_cents: f.price_per_lm_cents ?? null,
            currency: f.currency || "EUR",
            image_url: f.image_url ?? null,
          });
        }
      } else if (isCoverGroup) {
        // Cover (rattan/cane/wicker) is purely decorative — only update the
        // hero image; do not drive the Frame variant matrix or pricing.
      } else if (isFrameGroup) {
        const frame = frameOptions?.find((option) => f.name.toLowerCase().startsWith(option.toLowerCase()));
        if (frame) onFrameFinishChange?.(frame);
      } else if (isTopGroup && categoryGroups) {
        // Category-split single-axis product: both dropdowns describe the same
        // combined variant, so the second group drives the base axis too.
        onWoodFinishChange?.(f.name);
      } else if (isTopGroup) {
        // Top-axis finish (e.g. diffuser on a pendant, marble top on a table)
        // — drive the Top axis + emit the image_url so the 3D viewer can
        // retexture the top material.
        onTopFinishChange?.(axisModeActive ? axisValueFor(f, "top") : isOolDrawerLeather(pickId, f.name) ? "Suède leather" : isOolMinibar && f.category === "Wood" ? "Wood" : f.name);
        onTopFinishSwatchChange?.({ name: f.name, image_url: f.image_url ?? null });
      } else {
        // Wood finish picked — drive the Frame axis on the price matrix.
        onWoodFinishChange?.(axisModeActive ? axisValueFor(f, "base") : isOolMinibar && f.category === "Wood" ? "Wood" : f.name);
        // Emit the frame swatch selection so the product page can (a) show it
        // in the price caption, (b) persist wood_fabric_id on the quote line
        // (drives the swatch thumbnail), and (c) use frame_price_cents as the
        // RRP base when present. When there is no price override, still emit
        // the swatch with price_cents=0 so the selection is captured.
        onWoodFinishPricingChange?.({
          id: f.id,
          name: f.name,
          price_cents: (f.frame_price_cents && f.frame_price_cents > 0) ? f.frame_price_cents : 0,
          currency: f.frame_price_currency || "EUR",
          image_url: f.image_url ?? null,
        });

      }

      // Clicking locks the gallery onto this finish: any later hover preview
      // that isn't clicked reverts here on mouse-leave.
      lockedPreviewRef.current = { indices, name: f.name };
      hoverActiveRef.current = false;

      // Notify product page of mapped gallery images LAST so the swatch's
      // image jump wins over any gallery reset triggered by the tier/variant
      // sync above (e.g. handleMaterialChange's partial-pair fallback to
      // index 0). Defer to the next tick to outrun the state updates queued
      // by the upstream handlers.
      // Dual-axis products (fabric × wood) photograph each fabric against a
      // subset of wood variants. Show only the photos that satisfy BOTH the
      // upholstery and the frame selection; when that pair was never
      // photographed together, keep the fabric's own set visible (the
      // colourway is the dominant visual) instead of jumping to a frame-only
      // shot that shows a different fabric.
      const idxOf = (id: string | null) => {
        const it = id ? fabrics.find((x) => x.id === id) : null;
        return Array.isArray(it?.image_indices) && it!.image_indices!.length ? it!.image_indices! : null;
      };
      let emitted = indices;
      if (!isRugGroup && !isCoverGroup && !isTopGroup && indices) {
        const fabricIdx = isFabricGroup ? indices : idxOf(selectedFabricId);
        const woodIdx = isFabricGroup ? idxOf(selectedWoodId) : indices;
        if (fabricIdx && woodIdx) {
          // Universal slides (brand logo / closing frame) sit in every set —
          // they must not count as a genuine fabric×wood photograph.
          const shared = fabricIdx.filter((i) => woodIdx.includes(i) && !isSharedSlide(i));
          emitted = shared.length ? [...shared, ...fabricIdx.filter((i) => isSharedSlide(i))] : fabricIdx;
        }
      }

      if (emitted) {
        setTimeout(() => onSwatchImagesChange?.(emitted!, { committed: true, swatchName: f.name, jumpOnly: isRugProduct }), 0);
      } else {
        onSwatchImagesChange?.(null, { committed: true, swatchName: f.name });
      }
    };


    const tierCaption = isFabricGroup && !isCom && !isCol && (f.tier || f.price_per_lm_cents)
      ? [
          f.tier ? `CAT ${f.tier}` : null,
          f.price_per_lm_cents ? `€${(f.price_per_lm_cents / 100).toLocaleString()}/LM` : null,
        ].filter(Boolean).join(" · ")
      : null;
    const noImages = !f.image_indices || f.image_indices.length === 0;
    const hoverPreview = () => {
      if (isMobile) return;
      const indices = Array.isArray(f.image_indices) && f.image_indices.length > 0 ? f.image_indices : null;
      // Hover is a preview only — never committed, so pricing never moves.
      if (indices) {
        hoverActiveRef.current = true;
        onSwatchImagesChange?.(indices, { committed: false, swatchName: f.name, jumpOnly: isRugProduct });
      }
    };

    // Compact square swatch used in the always-visible rail beneath a
    // collapsed accordion header — lets clients scan finishes without
    // opening a secondary menu.
    if (shape === "square") {
      return (
        <button
          key={`c-${f.id}`}
          type="button"
          onClick={handlePick}
          onMouseEnter={isDisabled ? undefined : hoverPreview}
          onFocus={isDisabled ? undefined : hoverPreview}
          aria-label={pairingExplanation ? `${f.name}. ${pairingExplanation}` : `Select ${f.name}`}
          aria-disabled={isDisabled}
          aria-pressed={isSelected}
          title={pairingExplanation ?? (f.supplier ? `${f.supplier} — ${f.name}` : f.name)}
          className={cn(
            "relative flex shrink-0 appearance-none items-center justify-center overflow-hidden border-0 bg-transparent p-0 touch-manipulation",
            isMobile || isPwa ? "h-[54px] w-[54px]" : "h-[46px] w-[46px]",
            isSelected ? "ring-1 ring-inset ring-foreground" : "ring-1 ring-inset ring-border/60",
            isDisabled && "opacity-35 cursor-not-allowed"
          )}
        >
          <span className="block h-full w-full overflow-hidden bg-muted/40">
            {f.image_url ? (
              <img src={f.image_url} alt={f.name} loading="lazy" className="block h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center font-body text-[9px] tracking-widest text-foreground/70">
                {isCom ? "COM" : isCol ? "COL" : "—"}
              </span>
            )}
          </span>
        </button>
      );
    }



    const tileButton = (
      <button
        type="button"
        onClick={handlePick}
        onMouseEnter={isDisabled ? undefined : hoverPreview}
        onFocus={isDisabled ? undefined : hoverPreview}
        disabled={isDisabled}
        className={cn(
          "group relative aspect-square w-full overflow-hidden rounded-luxury-micro bg-muted/30 ring-1 ring-border/60 transition",
          isDisabled && "opacity-35 cursor-not-allowed",
          isSelected
            ? "ring-2 ring-foreground ring-offset-2 ring-offset-background"
            : !isDisabled && "hover:ring-foreground/40"
        )}
        aria-label={`Select ${f.name}`}
        aria-pressed={isSelected}
      >
        {!isSelected && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[1] bg-foreground/0 group-hover:bg-foreground/10 transition-colors duration-200"
          />
        )}

        {f.image_url ? (
          <img
            src={f.image_url}
            alt={f.name}
            loading="lazy"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className={cn("w-full h-full flex items-center justify-center font-display text-xl tracking-widest text-foreground/85", noImages && "opacity-60")}>
            {isCom ? "COM" : isCol ? "COL" : "—"}
          </div>
        )}
        {f.image_url && !isMobile && !isPwa && !isDisabled && (
          <span
            onClick={(e) => {
              e.stopPropagation();
              setZoomed(f);
            }}
            className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-background/80 backdrop-blur-sm flex items-center justify-center text-foreground/70 hover:text-foreground"
            aria-label={`Zoom ${f.name}`}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </span>
        )}
        {noImages && (
          <span className="absolute bottom-1.5 left-1.5 w-5 h-5 rounded-full bg-background/80 backdrop-blur-sm flex items-center justify-center text-foreground/70">
            <ImageOff className="w-3 h-3" />
          </span>
        )}
      </button>
    );
    return (
      <div key={f.id} className="flex flex-col gap-2">
        {pairingExplanation ? (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <div tabIndex={0} aria-label={`${f.name}. ${pairingExplanation}`} className="outline-hidden focus-visible:ring-1 focus-visible:ring-foreground">
                {tileButton}
              </div>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-56 text-xs leading-snug">
              {pairingExplanation}
            </TooltipContent>
          </Tooltip>
        ) : noImages ? (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              {tileButton}
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs">
              {t("No image for this finish")}
            </TooltipContent>
          </Tooltip>
        ) : (
          tileButton
        )}
        <p className={cn("font-body text-[12px] leading-snug text-foreground/85", isDisabled && "opacity-50")}>
          {f.name}
        </p>
        {tierCaption && (
          <p className="font-body text-[10px] tracking-wider uppercase text-muted-foreground -mt-1">
            {tierCaption}
          </p>
        )}
      </div>
    );
  };

  const [openWood, setOpenWood] = useState(false);
  const [openTop, setOpenTop] = useState(false);
  const [openExtraSplits, setOpenExtraSplits] = useState<Record<string, boolean>>({});
  const [extraSplitIds, setExtraSplitIds] = useState<Record<string, string | null>>({});
  const [openCover, setOpenCover] = useState(false);
  const isMobile = useIsMobile();
  const isPwa = isPwaStandaloneDisplay();

  // "Choose Finishes" CTA: expand every finish picker dynamically — desktop
  // accordions (fabric/wood/top/cover) and the mobile Base/Top carousels.
  useEffect(() => {
    const handler = () => {
      setOpen(true);
      setOpenWood(true);
      setOpenTop(true);
      setOpenFrame(true);
      setOpenCover(true);
      setMobileBaseOpen(true);
      setMobileTopOpen(true);
    };
    window.addEventListener("ma:open-finishes", handler);
    return () => window.removeEventListener("ma:open-finishes", handler);
  }, []);
  const fabricTiles = isRugProduct
    ? fabrics.filter(isRugComponentSwatch)
    : (grouped["Fabric & Leather"] || []);
  const allNonFabricTiles = isRugProduct
    ? fabrics.filter((f) => !isRugComponentSwatch(f) && !isCoverCategory(f))
    : sortedGroupKeys
        .filter((key) => key !== "Fabric & Leather" && key !== "Rug Finish" && key !== "Cover")
        .flatMap((key) => grouped[key] || []);
  // Top-axis swatches first (e.g. diffuser), then base-axis swatches with the
  // top swatches excluded so a single physical swatch doesn't appear in both
  // groups when the filters overlap. Any non-fabric swatch that matches
  // NEITHER filter (e.g. Apparatus "Aged Brass" hardware or "Ash Wood"
  // surfaces that aren't priced as their own variant row) falls through into
  // the base/wood accordion so linked swatches are never silently dropped
  // from the product page.
  const isOolMinibar = pickId === OOL_MINIBAR_PICK_ID;
  const frameTiles = isOolMinibar
    ? allNonFabricTiles.filter((f) => frameOptions?.some((option) => f.name.toLowerCase().startsWith(option.toLowerCase())))
    : [];
  const shelfTiles = isOolMinibar ? allNonFabricTiles.filter((f) => f.category === "Wood") : [];
  const drawerTiles = isOolMinibar
    ? allNonFabricTiles.filter((f) => f.category === "Wood" || isOolDrawerLeather(pickId, f.name))
    : [];

  // OOL 77 Mini bar curated presets: one tap commits Frame + Shelf + Drawer.
  const foldPresetName = (s: string) => foldAxisText(s).replace(/[—–]/g, "-");
  const findPresetTile = (tiles: Fabric[], name: string) => {
    const target = foldPresetName(name);
    return (
      tiles.find((t) => foldPresetName(t.name) === target) ??
      tiles.find((t) => foldPresetName(t.name).startsWith(target)) ??
      null
    );
  };
  const presetTilesFor = (preset: (typeof OOL77_PRESETS)[number]) => ({
    frame: findPresetTile(frameTiles, preset.finishes.frame),
    shelf: findPresetTile(shelfTiles, preset.finishes.shelf),
    drawer: findPresetTile(drawerTiles, preset.finishes.drawer),
  });
  const activePresetId = isOolMinibar
    ? OOL77_PRESETS.find((p) => {
        const t = presetTilesFor(p);
        return t.frame && t.shelf && t.drawer
          && selectedFrameId === t.frame.id
          && selectedWoodId === t.shelf.id
          && selectedTopId === t.drawer.id;
      })?.id ?? null
    : null;
  const applyPreset = (preset: (typeof OOL77_PRESETS)[number]) => {
    const { frame, shelf, drawer } = presetTilesFor(preset);
    if (frame) {
      setSelectedFrameId(frame.id);
      userPickedAxesRef.current.frame = true;
      const option = frameOptions?.find((o) => frame.name.toLowerCase().startsWith(o.toLowerCase()));
      if (option) onFrameFinishChange?.(option);
    }
    if (shelf) {
      setSelectedWoodId(shelf.id);
      userPickedAxesRef.current.wood = true;
      // No onWoodFinishPricingChange here: the shelf swatch must not take
      // over the "Frame:" caption in the price block.
      onWoodFinishChange?.("Wood");
    }
    if (drawer) {
      setSelectedTopId(drawer.id);
      userPickedAxesRef.current.top = true;
      onTopFinishChange?.(isOolDrawerLeather(pickId, drawer.name) ? "Suède leather" : "Wood");
      onTopFinishSwatchChange?.({ name: drawer.name, image_url: drawer.image_url ?? null });
    }
    // Lock the gallery onto the drawer's photographs (the most distinctive
    // finish of the trio); fall back to frame, then shelf.
    const hero = drawer ?? frame ?? shelf;
    const indices = hero && Array.isArray(hero.image_indices) && hero.image_indices.length > 0 ? hero.image_indices : null;
    lockedPreviewRef.current = { indices, name: hero?.name ?? preset.name };
    hoverActiveRef.current = false;
    if (indices) {
      setTimeout(() => onSwatchImagesChange?.(indices, { committed: true, swatchName: hero!.name }), 0);
    } else {
      onSwatchImagesChange?.(null, { committed: true, swatchName: hero?.name ?? preset.name });
    }
  };

  // Restore legacy ?c= links, while new links use readable frame/drawer names.
  const sharedConfigAppliedRef = useRef(false);
  useEffect(() => {
    if (!isOolMinibar || sharedConfigAppliedRef.current) return;
    if (frameTiles.length === 0 || drawerTiles.length === 0) return;
    sharedConfigAppliedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const readableSlug = (name: string) => foldAxisText(name).replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const frame = frameTiles.find((tile) => readableSlug(tile.name) === params.get("frame"));
    const drawer = drawerTiles.find((tile) => readableSlug(tile.name) === params.get("drawer"));
    const decoded = frame && drawer
      ? { frame: frame.name, drawer: drawer.name }
      : decodeMinibarConfig(params.get("c"));
    if (!decoded) return;
    applyPreset({ id: "shared", name: "Shared configuration", finishes: { frame: decoded.frame, shelf: shelfTiles[0]?.name ?? "Wood", drawer: decoded.drawer } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOolMinibar, frameTiles.length, drawerTiles.length]);
  useEffect(() => {
    if (!isOolMinibar || !sharedConfigAppliedRef.current) return;
    const frame = frameTiles.find((t) => t.id === selectedFrameId)?.name;
    const drawer = drawerTiles.find((t) => t.id === selectedTopId)?.name;
    if (!frame || !drawer) return;
    const params = new URLSearchParams(window.location.search);
    const readableSlug = (name: string) => foldAxisText(name).replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const frameSlug = readableSlug(frame);
    const drawerSlug = readableSlug(drawer);
    if (params.get("frame") === frameSlug && params.get("drawer") === drawerSlug && !params.has("c")) return;
    params.set("frame", frameSlug);
    params.set("drawer", drawerSlug);
    params.delete("c");
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${params.toString()}`);
  }, [isOolMinibar, selectedFrameId, selectedTopId, frameTiles, drawerTiles]);

  // Mini bar: the Shelf axis has a single value ("Wood"), so commit it
  // automatically once the swatches load — no third dropdown is shown.
  // Deliberately does NOT emit onWoodFinishPricingChange: the shelf swatch
  // must not appear as the "Frame:" caption in the price block.
  const shelfAutoCommittedRef = useRef(false);
  useEffect(() => {
    if (!isOolMinibar || shelfAutoCommittedRef.current || shelfTiles.length === 0) return;
    shelfAutoCommittedRef.current = true;
    setSelectedWoodId(shelfTiles[0].id);
    userPickedAxesRef.current.wood = true;
    onWoodFinishChange?.("Wood");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOolMinibar, shelfTiles.length]);
  // A variant may call its metal axis "Hand-cast bronze" while the linked
  // swatch is "Bronze Patina – Textured". When both axes explicitly name
  // different materials, route unmatched swatches by their library category
  // rather than folding the metal into the glass diffuser's orphan group.
  const axisMaterial = (label: string | null | undefined) => {
    const value = (label || "").toLowerCase();
    if (/\bglass\b/.test(value)) return "Glass";
    if (/\bmetal\b|\bbronze\b/.test(value)) return "Metal";
    if (/\bwood\b/.test(value)) return "Wood";
    if (/\bstone\b|\bmarble\b/.test(value)) return "Stone";
    return null;
  };
  const baseMaterial = axisMaterial(axisBaseLabel || woodLabel);
  const topMaterial = axisMaterial(topLabel);
  const splitByAxisMaterial = !!topFilter && !!woodFilter && !!baseMaterial && !!topMaterial && baseMaterial !== topMaterial;
  // Base axis values that are all wood species (e.g. Oak / Teak) while the top
  // axis names no wood: every non-wood swatch belongs to the top axis, so
  // stone/ceramic finishes never fall into the wood (Frame) dropdown.
  const WOOD_SPECIES = /\b(oak|teak|walnut|ash|wood|beech|maple|cherry|elm|mahogany|ebony|birch|pine|cedar|iroko|sapele)\b/i;
  const baseAxisIsWood = !!woodFilter && !!topFilter
    && (baseAxisOptions || []).filter((o) => o && o.trim()).length > 0
    && (baseAxisOptions || []).filter((o) => o && o.trim()).every((o) => WOOD_SPECIES.test(o))
    && !(topAxisOptions || []).some((o) => WOOD_SPECIES.test(o || ""));
  const topTilesRaw = topFilter
    ? allNonFabricTiles.filter((f) =>
        (baseAxisIsWood && f.category !== "Wood")
        || (splitByAxisMaterial && f.category === topMaterial)
        || (topFilter(f.name) && (!splitByAxisMaterial || f.category !== baseMaterial))
        || isOolDrawerLeather(pickId, f.name))
    : [];
  const topTileIdsRaw = new Set(topTilesRaw.map((t) => t.id));
  // Shared-palette products (sharedBaseTopSwatches) keep the overlapping
  // swatches available to the base group too — the variant matrix, not the
  // grouping, decides which Base × Top pairings are valid.
  const remainingNonFabric = sharedBaseTopSwatches
    ? allNonFabricTiles
    : allNonFabricTiles.filter((f) => !topTileIdsRaw.has(f.id));
  // When the base accordion is suppressed (e.g. dual-axis with Size as the
  // Base axis), fold any swatch not matched by topFilter into the Top group
  // so no linked finish is silently dropped from the picker.
  const topTiles = hideBaseAccordion ? [...topTilesRaw, ...remainingNonFabric] : topTilesRaw;
  const topTileIds = new Set(topTiles.map((t) => t.id));
  const woodTiles = hideBaseAccordion
    ? []
    : woodFilter
    ? (() => {
        // Shared palettes: the base group may reuse swatches also shown in
        // the top group, but top-only finishes (e.g. stone tops) must not
        // leak into the base group as orphans.
        const pool = sharedBaseTopSwatches
          ? allNonFabricTiles
          : allNonFabricTiles.filter((f) => !topTileIds.has(f.id));
        const matched = pool.filter((f) => woodFilter(f.name));
        const matchedIds = new Set(matched.map((t) => t.id));
        const orphanPool = sharedBaseTopSwatches
          ? allNonFabricTiles.filter((f) => !topTileIds.has(f.id))
          : pool;
        const orphans = orphanPool.filter((f) => !matchedIds.has(f.id));
        return [...matched, ...orphans];
      })()
    : remainingNonFabric;
  const coverTiles = grouped["Cover"] || [];

  // Axis-driven grouping (see swatchMatchesAxisOption): when every linked
  // finish maps onto a Base or Top matrix value, render exactly one accordion
  // per axis. Per-metre priced upholstery keeps the dedicated fabric picker.
  const axisBaseOpts = (baseAxisOptions || []).filter((o) => o && o.trim());
  const axisTopOpts = (topAxisOptions || []).filter((o) => o && o.trim());
  const axisMatches = (f: Fabric, opts: string[]) => opts.filter((o) => swatchMatchesAxisOption(f, o));
  const allAxisCandidates = isRugProduct
    ? []
    : [...fabricTiles.filter((f) => f.id !== "__com__" && f.id !== "__col__"), ...allNonFabricTiles];
  const tierAxisMode = axisBaseOpts.length > 0 && axisTopOpts.length > 0
    && allAxisCandidates.some((f) => f.price_tier_label && axisBaseOpts.some((o) => foldAxisText(o) === foldAxisText(f.price_tier_label ?? "")))
    && allAxisCandidates.some((f) => f.price_tier_label && axisTopOpts.some((o) => foldAxisText(o) === foldAxisText(f.price_tier_label ?? "")));
  const axisCandidates = tierAxisMode
    ? allAxisCandidates.filter((f) => axisMatches(f, axisBaseOpts).length > 0 || axisMatches(f, axisTopOpts).length > 0)
    : allAxisCandidates;
  const axisBaseTiles = axisCandidates.filter((f) => axisMatches(f, axisBaseOpts).length > 0);
  const axisTopTiles = axisCandidates.filter((f) => axisMatches(f, axisTopOpts).length > 0);
  const axisModeActive = !isOolMinibar && !isRugProduct && !hideBaseAccordion
    && axisBaseTiles.length > 0 && axisTopTiles.length > 0
    && axisCandidates.every((f) => axisMatches(f, axisBaseOpts).length > 0 || axisMatches(f, axisTopOpts).length > 0)
    && axisCandidates.filter(isFabricCategory).every((f) => !f.price_per_lm_cents && (
      !f.price_tier_label
      || [...axisBaseOpts, ...axisTopOpts].some((o) => foldAxisText(o) === foldAxisText(f.price_tier_label as string))
    ));
  const axisValueFor = (f: Fabric, axis: "base" | "top") => {
    const matches = axisMatches(f, axis === "base" ? axisBaseOpts : axisTopOpts);
    const disabled = (axis === "base" ? disabledBaseOptions : disabledTopOptions) || [];
    return matches.find((m) => !disabled.includes(m)) ?? matches[0] ?? f.name;
  };
  const axisTileDisabled = (f: Fabric, axis: "base" | "top") => {
    const disabled = (axis === "base" ? disabledBaseOptions : disabledTopOptions) || [];
    if (disabled.length === 0) return false;
    const matches = axisMatches(f, axis === "base" ? axisBaseOpts : axisTopOpts);
    return matches.length > 0 && matches.every((m) => disabled.includes(m));
  };

  const visibleFabricTiles = axisModeActive ? [] : fabricTiles;
  // Single-axis products whose finishes span exactly two material groups
  // (e.g. Wood + Lacquer on a combined "A & B" variant) get one dropdown per
  // group, labelled like the Pictured Finishes strip, instead of one lumped list.
  const categoryGroups = (() => {
    // Axis filters that match no swatch (e.g. "Base in Teak & Top in Marble 1"
    // vs library names) don't group anything, so fall back to material groups.
    if (isOolMinibar || isRugProduct || axisModeActive || hideBaseAccordion) return null;
    // An admin-set picker label ("Select Your Finish") means one dropdown.
    if (woodLabel && woodLabel.trim()) return null;
    if (woodFilter && woodTiles.some((f) => woodFilter(f.name))) return null;
    if (topTiles.length > 0 || woodTiles.length < 2) return null;
    const keyOf = (f: Fabric) => (f.raw_category || f.category || "").trim();
    const order: string[] = [];
    woodTiles.forEach((f) => { const k = keyOf(f); if (k && !order.includes(k)) order.push(k); });
    if (order.length < 2 || woodTiles.some((f) => !keyOf(f) || /^other$/i.test(keyOf(f)))) return null;
    // One sample per material (e.g. Jules Lamp: one bronze + one alabaster on a
    // single variant line) is a fixed composition, not a choice — one dropdown.
    if (order.every((k) => woodTiles.filter((f) => keyOf(f) === k).length === 1)) return null;
    return order.map((k) => ({
      key: k,
      label: `Select Your ${k} Finish`,
      tiles: woodTiles.filter((f) => keyOf(f) === k),
    }));
  })();
  // OOL 77 Mini bar shows exactly two finish dropdowns (Frame + Drawer). Its
  // Shelf axis has a single value ("Wood") so it is auto-committed below
  // instead of rendering as a third accordion.
  const visibleWoodTiles   = isOolMinibar ? [] : axisModeActive ? axisBaseTiles : categoryGroups ? categoryGroups[0].tiles : woodTiles;
  const visibleTopTiles    = isOolMinibar ? drawerTiles : axisModeActive ? axisTopTiles : categoryGroups ? (categoryGroups[1]?.tiles ?? []) : topTiles;
  const extraCategoryGroups = categoryGroups ? categoryGroups.slice(2) : axisModeActive && tierAxisMode
    ? [...new Set(allNonFabricTiles.filter((f) => !axisCandidates.includes(f)).map((f) => f.price_tier_label || f.category || "Finish"))].map((key) => ({
        key, label: `Select Your ${key.includes("Finish") ? key : `${key} Finish`}`,
        tiles: allNonFabricTiles.filter((f) => !axisCandidates.includes(f) && (f.price_tier_label || f.category || "Finish") === key),
      }))
    : [];
  const visibleCoverTiles  = coverTiles;

  // Display-only highlight for wood/stone/top/cover swatches: frame the swatch
  // whose mapped image_indices include the image currently shown in the hero
  // gallery, so the closed accordion header reads the same finish as the
  // "Shown in" caption on landing. No pricing/selection callbacks fire here.
  useEffect(() => {
    noteGalleryIndex(currentGalleryIndex);
    if (isRugProduct && !photoLedFinishes) return;
    if (currentGalleryIndex === undefined || currentGalleryIndex === null) return;
    // Mini bar: the dropdowns always mirror the photo on screen, from first load.
    if (!galleryInteractedRef.current && !photoLedFinishes && !isOolMinibar) return;
    const oneBased = currentGalleryIndex + 1;
    const shared = isSharedSlide(oneBased);
    if (shared && !isOolMinibar && !photoLedFinishes) return;
    const hit = (list: Fabric[]) => {
      const matches = list.filter((f) => Array.isArray(f.image_indices) && f.image_indices.includes(oneBased));
      // On a shared all-photo slide a finish may still drive its dropdown
      // header when it is the ONLY mapped finish in that dropdown (e.g. Yoma's
      // one wood, one stone, one metal). Ambiguous groups stay unselected.
      if (shared) return matches.length === 1 ? matches[0] : null;
      return matches[0] || null;
    };

    const picked = userPickedAxesRef.current;
    // Mini bar: the Frame dropdown follows the photographed frame finish too.
    if (isOolMinibar) {
      const frameHit = hit(frameTiles);
      if (!picked.frame && selectedFrameId !== frameHit?.id && (frameHit || photoLedFinishes)) setSelectedFrameId(frameHit?.id ?? null);
    }
    const woodHit = hit(visibleWoodTiles);
    if (!picked.wood && selectedWoodId !== woodHit?.id && (woodHit || photoLedFinishes)) setSelectedWoodId(woodHit?.id ?? null);
    const topHit = hit(visibleTopTiles);
    if (!picked.top && selectedTopId !== topHit?.id && (topHit || photoLedFinishes)) setSelectedTopId(topHit?.id ?? null);
    const coverHit = hit(visibleCoverTiles);
    if (!picked.cover && selectedCoverId !== coverHit?.id && (coverHit || photoLedFinishes)) setSelectedCoverId(coverHit?.id ?? null);
    // Third-or-later material dropdowns (e.g. Lacquer after Wood + Stone)
    // follow the photo on screen exactly like the first two.
    if (extraCategoryGroups.length > 0) {
      setExtraSplitIds((prev) => {
        let changed = false;
        const next = { ...prev };
        extraCategoryGroups.forEach((g) => {
          if (picked[`split:${g.key}`]) return;
          const h = hit(g.tiles);
          if (!h && !photoLedFinishes) return;
          const id = h?.id ?? null;
          if ((prev[g.key] ?? null) !== id) { next[g.key] = id; changed = true; }
        });
        return changed ? next : prev;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentGalleryIndex, fabrics, isOolMinibar, photoLedFinishes, frameTiles.length, drawerTiles.length, extraCategoryGroups.length]);




  const renderAccordion = (args: {
    isOpen: boolean;
    onToggle: () => void;
    label: string;
    selectedName: string | null;
    tiles: Fabric[];
    emptyNote?: string;
    glyph: string;
    tileKind?: "fabric" | "fabricSecondary" | "cover" | "base" | "top" | "rug" | "frame";
    splitExtraKey?: string;
  }) => {
    const axis = args.splitExtraKey !== undefined ? `split:${args.splitExtraKey}` : args.tileKind === "fabric" ? "fabric" : args.tileKind === "cover" ? "cover" : args.tileKind === "frame" ? "frame" : args.tileKind === "top" ? "top" : "wood";
    const pictured = picturedMatches(args.tiles, axis);
    const headerNames = pictured.length > 1 ? pictured.map((f) => f.name).join(" · ") : args.selectedName;
    return (
    <div className="border-t border-border/60">
      {isMobile ? (
        /* Mobile/PWA: no dropdown — the swatch rail IS the picker. A compact
           caption keeps context without a second, redundant menu. */
        <div className="flex items-baseline justify-between gap-4 pt-3">
          <span className="font-body text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            {translatePublicControlText(language, args.label.replace(/^select (your|the)\s+/i, ""))}
          </span>
          {headerNames && (
            <span className="font-body text-[12px] text-foreground/85 truncate max-w-[55%] text-right">
              {headerNames}
            </span>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={args.onToggle}
          aria-expanded={args.isOpen}
          className="w-full py-4 flex items-center text-left border-b border-border/60"
        >
          <span className="font-body text-sm tracking-wide text-muted-foreground flex-1">
            {translatePublicControlText(language, args.label)}
          </span>
          {headerNames && (() => {
            const chip = pictured.length > 1 ? null : args.tiles.find((t) => t.name === headerNames)?.image_url;
            return (
              <span className="flex items-center gap-2 min-w-0 max-w-[55%] mr-3">
                {chip && (
                  <span
                    className="block w-3.5 h-3.5 shrink-0 rounded-full bg-cover bg-center ring-1 ring-border/60"
                    style={{ backgroundImage: `url(${chip})` }}
                    aria-hidden="true"
                  />
                )}
                <span className="font-body text-sm text-foreground/85 truncate text-right">{headerNames}</span>
              </span>
            );
          })()}
          <ChevronRight
            className={cn(
              "w-4 h-4 text-muted-foreground transition-transform shrink-0",
              args.isOpen && "rotate-90"
            )}
            aria-hidden="true"
          />
        </button>
      )}
      {isMobile && args.tiles.length > 0 && (
        <div className="flex gap-3 overflow-x-auto -mx-1 px-1 pt-2 pb-3 border-b border-border/60 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {args.tiles.map((f) => renderTile(f, args.tileKind, undefined, "square", args.splitExtraKey))}
        </div>

      )}
      {!isMobile && args.isOpen && (

        <div className="pb-5 pt-4">
          {args.tiles.length > 0 ? (
            /* Mobile: a horizontal, snap-scrolling swatch tray — thumb-swiping
               through materials, no vertical scroll wall. Desktop keeps the grid. */
            <div
              className={cn(
                "flex gap-2 overflow-x-auto snap-x snap-mandatory scroll-px-1 -mx-1 px-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                "[&>*]:shrink-0 [&>*]:w-[21%] [&>*]:snap-start",
                "sm:grid sm:grid-cols-3 md:grid-cols-5 sm:gap-3 md:gap-4 sm:overflow-visible sm:mx-0 sm:px-0 sm:[&>*]:w-auto"
              )}
            >
              {args.tiles.map((f) => renderTile(f, args.tileKind, undefined, undefined, args.splitExtraKey))}
            </div>
          ) : (

            args.emptyNote && (
              <p className="font-body text-[12px] italic text-muted-foreground">
                {args.emptyNote}
              </p>
            )
          )}
        </div>
      )}
    </div>
  );
  };

  const rugComponentGroups = (() => {
    const groups = new Map<string, Fabric[]>();
    for (const tile of visibleFabricTiles) {
      const component = getRugComponent(tile.name);
      groups.set(component, [...(groups.get(component) || []), tile]);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => {
      const order = ["wool", "silk"];
      const ai = order.indexOf(a.toLowerCase());
      const bi = order.indexOf(b.toLowerCase());
      if (ai !== -1 || bi !== -1) return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      return a.localeCompare(b, undefined, { sensitivity: "base" });
    });
  })();

  const selectedRugSummary = rugComponentGroups
    .map(([component]) => {
      const item = fabrics.find((f) => f.id === selectedRugComponentIds[component]);
      return item ? `${component}: ${item.name.replace(/^\s*[^—–-]+?\s*[—–-]\s*/, "")}` : null;
    })
    .filter(Boolean)
    .join(" / ");

  const baseAxisLabel = (() => {
    if (axisModeActive && tierAxisMode && axisBaseOpts.length === 1) return `Select Your ${axisBaseOpts[0]}`;
    if (categoryGroups) return categoryGroups[0].label;
    if ((axisModeActive || baseAxisIsWood) && axisBaseLabel && axisBaseLabel.trim()) return axisBaseLabel.trim();
    if (woodLabel && woodLabel.trim()) return woodLabel.trim();
    const isTable = !!productTitle && /\btable\b/i.test(productTitle);
    const cats = visibleWoodTiles.map((t) => (t.category || "").trim().toLowerCase());
    const allStone = cats.length > 0 && cats.every((c) => c === "stone");
    const noSeparateTop = visibleTopTiles.length === 0;
    if (isTable && allStone && noSeparateTop) return "Select Your Marble Finish (Top & Base)";
    if (isTable) return "Select Your Table Finish";
    return "Select Your Finish";
  })();
  const topAxisLabel = (() => {
    if (axisModeActive && tierAxisMode && axisTopOpts.length === 1) return `Select Your ${axisTopOpts[0]}`;
    if (categoryGroups) return categoryGroups[1]?.label ?? "Select Your Top Finish";
    if (topLabel && topLabel.trim()) return topLabel.trim();
    const title = (productTitle || "").toLowerCase();
    const m = title.match(/\b(console|dining|coffee|cocktail|side|writing|desk|bedside|conference)\s+table\b/);
    if (m) {
      const kind = m[1][0].toUpperCase() + m[1].slice(1);
      return `Select Your ${kind} Top Finish`;
    }
    if (/\btable\b/.test(title)) return "Select Your Table Top Finish";
    return "Select Your Top Finish";
  })();
  const quoteFinishes: FelixQuoteFinish[] = [];
  const addQuoteFinish = (label: string, item: { name: string; image_url?: string | null } | null | undefined) => {
    if (item) quoteFinishes.push({ label: felixFinishLabel(label, "Finish"), name: item.name, imageUrl: item.image_url });
  };
  if (isOolMinibar) addQuoteFinish("Select Your Frame Finish", selectedFrameItem);
  if (isRugProduct) {
    for (const [component] of rugComponentGroups) addQuoteFinish(component, fabrics.find(f => f.id === selectedRugComponentIds[component]));
  } else if (!axisModeActive && (showUpholsterySection || fabrics.some(isFabricCategory))) {
    addQuoteFinish(upholsteryLabel?.trim() || "Select Your Fabric / Leather", selectedFabricItem);
  }
  if (!axisModeActive && showUpholsterySection && secondaryUpholsteryLabel?.trim()) {
    addQuoteFinish(secondaryUpholsteryLabel, selectedSecondaryFabricId === "__com__" ? { name: "COM — Customer's Own Material" } : selectedSecondaryFabricId === "__col__" ? { name: "COL — Customer's Own Leather" } : fabrics.find(f => f.id === selectedSecondaryFabricId));
  }
  if (isOolMinibar) addQuoteFinish("Shelf Finish", selectedWoodItem);
  if (showWoodSection || ((!isOolMinibar && (isMobile || isPwa)) && (visibleWoodTiles.length > 0 || visibleTopTiles.length > 0))) {
    if (visibleWoodTiles.length) addQuoteFinish(baseAxisLabel, selectedWoodItem);
    if (visibleTopTiles.length) addQuoteFinish(topAxisLabel, selectedTopItem);
    for (const group of extraCategoryGroups) addQuoteFinish(group.label, fabrics.find(f => f.id === extraSplitIds[group.key]));
  }
  if (visibleCoverTiles.length) addQuoteFinish("Select the Finish of the Cover", selectedCoverItem);
  const quoteFinishKey = JSON.stringify(quoteFinishes);
  const quoteFinishCallback = useRef(onQuoteFinishesChange);
  quoteFinishCallback.current = onQuoteFinishesChange;
  useEffect(() => {
    quoteFinishCallback.current?.(JSON.parse(quoteFinishKey) as FelixQuoteFinish[]);
  }, [quoteFinishKey, pickId]);
  const showMobileBaseTopGrid = !isOolMinibar && (isMobile || isPwa) && (visibleWoodTiles.length > 0 || visibleTopTiles.length > 0);

  const renderInlineAxisCarousel = (
    options: Fabric[],
    selectedId: string | null,
    setSelected: (id: string) => void,
    axis: "Base" | "Top",
    label: string,
    isOpen: boolean,
    onToggle: () => void
  ) => {
    const selectedItem = options.find((o) => o.id === selectedId);
    const handleSelect = (option: Fabric) => {
      setSelected(option.id);
      if (axis === "Top") {
        onTopFinishChange?.(axisModeActive ? axisValueFor(option, "top") : isOolDrawerLeather(pickId, option.name) ? "Suède leather" : isOolMinibar && option.category === "Wood" ? "Wood" : option.name);
        onTopFinishSwatchChange?.({ name: option.name, image_url: option.image_url ?? null });
      } else {
        onWoodFinishChange?.(axisModeActive ? axisValueFor(option, "base") : isOolMinibar && option.category === "Wood" ? "Wood" : option.name);
        onWoodFinishPricingChange?.({
          id: option.id,
          name: option.name,
          price_cents: (option.frame_price_cents && option.frame_price_cents > 0) ? option.frame_price_cents : 0,
          currency: option.frame_price_currency || "EUR",
          image_url: option.image_url ?? null,
        });
      }
      const indices = Array.isArray(option.image_indices) && option.image_indices.length > 0 ? option.image_indices : null;
      lockedPreviewRef.current = { indices, name: option.name };
      hoverActiveRef.current = false;
      if (indices) {
        setTimeout(() => onSwatchImagesChange?.(indices, { committed: true, swatchName: option.name, jumpOnly: isRugProduct }), 0);
      } else {
        onSwatchImagesChange?.(null, { committed: true, swatchName: option.name });
      }
    };
    return (
      <div className="border-b border-border/60">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isOpen}
          className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left"
        >
          <span className="text-xs font-semibold tracking-wider text-neutral-500 uppercase">
            {translatePublicControlText(language, label)}
          </span>
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs text-neutral-400 font-medium truncate max-w-[180px]">
              {selectedItem?.name ?? ""}
            </span>
             <ChevronRight
               className={cn(
                 "w-4 h-4 text-neutral-400 transition-transform duration-300 shrink-0",
                 isOpen && "rotate-90"
               )}
               aria-hidden="true"
             />
          </div>
        </button>
        <div
          className={cn(
            "grid transition-[grid-template-rows] duration-300 ease-out",
            isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
          )}
        >
          <div className="overflow-hidden">
            <div className="flex flex-nowrap overflow-x-auto gap-3 px-4 pb-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden snap-x snap-mandatory">
              {options.map((option) => {
                const isSelected = selectedId === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => handleSelect(option)}
                    aria-label={`Select ${option.name}`}
                    aria-pressed={isSelected}
                    title={option.supplier ? `${option.supplier} — ${option.name}` : option.name}
                    className={cn(
                      "w-12 h-12 flex-shrink-0 snap-start transition-all overflow-hidden",
                      isSelected ? "ring-1 ring-inset ring-foreground" : "ring-1 ring-inset ring-border/60"
                    )}
                  >
                    <div
                      className="w-full h-full bg-cover bg-center bg-muted/40"
                      style={{ backgroundImage: `url(${option.image_url || ""})` }}
                    />
                  </button>

                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <TooltipProvider>
      <div className={className} onMouseLeave={restoreLockedPreview}>
      {isOolMinibar && frameTiles.length > 0 && renderAccordion({
        isOpen: openFrame,
        onToggle: () => setOpenFrame((v) => !v),
        label: "Select Your Frame Finish",
        selectedName: frameTiles.find((f) => f.id === selectedFrameId)?.name ?? null,
        tiles: frameTiles,
        glyph: "finish",
        tileKind: "frame",
      })}
      {showMobileBaseTopGrid && (
        <div className="border-t border-border/60">
          {visibleWoodTiles.length > 0 && renderInlineAxisCarousel(visibleWoodTiles, selectedWoodId, setSelectedWoodId, "Base", baseAxisLabel, mobileBaseOpen, () => setMobileBaseOpen((v) => !v))}
          {visibleTopTiles.length > 0 && renderInlineAxisCarousel(visibleTopTiles, selectedTopId, setSelectedTopId, "Top", topAxisLabel, mobileTopOpen, () => setMobileTopOpen((v) => !v))}
          {extraCategoryGroups.map((g) => (
            <div key={`split-extra-mobile-${g.key}`}>
              {renderInlineAxisCarousel(
                g.tiles,
                extraSplitIds[g.key] ?? null,
                (id: string) => setExtraSplitIds((prev) => ({ ...prev, [g.key]: id })),
                "Top",
                g.label,
                !!openExtraSplits[g.key],
                () => setOpenExtraSplits((prev) => ({ ...prev, [g.key]: !prev[g.key] }))
              )}
            </div>
          ))}
        </div>
      )}
      {isRugProduct && visibleFabricTiles.length > 0 ? (
        <div className="border-t border-border/60">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="w-full py-4 flex items-center text-left border-b border-border/60"
          >
            <span className="font-body text-sm tracking-wide text-muted-foreground flex-1">
              <FrenchText text={"\n              Select Your Rug Finish\n            "} /></span>
            {selectedRugSummary && (
              <span className="font-body text-sm text-foreground/85 truncate max-w-[55%] text-right mr-3">
                {selectedRugSummary}
              </span>
            )}
            <ChevronRight
              className={cn("w-4 h-4 text-muted-foreground transition-transform shrink-0", open && "rotate-90")}
              aria-hidden="true"
            />
          </button>
          {open && (
            <div className="pb-5 pt-4 space-y-5">
              {rugComponentGroups.map(([component, tiles]) => (
                <div key={component} className="space-y-3">
                  <p className="font-body text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                    {component}
                  </p>
                  <div
                    className={cn(
                      "flex gap-2 overflow-x-auto snap-x snap-mandatory scroll-px-1 -mx-1 px-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                      "[&>*]:shrink-0 [&>*]:w-[21%] [&>*]:snap-start",
                      "sm:grid sm:grid-cols-3 md:grid-cols-5 sm:gap-3 md:gap-4 sm:overflow-visible sm:mx-0 sm:px-0 sm:[&>*]:w-auto"
                    )}
                  >
                    {tiles.map((f) => renderTile(f, "rug", component))}
                  </div>

                </div>
              ))}
            </div>
          )}
        </div>
      ) : !axisModeActive && (
        fabrics.some(isFabricCategory)
        // Seating made only of stone/wood/metal (e.g. Kisseh Stool) has no upholstery to pick.
        || (showUpholsterySection && (fabrics.length === 0 || !!upholsteryLabel?.trim()))
      ) && renderAccordion({
        isOpen: open,
        onToggle: () => setOpen((v) => !v),
        label: isRugProduct
          ? "Select Your Rug Finish"
          : (upholsteryLabel && upholsteryLabel.trim()
              ? upholsteryLabel.trim()
              : "Select Your Fabric / Leather"),
        selectedName: selectedFabricItem?.name ?? null,
        tiles: visibleFabricTiles,
        glyph: "fabric",
        emptyNote:
          "Full fabric library coming soon. In the meantime, your atelier can be upholstered in COM (Customer's Own Fabric) — please request samples or pricing through your Maison Affluency concierge.",
      })}
      {!axisModeActive && showUpholsterySection && secondaryUpholsteryLabel?.trim() && renderAccordion({
        isOpen: openTop,
        onToggle: () => setOpenTop((v) => !v),
        label: secondaryUpholsteryLabel.trim(),
        selectedName: selectedSecondaryFabricId === "__com__"
          ? "COM — Customer's Own Material"
          : selectedSecondaryFabricId === "__col__"
          ? "COL — Customer's Own Leather"
          : fabrics.find((f) => f.id === selectedSecondaryFabricId)?.name ?? null,
        tiles: visibleFabricTiles,
        glyph: "fabric",
        tileKind: "fabricSecondary",
        emptyNote:
          "Full fabric library coming soon. Please request samples through your Maison Affluency concierge.",
      })}
      {showWoodSection && visibleWoodTiles.length > 0 && !showMobileBaseTopGrid &&
        renderAccordion({
          isOpen: openWood,
          onToggle: () => setOpenWood((v) => !v),
          label: baseAxisLabel,
          selectedName: selectedWoodItem?.name ?? null,
          tiles: visibleWoodTiles,
          glyph: pickFinishGlyph(visibleWoodTiles, woodLabel),
          tileKind: "base",
        })}
      {showWoodSection && visibleTopTiles.length > 0 && !showMobileBaseTopGrid &&
        renderAccordion({
          isOpen: openTop,
          onToggle: () => setOpenTop((v) => !v),
          label: topAxisLabel,
          selectedName: selectedTopItem?.name ?? null,
          tiles: visibleTopTiles,
          glyph: pickFinishGlyph(visibleTopTiles, topLabel),
          tileKind: "top",
        })}
      {showWoodSection && extraCategoryGroups.map((g) => (
        <div key={`split-extra-${g.key}`}>
          {renderAccordion({
            isOpen: !!openExtraSplits[g.key],
            onToggle: () => setOpenExtraSplits((prev) => ({ ...prev, [g.key]: !prev[g.key] })),
            label: g.label,
            selectedName: (extraSplitIds[g.key]
              ? fabrics.find((f) => f.id === extraSplitIds[g.key])?.name
              : null) ?? null,
            tiles: g.tiles,
            glyph: pickFinishGlyph(g.tiles, null),
            tileKind: "top",
            splitExtraKey: g.key,
          })}
        </div>
      ))}
      {visibleCoverTiles.length > 0 &&
        renderAccordion({
          isOpen: openCover,
          onToggle: () => setOpenCover((v) => !v),
          label: "Select the Finish of the Cover",
          selectedName: selectedCoverItem?.name ?? null,
          tiles: visibleCoverTiles,
          glyph: "fabric",
        })}


      {zoomed && createPortal(
        <div
          onClick={() => setZoomed(null)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[10000] bg-background/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative bg-background rounded-luxury-sharp shadow-xl w-full max-w-[560px] max-h-[92vh] flex flex-col"
          >
            {/* Header with title + confirm */}
            <div className="flex items-start justify-between gap-3 p-5 sm:p-6 border-b border-border/60">
              <div className="min-w-0">
                {productTitle && (
                  <p className="font-display text-base sm:text-lg text-foreground leading-tight truncate">
                    {productTitle}
                  </p>
                )}
                <p className="font-body text-xs text-muted-foreground mt-0.5 truncate">
                  {zoomed.supplier ? `${zoomed.supplier} — ` : ""}
                  {zoomed.name}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const isFabric = isFabricCategory(zoomed);
                    const indices = Array.isArray(zoomed.image_indices) && zoomed.image_indices.length > 0 ? zoomed.image_indices : null;
                    if (indices) {
                      setTimeout(() => onSwatchImagesChange?.(indices, { committed: true, swatchName: zoomed.name }), 0);
                    } else {
                      onSwatchImagesChange?.(null, { committed: true, swatchName: zoomed.name });
                    }
                    if (isFabric) {
                      setSelectedFabricId(zoomed.id);
                      onUpholsteryTierChange?.(zoomed.price_tier_label ?? null);
                      const isCom = zoomed.id === "__com__";
                      const isCol = zoomed.id === "__col__";
                      if (isCom || isCol) {
                        onFabricChange?.(null);
                      } else {
                        onFabricChange?.({
                          id: zoomed.id,
                          name: zoomed.name,
                          tier: zoomed.tier ?? null,
                          price_per_lm_cents: zoomed.price_per_lm_cents ?? null,
                          currency: zoomed.currency || "EUR",
                          image_url: zoomed.image_url ?? null,
                        });
                      }
                    } else if (isCoverCategory(zoomed)) {
                      setSelectedCoverId(zoomed.id);
                    } else {
                      setSelectedWoodId(zoomed.id);

                      onWoodFinishChange?.(zoomed.name);
                      onWoodFinishPricingChange?.({
                        id: zoomed.id,
                        name: zoomed.name,
                        price_cents: (zoomed.frame_price_cents && zoomed.frame_price_cents > 0) ? zoomed.frame_price_cents : 0,
                        currency: zoomed.frame_price_currency || "EUR",
                        image_url: zoomed.image_url ?? null,
                      });

                    }
                    setZoomed(null);
                  }}
                  className="px-4 py-2 bg-foreground text-background font-body text-[11px] tracking-[0.18em] uppercase hover:bg-foreground/90 transition"
                >
                  {t("Confirm choice")}
                </button>
                <button
                  type="button"
                  onClick={() => setZoomed(null)}
                  aria-label={t("Close")}
                  className="w-9 h-9 rounded-full bg-background ring-1 ring-border flex items-center justify-center text-foreground/80 hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto">
              {zoomed.image_url ? (
                <img
                  src={zoomed.image_url}
                  alt={zoomed.name}
                  className="w-full h-auto rounded-luxury-sharp aspect-square object-cover"
                />
              ) : (
                <div className="w-full aspect-square rounded-luxury-sharp bg-muted/40 flex items-center justify-center font-display text-4xl tracking-widest text-foreground/80">
                  {zoomed.id === "__com__" ? "COM" : "—"}
                </div>
              )}

              {(() => {
                const zoomedIsFabric = isFabricCategory(zoomed);
                const zoomedIsCover = isCoverCategory(zoomed);
                const thumbs = zoomedIsFabric ? fabricTiles : zoomedIsCover ? coverTiles : woodTiles;
                const stripLabel = zoomedIsFabric
                  ? "Select fabric & leather"
                  : zoomedIsCover
                  ? "Select the finish of the cover"
                  : "Select the wood finish of the frame";
                return (
                  <div className="mt-5 pt-5 border-t border-border/60">
                    <p className="font-body text-[11px] tracking-[0.18em] uppercase text-muted-foreground mb-3">
                      {translatePublicControlText(language, stripLabel)}
                    </p>

                    <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
                      {thumbs.map((f) => {
                        const isActive = zoomed.id === f.id;
                        const isCom = f.id === "__com__";
                        const isCol = f.id === "__col__";
                        return (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setZoomed(f)}
                            className={cn(
                              "shrink-0 w-16 h-16 rounded-luxury-micro overflow-hidden bg-muted/30 ring-1 transition",
                              isActive
                                ? "ring-2 ring-foreground"
                                : "ring-border/60 hover:ring-foreground/40"
                            )}
                            aria-label={`View ${f.name}`}
                            title={f.name}
                          >
                            {f.image_url ? (
                              <img
                                src={f.image_url}
                                alt={f.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center font-display text-[11px] tracking-widest text-foreground/80">
                                {isCom ? "COM" : isCol ? "COL" : "—"}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
    </TooltipProvider>
  );
}
