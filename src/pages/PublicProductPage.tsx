import { useCatalogueInitialGallery } from "@/components/seo/CatalogueInitialContent";
import SEOHead from "@/components/seo/SEOHead";
import CatalogueReadFailure from "@/components/seo/CatalogueReadFailure";
import { useDesignerContentTranslation } from "@/hooks/useDesignerContentTranslation";
import { fixedMaterialRows } from "@/lib/fixedMaterialRows";
import { useProductDesignNotes } from "@/hooks/useProductDesignNotes";
import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { CldPicture } from "@/components/ui/CldPicture";
import { Button } from "@/components/ui/button";
import { useParams, useNavigate, Link, useLocation, Navigate } from "@/lib/router-compat";
import { absoluteUrl } from "@/config/site";
import { productSeoText } from "@/lib/seoText";
import { Helmet } from "react-helmet-async";
import { productChineseSeo, productIndonesianSeo } from "@/lib/publicSeoLanguage";
import { englishPublicPath, localizedPublicHref, prefixedLanguageOf } from "@/lib/publicLocalizedRoutes";
import { Heart, Pin, FileText, Layers, ChevronLeft, ChevronRight, ChevronDown, ArrowLeft, Truck, Loader2, Award, Compass } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { isPwaStandaloneDisplay } from "@/lib/pwaMode";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import ShareMenu from "@/components/ShareMenu";
import CornerTooltip from "@/components/product/CornerTooltip";
import { buildPieceOgUrl } from "@/lib/whatsapp-share";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { formatProductSubtitleLine, isFinishSubtitle } from "@/lib/subtitleDisplay";
import ProductImageGallery from "@/components/product/ProductImageGallery";
import PicturedFinishesStrip from "@/components/product/PicturedFinishesStrip";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { queryKeys } from "@/lib/queryKeys";
import { fetchPublicProductPage, prefetchPublicProductPage, PUBLIC_PRODUCT_PAGE_STALE_TIME } from "@/lib/publicProductPageQuery";
import ProductPrefetchOnVisible from "@/components/ProductPrefetchOnVisible";
import { useTradeProductBySlug } from "@/pages/TradeProductPage";
import { productDisplayPolicy } from "@/lib/productDisplayMode";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import GalleryDetailsFloatingNav from "@/components/GalleryDetailsFloatingNav";
import FinishesPdfButton from "@/components/product/FinishesPdfButton";
import SpecSheetButton, { type PdfEntry } from "@/components/trade/SpecSheetButton";
import { useCompare, type CompareItem } from "@/contexts/CompareContext";
import { useAuthGate } from "@/hooks/useAuthGate";
import AuthGateDialog from "@/components/AuthGateDialog";
import { cn } from "@/lib/utils";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import ProductDetailSkeleton from "@/components/product/ProductDetailSkeleton";
import { normalizeCategoryContext } from "@/lib/categoryNormalization";
import { formatDesignerDisplayName } from "@/lib/designerDisplayName";
import { productEditionBadge, isEcartReedition } from "@/lib/editionLabel";
import { productAttribution } from "@/lib/productAttribution";
import { renderParagraph } from "@/components/EditorialBiography";
import { formatDimensionsMultiline, formatImperialDimensions, withImperialPerLine, withImperialStacked } from "@/lib/formatDimensions";
import ExpandableSpec from "@/components/ExpandableSpec";
import LegendDisclosure from "@/components/LegendDisclosure";
import Breadcrumbs, { type Crumb } from "@/components/Breadcrumbs";
import { categoryUrl } from "@/lib/categorySlugs";
import { buildProductBreadcrumbs } from "@/lib/productBreadcrumbs";
import { getBasePlaceholder, getTopPlaceholder, getMaterialPlaceholder, formatVariantAxisLabel, isDimensionAxisLabel, isUpholsteryAxisLabel, resolveFinishSectionLabels } from "@/lib/variantPlaceholders";
import { computeVariantAxes, parseMaterialsFallback } from "@/lib/parseSizeVariants";
import { isRugCategory, parseRugDims, looksLikeDimension } from "@/lib/rugPricing";
import FinishSelector, { OOL_MINIBAR_PICK_ID } from "@/components/FinishSelector";
import { composeOrderFinishLabel } from "@/lib/orderFinishLabel";
import ShippingDetailsAccordion from "@/components/product/ShippingDetailsAccordion";
import OriginStoryDrawer from "@/components/product/OriginStoryDrawer";



import { isProductUpholstered } from "@/lib/upholstery";
import RugSizeColourPicker, { type RugSelection } from "@/components/rug/RugSizeColourPicker";
import { buildProductFinishMap, resolveFinishImageIndex, resolveVariantImageIndex, findVariantForImageIndex, variantImageKey } from "@/lib/variantImageMap";
import { resolveAutoDefaultPair } from "@/lib/variantAutoDefault";
import { sanitizeStoredSelection, type StoredVariantSelection } from "@/lib/variantSelectionRestore";
import { resolveDefaultVariant } from "@/lib/variantDefault";
import { formatHandcrafted } from "@/lib/formatHandcrafted";
import { rememberProductBackRef } from "@/lib/designerBackRef";
import { toOgImage } from "@/lib/ogImage";
import { pieceGalleryImageAlt, pieceImageAlt } from "@/lib/imageAlt";
import SpecGlyph from "@/components/product/SpecGlyph";
import AlsoContainsFinishes from "@/components/product/AlsoContainsFinishes";
import FavoriteFolderPicker from "@/components/FavoriteFolderPicker";
import { sanitizeBiographyCitations } from "@/lib/sanitizeBiographyCitations";
import {
  isFinishAxisLabel,
  everyOptionCoveredBySwatches,
  someOptionCoveredBySwatches,
  shouldSuppressSingleAsFinish,
  isStoneFinishPalette,
  makeSwatchAxisFilter,
} from "@/lib/finishDuplication";
import { useAuth } from "@/hooks/useAuth";
import { useIndonesianMaterials } from "@/hooks/useIndonesianMaterials";
import { useLocalizedProductContent } from "@/hooks/useFrenchProductDescription";
import { normalizeFinishOption } from "@/lib/finishNormalization";
import StudioSaveButton from "@/components/product/StudioSaveButton";
import RetailPrice from "@/components/product/RetailPrice";
import {
  PublicSpecTable,
  TradeExclusiveCard,
  parseDimensions,
  quantitativeValue,
} from "@/components/product/PublicSpecTable";
import TradeWorkspace from "@/components/product/TradeWorkspace";
import ProductCommerceCta from "@/components/product/ProductCommerceCta";
import ProductMotionSelector from "@/components/product/ProductMotionSelector";
import {
  motionValueFromVariantLabel,
  resolveProductMotionOptions,
  variantLabelForMotion,
  type ProductMotionValue,
} from "@/lib/productMotionOptions";
import CurrencyToggle, { formatPriceConverted, useFxRates } from "@/components/trade/CurrencyToggle";
import { useTradeDisplayCurrency } from "@/hooks/useTradeDisplayCurrency";
import { buildProductCuratorNotes } from "@/lib/productCuratorNotes";


import StickyPurchaseBar from "@/components/product/StickyPurchaseBar";
import { setStickyProductBarActive } from "@/lib/stickyProductBar";

import TradePendingReviewCard from "@/components/product/TradePendingReviewCard";


import { addToCart, setQuantity as setCartQuantity } from "@/lib/cart";
import { usePublicRrp, usePublicRrpMap, usePublicRrpDisplay, formatPublicRrp, formatPublicRrpForDestination, formatPublicRrpCents } from "@/hooks/usePublicRrp";
import { useTradeDiscount } from "@/hooks/useTradeDiscount";
import { useTradeProductPricing } from "@/hooks/useTradeProductPricing";
import { useProductConfigOptional } from "@/contexts/ProductConfigContext";
import { computeDisplayPrice } from "@/lib/productPricing";
import { UserRoleProvider, useUserRole, DevRoleToggle, type UserRole } from "@/contexts/UserRoleContext";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import NotFound from "@/pages/NotFound";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { translatePublicControlText, translatePublicPrice } from "@/lib/publicLanguage";


/* ------------------------------------------------------------------ */
/*  localStorage-backed favorites (mirrors PublicProductLightbox)       */
/* ------------------------------------------------------------------ */
const LS_KEY = "public_favorites";
const specIcon = (symbol: string, className = "") => (
  <SpecGlyph symbol={symbol} className={className} />
);

function readFavs(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(LS_KEY) || "[]")); }
  catch { return new Set(); }
}

function slugify(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/* ------------------------------------------------------------------ */
/*  Finish-name matching (swatch labels vs catalogue variant axes)      */
/* ------------------------------------------------------------------ */
const normFinish = (s: any) => String(s ?? "").trim().toLowerCase();

// Swatch labels ("Apparatus — Marble - Nero Portoro") and variant axis values
// ("Nero Portoro Marble") describe the same finish with different word order
// and a brand prefix, so compare them as token sets.
const finishTokenSet = (s: any) => {
  let t = String(s ?? "").toLowerCase();
  const dashIdx = t.indexOf("—");
  if (dashIdx !== -1) t = t.slice(dashIdx + 1);
  return new Set(t.split(/[^a-z0-9]+/).filter((w) => w.length > 1));
};

// Tolerate a single-character spelling drift between catalogue and swatch
// naming (e.g. "Nero Kinitra" vs "Nero Kinatra").
const nearFinishWord = (a: string, b: string) => {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
  let i = 0, j = 0, diff = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++diff > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  return diff + (a.length - i) + (b.length - j) <= 1;
};

const sameFinishName = (a: any, b: any) => {
  if (!a || !b) return false;
  if (normFinish(a) === normFinish(b)) return true;
  const A = finishTokenSet(a);
  const B = finishTokenSet(b);
  if (!A.size || !B.size) return false;
  const small = A.size <= B.size ? A : B;
  const large = A.size <= B.size ? B : A;
  for (const w of small) {
    if (![...large].some((x) => nearFinishWord(w, x))) return false;
  }
  return small.size >= 2;
};


/* ------------------------------------------------------------------ */
/*  Data fetching                                                      */
/* ------------------------------------------------------------------ */
interface ProductRow {
  id: string;
  slug?: string | null;
  title: string;
  subtitle: string | null;
  image_url: string | null;
  hover_image_url: string | null;
  gallery_images?: string[] | null;
  materials: string | null;
  materials_description?: string | null;
  dimensions: string | null;
  description: string | null;
  meta_description?: string | null;
  category: string | null;
  subcategory: string | null;
  pdf_url: string | null;
  pdf_urls: PdfEntry[] | null;
  lead_time: string | null;
  origin: string | null;
  designer_id: string;
  size_variants: { label?: string; base?: string; top?: string; price_cents?: number }[] | null;
  variant_placeholder: string | null;
  base_axis_label: string | null;
  top_axis_label: string | null;
  wood_label_override: string | null;
  variant_image_map: Record<string, number> | null;
  gallery_captions?: Record<string, string> | null;
  is_upholstered?: boolean | null;
}

function useProductBySlug(designerSlug: string | undefined, productSlug: string | undefined) {
  return useQuery({
    queryKey: queryKeys.publicProductPage(designerSlug, productSlug),
    queryFn: () => fetchPublicProductPage(designerSlug, productSlug) as Promise<{
      product: ProductRow;
      designer: { id: string; name: string; slug: string; biography: string; founder?: string | null };
      relatedPicks: ProductRow[];
    } | null>,
    enabled: !!productSlug,
    staleTime: PUBLIC_PRODUCT_PAGE_STALE_TIME,
  });
}


/* ------------------------------------------------------------------ */
/*  Variant selectors (controlled — enables cross-axis disabling)     */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/*  Variant selection state (split into finishes + dimensions panels)  */
/* ------------------------------------------------------------------ */

type VariantSelectorsContextType = {
  product: any;
  photoLedFinishes?: boolean;
  axes: ReturnType<typeof computeVariantAxes>;
  finishMap?: Record<string, number> | null;
  selBase: string | null;
  setSelBase: (v: string | null) => void;
  selTop: string | null;
  setSelTop: (v: string | null) => void;
  selDualSize: string | null;
  setSelDualSize: (v: string | null) => void;
  selMat: string | null;
  setSelMat: (v: string | null) => void;
  selSize: string | null;
  setSelSize: (v: string | null) => void;
  hasLinkedFabrics: boolean;
  setHasLinkedFabrics: (v: boolean) => void;
  linkedWoodFinishes: string[];
  setLinkedWoodFinishes: (v: string[]) => void;
  defaultPair: { base: string; top: string } | null;
  baseAxisIsDim: boolean;
  topAxisIsDim: boolean;
  baseAxisLabelRaw: string;
  topAxisLabelRaw: string;
  variantsList: any[];
  matchesDual: (v: any, b: string | null, t: string | null, s: string | null) => boolean;
  disabledBaseIdx: number[];
  disabledTopIdx: number[];
  disabledDualSizeIdx: number[];
  disabledSizeIdx: number[];
  disabledMatIdx: number[];
  baseOnlySizeOptions: string[];
  clearAllDualSelections: () => void;
  handleResetDefault: () => void;
  onMaterialChange?: (label: string | null, opts?: { base?: string | null; top?: string | null; size?: string | null; fromSwatch?: boolean }) => void;
  galleryActiveIndex?: number;
  onSwatchImagesChange?: (imageIndices: number[] | null, meta?: { committed?: boolean; swatchName?: string; jumpOnly?: boolean }) => void;
  onFinishesMissingImagesChange?: (names: string[]) => void;
  onFinishGroupingResolved?: () => void;
  onDisplayedFinishesChange?: (names: { upholstery: string | null; base: string | null; top: string | null }) => void;
};

const VariantSelectorsContext = React.createContext<VariantSelectorsContextType | null>(null);

function useVariantSelectorsContext() {
  const ctx = React.useContext(VariantSelectorsContext);
  if (!ctx) throw new Error("useVariantSelectorsContext must be used within VariantSelectorsProvider");
  return ctx;
}

const VariantSelectorsProvider: React.FC<{
  product: any;
  photoLedFinishes?: boolean;
  onMaterialChange?: (label: string | null, opts?: { base?: string | null; top?: string | null; size?: string | null; fromSwatch?: boolean }) => void;
  galleryActiveIndex?: number;
  finishMap?: Record<string, number> | null;
  onSwatchImagesChange?: (imageIndices: number[] | null, meta?: { committed?: boolean; swatchName?: string; jumpOnly?: boolean }) => void;
  onFinishesMissingImagesChange?: (names: string[]) => void;
  onFinishGroupingResolved?: () => void;
  onDisplayedFinishesChange?: (names: { upholstery: string | null; base: string | null; top: string | null }) => void;
  children: React.ReactNode;
}> = ({ product, photoLedFinishes, onMaterialChange, galleryActiveIndex, finishMap, onSwatchImagesChange, onFinishesMissingImagesChange, onFinishGroupingResolved, onDisplayedFinishesChange, children }) => {
  const axes = computeVariantAxes(product.size_variants);
  const {
    isDualAxis,
    isBaseOnly,
    baseOptions,
    topOptions,
    dualSizeOptions,
    hasSingleAxisSplit,
    singleSizeOptions,
    singleMaterialOptions,
    singleAxisParsed,
    hasVariants,
  } = axes;

  // Persist the shopper's configuration so switching audience tabs, signing in
  // to a trade account, or returning to the page keeps the exact variant.
  const persistKey = `ma_variant_sel_${product?.id ?? "unknown"}`;
  const singleAxisRestore = { sizes: singleSizeOptions, materials: singleMaterialOptions, split: hasSingleAxisSplit };
  const stored = (() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = sessionStorage.getItem(persistKey);
      // Only restore values the current variants still offer — a stale
      // remembered finish would otherwise cross out every size.
      return raw
        ? sanitizeStoredSelection(JSON.parse(raw) as StoredVariantSelection, product.size_variants, singleAxisRestore)
        : null;
    } catch {
      return null;
    }
  })();

  // A multi-pair product must arrive with both finish groups available to
  // explore. A previous visit's saved pairing must not restrict its landing.
  const requiresPairChoice = isDualAxis && (baseOptions.length > 1 || topOptions.length > 1);
  const [selBase, setSelBase] = useState<string | null>(requiresPairChoice ? null : stored?.base ?? null);
  const [selTop, setSelTop] = useState<string | null>(requiresPairChoice ? null : stored?.top ?? null);
  const [hasLinkedFabrics, setHasLinkedFabrics] = useState(false);
  const [linkedWoodFinishes, setLinkedWoodFinishes] = useState<string[]>([]);

  const [selDualSize, setSelDualSize] = useState<string | null>(stored?.dualSize ?? null);
  const [selMat, setSelMat] = useState<string | null>(stored?.mat ?? null);
  const [selSize, setSelSize] = useState<string | null>(stored?.size ?? null);
  const [defaultPair, setDefaultPair] = useState<{ base: string; top: string } | null>(null);

  // Mirror the finish selection into the container engine so the trade
  // dashboard variant and this editorial variant share one selection.
  const finishConfig = useProductConfigOptional();
  useEffect(() => {
    finishConfig?.setSelectedWoodFinish(selBase);
  }, [finishConfig, selBase]);
  useEffect(() => {
    finishConfig?.setSelectedUpholstery(selTop);
  }, [finishConfig, selTop]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      sessionStorage.setItem(
        persistKey,
        JSON.stringify({ base: requiresPairChoice ? null : selBase, top: requiresPairChoice ? null : selTop, dualSize: selDualSize, mat: selMat, size: selSize }),
      );
    } catch {
      /* storage unavailable — selection simply isn't persisted */
    }
  }, [persistKey, requiresPairChoice, selBase, selTop, selDualSize, selMat, selSize]);


  // Arm the gallery→finish link only after a genuine visitor gesture, so NO
  // finish swatch is pre-selected on landing by the gallery's initial mount
  // report (or any data-loading re-fire of this effect).
  const galleryLinkArmedRef = useRef(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const arm = () => {
      galleryLinkArmedRef.current = true;
    };
    window.addEventListener("pointerdown", arm, { passive: true });
    window.addEventListener("touchstart", arm, { passive: true });
    window.addEventListener("wheel", arm, { passive: true });
    window.addEventListener("keydown", arm);
    return () => {
      window.removeEventListener("pointerdown", arm);
      window.removeEventListener("touchstart", arm);
      window.removeEventListener("wheel", arm);
      window.removeEventListener("keydown", arm);
    };
  }, []);
  useEffect(() => {
    if (galleryActiveIndex === undefined || !finishMap) return;
    if (!galleryLinkArmedRef.current) return;
    const variants = (product.size_variants || []) as { label?: string; base?: string; top?: string }[];
    const match = findVariantForImageIndex(finishMap, variants, galleryActiveIndex);
    if (!match) return;
    if (isDualAxis || isBaseOnly) {
      if ((match.base ?? null) !== selBase) setSelBase(match.base);
      if (isDualAxis && (match.top ?? null) !== selTop) setSelTop(match.top);
      if (isDualAxis && match.label && match.label !== selDualSize) setSelDualSize(match.label);
    } else if (hasSingleAxisSplit) {
      const parsed = singleAxisParsed.find((p) => p.variant?.label === match.label);
      const nextMat = parsed?.material ?? null;
      if (nextMat && nextMat !== selMat) setSelMat(nextMat);
      if (parsed?.size && parsed.size !== selSize) setSelSize(parsed.size);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [galleryActiveIndex, product?.id]);

  useEffect(() => {
    if (!isDualAxis || selBase || selTop) return;
    const variants = product.size_variants || [];
    if (!variants.length || !baseOptions.length) return;
    const pair = resolveAutoDefaultPair(variants);
    if (!pair) return;
    setSelBase(pair.base);
    setSelTop(pair.top);
    setDefaultPair(pair);
    onMaterialChange?.(pair.base, { base: pair.base, top: pair.top, size: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDualAxis, product.id]);

  // A product-level default (e.g. Galet Dining Table → Large) opens the size
  // picker on that option instead of the empty "Select Your Size" placeholder.
  // A selection restored from the visitor's own session, or anything they click
  // afterwards, always wins over this.
  useEffect(() => {
    if (isDualAxis || isBaseOnly || hasSingleAxisSplit) return;
    if (selSize != null) return;
    const match = resolveDefaultVariant(product.size_variants, product.default_variant_label);
    if (!match) return;
    setSelSize(match.label);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, product?.default_variant_label, isDualAxis, isBaseOnly, hasSingleAxisSplit]);

  const handleResetDefault = () => {
    if (!defaultPair) return;
    setSelBase(defaultPair.base);
    setSelTop(defaultPair.top);
    setSelDualSize(null);
    onMaterialChange?.(defaultPair.base, { base: defaultPair.base, top: defaultPair.top, size: null });
  };

  const clearAllDualSelections = () => {
    setSelBase(null);
    setSelTop(null);
    setSelDualSize(null);
    onMaterialChange?.(null, { base: null, top: null, size: null });
  };

  const disabledMatIdx = hasSingleAxisSplit && selSize
    ? singleMaterialOptions
        .map((m, i) => (singleAxisParsed.some((p) => p.material === m && p.size === selSize) ? -1 : i))
        .filter((i) => i >= 0)
    : [];
  const disabledSizeIdx = hasSingleAxisSplit && selMat
    ? singleSizeOptions
        .map((s, i) => (singleAxisParsed.some((p) => p.size === s && p.material === selMat) ? -1 : i))
        .filter((i) => i >= 0)
    : [];

  const variantsList = product.size_variants || [];
  const matchesDual = (v: any, b: string | null, t: string | null, s: string | null) =>
    (b == null || (v.base || "").trim() === b) &&
    (t == null || (v.top || "").trim() === t) &&
    (s == null || (v.label || "").trim() === s);

  // Base ↔ Top pairing is bidirectional: a chosen base greys out incompatible
  // tops, and a chosen top greys out incompatible bases. No finish is
  // restricted by size alone before either finish axis has been chosen.
  const disabledBaseIdx = isDualAxis && selTop
    ? baseOptions.map((b, i) => (variantsList.some((v: any) => matchesDual(v, b, selTop, selDualSize)) ? -1 : i)).filter((i) => i >= 0)
    : [];
  const disabledTopIdx = isDualAxis && selBase
    ? topOptions.map((t, i) => (variantsList.some((v: any) => matchesDual(v, selBase, t, selDualSize)) ? -1 : i)).filter((i) => i >= 0)
    : [];
  const disabledDualSizeIdx = isDualAxis && (selBase || selTop)
    ? dualSizeOptions.map((s, i) => (variantsList.some((v: any) => matchesDual(v, selBase, selTop, s)) ? -1 : i)).filter((i) => i >= 0)
    : [];

  const baseAxisLabelRaw = (product.base_axis_label || "").trim();
  const topAxisLabelRaw = (product.top_axis_label || "").trim();
  const baseAxisIsDim = baseAxisLabelRaw
    ? isDimensionAxisLabel(baseAxisLabelRaw)
    : (baseOptions.length > 0 && baseOptions.every(looksLikeDimension));
  const topAxisIsDim = topAxisLabelRaw
    ? isDimensionAxisLabel(topAxisLabelRaw)
    : (topOptions.length > 0 && topOptions.every(looksLikeDimension));

  const baseOnlySizeOptions = isBaseOnly
    ? Array.from(new Set(
        ((product.size_variants || []) as Array<{ label?: string | null }>)
          .map((v) => (v.label || "").trim())
          .filter(Boolean),
      ))
    : [];

  const value: VariantSelectorsContextType = {
    product,
    photoLedFinishes,
    axes,
    finishMap,
    selBase,
    setSelBase,
    selTop,
    setSelTop,
    selDualSize,
    setSelDualSize,
    selMat,
    setSelMat,
    selSize,
    setSelSize,
    hasLinkedFabrics,
    setHasLinkedFabrics,
    linkedWoodFinishes,
    setLinkedWoodFinishes,
    defaultPair,
    baseAxisIsDim,
    topAxisIsDim,
    baseAxisLabelRaw,
    topAxisLabelRaw,
    variantsList,
    matchesDual,
    disabledBaseIdx,
    disabledTopIdx,
    disabledDualSizeIdx,
    disabledSizeIdx,
    disabledMatIdx,
    baseOnlySizeOptions,
    clearAllDualSelections,
    handleResetDefault,
    onMaterialChange,
    galleryActiveIndex,
    onSwatchImagesChange,
    onFinishesMissingImagesChange,
    onFinishGroupingResolved,
    onDisplayedFinishesChange,
  };


  return (
    <VariantSelectorsContext.Provider value={value}>
      {children}
    </VariantSelectorsContext.Provider>
  );
};

const MaterialsDescriptionBlock: React.FC = () => {
  const { product, hasLinkedFabrics } = useVariantSelectorsContext();
  const materialsText = useIndonesianMaterials(product?.id, product?.materials_description);
  if (!product?.materials_description?.trim()) return null;
  if (!isRugCategory(product.category) && (hasLinkedFabrics || isProductUpholstered(product))) return null;
  return (
    <LegendDisclosure
      icon={specIcon("⬗")}
      text={(materialsText ?? product.materials_description).trim()}
    />
  );
};

const VariantFinishSelectors: React.FC<{ section?: "primary" | "supplemental" | "all"; renderMaterialsDescription?: boolean }> = ({ 
  section = "all",
  renderMaterialsDescription = true,
}) => {
  const ctx = useVariantSelectorsContext();
  const localizedMaterials = useIndonesianMaterials(ctx.product?.id, ctx.product?.materials_description);
  const {
    product,
    axes: { isDualAxis, isBaseOnly, baseOptions, topOptions, dualSizeOptions, hasSingleAxisSplit, singleMaterialOptions, singleAxisParsed },
    selBase, setSelBase, selTop, setSelTop, selDualSize, setSelDualSize, selMat, setSelMat, selSize, setSelSize,
    hasLinkedFabrics, setHasLinkedFabrics, linkedWoodFinishes, setLinkedWoodFinishes,
    baseAxisIsDim, topAxisIsDim,
    baseAxisLabelRaw, topAxisLabelRaw,
    variantsList, matchesDual,
    disabledBaseIdx, disabledTopIdx, disabledMatIdx,
    clearAllDualSelections,
    onMaterialChange, galleryActiveIndex, onSwatchImagesChange, onFinishesMissingImagesChange,
    onFinishGroupingResolved,
    onDisplayedFinishesChange,
  } = ctx;

  const isFinishAxis = isFinishAxisLabel;
  const isOolMinibar = product.id === OOL_MINIBAR_PICK_ID;
  const hasWoodSwatches = linkedWoodFinishes.length > 0;
  // Some upholstery matrices use Base = seat, Top = backrest, Label = frame.
  // Their linked wood swatches belong to the frame picker, not the Top picker.
  const frameOnLabel = isDualAxis && isUpholsteryAxisLabel(baseAxisLabelRaw)
    && isUpholsteryAxisLabel(topAxisLabelRaw) && dualSizeOptions.some((label) => !looksLikeDimension(label));
  const framePickerLabel = frameOnLabel && product.variant_placeholder
    ? product.variant_placeholder.replace(/^select your frame finish$/i, "Select Your Frame Finish")
    : product.wood_label_override;
  // FinishSelector gives overlapping swatches to the Top group first, so only
  // swatches left over for the Base group can stand in for the Base dropdown.
  // Exception: when Base and Top legitimately share the same finish palette
  // (e.g. Lady R — same woods on both axes), the swatches must render in BOTH
  // groups; the size_variants matrix then restricts which Base × Top pairings
  // are actually orderable.
  const topSwatchFilter = isDualAxis && !frameOnLabel && !baseAxisIsDim && topOptions.length >= 1 ? makeSwatchAxisFilter(topOptions) : null;
  const baseSwatchFilter = isDualAxis && !frameOnLabel && !baseAxisIsDim && baseOptions.length >= 1 ? makeSwatchAxisFilter(baseOptions) : null;
  const axesShareFinishes = !!(
    topSwatchFilter && baseSwatchFilter
    && linkedWoodFinishes.some((n) => topSwatchFilter(n) && baseSwatchFilter(n))
  );
  const baseSwatchPool = topSwatchFilter && !axesShareFinishes
    ? linkedWoodFinishes.filter((n) => !topSwatchFilter(n))
    : linkedWoodFinishes;
  const allBasesHaveSwatches = baseOptions.length > 0 && everyOptionCoveredBySwatches(baseOptions, baseSwatchPool);
  const singleStonePalette = isBaseOnly && allBasesHaveSwatches && isStoneFinishPalette(baseOptions);
  const topAxisHasSwatches = !topAxisIsDim && topOptions.length > 0 && someOptionCoveredBySwatches(topOptions, linkedWoodFinishes);
  const suppressBaseAsFinish = !baseAxisIsDim && (
    allBasesHaveSwatches
    || (!isBaseOnly && baseSwatchPool.length > 0 && (isFinishAxis(baseAxisLabelRaw) || !baseAxisLabelRaw))
    || isUpholsteryAxisLabel(baseAxisLabelRaw)
  );
  const suppressTopAsFinish = !topAxisIsDim && (
    topAxisHasSwatches
    || (hasWoodSwatches && topOptions.length > 0 && topOptions.every((option) => /^(metal|stone|wood|glass) finish$/i.test(option.trim())))
    || isUpholsteryAxisLabel(topAxisLabelRaw)
    || (isProductUpholstered(product) && isFinishAxis(topAxisLabelRaw))
    || (hasWoodSwatches && isFinishAxis(topAxisLabelRaw))
  );
  const suppressSingleAsFinish = shouldSuppressSingleAsFinish({
    hasSingleAxisSplit,
    singleMaterialOptions,
    linkedWoodFinishes,
  });

  // Base ↔ Top pairing is bidirectional on the swatch accordions too: a
  // chosen top greys out base swatches with no valid matrix row, and a
  // chosen base greys out incompatible top swatches.
  const namesForOptions = (opts: string[], filter: ((n: string) => boolean) | null) =>
    filter ? linkedWoodFinishes.filter((n) => opts.some((o) => makeSwatchAxisFilter([o])(n))) : [];
  const disabledBaseNames = isDualAxis && selTop && baseSwatchFilter
    ? namesForOptions(
        baseOptions.filter((b) => !variantsList.some((v: any) => matchesDual(v, b, selTop, selDualSize))),
        baseSwatchFilter,
      )
    : [];
  const disabledTopNames = isDualAxis && selBase && topSwatchFilter
    ? namesForOptions(
        topOptions.filter((t) => !variantsList.some((v: any) => matchesDual(v, selBase, t, selDualSize))),
        topSwatchFilter,
      )
    : [];

  return (
    <div className="flex flex-col gap-2">
      {section !== "supplemental" && <FinishSelector
        pickId={product.id}
        photoLedFinishes={ctx.photoLedFinishes}
        frameOptions={isOolMinibar ? dualSizeOptions : undefined}
        onFrameFinishChange={isOolMinibar ? (frame) => {
          setSelDualSize(frame);
          onMaterialChange?.(frame, { base: selBase, top: selTop, size: frame, fromSwatch: true });
        } : undefined}
        axisBaseLabel={product.base_axis_label ? getBasePlaceholder({ base_axis_label: product.base_axis_label }) : null}
        baseAxisOptions={isDualAxis && !frameOnLabel && !baseAxisIsDim ? baseOptions : undefined}
        topAxisOptions={isDualAxis && !frameOnLabel && !topAxisIsDim ? topOptions : undefined}
        disabledBaseOptions={isDualAxis && selTop ? baseOptions.filter((b) => !variantsList.some((v: any) => matchesDual(v, b, selTop, selDualSize))) : undefined}
        disabledTopOptions={isDualAxis && selBase ? topOptions.filter((t) => !variantsList.some((v: any) => matchesDual(v, selBase, t, selDualSize))) : undefined}
        productTitle={product.title}
        productCategory={product.category}
        upholsteryLabel={
          frameOnLabel
            ? getBasePlaceholder(product)
            : resolveFinishSectionLabels({
            baseAxisLabel: product.base_axis_label,
            topAxisLabel: product.top_axis_label,
            baseAxisIsDimension: baseAxisIsDim,
            isUpholstered: isProductUpholstered(product),
            woodLabelOverride: framePickerLabel,
          }).upholsteryLabel
        }
        secondaryUpholsteryLabel={frameOnLabel ? getTopPlaceholder(product) : null}
        woodLabel={framePickerLabel?.trim() ? framePickerLabel.trim() : singleStonePalette ? "Select Your Stone Finish" : isBaseOnly && !suppressBaseAsFinish ? "Material Samples" : isOolMinibar ? getBasePlaceholder(product) :
          resolveFinishSectionLabels({
            baseAxisLabel: product.base_axis_label,
            topAxisLabel: product.top_axis_label,
            baseAxisIsDimension: baseAxisIsDim,
            isUpholstered: isProductUpholstered(product),
            woodLabelOverride: framePickerLabel,
          }).woodLabel
        }
        woodFilter={
          isDualAxis && !frameOnLabel && !baseAxisIsDim && baseOptions.length >= 1
            ? makeSwatchAxisFilter(baseOptions)
            : undefined
        }
        topLabel={
          product.top_axis_label
            ? getTopPlaceholder({ top_axis_label: product.top_axis_label })
            : null
        }
         topFilter={
          isDualAxis && !frameOnLabel && !baseAxisIsDim && topOptions.length >= 1
            ? makeSwatchAxisFilter(topOptions)
            : undefined
        }
        sharedBaseTopSwatches={axesShareFinishes}
        disabledBaseNames={disabledBaseNames}
        disabledTopNames={disabledTopNames}
        selectedBasePairing={selBase}
        selectedTopPairing={selTop}
        showUpholsterySection={
          isProductUpholstered(product)
          && (!isDualAxis || isUpholsteryAxisLabel(baseAxisLabelRaw) || isUpholsteryAxisLabel(topAxisLabelRaw))
        }
        showWoodSection
        onHasFabricsChange={setHasLinkedFabrics}
        onWoodFinishesAvailable={setLinkedWoodFinishes}
        onSwatchImagesChange={onSwatchImagesChange}
        onFinishGroupingResolved={onFinishGroupingResolved}
        onDisplayedFinishesChange={onDisplayedFinishesChange}
        onFinishesMissingImagesChange={onFinishesMissingImagesChange}
        currentGalleryIndex={galleryActiveIndex ?? 0}
        onWoodFinishChange={(woodName) => {
          if (!woodName) return;
          if (isOolMinibar) {
            setSelBase("Wood");
            onMaterialChange?.("Wood", { base: "Wood", top: selTop, size: selDualSize, fromSwatch: true });
            return;
          }
          if (frameOnLabel) {
            const frame = dualSizeOptions.find((label) => makeSwatchAxisFilter([label])(woodName));
            if (!frame) return;
            setSelDualSize(frame);
            let nextBase = selBase;
            let nextTop = selTop;
            if (!variantsList.some((x: any) => matchesDual(x, nextBase, nextTop, frame))) {
              nextBase = null;
              nextTop = null;
              setSelBase(null);
              setSelTop(null);
            }
            onMaterialChange?.(frame, { base: nextBase, top: nextTop, size: frame, fromSwatch: true });
            return;
          }
          const match = normalizeFinishOption(woodName, baseOptions);
          setSelBase(match);
          let nextTop = selTop;
          if (nextTop && !variantsList.some((x: any) => matchesDual(x, match, nextTop, selDualSize))) {
            setSelTop(null);
            nextTop = null;
          }
          onMaterialChange?.(match, { base: match, top: nextTop, size: selDualSize, fromSwatch: true });
        }}
        onTopFinishChange={(topName) => {
          if (!topName) return;
          if (isOolMinibar) {
            setSelTop(topName);
            onMaterialChange?.(topName, { base: selBase, top: topName, size: selDualSize, fromSwatch: true });
            return;
          }
          const norm = (s: string) => s.trim().toLowerCase();
          const nw = norm(topName);
          const match =
            topOptions.find((t) => norm(t) === nw)
            || topOptions.find((t) => nw.includes(norm(t)))
            || topOptions.find((t) => norm(t).includes(nw))
            || topName;
          setSelTop(match);
          let nextBase = selBase;
          if (nextBase && !variantsList.some((x: any) => matchesDual(x, nextBase, match, selDualSize))) {
            setSelBase(null);
            nextBase = null;
          }
          onMaterialChange?.(match, { base: nextBase, top: match, size: selDualSize, fromSwatch: true });
        }}
        onUpholsteryTierChange={(rawTier) => {
          if (!rawTier) return;
          const upholsteryOptions = frameOnLabel ? baseOptions : topOptions;
          const candidates = upholsteryOptions.filter(
            (t) => t === rawTier || t.toLowerCase().startsWith(rawTier.toLowerCase()),
          );
          if (candidates.length === 0) return;
          const sized =
            (selDualSize &&
              candidates.find((t) =>
                variantsList.some((x: any) => matchesDual(x, frameOnLabel ? t : null, frameOnLabel ? null : t, selDualSize)),
            )) ||
            candidates[0];
          if (frameOnLabel) {
            setSelBase(sized);
            const nextTop = selTop && variantsList.some((x: any) => matchesDual(x, sized, selTop, selDualSize)) ? selTop : null;
            if (nextTop !== selTop) setSelTop(nextTop);
            onMaterialChange?.(sized, { base: sized, top: nextTop, size: selDualSize });
            return;
          }
          setSelTop(sized);
          let nextBase = selBase;
          if (selDualSize && nextBase && !variantsList.some((x: any) => matchesDual(x, nextBase, sized, selDualSize))) {
            setSelBase(null);
            nextBase = null;
          }
          onMaterialChange?.(sized, { base: nextBase, top: sized, size: selDualSize });
        }}
        onSecondaryUpholsteryTierChange={(rawTier) => {
          if (!frameOnLabel || !rawTier) return;
          const candidates = topOptions.filter(
            (t) => t === rawTier || t.toLowerCase().startsWith(rawTier.toLowerCase()),
          );
          if (candidates.length === 0) return;
          const selected =
            (selDualSize && candidates.find((t) =>
              variantsList.some((x: any) => matchesDual(x, selBase, t, selDualSize)),
            )) || candidates[0];
          setSelTop(selected);
          const nextBase = selBase && variantsList.some((x: any) => matchesDual(x, selBase, selected, selDualSize))
            ? selBase
            : null;
          if (nextBase !== selBase) setSelBase(nextBase);
          onMaterialChange?.(selected, { base: nextBase, top: selected, size: selDualSize });
        }}
      />}

          {section !== "primary" && <>{isDualAxis ? (
        <>
          {!isOolMinibar && !baseAxisIsDim && !suppressBaseAsFinish && !(baseOptions.length > 0 && baseOptions.every(looksLikeDimension)) && (
            <ExpandableSpec
              icon={specIcon("⬗")}
              text={withImperialPerLine(baseOptions.join("\n"))}
              placeholder={getBasePlaceholder(product)}
              singleValueLabel={formatVariantAxisLabel(product.base_axis_label) || undefined}
              swatchMode
              emphasized

              value={selBase != null ? Math.max(0, baseOptions.indexOf(selBase)) : null}
              onChange={(idx) => {
                if (idx < 0) {
                  clearAllDualSelections();
                  return;
                }
                const v = baseOptions[idx] ?? null;
                setSelBase(v);
                let nextTop = selTop;
                let nextSize = selDualSize;
                if (v && nextTop && !variantsList.some((x: any) => matchesDual(x, v, nextTop, nextSize))) { setSelTop(null); nextTop = null; }
                if (v && nextSize && !variantsList.some((x: any) => matchesDual(x, v, nextTop, nextSize))) { setSelDualSize(null); nextSize = null; }
                if (v && !nextTop) {
                  const compatTops = topOptions.filter((t) => variantsList.some((x: any) => matchesDual(x, v, t, nextSize)));
                  if (compatTops.length === 1) { setSelTop(compatTops[0]); nextTop = compatTops[0]; }
                }
                onMaterialChange?.(v, { base: v, top: nextTop, size: nextSize });
              }}
              disabledIndices={disabledBaseIdx}
              helperText={
                disabledBaseIdx.length > 0 && (selTop || selDualSize)
                  ? `Some ${(getBasePlaceholder(product) || "base").toLowerCase().replace(/^select your /, "")} options aren't available with the current selection — greyed out.`
                  : undefined
              }
            />
          )}
           {!isOolMinibar && !frameOnLabel && !suppressTopAsFinish && !(hasLinkedFabrics && !topAxisIsDim) && (
            <ExpandableSpec
              icon={specIcon(topAxisIsDim ? "📐" : "⬗")}
              text={withImperialPerLine(topOptions.join("\n"))}
              placeholder={getTopPlaceholder(product)}
              singleValueLabel={formatVariantAxisLabel(product.top_axis_label) || undefined}
              swatchMode={!topAxisIsDim}
              emphasized

              value={selTop != null ? Math.max(0, topOptions.indexOf(selTop)) : null}
              onChange={(idx) => {
                if (idx < 0) {
                  clearAllDualSelections();
                  return;
                }
                const v = topOptions[idx] ?? null;
                setSelTop(v);
                let nextBase = selBase;
                let nextSize = selDualSize;
                if (v && nextBase && !variantsList.some((x: any) => matchesDual(x, nextBase, v, nextSize))) { setSelBase(null); nextBase = null; }
                if (v && nextSize && !variantsList.some((x: any) => matchesDual(x, nextBase, v, nextSize))) { setSelDualSize(null); nextSize = null; }
                if (v && !nextBase) {
                  const compatBases = baseOptions.filter((b) => variantsList.some((x: any) => matchesDual(x, b, v, nextSize)));
                  if (compatBases.length === 1) {
                    setSelBase(compatBases[0]);
                    nextBase = compatBases[0];
                  }
                }
                onMaterialChange?.(v, { base: nextBase, top: v, size: nextSize });
              }}
              disabledIndices={disabledTopIdx}
              helperText={
                disabledTopIdx.length > 0 && (selBase || selDualSize)
                  ? `Some ${(getTopPlaceholder(product) || "top").toLowerCase().replace(/^select your /, "")} options aren't available with the current selection — greyed out.`
                  : undefined
              }
            />
          )}
          {selTop && /customer'?s own material|^com\b|\(com\)/i.test(selTop) && (
            <p className="self-start mt-1 ml-[26px] font-body text-[11px] italic text-muted-foreground leading-snug max-w-md">
              Photography shows the piece in a representative upholstery — your COM fabric will be applied in production.
            </p>
          )}
        </>
      ) : isBaseOnly && !baseAxisIsDim && !suppressBaseAsFinish && !(baseOptions.length > 0 && baseOptions.every(looksLikeDimension)) ? (
        <ExpandableSpec
          icon={specIcon(baseAxisIsDim ? "📐" : "⬗")}
          text={withImperialPerLine(baseOptions.join("\n"))}
          placeholder={getBasePlaceholder(product)}
          selectedValueLabel={formatVariantAxisLabel(product.base_axis_label) || undefined}
          singleValueLabel={formatVariantAxisLabel(product.base_axis_label) || undefined}
          swatchMode
          emphasized

          value={selBase != null ? Math.max(0, baseOptions.indexOf(selBase)) : null}
          onChange={(idx) => {
            if (idx < 0) {
              setSelBase(null);
              onMaterialChange?.(null, { base: null, top: null, size: null });
              return;
            }
            const v = baseOptions[idx] ?? null;
            setSelBase(v);
            onMaterialChange?.(v, { base: v, top: null, size: null });
          }}
        />
      ) : hasSingleAxisSplit && !suppressSingleAsFinish ? (
        <ExpandableSpec
          icon={specIcon("⬗")}
          text={singleMaterialOptions.join("\n")}
          placeholder={getMaterialPlaceholder(product)}
          swatchMode
          emphasized

          value={selMat != null ? Math.max(0, singleMaterialOptions.indexOf(selMat)) : null}
          onChange={(idx) => {
            const m = singleMaterialOptions[idx] ?? null;
            setSelMat(m);
            let nextSize = selSize;
            if (m && nextSize && !singleAxisParsed.some((p) => p.material === m && p.size === nextSize)) {
              setSelSize(null);
              nextSize = null;
            }
            const match = m
              ? singleAxisParsed.find((p) => p.material === m && (!nextSize || p.size === nextSize))
              : null;
            onMaterialChange?.((match?.variant.label || m || null) as string | null);
          }}
          disabledIndices={disabledMatIdx}
          helperText={
            disabledMatIdx.length > 0 && selSize
              ? `Some materials aren't offered in ${selSize} — greyed out.`
              : undefined
          }
        />
      ) : product.materials && !hasLinkedFabrics && !isProductUpholstered(product) && linkedWoodFinishes.length === 0 ? (
        (() => {
          const fixedRows = fixedMaterialRows(product.materials);
          if (fixedRows) return fixedRows.map(text => <ExpandableSpec key={text} icon={specIcon("⬗")} text={text} />);
          const parsed = parseMaterialsFallback(product.materials);
          return (
            <ExpandableSpec
              icon={specIcon("⬗")}
              text={product.materials}
              placeholder={getMaterialPlaceholder(product)}
              autoSplit
              onChange={(idx) => onMaterialChange?.(parsed[idx] ?? null)}
            />
          );
        })()
      ) : null}

      {renderMaterialsDescription && product.materials_description?.trim() && (isRugCategory(product.category) || (!hasLinkedFabrics && !isProductUpholstered(product))) && (
        <LegendDisclosure
          icon={specIcon("⬗")}
          text={(localizedMaterials ?? product.materials_description).trim()}
        />
      )}
      <AlsoContainsFinishes pickId={product.id} className="mt-1 pl-6" /></>}
    </div>
  );
};

const VariantDimensionsPanel: React.FC = () => {
  const ctx = useVariantSelectorsContext();
  const {
    product,
    axes: { isDualAxis, isBaseOnly, hasSingleAxisSplit, hasVariants, baseOptions, topOptions, dualSizeOptions, singleSizeOptions, singleAxisParsed },
    selBase, setSelBase, selTop, setSelTop, selDualSize, setSelDualSize, selMat, setSelMat, selSize, setSelSize,
    linkedWoodFinishes,
    baseAxisIsDim, topAxisIsDim,
    baseAxisLabelRaw, topAxisLabelRaw,
    baseOnlySizeOptions,
    variantsList, matchesDual,
    disabledBaseIdx, disabledTopIdx, disabledDualSizeIdx, disabledSizeIdx,
    clearAllDualSelections,
    onMaterialChange,
  } = ctx;

  const dualLabelsAreDimensions = dualSizeOptions.length > 0 && dualSizeOptions.every(looksLikeDimension);
  const isRugProduct = isRugCategory(product.category);
  const frameOnLabel = isDualAxis && isUpholsteryAxisLabel(baseAxisLabelRaw)
    && isUpholsteryAxisLabel(topAxisLabelRaw) && !dualLabelsAreDimensions;
  const frameSwatchesCoverLabels = product.id === OOL_MINIBAR_PICK_ID || (frameOnLabel && everyOptionCoveredBySwatches(dualSizeOptions, linkedWoodFinishes));
  const physicalDimensions = variantsList.find((v: { dimensions?: string | null }) => v.dimensions)?.dimensions || product.dimensions;
  const baseOnlyDimensions = physicalDimensions || baseOnlySizeOptions.find(looksLikeDimension);

  return (
    <div className="flex flex-col gap-2">
      {isBaseOnly && !baseAxisIsDim && baseOnlySizeOptions.length > 1 ? (
        <ExpandableSpec
          icon={specIcon("📐")}
          text={withImperialPerLine(baseOnlySizeOptions.join("\n"))}
          secondaryText={null}
          emphasized
          placeholder="Select Your Size"
          value={selDualSize != null ? Math.max(0, baseOnlySizeOptions.indexOf(selDualSize)) : null}
          onChange={(idx) => {
            if (idx < 0) {
              setSelDualSize(null);
              onMaterialChange?.(null, { base: selBase, top: null, size: null });
              return;
            }
            const s = baseOnlySizeOptions[idx] ?? null;
            setSelDualSize(s);
            let nextBase = selBase;
            if (s && nextBase && !variantsList.some((x: any) => matchesDual(x, nextBase, null, s))) {
              setSelBase(null);
              nextBase = null;
            }
            onMaterialChange?.(s, { base: nextBase, top: null, size: s });
          }}
        />
      ) : isDualAxis && dualSizeOptions.length > 0 && !frameSwatchesCoverLabels ? (
        <ExpandableSpec
          icon={specIcon(dualLabelsAreDimensions ? "📐" : "✦")}
          text={
            dualLabelsAreDimensions
              ? withImperialPerLine(dualSizeOptions.join("\n"))
              : dualSizeOptions.length === 1
              ? `${dualSizeOptions[0]} Frame`
              : dualSizeOptions.join("\n")
          }
          secondaryText={null}
          emphasized
          forceDropdown={!dualLabelsAreDimensions}
          placeholder={dualLabelsAreDimensions ? "Select Your Size" : (product.wood_label_override || product.variant_placeholder || (isRugProduct ? "Select Your Size" : "Select the Wood Finish"))}
          value={selDualSize != null ? Math.max(0, dualSizeOptions.indexOf(selDualSize)) : null}
          onChange={(idx) => {
            if (idx < 0) {
              clearAllDualSelections();
              return;
            }
            const s = dualSizeOptions[idx] ?? null;
            setSelDualSize(s);
            let nextBase = selBase;
            let nextTop = selTop;
            if (s && nextBase && !variantsList.some((x: any) => matchesDual(x, nextBase, nextTop, s))) { setSelBase(null); nextBase = null; }
            if (s && nextTop && !variantsList.some((x: any) => matchesDual(x, nextBase, nextTop, s))) { setSelTop(null); nextTop = null; }
            onMaterialChange?.(nextTop ?? nextBase ?? s, { base: nextBase, top: nextTop, size: s });
          }}
          disabledIndices={disabledDualSizeIdx}
          helperText={
            disabledDualSizeIdx.length > 0 && (selBase || selTop)
              ? `Some sizes aren't available with the current finish selection — greyed out.`
              : undefined
          }
        />
      ) : hasSingleAxisSplit ? (
        <ExpandableSpec
          icon={specIcon("📐")}
          text={withImperialPerLine(singleSizeOptions.join("\n"))}
          secondaryText={null}
          emphasized
          placeholder="Select Your Size"
          value={selSize != null ? Math.max(0, singleSizeOptions.indexOf(selSize)) : null}
          onChange={(idx) => {
            const s = singleSizeOptions[idx] ?? null;
            setSelSize(s);
            let nextMat = selMat;
            if (s && nextMat && !singleAxisParsed.some((p) => p.size === s && p.material === nextMat)) {
              setSelMat(null);
              nextMat = null;
            }
            const match = s
              ? singleAxisParsed.find((p) => p.size === s && (!nextMat || p.material === nextMat))
              : null;
            onMaterialChange?.((match?.variant.label || nextMat || null) as string | null);
          }}
          disabledIndices={disabledSizeIdx}
          helperText={
            disabledSizeIdx.length > 0 && selMat
              ? `Some sizes aren't offered in ${selMat} — greyed out.`
              : undefined
          }
        />
      ) : hasVariants && !isDualAxis && !isBaseOnly && singleAxisParsed.length > 1 && (() => {
        const seen = new Set<string>();
        const labels: string[] = [];
        for (const p of singleAxisParsed) {
          const raw = (p.variant.label || "").trim();
          if (!raw || seen.has(raw)) continue;
          seen.add(raw);
          labels.push(raw);
        }
        const dimCount = labels.filter(looksLikeDimension).length;
        const labelsAreDims = dimCount >= 2 && dimCount >= Math.ceil(labels.length / 2);
        const formatted = withImperialPerLine(labels.join("\n"));
        return labels.length > 1 && labelsAreDims ? (
          <ExpandableSpec
            icon={specIcon("📐")}
            text={formatted}
            emphasized
            placeholder="Select Your Size"
            value={selSize != null ? Math.max(0, labels.indexOf(selSize)) : null}
            onChange={(idx) => {
              const s = labels[idx] ?? null;
              setSelSize(s);
              const variant = s
                ? singleAxisParsed.find((p) => (p.variant.label || "").trim() === s)?.variant
                : null;
              const fullLabel = variant?.label || s || null;
              onMaterialChange?.(fullLabel, { size: fullLabel });
            }}
          />
        ) : product.dimensions && looksLikeDimension(product.dimensions) ? (
          <ExpandableSpec icon={specIcon("📐")} text={withImperialStacked(product.dimensions)} />
        ) : null;
      })()}

      {!hasVariants && product.dimensions && looksLikeDimension(product.dimensions) && (
        <ExpandableSpec icon={specIcon("📐")} text={withImperialStacked(product.dimensions)} />
      )}

      {hasVariants && isDualAxis && !baseAxisIsDim && !topAxisIsDim && !dualLabelsAreDimensions && physicalDimensions && looksLikeDimension(physicalDimensions) && (
        <ExpandableSpec icon={specIcon("📐")} text={withImperialStacked(physicalDimensions)} />
      )}

      {hasVariants && isBaseOnly && !baseAxisIsDim
        && baseOnlySizeOptions.length <= 1
        && !(baseOptions.length > 0 && baseOptions.every(looksLikeDimension))
        && baseOnlyDimensions && looksLikeDimension(baseOnlyDimensions) && (
        <ExpandableSpec icon={specIcon("📐")} text={withImperialStacked(baseOnlyDimensions)} />
      )}

      {isBaseOnly && baseAxisIsDim && (
        <ExpandableSpec
          icon={specIcon("📐")}
          text={withImperialPerLine(baseOptions.join("\n"))}
          placeholder={getBasePlaceholder(product)}
          singleValueLabel={formatVariantAxisLabel(product.base_axis_label) || undefined}
          emphasized
          value={selBase != null ? Math.max(0, baseOptions.indexOf(selBase)) : null}
          onChange={(idx) => {
            if (idx < 0) {
              setSelBase(null);
              onMaterialChange?.(null, { base: null, top: null, size: null });
              return;
            }
            const v = baseOptions[idx] ?? null;
            setSelBase(v);
            onMaterialChange?.(v, { base: v, top: null, size: null });
          }}
        />
      )}

      {isDualAxis && baseAxisIsDim && (
        <ExpandableSpec
          icon={specIcon("📐")}
          text={withImperialPerLine(baseOptions.join("\n"))}
          placeholder={getBasePlaceholder(product)}
          singleValueLabel={formatVariantAxisLabel(product.base_axis_label) || undefined}
          emphasized
          value={selBase != null ? Math.max(0, baseOptions.indexOf(selBase)) : null}
          onChange={(idx) => {
            if (idx < 0) {
              clearAllDualSelections();
              return;
            }
            const v = baseOptions[idx] ?? null;
            setSelBase(v);
            let nextTop = selTop;
            let nextSize = selDualSize;
            if (v && nextTop && !variantsList.some((x: any) => matchesDual(x, v, nextTop, nextSize))) { setSelTop(null); nextTop = null; }
            if (v && nextSize && !variantsList.some((x: any) => matchesDual(x, v, nextTop, nextSize))) { setSelDualSize(null); nextSize = null; }
            if (v && !nextTop) {
              const compatTops = topOptions.filter((t) => variantsList.some((x: any) => matchesDual(x, v, t, nextSize)));
              if (compatTops.length === 1) { setSelTop(compatTops[0]); nextTop = compatTops[0]; }
            }
            onMaterialChange?.(v, { base: v, top: nextTop, size: nextSize });
          }}
          disabledIndices={disabledBaseIdx}
          helperText={
            disabledBaseIdx.length > 0 && (selTop || selDualSize)
              ? `Some ${(getBasePlaceholder(product) || "base").toLowerCase().replace(/^select your /, "")} options aren't available with the current selection — greyed out.`
              : undefined
          }
        />
      )}

      {isBaseOnly && !baseAxisIsDim && !isFinishAxisLabel(baseAxisLabelRaw)
        && baseOptions.length > 0 && baseOptions.every(looksLikeDimension) && (
        <ExpandableSpec
          icon={specIcon("📐")}
          text={withImperialPerLine(baseOptions.join("\n"))}
          placeholder={getBasePlaceholder(product)}
          singleValueLabel={formatVariantAxisLabel(product.base_axis_label) || undefined}
          emphasized
          value={selBase != null ? Math.max(0, baseOptions.indexOf(selBase)) : null}
          onChange={(idx) => {
            if (idx < 0) {
              setSelBase(null);
              onMaterialChange?.(null, { base: null, top: null, size: null });
              return;
            }
            const v = baseOptions[idx] ?? null;
            setSelBase(v);
            onMaterialChange?.(v, { base: v, top: null, size: null });
          }}
        />
      )}

      {isDualAxis && !baseAxisIsDim && !isFinishAxisLabel(baseAxisLabelRaw)
        && baseOptions.length > 0 && baseOptions.every(looksLikeDimension) && (
        <ExpandableSpec
          icon={specIcon("📐")}
          text={withImperialPerLine(baseOptions.join("\n"))}
          placeholder={getBasePlaceholder(product)}
          singleValueLabel={formatVariantAxisLabel(product.base_axis_label) || undefined}
          emphasized
          value={selBase != null ? Math.max(0, baseOptions.indexOf(selBase)) : null}
          onChange={(idx) => {
            if (idx < 0) {
              clearAllDualSelections();
              return;
            }
            const v = baseOptions[idx] ?? null;
            setSelBase(v);
            let nextTop = selTop;
            let nextSize = selDualSize;
            if (v && nextTop && !variantsList.some((x: any) => matchesDual(x, v, nextTop, nextSize))) { setSelTop(null); nextTop = null; }
            if (v && nextSize && !variantsList.some((x: any) => matchesDual(x, v, nextTop, nextSize))) { setSelDualSize(null); nextSize = null; }
            if (v && !nextTop) {
              const compatTops = topOptions.filter((t) => variantsList.some((x: any) => matchesDual(x, v, t, nextSize)));
              if (compatTops.length === 1) { setSelTop(compatTops[0]); nextTop = compatTops[0]; }
            }
            onMaterialChange?.(v, { base: v, top: nextTop, size: nextSize });
          }}
          disabledIndices={disabledBaseIdx}
        />
      )}
    </div>
  );
};

const MotionAndDimensionsPanel: React.FC = () => {
  const { product, selBase, selTop, selDualSize, setSelDualSize, onMaterialChange } = useVariantSelectorsContext();
  const motionOptions = React.useMemo(
    () => resolveProductMotionOptions(product.size_variants),
    [product.size_variants],
  );
  const motion = motionValueFromVariantLabel(selDualSize);
  const initializedMotion = useRef(false);

  useEffect(() => {
    if (!motionOptions || initializedMotion.current) return;
    initializedMotion.current = true;
    const initialLabel = selDualSize || variantLabelForMotion(motionOptions, motion);
    if (!selDualSize) setSelDualSize(initialLabel);
    onMaterialChange?.(initialLabel, {
      base: selBase,
      top: selTop,
      size: initialLabel,
    });
  }, [motionOptions, motion, onMaterialChange, selBase, selDualSize, selTop, setSelDualSize]);

  if (!motionOptions) return <VariantDimensionsPanel />;

  return (
    <div className="flex flex-col gap-4">
      <ProductMotionSelector
        value={motion}
        onChange={(nextMotion) => {
          const label = variantLabelForMotion(motionOptions, nextMotion);
          setSelDualSize(label);
          onMaterialChange?.(label, { base: selBase, top: selTop, size: label });
        }}
      />
      <p className="font-body text-xs tracking-wide text-muted-foreground">
        {withImperialPerLine(motionOptions.dimensions)}
      </p>
    </div>
  );
};

const VariantSelectors: React.FC<{
  product: any;
  onMaterialChange?: (label: string | null, opts?: { base?: string | null; top?: string | null; size?: string | null; fromSwatch?: boolean }) => void;
  galleryActiveIndex?: number;
  finishMap?: Record<string, number> | null;
  onSwatchImagesChange?: (imageIndices: number[] | null, meta?: { committed?: boolean; swatchName?: string; jumpOnly?: boolean }) => void;
  onFinishesMissingImagesChange?: (names: string[]) => void;
}> = (props) => (
  <VariantSelectorsProvider {...props}>
    <VariantFinishSelectors />
    <VariantDimensionsPanel />
  </VariantSelectorsProvider>
);


/* ------------------------------------------------------------------ */
/*  Page component                                                     */
/* ------------------------------------------------------------------ */
const PublicProductPageContent: React.FC<{ presentation?: boolean }> = ({ presentation = false }) => {
  const { language, t } = usePublicLanguage();
  const { id: tradeProductId, slug: designerSlug, productSlug } = useParams<{ id?: string; slug?: string; productSlug: string }>();
  const navigate = useNavigate();
  const initialGallery = useCatalogueInitialGallery();
  const queryClient = useQueryClient();
  const location = useLocation();
  const isLegacyArnoldClamChairRoute =
    designerSlug === "arnold-madsen" &&
    /^clam-chair-(?:oiled-walnut|oiled-oak|fumed-oak)$/.test(productSlug || "");
  const {
    user,
    isTradeUser,
    isAdmin,
    isSuperAdmin,
    tradeStatus,
    applicationStatus,
    loading: authLoading,
  } = useAuth();
  /**
   * Single source of truth for "may see the Trade Workspace".
   * Verified trade role OR approved profile trade_status OR an approved
   * trade application OR an admin/super-admin account.
   */
  const hasTradeAccess = !presentation && (
    isTradeUser ||
    tradeStatus === "approved" ||
    applicationStatus === "approved" ||
    isAdmin ||
    isSuperAdmin);
  const [selectedFinishes, setSelectedFinishes] = useState<string[]>([]);
  const stateFrom = (location.state as { from?: string } | null)?.from;
  const isGridUrl = (p?: string | null) => !!p && /[?&](category|subcategory)=/.test(p);
  const storedFrom = typeof window !== "undefined" ? sessionStorage.getItem("product_from_path") : null;
  const fromPath = stateFrom || (isGridUrl(storedFrom) ? storedFrom! : undefined);

  useEffect(() => {
    if (isLegacyArnoldClamChairRoute) {
      navigate("/designers/dagmar-london/clam-chair", { replace: true });
      return;
    }
    if (stateFrom) {
      try { sessionStorage.setItem("product_from_path", stateFrom); } catch {}
    } else if (storedFrom && !isGridUrl(storedFrom)) {
      // Discard stale non-grid path
      try { sessionStorage.removeItem("product_from_path"); } catch {}
    }
  }, [isLegacyArnoldClamChairRoute, navigate, stateFrom, storedFrom]);
  const publicResult = useProductBySlug(designerSlug, presentation ? undefined : productSlug);
  const tradeResult = useTradeProductBySlug(presentation ? tradeProductId : undefined, presentation ? designerSlug : undefined, presentation ? productSlug : undefined);
  const data = (presentation ? tradeResult.data : publicResult.data) as { product: ProductRow; designer: { id: string; name: string; slug: string; biography: string; founder?: string | null }; relatedPicks: ProductRow[] } | null | undefined;
  const isLoading = presentation ? tradeResult.isLoading : publicResult.isLoading;
  const makerSource = useQuery({
    queryKey: ["public-product-maker-editorial", data?.designer.id],
    enabled: Boolean(data?.designer.id) && language === "id",
    queryFn: async () => {
      const { data: maker, error } = await supabase.from("designers")
        .select("id, slug, name, display_name, founder, specialty, biography, philosophy, notable_works")
        .eq("id", data!.designer.id).maybeSingle();
      if (error) throw error;
      return maker;
    },
    staleTime: 300_000,
  });
  const translatedMaker = useDesignerContentTranslation(makerSource.data ?? data?.designer);

  /**
   * One product = one indexable URL.
   *
   * The resolver deliberately accepts legacy / shortened / parent-house slugs
   * (e.g. `/designers/alexander-lamont/koi-carps` for `koi-carps-wall-art`),
   * which made several URLs render identical content and triggered Google's
   * "Duplicate, Google chose different canonical than user". Whenever the
   * current path is not the definitive one, replace it so the self-referencing
   * canonical always matches the URL Google should index.
   */
  const definitiveDesignerSlug = data?.designer?.slug || designerSlug;
  const definitiveProductSlug =
    data?.product?.slug ||
    (data?.product?.title
      ? slugify(data.product.title + (data.product.subtitle ? `-${data.product.subtitle}` : ""))
      : productSlug);

  useEffect(() => {
    if (presentation || isLegacyArnoldClamChairRoute) return;
    if (!definitiveDesignerSlug || !definitiveProductSlug) return;
    const basePath = englishPublicPath(location.pathname).startsWith("/products/")
      ? `/products/${definitiveProductSlug}`
      : `/designers/${definitiveDesignerSlug}/${definitiveProductSlug}`;
    const definitivePath = localizedPublicHref(basePath, prefixedLanguageOf(location.pathname) ?? "en");
    const currentPath = location.pathname.replace(/\/+$/, "") || "/";
    // Only canonicalize while the address is still this product's own URL.
    // While navigating away (e.g. to the designer profile), this page stays
    // mounted briefly; redirecting then would bounce the visitor back here.
    const lastSegment = decodeURIComponent(currentPath.split("/").pop() || "");
    if (!productSlug || lastSegment !== productSlug) return;
    if (currentPath !== definitivePath) {
      navigate(`${definitivePath}${location.search}`, { replace: true, state: location.state });
    }
  }, [
    presentation,
    definitiveDesignerSlug,
    definitiveProductSlug,
    isLegacyArnoldClamChairRoute,
    location.pathname,
    location.search,
    location.state,
    navigate,
  ]);
  const { data: visiblePublicRrp } = usePublicRrp(data?.product?.id);
  const localizedProductContent = useLocalizedProductContent(
    data?.product?.description,
    data?.product?.meta_description,
    !presentation && data?.product?.id
      ? { productId: data.product.id, sourceTable: "designer_curator_picks" }
      : undefined,
  );
  const localizedAltMaterials = useIndonesianMaterials(data?.product?.id, data?.product?.materials_description);
  const localizedDescription = localizedProductContent.description;
  const localizedMetaDescription = localizedProductContent.metaDescription;
  const designNotes = useProductDesignNotes(data?.product?.id);
  const presentationPricing = tradeResult.data?.pricing;
  const publicRrpRow = presentation ? {
    rrp_price_cents: presentationPricing?.rrp_price_cents ?? null,
    currency: presentationPricing?.currency ?? "EUR",
    price_unit: presentationPricing?.price_unit ?? null,
    price_prefix: presentationPricing?.price_prefix ?? null,
    rrp_size_variants: presentationPricing?.size_variants ?? null,
  } : visiblePublicRrp;
  const { data: relatedRrpMap = {} } = usePublicRrpMap((data?.relatedPicks || []).map((p: any) => p.id));
  // Display currency follows the header flag globally (listing ↔ detail parity).
  const { displayRow: displayRrpRow, toDisplayCents, displayCurrency: rrpDisplayCurrency } = usePublicRrpDisplay(publicRrpRow);
  const presentationPolicy = productDisplayPolicy(presentation, rrpDisplayCurrency);
  const catalogueRrpLabel = formatPublicRrp(displayRrpRow);
  // Price of the size/finish combination the visitor has currently selected.
  // `exact` = a single variant matched, so we drop the "From" prefix.
  const [selectedRrp, setSelectedRrp] = useState<{ cents: number; exact: boolean } | null>(null);
  // Same resolution against the product's own `size_variants` (available for
  // every product, not just publicly priced ones). Feeds the Trade Workspace so
  // the net price tracks the finish/size the member has selected.
  const [selectedVariantPrice, setSelectedVariantPrice] = useState<{ cents: number; exact: boolean } | null>(null);
  const rrpSelectionRef = useRef<{ base: string | null; top: string | null; size: string | null }>({
    base: null,
    top: null,
    size: null,
  });
  // Once the visitor has chosen a finish configuration, drop the catalogue
  // "From" prefix everywhere — both in the main price block and next to the
  // PLACE ORDER button / sticky bar. Only strip when the selection resolves
  // to a single price; a partial selection still spans multiple variants and
  // must keep "From <min>".
  const hasSelectedVariant = selectedRrp != null || selectedVariantPrice != null;
  const selectionIsExact = selectedRrp ? selectedRrp.exact : !!selectedVariantPrice?.exact;
  let displayRrpLabel = catalogueRrpLabel
    ? (selectedRrp
        ? formatPublicRrpCents(toDisplayCents(selectedRrp.cents), displayRrpRow, selectedRrp.exact ? "" : undefined) ||
          catalogueRrpLabel
        : catalogueRrpLabel)
    : null;
  if (displayRrpLabel && hasSelectedVariant && selectionIsExact) {
    displayRrpLabel = displayRrpLabel.replace(/^From\s+/i, "");
  }
  const localizedRrpLabel = translatePublicPrice(language, displayRrpLabel);


  // ---- Dev role-preview state (mock auth) -------------------------------

  // Until the dev dropdown is used, real auth drives the effective role.
  const { role: devRole, overridden: roleOverridden } = useUserRole();
  const { discountPct: tierDiscountPct, tierLabel: tradeTierLabel } = useTradeDiscount();
  const realRole: UserRole = !user
    ? "PUBLIC"
    : hasTradeAccess
      ? "TRADE_VERIFIED"
      : tradeStatus === "pending_review"
        ? "TRADE_UNVERIFIED"
        : "RETAIL_BUYER";
  const effectiveRole: UserRole = presentation ? "RETAIL_BUYER" : roleOverridden ? devRole : realRole;
  const isTradeVerifiedView = effectiveRole === "TRADE_VERIFIED";
  const isTradeUnverifiedView = effectiveRole === "TRADE_UNVERIFIED";
  const { data: protectedPricing } = useTradeProductPricing(data?.product?.id, !!user && hasTradeAccess);
  const chosenFinishKeys = selectedFinishes.map((finish) => finish.trim().toLocaleLowerCase()).filter(Boolean);
  const protectedVariantPrices = chosenFinishKeys.length
    ? (protectedPricing?.size_variants || [])
        .filter((variant) => {
          const axes = [variant.base, variant.top, variant.label]
            .map((axis) => (axis || "").trim().toLocaleLowerCase());
          return chosenFinishKeys.every((finish) => axes.includes(finish));
        })
        .map((variant) => Number(variant.price_cents))
        .filter((cents) => Number.isFinite(cents) && cents > 0)
    : [];
  const protectedVariantCents = protectedVariantPrices.length ? Math.min(...protectedVariantPrices) : null;

  // ---- Structured product data + reactive pricing math -------------------
  // Variant A is purely presentational: the numbers come from the container's
  // shared engine (ProductConfigContext) so the trade dashboard variant and
  // this editorial layout always resolve to identical figures.
  const productConfig = useProductConfigOptional();
  const productData = {
    id: data?.product?.id ?? "",
    name: data?.product?.title ?? "",
    // Base retail rate in minor units — the selected size/finish always wins so
    // the header tracks the same figure as the trade workspace block.
    baseRetailPriceCents:
      (isTradeVerifiedView ? protectedVariantCents : null) ??
      (selectedVariantPrice?.cents && selectedVariantPrice.cents > 0
        ? selectedVariantPrice.cents
        : selectedRrp?.cents) ??
      (isTradeVerifiedView ? Number(protectedPricing?.rrp_price_cents) || 0 : Number(publicRrpRow?.rrp_price_cents) || 0),
    // Real assigned tier discount (trade_tier_config) — never a mock rate.
    tradeDiscountMultiplier: tierDiscountPct || 0,
  };
  const hasFromPrefix = /^From\s+/i.test(displayRrpLabel || "");
  const priceCurrency = (isTradeVerifiedView ? protectedPricing?.currency || publicRrpRow?.currency : publicRrpRow?.currency || protectedPricing?.currency || "USD")?.toUpperCase() || "USD";

  // Publish the current selection's base rate + currency into the container so
  // both layout variants (and the quantity stepper) compute off one source.
  useEffect(() => {
    productConfig?.setBaseRetailPriceCents(productData.baseRetailPriceCents);
  }, [productConfig, productData.baseRetailPriceCents]);
  useEffect(() => {
    productConfig?.setCurrency(priceCurrency);
  }, [productConfig, priceCurrency]);

  const pricing = computeDisplayPrice(productData, effectiveRole, priceCurrency, hasFromPrefix);
  // Trade views get the same currency switcher as the Trade Portal product page.
  const [displayCurrency, setDisplayCurrency] = useTradeDisplayCurrency();
  const fxRates = useFxRates();
  const toDisplay = (cents: number) =>
    formatPriceConverted(cents, priceCurrency, displayCurrency, fxRates);
  const mockNetLabel =
    isTradeVerifiedView && pricing.netCents != null ? toDisplay(pricing.netCents) : pricing.netLabel;
  const mockNetDisplay =
    isTradeVerifiedView && mockNetLabel
      ? `${hasFromPrefix ? "From " : ""}${mockNetLabel}`
      : pricing.netDisplay;
  const retailPlainLabel =
    (isTradeVerifiedView && productData.baseRetailPriceCents > 0
      ? toDisplay(productData.baseRetailPriceCents)
      : null) ??
    pricing.retailFootnoteLabel ??
    (displayRrpLabel ? displayRrpLabel : null);



  // Commerce block visibility under the (possibly mocked) role.
  // Verified trade — mocked OR real auth — renders the exact same commerce
  // template. Non-trade signed-out visitors keep the public CTA.
  const showMockTradeCommerce = isTradeVerifiedView;
  // The sticky dock is the single commerce surface: retail buyers (signed out
  // OR signed in) see the standard RPP / "Price upon Request"; verified trade
  // accounts see their net trade price via showMockTradeCommerce instead.
  const showPublicCommerce =
    !presentation && !isTradeVerifiedView && (roleOverridden ? true : !authLoading);

  // On landing we intentionally show the catalogue-wide minimum ("From $X"),
  // not the price of the finish in the first photo — this encourages visitors
  // to browse the finishes to discover the full price range.
  const productId = data?.product?.id;




  const { isPinned, togglePin, items: compareItems } = useCompare();
  const { requireAuth, gateOpen, gateAction, closeGate } = useAuthGate();

  const [favIds, setFavIds] = useState(readFavs);
  const [relatedIndex, setRelatedIndex] = useState(0);
  const [bioExpanded, setBioExpanded] = useState(false);
  const [galleryActiveIndex, setGalleryActiveIndex] = useState<number | undefined>(undefined);
  // Active image index is part of the shared container state.
  useEffect(() => {
    productConfig?.setActiveImageIndex(galleryActiveIndex ?? 0);
  }, [productConfig, galleryActiveIndex]);
  // Bumped on every parent-initiated jump so the gallery re-syncs even when the
  // numeric index is identical to the previous one (e.g. re-selecting the same finish).
  const [galleryJumpNonce, setGalleryJumpNonce] = useState(0);
  // 1-based image indices owned by the currently selected finish swatch. When
  // set, the gallery shows ONLY those photos (e.g. Clam Chair: Walnut 1–7,
  // Oiled Oak 8–13, Fumed Oak 14–20) instead of the full 20-photo reel.
  const [swatchImageIndices, setSwatchImageIndices] = useState<number[] | null>(null);
  // True until FinishSelector reports whether this product's photos are split
  // per finish. While pending we show only the hero photo so the full mixed
  // reel never flashes before narrowing to the default finish group.
  const [finishGroupingPending, setFinishGroupingPending] = useState(true);
  useEffect(() => {
    if (!finishGroupingPending) return;
    const t = setTimeout(() => setFinishGroupingPending(false), 2500);
    return () => clearTimeout(t);
  }, [finishGroupingPending]);
  // Currently-selected wood/top finish swatches that lack mapped images —
  // appended to the bespoke concierge message so they aren't overlooked.
  const [finishesMissingImages, setFinishesMissingImages] = useState<string[]>([]);
  const isMobile = useIsMobile();
  const isPwa = isPwaStandaloneDisplay();
  const isMobileOrPwa = isMobile || isPwa;
  const [creationOpen, setCreationOpen] = useState(false);
  const galleryScrollRef = React.useRef<HTMLDivElement | null>(null);
  const productScrollRef = React.useRef<HTMLDivElement | null>(null);
  // State mirror of the scroll region so the shrink listener re-attaches once
  // the region mounts (it renders only after the product loads).
  const [productScrollEl, setProductScrollEl] = useState<HTMLDivElement | null>(null);
  const setProductScrollNode = React.useCallback((node: HTMLDivElement | null) => {
    productScrollRef.current = node;
    setProductScrollEl(node);
  }, []);
  // On mobile/PWA, when a finish selection updates the gallery image, only
  // scroll if the product image is genuinely off-screen above the viewport.
  // Never scroll when it's already (partly) visible — doing so pushed the
  // brand name, product title and price up out of view.
  useEffect(() => {
    if (galleryJumpNonce === 0) return;
    if (typeof window === "undefined") return;
    if (window.matchMedia("(min-width: 1024px)").matches) return;
    const el = galleryScrollRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const headerOffset = 80;
    // Visible enough already → leave the scroll position untouched.
    if (rect.bottom > headerOffset + 80 && rect.top < window.innerHeight) return;
    const scroller = productScrollRef.current;
    if (scroller) {
      scroller.scrollTo({
        top: Math.max(0, scroller.scrollTop + rect.top - headerOffset),
        behavior: "smooth",
      });
    }
  }, [galleryJumpNonce]);


  // Mobile/PWA: shrink the product image once the user scrolls past a small threshold.
  const [galleryCompact, setGalleryCompact] = useState(false);

  // The TRADE/RETAIL tab section was removed — the sticky bottom dock now
  // owns pricing/ordering for every audience, so it is always visible.

  // Keep the global header pinned while the compact product image is docked.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const isSmall = window.matchMedia("(max-width: 767px)").matches;
    setStickyProductBarActive(isSmall && galleryCompact);
    return () => setStickyProductBarActive(false);
  }, [galleryCompact]);








  
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  // Finish/size selection surfaced in the authenticated Trade Workspace and
  // injected into Felix's product context.
  // Swatch names currently DISPLAYED in the finish accordions (colourways).


  // Order lines merge these with the variant axis references so the basket
  // reads exactly what the shopper sees on the page.
  const [displayedFinishes, setDisplayedFinishes] = useState<{
    upholstery: string | null;
    base: string | null;
    top: string | null;
  }>({ upholstery: null, base: null, top: null });
  // Signed-out visitors get an elegant explainer instead of the gated PDF.
  const [specSheetLocked, setSpecSheetLocked] = useState(false);
  // Height of the gallery column captured before the collapse, so we can keep
  // the reading position visually stable when the image shrinks.
  const galleryHeightRef = useRef<number>(0);
  // Guard: after the collapse we programmatically scroll the page up by the
  // height the image lost. That lands the offset near the top, which would
  // otherwise trip the "expand again" branch and make the image bounce back to
  // full size. Lock the collapsed state for a moment so momentum scrolling and
  // the compensation itself cannot re-expand it.
  const compactLockUntilRef = useRef(0);
  // iOS may briefly report scrollY = 0 when momentum settles. Expansion is
  // therefore allowed only after a fresh gesture starts while already compact.
  const galleryCompactRef = useRef(false);
  const compactCanExpandRef = useRef(false);
  // Never collapse before the visitor has actually interacted: on landing the
  // browser can restore a previous scroll offset (or fire a transient scroll),
  // which would show the image already shrunken.
  const hasInteractedRef = useRef(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(min-width: 1024px)").matches) return;
    const armExpansion = () => {
      hasInteractedRef.current = true;
      if (galleryCompactRef.current) compactCanExpandRef.current = true;
    };
    // One layout read + one state pass per animation frame. Reading
    // getBoundingClientRect on every raw scroll tick forced a synchronous
    // reflow dozens of times per second on mobile.
    let ticking = false;
    const measure = () => {
      ticking = false;
      // Read whichever surface actually scrolls (inner region on phones,
      // window when the region is display:contents).
      const y = Math.max(productScrollEl?.scrollTop ?? 0, window.scrollY);
      const el = galleryScrollRef.current;
      // Hysteresis: collapse once the user has genuinely started reading,
      // expand again only right at the very top of the page.
      setGalleryCompact((prev) => {
        if (prev && Date.now() < compactLockUntilRef.current) return true;
        const next = prev
          ? !(compactCanExpandRef.current && y <= 2)
          : hasInteractedRef.current && y > 140;

        if (!prev && next) {
          const frame = document.querySelector(".product-image-frame") as HTMLElement | null;
          galleryHeightRef.current = frame?.getBoundingClientRect().height ?? 0;
          compactCanExpandRef.current = false;
        } else if (prev && !next) {
          compactCanExpandRef.current = false;
        }
        galleryCompactRef.current = next;
        return next;
      });
      if (el) {
        const rect = el.getBoundingClientRect();
        // Arm as soon as the product image has scrolled past the top edge.
        // (A header-relative threshold would oscillate, because arming hides the header.)
      }
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(measure);
    };
    measure();
    productScrollEl?.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("touchstart", armExpansion, { passive: true });
    window.addEventListener("touchmove", armExpansion, { passive: true });
    window.addEventListener("wheel", armExpansion, { passive: true });
    window.addEventListener("keydown", armExpansion);
    return () => {
      productScrollEl?.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("touchstart", armExpansion);
      window.removeEventListener("touchmove", armExpansion);
      window.removeEventListener("wheel", armExpansion);
      window.removeEventListener("keydown", armExpansion);
    };

  }, [productScrollEl]);

  // When the image collapses, the whole page shifts up by the height it lost.
  // Compensate the scroll offset by that delta so the designer name, product
  // title and price land directly under the collapsed image instead of being
  // skipped over. Never land back at 0 — that would re-expand the image.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!galleryCompact) return;
    const before = galleryHeightRef.current;
    galleryHeightRef.current = 0;
    if (!before) return;
    const frame = document.querySelector(".product-image-frame") as HTMLElement | null;
    if (!frame) return;
    const after = frame.getBoundingClientRect().height;
    const delta = after - before; // negative when it shrank
    if (delta < -4) {
      compactLockUntilRef.current = Date.now() + 600;
      const scroller = productScrollRef.current;
      if (scroller) scroller.scrollTo({ top: Math.max(32, scroller.scrollTop + delta) });
      else window.scrollTo({ top: Math.max(32, window.scrollY + delta) });
    }
  }, [galleryCompact]);













  useLayoutEffect(() => {
    if (isLoading || !data?.product) return;
    productScrollRef.current?.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [isLoading, data?.product?.id]);

  useEffect(() => {
    // Reset gallery to first image on product change — the route component is
    // reused across slug changes, so a stale activeIndex from the previous
    // product would persist (e.g. landing on picture 3).
    setGalleryActiveIndex(undefined);
  }, [designerSlug, productSlug]);

  useEffect(() => {
    const onSync = () => setFavIds(readFavs());
    window.addEventListener("public_favorites_changed", onSync);
    window.addEventListener("storage", onSync);
    return () => {
      window.removeEventListener("public_favorites_changed", onSync);
      window.removeEventListener("storage", onSync);
    };
  }, []);

  const toggleFavorite = (id: string) => {
    setFavIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      localStorage.setItem(LS_KEY, JSON.stringify([...next]));
      window.dispatchEvent(new Event("public_favorites_changed"));
      return next;
    });
  };

  // Data-driven finish → gallery image index mapping (shared with TradeProductPage).
  // MUST be declared before any early returns to keep React hook order stable.
  const productFinishMap = React.useMemo(
    () => buildProductFinishMap((data?.product as any)?.variant_image_map),
    [data]
  );

  const activeResult = presentation ? tradeResult : publicResult;
  if (activeResult.isError) return <CatalogueReadFailure onRetry={() => { void activeResult.refetch(); }} />;

  if (isLoading) {
    if (initialGallery) return <>{initialGallery}</>;
    return (
      <div className="min-h-[100dvh] bg-background">
        <Navigation />
        <div className="pt-[var(--header-h)]">
          <ProductDetailSkeleton variant="page" />
        </div>
      </div>
    );
  }

  // Deleted / invalid product id: serve the canonical 404 surface (noindex +
  // 404 status hints) instead of a 200 "not found" shell, which Google reports
  // as a Soft 404.
  if (!data) {
    return <NotFound />;
  }

  const { product, designer, relatedPicks } = data;
  const favorited = favIds.has(product.id);

  const designerDisplay = formatDesignerDisplayName(designer.name);
  const credits = productAttribution({ ...product, designerName: designerDisplay, brandName: designerDisplay, houseName: designer.founder });
  const isEcartProduct = isEcartReedition({
    designerName: designer.name,
    founder: designer.founder,
  });
  const curatorNotes = buildProductCuratorNotes({
    title: product.title,
    brandName: designerDisplay,
    description: product.description,
    dimensions: product.dimensions ?? undefined,
    category: product.category,
    subcategory: product.subcategory,
  });
  // Only hand-written, sourced notes are shown; description-derived or stock copy never is.
  const curatorNoteSections = designNotes.map((n, i) => ({ label: n.label as string, text: n.text, Icon: [Award, Compass, FileText, FileText][i] ?? FileText }));

  const compareItem: CompareItem = {
    pick: {
      title: product.title,
      subtitle: product.subtitle || undefined,
      image: product.image_url || "",
      hoverImage: product.hover_image_url || undefined,
      materials: product.materials ?? undefined,
      dimensions: product.dimensions ?? undefined,
      category: product.category || undefined,
      subcategory: product.subcategory || undefined,
    },
    designerName: designerDisplay,
    designerId: product.id,
    section: "designers",
  };

  const pinned = isPinned(product.title, product.id);
  const { rawSubcategory, normalizedSubcategory, normalizedParentCategory } =
    normalizeCategoryContext(product.subcategory);

  const fallbackGridParams = new URLSearchParams();
  if (product.category) fallbackGridParams.set("category", product.category);
  if (normalizedSubcategory) fallbackGridParams.set("subcategory", normalizedSubcategory);
  const fallbackGridQuery = fallbackGridParams.toString();
  const fallbackGridPath = `/designers${fallbackGridQuery ? `?${fallbackGridQuery}` : ""}`;

  // If admin has set gallery_images, use them as the sole source of truth (admin controls order & count).
  // Otherwise fall back to image_url + hover_image_url.
  const galleryFromAdmin = (product.gallery_images || []).filter(Boolean) as string[];
  const images = (galleryFromAdmin.length > 0
    ? galleryFromAdmin
    : Array.from(new Set([product.image_url, product.hover_image_url].filter(Boolean)))
  ) as string[];

  // The reel is never pruned by finish selection: the thumbnail track always
  // keeps the full master asset list. Selecting a finish simply slides the
  // main viewport to that variant's mapped index.
  const visibleImageIndices: number[] | null = null;
  const visibleImages = images;
  // One curatorial description for the lead photo, its gallery views and the structured data.
  const pieceAlt = pieceImageAlt({
    title: product.title,
    designerName: designerDisplay,
    materials: product.materials || localizedAltMaterials || product.materials_description,
    category: product.subcategory || product.category,
  }, language, t);
  const visibleActiveIndex = galleryActiveIndex;



  const subtitleEchoesTitle =
    !!product.subtitle &&
    (product.title.toLowerCase().includes(product.subtitle.toLowerCase()) ||
      product.subtitle.toLowerCase().includes(product.title.toLowerCase()));
  const pageTitle = `${product.title}${product.subtitle && !subtitleEchoesTitle ? ` ${product.subtitle}` : ""}${language === "zh-CN" ? " — " : " by "}${designerDisplay}`;
  const localizeCrumbs = (items: Crumb[]) => items.map((crumb) => crumb.label === product.title ? crumb : { ...crumb, label: t(crumb.label) });

  // Build brand summary from biography: strip media URLs (lines starting with http) and pipe-delimited captions.
  const brandSummary = (() => {
    const bio = sanitizeBiographyCitations(translatedMaker.content.biography);
    if (!bio) return "";
    const cleaned = bio
      .split(/\n+/)
      .map((line) => line.trim())
      .filter((line) => line && !/^https?:\/\//i.test(line.split("|")[0].trim()))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length <= 480) return cleaned;
    // Extend to the end of the sentence containing the 480-char mark so we never cut mid-thought.
    const sentenceEnd = cleaned.slice(480).search(/[.!?](\s|$)/);
    if (sentenceEnd !== -1) return cleaned.slice(0, 480 + sentenceEnd + 1).trim();
    return cleaned.slice(0, 480).replace(/\s+\S*$/, "") + "…";
  })();

  // Carousel: 3 visible at a time
  const visibleCount = 3;
  const maxIndex = Math.max(0, relatedPicks.length - visibleCount);
  const safeIndex = Math.min(relatedIndex, maxIndex);
  const visibleRelated = relatedPicks.slice(safeIndex, safeIndex + visibleCount);

  // (productFinishMap is declared above the early returns to keep hook order stable.)
  // galleryActiveIndex declared earlier (must precede early returns to keep hooks order stable).
  const handleMaterialChange = (
    label: string | null,
    opts?: { base?: string | null; top?: string | null; size?: string | null; fromSwatch?: boolean }
  ) => {
    // Mirror the selection into the trade workspace / Felix context.
    setSelectedFinishes(
      [opts?.base, opts?.top, opts?.size, !opts?.base && !opts?.top ? label : null]
        .map((v) => (v ? String(v).trim() : ""))
        .filter(Boolean)
    );
    // Detect a "clear selection" call: no label and no axis values.
    const isClear =
      !label &&
      (!opts || (!opts.base && !opts.top && !opts.size));
    if (isClear) {
      // Snap the gallery back to the primary product image (index 0) so the
      // hero visibly resets when the user clears their finish/material choice.
      rrpSelectionRef.current = { base: null, top: null, size: null };
      setSelectedRrp(null);
      setSelectedVariantPrice(null);
      setGalleryActiveIndex(0);
      setGalleryJumpNonce((n) => n + 1);
      return;
    }
    const variantsForAxes = product.size_variants || [];
    // Public RRP follows the selection: match every chosen axis value against
    // the variant's base/top/label, then show that variant's price (exact when
    // one variant matches, "From <min>" while the selection is still partial).
    {
      const norm = normFinish;
      const sameFinish = sameFinishName;



      // The size dropdown and the finish swatches keep independent state, so a
      // swatch event carries a stale size. Merge selections in the parent and
      // let the swatch only update base/top.
      const prev = rrpSelectionRef.current;
      const merged = {
        base: opts?.base ? String(opts.base) : prev.base,
        top: opts?.top ? String(opts.top) : prev.top,
        size: opts?.fromSwatch ? (prev.size ?? (opts?.size ? String(opts.size) : null)) : (opts?.size ? String(opts.size) : prev.size),
      };
      if (!opts?.base && !opts?.top && !opts?.size && label) merged.size = String(label);
      rrpSelectionRef.current = merged;

      const rrpVariants = (publicRrpRow?.rrp_size_variants || []) as any[];
      

      const keySets = [
        [merged.size, merged.base, merged.top],
        [merged.size, merged.top],
        [merged.size],
      ];
      let uniquePrices: number[] = [];
      for (const set of keySets) {
        const keys = set.filter(Boolean) as string[];
        if (!keys.length) continue;
        const matches = rrpVariants.filter((v) => {
          const fields = [v?.base, v?.top, v?.label].filter(Boolean);
          return keys.every((k) =>
            fields.some((f) => norm(f) === norm(k) || sameFinish(f, k))
          );
        });

        const priced = matches
          .map((v) => Number(v?.price_cents))
          .filter((c) => Number.isFinite(c) && c > 0);
        uniquePrices = Array.from(new Set(priced));
        if (uniquePrices.length) break;
      }
      setSelectedRrp(
        uniquePrices.length
          ? { cents: Math.min(...uniquePrices), exact: uniquePrices.length === 1 }
          : null,
      );

      // Trade Workspace price: same matching, but against the product's own
      // variant list so it resolves for every catalogue, not just public RRPs.
      const ownVariants = (product.size_variants || []) as any[];
      let ownPrices: number[] = [];
      for (const set of keySets) {
        const keys = set.filter(Boolean) as string[];
        if (!keys.length) continue;
        const matches = ownVariants.filter((v) => {
          const fields = [v?.base, v?.top, v?.label].filter(Boolean);
          return keys.every((k) =>
            fields.some((f) => norm(f) === norm(k) || sameFinish(f, k))
          );
        });
        const priced = matches
          .map((v) => Number(v?.price_cents))
          .filter((c) => Number.isFinite(c) && c > 0);
        ownPrices = Array.from(new Set(priced));
        if (ownPrices.length) break;
      }
      setSelectedVariantPrice(
        ownPrices.length
          ? { cents: Math.min(...ownPrices), exact: ownPrices.length === 1 }
          : null,
      );
    }
    const requiresBaseAndTopSelection =
      variantsForAxes.some((v: any) => v.base && String(v.base).trim()) &&
      variantsForAxes.some((v: any) => v.top && String(v.top).trim());

    // If the Base axis only offers one distinct value, treat it as implicitly
    // selected so picking just the Top still resolves the composite key.
    const distinctBases = Array.from(
      new Set(variantsForAxes.map((v: any) => (v.base || "").trim()).filter(Boolean))
    );
    const distinctTops = Array.from(
      new Set(variantsForAxes.map((v: any) => (v.top || "").trim()).filter(Boolean))
    );
    const effectiveOpts = opts ? { ...opts } : opts;
    if (requiresBaseAndTopSelection && effectiveOpts) {
      if (!effectiveOpts.base && distinctBases.length === 1) effectiveOpts.base = distinctBases[0];
      if (!effectiveOpts.top && distinctTops.length === 1) effectiveOpts.top = distinctTops[0];
    }
    if (requiresBaseAndTopSelection && effectiveOpts && (!effectiveOpts.base || !effectiveOpts.top)) {
      // Do not resolve partial Base/Top state through a single-axis fallback;
      // wait for a complete pairing, otherwise clearing one axis can show the
      // wrong mapped finish image.
      // Exception: when triggered by a swatch click, the FinishSelector owns
      // the image jump (via image_indices). Skipping the snap here prevents
      // swatches with an empty Image Range from getting stuck on picture 1.
      if (!opts?.fromSwatch) {
        setGalleryActiveIndex(0);
        setGalleryJumpNonce((n) => n + 1);
      }
      return;
    }
    // Prefer the composite Base|Top|Size key when present, then fall back to
    // Base|Top, then single-axis. Same canonical resolver as TradeProductPage
    // so hero, hover, and any related image always come from one source key.
    const idx = effectiveOpts && (effectiveOpts.base || effectiveOpts.top || effectiveOpts.size)
      ? resolveVariantImageIndex(productFinishMap, {
          base: effectiveOpts.base,
          top: effectiveOpts.top,
          size: effectiveOpts.size,
          label,
          variants: variantsForAxes as any,
          imageCount: images.length,
          requireCompletePair: requiresBaseAndTopSelection,
        })
      : resolveFinishImageIndex(productFinishMap, label, images.length);
    if (idx !== undefined) {
      setGalleryActiveIndex(idx);
      setGalleryJumpNonce((n) => n + 1);
    }
  };

  /**
   * "Place an Order" — publicly priced pieces go straight into the cart, the
   * rest fall back to the concierge enquiry flow (price upon request).
   */
  /**
   * Finish line for cart / checkout rows: variant axis references merged with
   * the swatch colourways displayed in the selector (e.g. "Sheepskin
   * SKANDILOCK — 09 Moonlight / Oiled Walnut"), then the implicit single
   * variant, then the materials line.
   */
  const buildOrderFinishLabel = (): string | null => {
    const variants = (product.size_variants || []) as Array<{ label?: string; base?: string; top?: string }>;
    const sel = rrpSelectionRef.current || { base: null, top: null, size: null };
    const single = variants.length === 1 ? variants[0] : null;
    const composed = composeOrderFinishLabel({
      base: sel.base || single?.base || null,
      top: sel.top || single?.top || null,
      size: sel.size || null,
      displayedBase: displayedFinishes.base,
      displayedTop: displayedFinishes.top,
      displayedUpholstery: displayedFinishes.upholstery,
    });
    return (
      composed ||
      (selectedFinishes.length ? selectedFinishes.join(" / ") : "") ||
      (single ? [single.base, single.top, single.label].filter(Boolean).join(" / ") : "") ||
      (product.materials || "").trim() ||
      null
    );
  };

  /**
   * Every selectable finish combination for this product — feeds the quote
   * form's finish selector so the client can change the preselected finish
   * without leaving the drawer. Dimension-like axis values are excluded.
   */
  const finishVariantEntries = (() => {
    const variants = (product?.size_variants || []) as Array<{
      label?: string;
      base?: string;
      top?: string;
      price_cents?: number;
    }>;
    const out: { label: string; priceLabel: string | null; imageUrl: string | null }[] = [];
    const seen = new Set<string>();
    for (const v of variants) {
      const parts = [v.base, v.top]
        .map((s) => (s || "").trim())
        .filter((s) => s && !looksLikeDimension(s));
      const label = parts.length
        ? parts.join(" / ")
        : (v.label || "").trim() && !looksLikeDimension((v.label || "").trim())
          ? (v.label || "").trim()
          : "";
      if (!label) continue;
      const k = label.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);

      const cents = Number(v.price_cents);
      const priceLabel =
        Number.isFinite(cents) && cents > 0
          ? formatPublicRrpCents(toDisplayCents(cents), displayRrpRow, "") || null
          : null;

      let imgIdx: number | undefined;
      if (productFinishMap) {
        const composite = variantImageKey(v.base, v.top, v.label);
        const mapped = productFinishMap[composite];
        if (typeof mapped === "number" && mapped >= 0 && mapped < images.length) imgIdx = mapped;
        if (imgIdx === undefined)
          imgIdx = resolveFinishImageIndex(productFinishMap, label, images.length);
      }

      out.push({
        label,
        priceLabel,
        imageUrl: imgIdx !== undefined ? images[imgIdx] ?? null : null,
      });
    }
    return out;
  })();

  const finishOptions = finishVariantEntries.map((f) => f.label);

  // Priced pieces with selectable finishes land with NO swatch chosen: the
  // sticky CTA invites a finish choice ("Select Finishes for Pricing" /
  // "Choose Finishes") until the visitor actually picks one.
  const needsFinishSelection =
    !isTradeVerifiedView &&
    !!displayRrpLabel &&
    finishOptions.length > 0 &&
    selectedFinishes.length === 0;


  /**
   * Writes the currently configured piece (finishes + quantity) into the
   * shared cart state without navigating — used by "Place Order", which then
   * slides open the "Your Selection" drawer. Returns false when the piece has
   * no public price (those fall back to the concierge enquiry route).
   */
  /**
   * Structured variant axes for server-side re-pricing — the free-text finish
   * label alone cannot resolve a dual-axis (base x top) price matrix.
   */
  const buildVariantSelection = () => {
    const variants = (product.size_variants || []) as Array<{ label?: string; base?: string; top?: string }>;
    const sel = rrpSelectionRef.current || { base: null, top: null, size: null };
    const single = variants.length === 1 ? variants[0] : null;
    return {
      base: sel.base || single?.base || null,
      top: sel.top || single?.top || null,
      size: sel.size || single?.label || null,
    };
  };

  const addConfiguredToCart = (qty = 1, mode: "add" | "update" = "add") => {
    const unit = selectedRrp?.cents || Number(publicRrpRow?.rrp_price_cents) || 0;
    if (!unit) return false;
    const key = addToCart({
      pickId: product.id,
      productSlug: productSlug || "",
      designerSlug: designer.slug,
      title: product.title,
      designerName: designerDisplay,
      finishLabel: buildOrderFinishLabel(),
      variant: buildVariantSelection(),
      imageUrl: images[galleryActiveIndex ?? 0] || images[0] || product.image_url || null,
      leadTime: product.lead_time || null,
      unitPriceCents: unit,
      currency: (publicRrpRow?.currency || "USD").toUpperCase(),
      origin: product.origin,
      quantity: mode === "update" ? 1 : Math.max(1, qty),
    });
    if (mode === "update") setCartQuantity(key, Math.max(1, qty));
    return true;
  };

  /**
   * Sticky banners: open the mini-cart instead of the account wall. The CTA
   * instance that owns the drawer performs the cart write (via onAddToCart),
   * so this only routes the intent.
   */
  const openSelectionDrawer = () => {
    const unit = selectedRrp?.cents || Number(publicRrpRow?.rrp_price_cents) || 0;
    if (!unit) {
      handlePlaceOrder();
      return;
    }
    window.dispatchEvent(new CustomEvent("ma:open-selection"));
  };

  const handlePlaceOrder = () => {
    const unit = selectedRrp?.cents || Number(publicRrpRow?.rrp_price_cents) || 0;
    if (!unit) {
      // No public price on this configuration: open the in-page quote sheet.
      // Place Order must never redirect to the Trade Account inquiry form.
      window.dispatchEvent(new CustomEvent("ma:open-quote"));
      return;
    }
    // Finish shown on the cart line: the user's explicit selection first, then
    // the piece's implicit finish (single-variant products never fire a change
    // event), then the materials line as a last resort.
    const finishLabel = buildOrderFinishLabel();

    addToCart({
      pickId: product.id,
      productSlug: productSlug || "",
      designerSlug: designer.slug,
      title: product.title,
      designerName: designerDisplay,
      finishLabel,
      variant: buildVariantSelection(),
      imageUrl: images[galleryActiveIndex ?? 0] || images[0] || product.image_url || null,
      leadTime: product.lead_time || null,
      unitPriceCents: unit,
      currency: (publicRrpRow?.currency || "USD").toUpperCase(),
      origin: product.origin,
    });
    navigate("/cart");
  };

  /**
   * Direct Stripe checkout (sticky bar "Place Order") — skips the cart page
   * entirely and sends the current piece + selected finish straight to Stripe.
   */
  const buildCheckoutLine = (quantity = 1) => {
    const unit = selectedRrp?.cents || Number(publicRrpRow?.rrp_price_cents) || 0;
    const finishLabel = buildOrderFinishLabel();
    return {
      unit,
      item: {
        pickId: product.id,
        productSlug: productSlug || "",
        designerSlug: designer.slug,
        title: product.title,
        designerName: designerDisplay,
        finishLabel,
        imageUrl: images[galleryActiveIndex ?? 0] || images[0] || product.image_url || null,
        leadTime: product.lead_time || null,
        quantity,
      },
    };
  };

  const startDirectCheckout = async (quantity = 1) => {
    const { unit, item } = buildCheckoutLine(quantity);
    if (!unit) {
      handlePlaceOrder();
      return;
    }
    const line = {
      title: item.title,
      designer: item.designerName,
      finishLabel: item.finishLabel,
      imageUrl: item.imageUrl,
      unitCents: unit,
      currency: (publicRrpRow?.currency || "USD").toLowerCase(),
      leadTime: item.leadTime,
      quantity: item.quantity,
      productPath: `/designers/${item.designerSlug}/${item.productSlug}`,
    };
    try {
      sessionStorage.setItem("ma_checkout_line", JSON.stringify(line));
    } catch { /* ignore */ }
    navigate("/checkout", { state: { line } });
  };


  const handleDirectCheckout = (quantity = 1) => {
    const { unit } = buildCheckoutLine(quantity);
    if (!unit) {
      handlePlaceOrder();
      return;
    }
    // Guest checkout by design — no account wall before Stripe.
    void startDirectCheckout(quantity);
  };






  // Shared secondary utility links (Favorite / Pin / Fabric & Finishes PDF).
  // Rendered inside the main commerce action panel on desktop, and as a
  // compact standalone row on mobile.
  const renderUtilityLinks = (extraClass = "") => {
    if (presentation) return null;
    const tradeApprovedFooter = !!user && hasTradeAccess;
    const otherSheets = product.pdf_urls?.filter((entry) => !/^fabric\s*(?:&|and)\s*finishes\b/i.test(entry.label));
    const hasSheet = !!(product.pdf_url || (otherSheets && otherSheets.length > 0));
    const utilityItem =
      "inline-flex items-center gap-1.5 font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground/80 transition-colors duration-200 hover:text-foreground";
    const iconClass = "shrink-0 text-muted-foreground/70";

    return (
      <div className={cn("flex flex-wrap items-center justify-center gap-x-10 gap-y-2 px-2", extraClass)}>
        <FavoriteFolderPicker pickId={product.id} align="start" side="top" requireAuth={requireAuth}>
          <button
            onClick={(e) => e.stopPropagation()}
            className={cn(
              utilityItem,
              favorited && "text-destructive hover:text-destructive"
            )}
          >
            <Heart size={12} strokeWidth={1.25} className={cn(iconClass, favorited && "fill-current")} />
            {t(favorited ? "Saved" : "Favorite")}
          </button>
        </FavoriteFolderPicker>

        <button
          onClick={() => {
            if (!user) {
              requireAuth(() => {}, "pin this piece to your selection");
              return;
            }
            togglePin(compareItem);
          }}
          className={cn(
            utilityItem,
            pinned && "text-[hsl(var(--gold))] hover:text-[hsl(var(--gold))]",
            user && compareItems.length >= 3 && !pinned && "opacity-40 pointer-events-none"
          )}
        >
          <Pin size={12} strokeWidth={1.25} className={cn(iconClass, pinned && "fill-current")} />
          {t(pinned ? "Pinned" : "Pin to Selection")}
        </button>

        {hasSheet ? (
          <SpecSheetButton
            pdfUrl={product.pdf_url}
            pdfUrls={otherSheets}
            brandName={designerDisplay}
            productName={product.title}
            variant="button"
            className={cn(utilityItem, "cursor-pointer")}
            icon={<FileText size={12} strokeWidth={1.25} className={iconClass} />}
            onBeforeOpen={() => {
              if (tradeApprovedFooter) return true;
              if (!user) {
                requireAuth(() => {}, "open this spec sheet");
                return false;
              }
              let allowed = false;
              requireAuth(() => { allowed = true; }, "download this spec sheet");
              return allowed;
            }}
          />
        ) : null}
        <FinishesPdfButton
          pickId={product.id}
          productName={product.title}
          brandName={designerDisplay}
          documents={product.pdf_urls}
          onBeforeDocumentOpen={() => {
            if (tradeApprovedFooter) return true;
            if (!user) {
              requireAuth(() => {}, "open this fabric document");
              return false;
            }
            let allowed = false;
            requireAuth(() => { allowed = true; }, "download this fabric document");
            return allowed;
          }}
          className={cn(utilityItem, "cursor-pointer")}
          icon={<Layers size={12} strokeWidth={1.25} className={iconClass} />}
        />
      </div>
    );
  };

  return (
    <div data-product-mode={presentation ? "presentation" : "public"} data-display-currency={presentationPolicy.currency} className="product-configurator-canvas min-h-[100dvh] overflow-x-hidden md:overflow-x-clip motion-safe:animate-fade-in">
      {(() => {
        const canonical = absoluteUrl(location.pathname);
        const ogImg = toOgImage(product.image_url || images[0] || null);
        const { title: englishMetaTitle, description: englishDescription } = productSeoText({
          name: product.title, maker: designerDisplay,
          description: product.description, materials: product.materials,
        });
        const chineseSeo = productChineseSeo(product.title, designerDisplay);
        const indonesianSeo = productIndonesianSeo(product.title, designerDisplay);
        const metaTitle = language === "zh-CN" ? chineseSeo.title : language === "id" ? indonesianSeo.title : englishMetaTitle;
        const desc = language === "id" && localizedMetaDescription && localizedMetaDescription !== product.meta_description
          ? localizedMetaDescription
          : language === "id" && localizedDescription !== product.description && localizedDescription
            ? productSeoText({ name: product.title, maker: designerDisplay, description: localizedDescription }).description
            : language === "zh-CN"
              ? localizedDescription !== product.description && localizedDescription
                ? productSeoText({ name: product.title, maker: designerDisplay, description: localizedDescription }).description
                : chineseSeo.description
              : language === "fr" && localizedDescription !== product.description && localizedDescription
                ? productSeoText({ name: product.title, maker: designerDisplay, description: localizedDescription }).description
                : language === "id" ? indonesianSeo.description : englishDescription;
        const ldDims = parseDimensions(product.dimensions);

        // ---- Offer ---------------------------------------------------------
        // Google's Product snippet / Merchant listing validators reject an
        // Offer without `price` + `priceCurrency`. We publish the public RRP
        // (the same figure the page prints) as a bare decimal string — no
        // currency symbol, no thousands separator. Pieces that are genuinely
        // "Price upon Request" carry no Offer node at all, which is valid
        // Product markup and keeps them out of merchant listing validation.
        const ldImages = (images.length ? images : [ogImg]).filter(
          (src): src is string => typeof src === "string" && /^https?:\/\//.test(src),
        );
        const ldPriceCents = Number(publicRrpRow?.rrp_price_cents) || 0;
        const ldOffer =
          ldPriceCents > 0
            ? {
                "@type": "Offer",
                price: (ldPriceCents / 100).toFixed(2),
                priceCurrency: (publicRrpRow?.currency || "EUR").toUpperCase(),
                availability: "https://schema.org/InStock",
                itemCondition: "https://schema.org/NewCondition",
                url: canonical,
                seller: { "@type": "Organization", name: "Maison Affluency" },
              }
            : undefined;

        const productLd = {
          "@context": "https://schema.org",
          "@type": "Product",
          name: product.title || pageTitle,
          description: desc,
          image: ldImages.length
            ? ldImages.map((url, index) => ({
                "@type": "ImageObject",
                url,
                contentUrl: url,
                caption: pieceGalleryImageAlt(pieceAlt, index, language),
                creator: { "@type": "Organization", name: designerDisplay },
                copyrightHolder: { "@type": "Organization", name: "Maison Affluency" },
                creditText: "Maison Affluency",
              }))
            : undefined,
          brand: { "@type": "Brand", name: designerDisplay },
          category: product.subcategory || product.category || undefined,
          material: product.materials || product.materials_description || undefined,
          sku: product.id,
          mpn: product.id,
          url: canonical,
          width: quantitativeValue(ldDims?.width, ldDims?.unit || "CMT"),
          depth: quantitativeValue(ldDims?.depth, ldDims?.unit || "CMT"),
          height: quantitativeValue(ldDims?.height, ldDims?.unit || "CMT"),
          offers: ldOffer,
        };

        const crumbsLd = {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "https://maisonaffluency.com" },
            { "@type": "ListItem", position: 2, name: "Designers", item: "https://maisonaffluency.com/designers" },
            { "@type": "ListItem", position: 3, name: designerDisplay, item: `https://maisonaffluency.com/designers/${designer.slug}` },
            { "@type": "ListItem", position: 4, name: product.title, item: canonical },
          ],
        };
        return (
          <>
          <SEOHead title={metaTitle} description={desc} />
          <Helmet key={location.pathname}>
            <meta property="og:type" content="product" />
            <meta property="og:site_name" content="Maison Affluency" />
            <meta data-public-localized="true" property="og:title" content={metaTitle} />
            <meta data-public-localized="true" property="og:description" content={desc} />
            <meta property="og:url" content={canonical} />
            <meta property="og:image" content={ogImg} />
            <meta property="og:image:width" content="1200" />
            <meta property="og:image:height" content="630" />
            <meta property="og:image:alt" content={`${product.title} by ${designerDisplay}`} />
            <meta name="twitter:card" content="summary_large_image" />
            <meta data-public-localized="true" name="twitter:title" content={metaTitle} />
            <meta data-public-localized="true" name="twitter:description" content={desc} />
            <meta name="twitter:image" content={ogImg} />
            <script type="application/ld+json">{JSON.stringify(productLd)}</script>
            <script type="application/ld+json">{JSON.stringify(crumbsLd)}</script>
          </Helmet>
          </>
        );
      })()}

      <div className="product-page-root flex h-[100dvh] min-h-[-webkit-fill-available] flex-col overflow-hidden bg-background text-foreground md:h-auto md:min-h-[100dvh] md:overflow-visible">
        {!presentation && <Navigation borderless />}

        {/* Desktop slim sticky purchase bar — price + button labels follow the
            effective role so it stays in sync with the sidebar action block.
            Hidden for verified trade: the full-width workspace strip below the
            product grid replaces it and removes the overlapping floating block. */}
        {!presentation && !isTradeVerifiedView && (
          <StickyPurchaseBar
            triggerId="main-product-image-container"
            image={images[0]}
            title={product.title}
            designer={designerDisplay}
            price={isTradeVerifiedView && mockNetDisplay ? mockNetDisplay : displayRrpLabel}
            currencyCode={isTradeVerifiedView && mockNetDisplay ? "Net Trade" : undefined}
            primaryLabel={isTradeVerifiedView ? "Add to Co-Pilot Workspace & Order" : !displayRrpLabel ? "Request a Bespoke Quote" : "Place Order"}
            secondaryLabel={null}
            onPlaceOrder={isTradeVerifiedView ? handleDirectCheckout : !displayRrpLabel ? () => window.dispatchEvent(new Event("ma:open-quote")) : openSelectionDrawer}
            placingOrder={checkoutLoading}
          />
        )}

        {/* Dev-only role preview switcher (never rendered in production builds) */}
        {!presentation && import.meta.env.DEV && typeof window !== "undefined" && ["localhost", "127.0.0.1"].includes(window.location.hostname) && <DevRoleToggle />}





        <div ref={setProductScrollNode} data-product-scroll-region className="product-page-scroll min-h-0 flex-1 overflow-x-hidden overflow-y-auto md:contents">
        <main className="w-full pt-[var(--header-h)] pb-0 md:pb-20 max-w-7xl mx-auto px-4 md:px-5 lg:px-8">
          <button
            type="button"
            onClick={() => navigate(fromPath || (presentation ? `/trade/gallery/${designer.slug}` : fallbackGridPath))}
            className="mb-4 hidden md:inline-flex items-center gap-1.5 font-body text-[11px] uppercase tracking-[0.12em] text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {t("Back")}

          </button>

          <div className="hidden md:block">
            <Breadcrumbs
              items={localizeCrumbs(buildProductBreadcrumbs({
                root: { label: t("Home"), to: "/" },
                category: product.category,
                subcategory: product.subcategory,
                title: product.title,
              }))}
              className="mb-6"
            />
          </div>

          {/* Mobile breadcrumbs — 1stdibs style: single line, "/" separators, no product title */}
          <div className="md:hidden -mt-2 mb-3">
            <Breadcrumbs
              items={localizeCrumbs(buildProductBreadcrumbs({
                root: { label: t("Home"), to: "/" },
                category: product.category,
                subcategory: product.subcategory,
                // omit title on mobile
              }))}
              variant="compact"
              linkLast
            />
          </div>


          <div className="flex flex-col lg:grid lg:grid-cols-2 gap-3 md:gap-8 lg:gap-16">
            <div
              id="main-product-image-container"
              className={cn(
                "relative -mx-4 md:mx-0 sticky top-[var(--header-h)] md:top-[calc(var(--header-h)+1rem)] h-fit self-stretch lg:self-start z-30 bg-background transition-[box-shadow,border-color] duration-300 ease-out transform-gpu will-change-transform",
                // Seal the sliver between the header bottom and --header-h so
                // page text can never bleed through while the image compacts.
                "before:absolute before:inset-x-0 before:bottom-full before:h-4 before:bg-background before:content-[''] md:before:content-none",
                galleryCompact && "border-b border-border/40 shadow-[0_8px_30px_rgba(0,0,0,0.05)]"
              )}
              ref={galleryScrollRef}
            >
              <ProductImageGallery
                images={visibleImages}
                alt={pieceAlt}
                activeIndex={visibleActiveIndex}
                activeIndexNonce={galleryJumpNonce}
                onIndexChange={(i) =>
                  setGalleryActiveIndex(visibleImageIndices ? (visibleImageIndices[i] ?? visibleImageIndices[0]) : i)
                }
                caption={product.gallery_captions?.[String(galleryActiveIndex ?? 0)] || null}
                compact={galleryCompact}
                pickId={product.id}
                firstImageBadge={null}


                overlay={!presentation &&
                  /* Favorite / studio save stays top-right. */
                  <div className="flex items-center gap-3">
                    {user && hasTradeAccess ? (
                      <CornerTooltip label={t("Save to Studio")} side="bottom" align="end">
                        <StudioSaveButton
                          pickId={product.id}
                          productTitle={product.title}
                          finishes={selectedFinishes}
                        />
                      </CornerTooltip>
                    ) : (
                      <CornerTooltip label={t(favorited ? "Saved to Favorites" : "Save to Favorites")} side="bottom" align="end">
                        <FavoriteFolderPicker pickId={product.id} align="end" side="bottom" requireAuth={requireAuth}>
                          <button
                            onClick={(e) => e.stopPropagation()}
                            aria-label={t(favorited ? "Saved to favorites" : "Add to favorites")}
                            className="flex h-10 w-10 min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full border border-border/50 bg-background/90 shadow-sm backdrop-blur-sm"
                          >
                            <Heart size={20} strokeWidth={1.5} className={cn(favorited ? "fill-destructive text-destructive" : "text-foreground/80")} />
                          </button>
                        </FavoriteFolderPicker>
                      </CornerTooltip>
                    )}
                  </div>
                }
                bottomRightOverlay={(() => {
                  // Bridge filenames are keyed off the raw designer name (e.g. "Apparatus Studio"),
                  // not the shortened display name — using designerDisplay produces a 404 link.
                  const shareUrl = buildPieceOgUrl(designer.name, product.title, product.subtitle);
                  return (
                    <CornerTooltip label={t("Share")} side="bottom" align="start">
                      <ShareMenu
                        url={shareUrl}
                        message={`${product.title} by ${designerDisplay} — Maison Affluency: ${shareUrl}`}
                        className="flex h-10 w-10 min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full border border-border/50 bg-background/90 shadow-sm backdrop-blur-sm text-foreground/80"
                        iconSize="w-[18px] h-[18px]"
                        iconVariant="ios"
                        showLabel={false}
                        imageUrl={images?.[galleryActiveIndex ?? 0] || images?.[0]}
                        imageName={`${product.title}-${designerDisplay}`}
                      />
                    </CornerTooltip>
                  );
                })()}
              />
              <PicturedFinishesStrip pickId={product.id} activeIndex={galleryActiveIndex} baseLabel={product.base_axis_label} topLabel={product.top_axis_label} biekeLayout={designer.slug === "bieke-casteleyn"} />




              {/* Mobile favourite/studio-save now rides inside the gallery frame
                  (see `overlay` above) so it can never detach from the photo. */}




              {!isMobileOrPwa && curatorNoteSections.length > 0 && (
                <section aria-label={t("Curator notes")} className="mt-7 border-t border-border/50 pt-5">
                  <h2 className="mb-3 font-display text-2xl italic text-foreground">{t("Curator Notes")}</h2>
                  {/* Product page: notes read vertically beneath the gallery; only the lead note is highlighted. */}
                  <div className="flex flex-col gap-4">
                    {curatorNoteSections.map(({ label, text, Icon }, noteIdx) => {
                      const isLead = noteIdx === 0;
                      return (
                        <article key={label} className={cn("group flex min-w-0 flex-col", isLead && "rounded-[2px] bg-muted px-4 py-2.5 border-l-2 border-l-accent")}>
                          <div
                            className={cn(
                              "mb-2 flex items-center justify-start gap-2"
                            )}
                          >

                            <Icon
                              className={cn(
                                "h-4 w-4 shrink-0 transition-colors duration-150 group-hover:text-foreground",
                                isLead ? "text-accent" : "text-muted-foreground/60"
                              )}
                              strokeWidth={1.25}
                            />
                            <h3
                              className={cn(
                                "font-body text-[10px] uppercase tracking-[0.2em] text-foreground",
                                isLead && "font-bold"
                              )}
                            >
                              {label}
                            </h3>
                          </div>
                          <p className="font-body text-sm italic leading-relaxed text-justify text-muted-foreground">
                            {text}
                          </p>
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}

            </div>


            <div className="relative z-0 flex flex-col gap-2 md:gap-6">
              {isMobileOrPwa ? (
                <>
                  {/* Mobile/PWA: Trade-first flow with finish selector below image. */}
                  <VariantSelectorsProvider
                    photoLedFinishes
                    product={product}
                    onMaterialChange={handleMaterialChange}
                    galleryActiveIndex={galleryActiveIndex}
                    finishMap={productFinishMap}
                    onSwatchImagesChange={(indices, meta) => {
                      if (!indices || indices.length === 0) {
                        setSwatchImageIndices(null);
                        return;
                      }
                      // The thumbnail rail always keeps every asset; picking a
                      // finish only jumps to its mapped photo.
                      setSwatchImageIndices(null);
                      setGalleryActiveIndex(Math.max(0, indices[0] - 1));
                      setGalleryJumpNonce((n) => n + 1);
                    }}
                    onFinishesMissingImagesChange={setFinishesMissingImages}
                    onDisplayedFinishesChange={setDisplayedFinishes}
                    onFinishGroupingResolved={() => setFinishGroupingPending(false)}
                  >
                    <div id="finish-selectors" className="flex flex-col gap-3 md:gap-5 order-2 scroll-mt-28">
                      <VariantFinishSelectors section="primary" />
                    </div>

                    <div className="flex flex-col gap-3 md:gap-5 order-3 md:order-5">
                      <VariantFinishSelectors section="supplemental" renderMaterialsDescription={false} />
                      {finishesMissingImages.length > 0 && (
                        <p className="font-body text-[11px] text-muted-foreground italic mt-1">
                          {language === "zh-CN" ? "以下饰面暂无参考图片：" : "No reference image on file for "}
                          <span className="text-foreground">{finishesMissingImages.join(", ")}</span>{language === "zh-CN" ? "。" : "."}
                          {language === "zh-CN" ? "我们将在您的咨询中注明，以便礼宾团队确认图片。" : "We'll note this on your enquiry so our concierge can confirm visuals."}
                        </p>
                      )}
                    </div>

                    <div className="min-w-0 pt-0 pb-1 md:py-5 order-1">
                      <div className="group inline-flex max-w-full flex-col items-start">
                        <Link
                          to={`${presentation ? "/trade/gallery" : "/designers"}/${designer.slug}`}
                          onClick={() => rememberProductBackRef(designer.slug, location.pathname + location.search)}
                          className="font-display text-[14px] uppercase tracking-[0.1em] text-foreground hover:text-foreground/80 transition-colors"
                        >
                          {credits.designer}
                        </Link>
                        <div className="mt-1 w-8 md:w-10 h-px bg-foreground/20 transition-all duration-500 ease-out group-hover:w-full md:group-hover:w-full motion-reduce:transition-none" aria-hidden="true" />
                      </div>
                      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 mt-2">
                        <h1 className="font-display font-normal text-[28px] leading-[1.15] tracking-[-0.01em]">
                          {credits.title}
                          {formatProductSubtitleLine(product.title, product.subtitle) && (
                            <span className="block mt-1 text-[0.8em] text-muted-foreground">
                              {formatProductSubtitleLine(product.title, product.subtitle)}
                            </span>
                          )}
                        </h1>
                        {credits.edition ? <span className="rounded-[1px] bg-muted px-2.5 py-1 font-body text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{credits.edition}</span> : null}
                      </div>

                      {isTradeVerifiedView && (
                        <div className="mt-4 flex justify-start">
                          <CurrencyToggle compact value={displayCurrency} onChange={setDisplayCurrency} />
                        </div>
                      )}
                    </div>

                    {/* Collection description — directly below the price/title block */}
                    <div className="order-2">
                      <MaterialsDescriptionBlock />
                    </div>

                    <div className="flex flex-col gap-3 md:gap-5 order-5 md:order-5">
                      <MotionAndDimensionsPanel />
                      <ShippingDetailsAccordion variant="row" />
                    </div>
                  </VariantSelectorsProvider>


                  <div className="order-6 md:order-6">
                    {(() => {
                      const handcrafted = formatHandcrafted(product.origin, product.lead_time);
                      if (!handcrafted) return null;
                      let originLine = handcrafted;
                      let leadLine: string | null = null;
                      const dotSplit = handcrafted.split(" · ");
                      if (dotSplit.length === 2) {
                        originLine = dotSplit[0];
                        leadLine = dotSplit[1];
                      } else {
                        const m = handcrafted.match(/^(Handcrafted in .+?)\s+in\s+(.+)$/i);
                        if (m) {
                          originLine = m[1];
                          leadLine = `Production lead time: ${m[2]}`;
                        }
                      }
                      return (
                        <>
                          <div className="border-b border-border/60 pb-2.5 md:pb-3 flex items-start">
                            <div className="font-body text-sm leading-relaxed text-muted-foreground font-normal">
                              <OriginStoryDrawer label={originLine} maker={designerDisplay} />

                              {leadLine && <p className="mt-0.5">{translatePublicControlText(language, leadLine)}</p>}
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  <div className="flex flex-col gap-3 md:gap-5 order-7 md:order-7">
                    {(() => {
                      const variants = (product.size_variants || []) as any[];
                      const upholstery = Array.from(
                        new Set(
                          variants
                            .map((v) => String(v?.top || v?.label || "").trim())
                            .filter(Boolean)
                        )
                      ).slice(0, 24);
                      return (
                        <PublicSpecTable
                          dimensions={product.dimensions}
                          materials={product.materials}
                          materialsDescription={(product as any).materials_description}
                          upholsteryOptions={product.is_upholstered ? upholstery : []}
                          sku={product.id}
                        />
                      );
                    })()}
                  </div>
                </>
              ) : (
                <>
                  {/* Desktop: restored classic layout. */}
                  <div className="min-w-0">
                    <div className="group inline-flex max-w-full flex-col items-start">
                      <Link
                        to={`${presentation ? "/trade/gallery" : "/designers"}/${designer.slug}`}
                        onClick={() => rememberProductBackRef(designer.slug, location.pathname + location.search)}
                        className="font-display text-[14px] uppercase tracking-[0.1em] text-foreground hover:text-foreground/80 transition-colors"
                      >
                        {credits.designer}
                      </Link>
                      <div className="mt-1 w-10 md:w-12 h-px bg-foreground/20 transition-all duration-500 ease-out group-hover:w-full md:group-hover:w-full motion-reduce:transition-none" aria-hidden="true" />
                    </div>
                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 mt-3">
                      <h1 className="font-display font-normal text-[28px] leading-[1.15] tracking-[-0.01em]">
                        {credits.title}
                        {formatProductSubtitleLine(product.title, product.subtitle) && (
                          <span className="block mt-1 text-[0.8em] text-muted-foreground">
                            {formatProductSubtitleLine(product.title, product.subtitle)}
                          </span>
                        )}
                      </h1>
                      {credits.edition ? <span className="rounded-[1px] bg-muted px-2.5 py-1 font-body text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{credits.edition}</span> : null}
                    </div>

                    {isTradeVerifiedView && (
                      <div className="mt-4 flex justify-end">
                        <CurrencyToggle compact value={displayCurrency} onChange={setDisplayCurrency} />
                      </div>
                    )}
                    {isTradeVerifiedView && mockNetDisplay ? (
                      <div className="mt-6">
                        <p className="font-body font-light text-base md:text-lg tabular-nums tracking-[0.01em]">
                          {hasFromPrefix && (
                            <span className="text-muted-foreground text-[11px] uppercase tracking-[0.22em] align-middle mr-2">{t("From")}</span>
                          )}
                          <span className="text-foreground align-middle">{mockNetLabel}</span>
                          <span className="ml-2 align-middle font-body text-[10px] uppercase tracking-[0.22em] text-muted-foreground">{t("Net Trade Price")}</span>
                        </p>
                        {retailPlainLabel && (
                          <p className="mt-1 font-body text-[11px] tracking-[0.04em] text-muted-foreground">
                            <span className="line-through decoration-muted-foreground/50">{t("Retail")}: {retailPlainLabel}</span>
                          </p>
                        )}
                      </div>
                    ) : displayRrpLabel ? (
                      <div data-felix-target={presentation ? "client-view-product-price" : undefined} className="mt-6">
                        {presentation ? <RetailPrice label={localizedRrpLabel} /> : <p className="font-body font-light text-base md:text-lg tabular-nums tracking-[0.01em]">
                          {(() => {
                            const visibleLabel = localizedRrpLabel || displayRrpLabel;
                            const spaceIdx = visibleLabel.indexOf(" ");
                            if (spaceIdx === -1) return <span className="text-foreground">{visibleLabel}</span>;
                            const prefix = visibleLabel.slice(0, spaceIdx);
                            const rest = visibleLabel.slice(spaceIdx + 1);
                            return (
                              <>
                                <span className="text-muted-foreground text-[11px] uppercase tracking-[0.22em] align-middle mr-2">{prefix}</span>
                                <span className="text-foreground align-middle">{rest}</span>
                              </>
                            );
                          })()}
                        </p>}
                        {isTradeUnverifiedView && (
                          <p className="mt-1.5 font-body text-[10px] uppercase tracking-[0.18em] text-amber-600">
                            {t("Trade Program Verification Pending")}
                          </p>
                        )}
                      </div>
                    ) : presentation ? <p data-felix-target="client-view-product-price" className="mt-6 font-body text-sm text-muted-foreground">{t("Price upon Request")}</p> : null}
                  </div>

                  <VariantSelectorsProvider
                    photoLedFinishes
                    product={product}
                    onMaterialChange={handleMaterialChange}
                    galleryActiveIndex={galleryActiveIndex}
                    finishMap={productFinishMap}
                    onSwatchImagesChange={(indices, meta) => {
                      if (!indices || indices.length === 0) {
                        setSwatchImageIndices(null);
                        return;
                      }
                      // The thumbnail rail always keeps every asset; picking a
                      // finish only jumps to its mapped photo.
                      setSwatchImageIndices(null);
                      setGalleryActiveIndex(Math.max(0, indices[0] - 1));
                      setGalleryJumpNonce((n) => n + 1);
                    }}
                    onFinishesMissingImagesChange={setFinishesMissingImages}
                    onDisplayedFinishesChange={setDisplayedFinishes}
                    onFinishGroupingResolved={() => setFinishGroupingPending(false)}
                  >
                    <MaterialsDescriptionBlock />

                    <div id="finish-selectors" className="flex flex-col gap-5 scroll-mt-28">
                      <VariantFinishSelectors renderMaterialsDescription={false} />
                      {finishesMissingImages.length > 0 && (
                        <p className="font-body text-[11px] text-muted-foreground italic mt-1">
                          {language === "zh-CN" ? "以下饰面暂无参考图片：" : "No reference image on file for "}
                          <span className="text-foreground">{finishesMissingImages.join(", ")}</span>{language === "zh-CN" ? "。" : "."}
                          {language === "zh-CN" ? "我们将在您的咨询中注明，以便礼宾团队确认图片。" : "We'll note this on your enquiry so our concierge can confirm visuals."}
                        </p>
                      )}
                    </div>

                    <MotionAndDimensionsPanel />

                    {!isTradeVerifiedView && <ShippingDetailsAccordion variant="row" />}

                    {/* Actions follow the complete finish, motion, and dimensions stack. */}
                    {showPublicCommerce && (
                      <ProductCommerceCta
                        productId={product.id}
                        rrpLabel={displayRrpLabel}
                        dock={false}
                        productTitle={product.title}
                        designerName={designerDisplay}
                        imageUrl={images[galleryActiveIndex ?? 0] || images[0] || product.image_url || null}
                        leadTime={product.lead_time}
                        onPlaceOrder={handleDirectCheckout}
                        onAddToCart={addConfiguredToCart}
                        placingOrder={checkoutLoading}
                        selectedFinishes={selectedFinishes}
                        finishSelectionRequired={needsFinishSelection}
                  orderFinishLabel={buildOrderFinishLabel()}
                  finishOptions={finishOptions}
                  finishVariants={finishVariantEntries}
                        redirectTo={location.pathname + location.search}
                        utilityLinks={renderUtilityLinks()}
                      />
                    )}

                    {/* Dev role preview — verified trade: in-flow net-price
                        action block with workspace / studio buttons. */}
                    {showMockTradeCommerce && (
                      <ProductCommerceCta
                        productId={product.id}
                        rrpLabel={displayRrpLabel}
                        tradeApproved
                        dock={false}
                        netLabelOverride={mockNetLabel}
                        retailLabelOverride={retailPlainLabel}
                        productTitle={product.title}
                        designerName={designerDisplay}
                        imageUrl={images[galleryActiveIndex ?? 0] || images[0] || product.image_url || null}
                        leadTime={product.lead_time}
                        onPlaceOrder={handleDirectCheckout}
                        placingOrder={checkoutLoading}
                        selectedFinishes={selectedFinishes}
                  orderFinishLabel={buildOrderFinishLabel()}
                  finishOptions={finishOptions}
                  finishVariants={finishVariantEntries}
                        redirectTo={location.pathname + location.search}
                        utilityLinks={renderUtilityLinks()}
                      />
                    )}

                  </VariantSelectorsProvider>

                  {presentation && product.lead_time?.trim() && (
                    <p className="font-body text-sm leading-relaxed text-muted-foreground">
                      {t("Production lead time:")} {translatePublicControlText(language, formatHandcrafted(null, product.lead_time) || product.lead_time)}
                    </p>
                  )}

                  {!isTradeVerifiedView && (() => {
                    // Commerce displays lead time in its action block; Presentation
                    // keeps it as a standalone detail above, without trade actions.
                    const handcrafted = formatHandcrafted(product.origin, null);
                    if (!handcrafted) return null;
                    return (
                      <>
                        <div className="border-b border-border/60 pb-3 flex items-start">
                          <div className="font-body text-sm leading-relaxed text-muted-foreground font-normal">
                            <p>{translatePublicControlText(language, handcrafted)}</p>
                          </div>
                        </div>
                      </>
                    );
                  })()}

                  <div className="flex flex-col gap-5">
                    {!isTradeVerifiedView && (() => {
                      const variants = (product.size_variants || []) as any[];
                      const upholstery = Array.from(
                        new Set(
                          variants
                            .map((v) => String(v?.top || v?.label || "").trim())
                            .filter(Boolean)
                        )
                      ).slice(0, 24);
                      return (
                        <PublicSpecTable
                          dimensions={product.dimensions}
                          materials={product.materials}
                          materialsDescription={(product as any).materials_description}
                          upholsteryOptions={product.is_upholstered ? upholstery : []}
                          sku={product.id}
                        />
                      );
                    })()}
                  </div>
                </>
              )}

              {/* Signed-in visitors. Verified trade members get the full
                  workspace (net pricing, availability, spec sheet + Felix);
                  everyone else signed in keeps the enquiry CTA. */}
              {!presentation && user && !roleOverridden && (() => {
                const returnTo = typeof window !== "undefined" ? location.pathname + location.search : "";
                const q = new URLSearchParams({
                  subject: `Price upon Request — ${product.title} by ${designerDisplay}`,
                  productId: product.id,
                  productSlug: productSlug || "",
                  productName: product.title || "",
                  designerName: designerDisplay || "",
                  back: returnTo || "",
                });
                const inquireHref = `/contact?${q.toString()}#contact`;

                const tradeApproved = hasTradeAccess;

                if (!tradeApproved && tradeStatus === "pending_review") {
                  return <TradePendingReviewCard />;
                }

                if (tradeApproved) {
                  // Desktop renders the full-width three-zone workspace below
                  // the main product grid (see below); mobile/PWA keeps the
                  // collapsed price block here, next to the finish selectors.
                  if (!isMobileOrPwa) return null;
                  return (
                    <div className="order-2">
                    <TradeWorkspace
                      compact
                      productId={product.id}
                      title={product.title}
                      designerDisplay={designerDisplay}
                      dimensions={product.dimensions}
                      materials={product.materials || (product as any).materials_description}
                      originLine={product.origin}
                      leadTime={product.lead_time}
                      selectedFinishes={selectedFinishes}
                      selectedVariantCents={productData.baseRetailPriceCents || null}
                      selectedVariantExact={!!selectedVariantPrice?.exact}
                      returnPath={returnTo}
                      pdfUrl={product.pdf_url}
                      pdfUrls={product.pdf_urls}
                      inquireHref={inquireHref}
                      felixUrl={typeof window !== "undefined" ? window.location.href : undefined}
                    />
                    </div>
                  );
                }

                return (
                  <div className="mt-2 space-y-2">
                    <button
                      type="button"
                      onClick={openSelectionDrawer}
                      className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-luxury-micro font-body text-[11px] md:text-xs uppercase tracking-[0.12em] transition-all w-full text-center bg-foreground text-background hover:bg-foreground/90"
                    >
                      {t("Place an Order")}
                    </button>
                  </div>
                );
              })()}


              {/* Signed-out spec sheet explainer — points back to the trade card. */}
              <Dialog open={specSheetLocked} onOpenChange={setSpecSheetLocked}>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle className="font-display text-xl">{t("Spec sheets are trade access")}</DialogTitle>
                    <DialogDescription className="font-body text-sm leading-relaxed">
                      {language === "zh-CN"
                        ? `${product.title} 的技术文档仅供已认证行业客户查看。请在上方登录，或申请行业客户权限——审核通常需要一至两天。`
                        : <>Technical documentation for the {product.title} is reserved for verified trade members. Sign in above, or apply for trade access — approval takes a day or two.</>}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Link
                      to={`/trade/login?redirect=${encodeURIComponent(location.pathname + location.search)}`}
                      className="inline-flex items-center justify-center px-5 py-3 rounded-luxury-micro bg-foreground text-background font-body text-[11px] uppercase tracking-[0.12em] hover:bg-foreground/90 transition-colors"
                    >
                      {t("Sign in to view")}
                    </Link>
                    <Link
                      to="/trade-program"
                      className="inline-flex items-center justify-center px-5 py-3 rounded-luxury-micro border border-foreground/40 text-foreground font-body text-[11px] uppercase tracking-[0.12em] hover:bg-foreground/5 transition-colors"
                    >
                      {t("Apply for trade access")}
                    </Link>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          {/* Verified trade — Zone 1/2/3 workspace (strip + Felix | specs),
              running full width directly below the main product view. */}
          {user && !roleOverridden && hasTradeAccess && !isMobileOrPwa && (() => {
            const returnTo = location.pathname + location.search;
            const q = new URLSearchParams({
              subject: `Price upon Request — ${product.title} by ${designerDisplay}`,
              productId: product.id,
              productSlug: productSlug || "",
              productName: product.title || "",
              designerName: designerDisplay || "",
              back: returnTo || "",
            });
            return (
              <TradeWorkspace
                productId={product.id}
                title={product.title}
                designerDisplay={designerDisplay}
                dimensions={product.dimensions}
                materials={product.materials || (product as any).materials_description}
                originLine={product.origin}
                leadTime={product.lead_time}
                selectedFinishes={selectedFinishes}
                selectedVariantCents={productData.baseRetailPriceCents || null}
                selectedVariantExact={!!selectedVariantPrice?.exact}
                returnPath={returnTo}
                pdfUrl={product.pdf_url}
                pdfUrls={product.pdf_urls}
                inquireHref={`/contact?${q.toString()}#contact`}
                felixUrl={typeof window !== "undefined" ? window.location.href : undefined}
              />
            );
          })()}

          {relatedPicks.length > 0 && (
            <div id="related-picks-section" className="mt-6 pt-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
                {/* Mobile-only heading: shown above the carousel */}
                <div className="lg:hidden order-1">
                  <p className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-2">
                    {t((product.subtitle || / by /i.test(product.title) || relatedPicks.some((rp) => rp.subtitle || / by /i.test(rp.title))) ? "From the Same Maker" : "From the Same Designer")}
                  </p>
                  <h2 className="flex flex-col items-start">
                    <Link
                      to={`${presentation ? "/trade/gallery" : "/designers"}/${designer.slug}`}
                      onClick={() => rememberProductBackRef(designer.slug, location.pathname + location.search)}
                      className="font-display text-[14px] uppercase tracking-[0.1em] text-foreground hover:text-foreground/80 transition-colors"
                    >
                      {designerDisplay}
                    </Link>
                    <span className="mt-2 w-8 md:w-10 h-px bg-foreground/20" aria-hidden="true" />
                  </h2>
                  {brandSummary && (() => {
                    const PREVIEW_LEN = 240;
                    const needsToggle = brandSummary.length > PREVIEW_LEN;
                    let preview = brandSummary;
                    if (needsToggle) {
                      const slice = brandSummary.slice(0, PREVIEW_LEN);
                      const sentenceMatch = slice.match(/.*[.!?](?=\s|$)/);
                      const lastSentenceEnd = sentenceMatch ? sentenceMatch[0].length : -1;
                      const lastSpace = slice.lastIndexOf(" ");
                      const cutIndex = lastSentenceEnd > 0 ? lastSentenceEnd : lastSpace > 0 ? lastSpace : PREVIEW_LEN;
                      preview = slice.slice(0, cutIndex).trim() + "…";
                    }
                    const shown = bioExpanded || !needsToggle ? brandSummary : preview;
                    return (
                      <div className="mt-4">
                        <p className="font-body text-sm text-foreground/75 leading-relaxed text-justify">
                          {renderParagraph(shown)}
                        </p>
                        {needsToggle && (
                          <button
                            type="button"
                            onClick={() => setBioExpanded((v) => !v)}
                            className="mt-2 inline-flex items-center gap-1 font-body text-[11px] uppercase tracking-[0.15em] text-foreground hover:text-primary transition-colors"
                          >
                            {t(bioExpanded ? "Read less" : "Read more")}
                            <ChevronDown
                              size={12}
                              className={cn("transition-transform duration-200", bioExpanded && "rotate-180")}
                            />
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Carousel: swipeable on mobile, paginated 3-up on desktop. */}
                <div className="lg:col-span-8 flex flex-col order-2 lg:order-2">
                  {relatedPicks.length > visibleCount && (
                    <div className="mb-3 hidden lg:flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => setRelatedIndex((i) => Math.max(0, i - 1))}
                        disabled={safeIndex === 0}
                        aria-label={t("Previous pieces")}
                        className="h-9 w-9 rounded-none border-border bg-background text-foreground hover:border-foreground"
                      >
                        <ChevronLeft size={16} strokeWidth={1.5} />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => setRelatedIndex((i) => Math.min(maxIndex, i + 1))}
                        disabled={safeIndex >= maxIndex}
                        aria-label={t("Next pieces")}
                        className="h-9 w-9 rounded-none border-border bg-background text-foreground hover:border-foreground"
                      >
                        <ChevronRight size={16} strokeWidth={1.5} />
                      </Button>
                    </div>
                  )}
                  {/* Mobile: native horizontal scroll-snap carousel */}
                  <div className="lg:hidden -mx-4 px-4">
                    <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {relatedPicks.map((rp) => (
                        <Link
                          key={rp.id}
                          to={`${presentation ? "/trade/products" : "/designers"}/${designer.slug}/${rp.slug || slugify(rp.title + (rp.subtitle ? `-${rp.subtitle}` : ""))}`}
                          state={{ from: location.pathname + location.search }}
                          className="group block shrink-0 basis-[70%] snap-start"
                          onTouchStart={() => prefetchPublicProductPage(queryClient, designer.slug, rp.slug || slugify(rp.title + (rp.subtitle ? `-${rp.subtitle}` : "")))}
                          onMouseEnter={() => prefetchPublicProductPage(queryClient, designer.slug, rp.slug || slugify(rp.title + (rp.subtitle ? `-${rp.subtitle}` : "")))}
                        >
                          <ProductPrefetchOnVisible
                            designerSlug={designer.slug}
                            productSlug={rp.slug || slugify(rp.title + (rp.subtitle ? `-${rp.subtitle}` : ""))}
                          />
                          <div className="relative aspect-square rounded-luxury-sharp overflow-hidden bg-muted/30 border border-border">
                            <CldPicture
                              src={rp.image_url}
                              alt={pieceImageAlt({ title: rp.title, designerName: designerDisplay }, language, t)}
                              className="absolute inset-0 w-full h-full object-cover" />
                          </div>
                          <div className="mt-2 text-center">
                            {rp.subtitle && (
                              <p className="font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground leading-tight line-clamp-1">
                                {rp.subtitle}
                              </p>
                            )}
                            <p className="font-body text-xs text-foreground mt-1 truncate">
                              {rp.title}
                            </p>
                            <p className="font-body text-[10px] text-muted-foreground tracking-wide mt-1">
                              {translatePublicPrice(language, formatPublicRrpForDestination((relatedRrpMap as any)[rp.id], rrpDisplayCurrency)) || t("Price upon Request")}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>

                  {/* Desktop: 3-up grid */}
                  <div className="hidden lg:grid grid-cols-3 gap-4 md:gap-6">
                    {visibleRelated.map((rp) => (
                      <Link
                        key={rp.id}
                        to={`${presentation ? "/trade/products" : "/designers"}/${designer.slug}/${rp.slug || slugify(rp.title + (rp.subtitle ? `-${rp.subtitle}` : ""))}`}
                        state={{ from: location.pathname + location.search }}
                        className="group block"
                        onMouseEnter={() => prefetchPublicProductPage(queryClient, designer.slug, rp.slug || slugify(rp.title + (rp.subtitle ? `-${rp.subtitle}` : "")))}
                        onFocus={() => prefetchPublicProductPage(queryClient, designer.slug, rp.slug || slugify(rp.title + (rp.subtitle ? `-${rp.subtitle}` : "")))}
                        onTouchStart={() => prefetchPublicProductPage(queryClient, designer.slug, rp.slug || slugify(rp.title + (rp.subtitle ? `-${rp.subtitle}` : "")))}
                      >
                        <ProductPrefetchOnVisible
                          designerSlug={designer.slug}
                          productSlug={rp.slug || slugify(rp.title + (rp.subtitle ? `-${rp.subtitle}` : ""))}
                        />
                        <div className="relative aspect-square rounded-luxury-sharp overflow-hidden bg-muted/30 border border-border group-hover:border-foreground/40 transition-colors">
                          <CldPicture
                            src={rp.image_url}
                            alt={pieceImageAlt({ title: rp.title, designerName: designerDisplay }, language, t)}
                            className={cn(
                              "absolute inset-0 w-full h-full object-cover transition-opacity duration-500",
                              rp.hover_image_url ? "group-hover:opacity-0" : "group-hover:scale-105"
                            )} />
                          {rp.hover_image_url && (
                            <CldPicture
                              src={rp.hover_image_url}
                              alt={pieceImageAlt({ title: rp.title, designerName: designerDisplay }, language, t)}
                              className="absolute inset-0 w-full h-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                          )}
                        </div>
                        <div className="mt-3 text-center">
                          {rp.subtitle && (
                            <p className="font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground leading-tight line-clamp-1">
                              {rp.subtitle}
                            </p>
                          )}
                          <p className="font-body text-[13px] text-foreground mt-1 truncate group-hover:text-foreground/70 transition-colors">
                            {rp.title}
                          </p>
                          <p className="font-body text-xs text-muted-foreground tracking-wide mt-1">
                            {translatePublicPrice(language, formatPublicRrpForDestination((relatedRrpMap as any)[rp.id], rrpDisplayCurrency)) || t("Price upon Request")}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>

                </div>

                {/* Brand summary — desktop column; mobile copy sits directly below the maker name. */}
                <div className="hidden lg:block lg:col-span-4 lg:pr-4 lg:order-1">
                  <div>
                    <p className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-2">
                      {t((product.subtitle || / by /i.test(product.title) || relatedPicks.some((rp) => rp.subtitle || / by /i.test(rp.title))) ? "From the Same Maker" : "From the Same Designer")}
                    </p>
                    <h2 className="flex flex-col items-start mb-5">
                      <Link
                        to={`${presentation ? "/trade/gallery" : "/designers"}/${designer.slug}`}
                        onClick={() => rememberProductBackRef(designer.slug, location.pathname + location.search)}
                        className="font-display text-[14px] uppercase tracking-[0.1em] text-foreground hover:text-foreground/80 transition-colors"
                      >
                        {designerDisplay}
                      </Link>
                      <span className="mt-2 w-8 md:w-10 h-px bg-foreground/20" aria-hidden="true" />
                    </h2>
                  </div>
                  {brandSummary && (
                    // Desktop: the full summary fits the carousel card height, so
                    // render it in full — no Read more toggle (mobile keeps one).
                    <div>
                      <p className="font-body text-sm text-foreground/75 leading-relaxed text-justify">
                        {renderParagraph(brandSummary)}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
          <div data-mobile-commerce-buffer className="h-24 md:hidden" aria-hidden="true" />
        </main>

        <Footer />
        </div>

      {/* One authoritative mobile dock, isolated from the scrolling product copy. */}
      {!showMockTradeCommerce && (
        <ProductCommerceCta
          productId={product.id}
          rrpLabel={displayRrpLabel}
          dockOnly
          fixedDock={presentation}
          productTitle={product.title}
          designerName={designerDisplay}
          imageUrl={images[galleryActiveIndex ?? 0] || images[0] || product.image_url || null}
          leadTime={product.lead_time}
          onPlaceOrder={handleDirectCheckout}
          onAddToCart={addConfiguredToCart}
          placingOrder={checkoutLoading}
          selectedFinishes={selectedFinishes}
          finishSelectionRequired={needsFinishSelection}
          orderFinishLabel={buildOrderFinishLabel()}
          finishOptions={finishOptions}
          finishVariants={finishVariantEntries}
          redirectTo={location.pathname + location.search}
        />
      )}
      {showMockTradeCommerce && (
        <ProductCommerceCta
          productId={product.id}
          rrpLabel={displayRrpLabel}
          tradeApproved
          dockOnly
          netLabelOverride={mockNetLabel}
          retailLabelOverride={retailPlainLabel}
          productTitle={product.title}
          designerName={designerDisplay}
          imageUrl={images[galleryActiveIndex ?? 0] || images[0] || product.image_url || null}
          leadTime={product.lead_time}
          onPlaceOrder={handleDirectCheckout}
          placingOrder={checkoutLoading}
          selectedFinishes={selectedFinishes}
          orderFinishLabel={buildOrderFinishLabel()}
          finishOptions={finishOptions}
          finishVariants={finishVariantEntries}
          redirectTo={location.pathname + location.search}
        />
      )}
      </div>
      <GalleryDetailsFloatingNav
        showAfterElementId="related-picks-section"
        azHref="/designers"
        allCategoriesHref={
          product?.category
            ? categoryUrl(product.category, product.subcategory ?? null)
            : undefined
        }
      />

      <AuthGateDialog open={gateOpen} onClose={closeGate} action={gateAction} />
    </div>
  );
};

const PublicProductPage: React.FC<{ presentation?: boolean }> = ({ presentation }) => (
  <UserRoleProvider>
    <PublicProductPageContent presentation={presentation} />
  </UserRoleProvider>
);

export default PublicProductPage;
