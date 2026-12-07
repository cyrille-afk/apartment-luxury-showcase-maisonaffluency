import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import { X, Scale, ShoppingCart, Check, FileDown, Heart, FolderOpen } from "lucide-react";
import LightboxDescriptionDropdown from "@/components/ui/LightboxDescriptionDropdown";
import { buildSpecSheetUrl } from "@/lib/specSheetUrl";
import { useCompare, type CompareItem } from "@/contexts/CompareContext";
import { useFavorites } from "@/hooks/useFavorites";
import TradeFavoriteFolderPicker from "@/components/trade/TradeFavoriteFolderPicker";

import AddToProjectPopover from "@/components/trade/AddToProjectPopover";
import ExpandableSpec from "@/components/ExpandableSpec";
import { formatDimensionsMultiline, formatImperialDimensions, withImperialPerLine } from "@/lib/formatDimensions";
import { formatHandcrafted } from "@/lib/formatHandcrafted";
import { looksLikeDimension } from "@/lib/rugPricing";
import { computeVariantAxes } from "@/lib/parseSizeVariants";
import { buildProductFinishMap, resolveVariantImageIndex } from "@/lib/variantImageMap";
import { getBasePlaceholder, getMaterialPlaceholder, getTopPlaceholder, isDimensionAxisLabel } from "@/lib/variantPlaceholders";
import { cn } from "@/lib/utils";
import { createPortal } from "react-dom";
import { useState, useMemo, useEffect, type ComponentProps } from "react";
import { useTradeProducts } from "@/hooks/useTradeProducts";
import { useIsMobile } from "@/hooks/use-mobile";
import SpecGlyph from "@/components/product/SpecGlyph";
import { FadeInImage } from "@/components/ui/FadeInImage";
import PicturedFinishesStrip from "@/components/product/PicturedFinishesStrip";

const specIcon = (symbol: string, className = "") => (
  <SpecGlyph symbol={symbol} className={className} />
);

const LightboxSpec = (props: ComponentProps<typeof ExpandableSpec>) => (
  <ExpandableSpec {...props} inlineHeights={false} />
);

export interface TradeProductLightboxItem {
  id: string;
  product_name: string;
  subtitle?: string;
  image_url: string | null;
  hover_image_url?: string;
  brand_name: string;
  materials?: string | null;
  materials_description?: string | null;
  dimensions?: string | null;
  lead_time?: string | null;
  origin?: string | null;
  description?: string | null;
  category?: string;
  subcategory?: string;
  pdf_url?: string | null;
  price?: string | null;
  /** Optional: priced variants (label/base/top + price_cents). When present, the
   *  lightbox shows each variant's price in the price block so users see how
   *  selecting a different finish/size changes the price. */
  size_variants?: { label?: string; base?: string; top?: string; price_cents?: number }[] | null;
  variant_placeholder?: string | null;
  base_axis_label?: string | null;
  top_axis_label?: string | null;
  currency?: string | null;
  /** Optional: full gallery + variant→image map so changing finish dropdowns swaps the displayed image. */
  gallery_images?: string[] | null;
  variant_image_map?: Record<string, number> | null;
  /** Per-image captions keyed by gallery_images index. */
  gallery_captions?: Record<string, string> | null;
}

interface TradeProductLightboxProps {
  product: TradeProductLightboxItem | null;
  onClose: () => void;
  onAddToQuote: (product: TradeProductLightboxItem) => void;
  isAdding?: boolean;
  isAdded?: boolean;
  onSelectRelated?: (product: TradeProductLightboxItem) => void;
  /** All available picks from same designer/brand — used for "More from" carousel */
  allPicks?: TradeProductLightboxItem[];
}

const TradeProductLightbox = ({ product, onClose, onAddToQuote, isAdding, isAdded, onSelectRelated, allPicks }: TradeProductLightboxProps) => {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { isPinned, togglePin, items: compareItems } = useCompare();
  const { isFavorited, toggleFavorite } = useFavorites();
  const isMobile = useIsMobile();
  const [showHoverImage, setShowHoverImage] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [hoverImageLoaded, setHoverImageLoaded] = useState(false);
  const [lastFavRealId, setLastFavRealId] = useState<string | null>(null);
  const [baseIdx, setBaseIdx] = useState<number | null>(null);
  const [topIdx, setTopIdx] = useState<number | null>(null);
  const [sizeIdx, setSizeIdx] = useState<number | null>(null);
  // Single-axis split (variants encode "size — material" in one label).
  const [singleSplitMatIdx, setSingleSplitMatIdx] = useState<number | null>(null);
  const [singleSplitSizeIdx, setSingleSplitSizeIdx] = useState<number | null>(null);
  const [swatchImageIdx, setSwatchImageIdx] = useState<number | null>(null);
  useEffect(() => {
    setSwatchImageIdx(null);
  }, [baseIdx, topIdx, sizeIdx, singleSplitMatIdx, singleSplitSizeIdx]);
  const prefersReducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(true);
  const requestClose = () => setVisible(false);
  const overlayMotion = prefersReducedMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.12, ease: "linear" as const } }
    : { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.25 } };
  const panelMotion = prefersReducedMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.12, ease: "linear" as const } }
    : {
        initial: { opacity: 0, y: 40, scale: 0.98 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: 20, scale: 0.98 },
        transition: { duration: 0.3, type: "spring" as const, stiffness: 300, damping: 30 },
      };


  // Reset image + variant states when product changes
  useEffect(() => {
    setImageLoaded(false);
    setImageFailed(false);
    setHoverImageLoaded(false);
    setShowHoverImage(false);
    setBaseIdx(null);
    setTopIdx(null);
    setSizeIdx(null);
    setSingleSplitMatIdx(null);
    setSingleSplitSizeIdx(null);
    setSwatchImageIdx(null);
  }, [product?.id]);

  // Get merged trade products at top level (hooks can't be inside useMemo)
  const { allProducts: tradeProds } = useTradeProducts();

  // Related products — prefer allPicks (excludes current + varies selection), fallback to trade catalog
  const relatedProducts = useMemo(() => {
    if (!product) return [];

    // If allPicks provided, filter out current and pick 4 different items
    if (allPicks && allPicks.length > 0) {
      const candidates = allPicks.filter(p => p.id !== product.id && p.image_url);
      const hash = product.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
      const offset = hash % Math.max(candidates.length, 1);
      const picked: TradeProductLightboxItem[] = [];
      for (let i = 0; i < Math.min(4, candidates.length); i++) {
        picked.push(candidates[(offset + i) % candidates.length]);
      }
      return picked;
    }

    // Fallback: trade catalog
    return tradeProds
      .filter(p => p.brand_name === product.brand_name && p.id !== product.id && p.image_url)
      .slice(0, 4)
      .map(p => ({
        id: p.id,
        product_name: p.product_name,
        subtitle: p.subtitle,
        image_url: p.image_url,
        hover_image_url: p.hover_image_url,
        brand_name: p.brand_name,
        materials: p.materials,
        materials_description: p.materials_description,
        dimensions: p.dimensions,
        lead_time: p.lead_time,
        origin: p.origin,
        category: p.category,
        subcategory: p.subcategory,
      } as TradeProductLightboxItem));
  }, [product, allPicks, tradeProds]);

  if (!product) return null;

  const canShowHoverImage = Boolean(product.hover_image_url) && !isMobile;
  const pinned = isPinned(product.product_name, product.id);
  const designerDisplay = product.brand_name.includes(" - ")
    ? product.brand_name.split(" - ")[0].trim()
    : product.brand_name;

  // Variant axes — drives Base/Top/Size dropdowns when size_variants are present
  const axes = computeVariantAxes(product.size_variants ?? []);
  const hasDualSize = axes.dualSizeOptions.length > 1;
  const variantsList = product.size_variants || [];
  const selectedBase = baseIdx != null && baseIdx >= 0 ? axes.baseOptions[baseIdx] : null;
  const selectedTop = topIdx != null && topIdx >= 0 ? axes.topOptions[topIdx] : null;
  const selectedSize = sizeIdx != null && sizeIdx >= 0 ? axes.dualSizeOptions[sizeIdx] : null;
  const matchesDual = (
    v: { label?: string; base?: string; top?: string },
    b: string | null,
    t: string | null,
    s: string | null,
  ) =>
    (b == null || (v.base || "").trim() === b) &&
    (t == null || (v.top || "").trim() === t) &&
    (s == null || (v.label || "").trim() === s);
  const disabledBaseIdx = axes.isDualAxis && selectedSize
    ? axes.baseOptions.map((b, i) => (variantsList.some((v) => matchesDual(v, b, null, selectedSize)) ? -1 : i)).filter((i) => i >= 0)
    : [];
  const disabledTopIdx = axes.isDualAxis && selectedSize
    ? axes.topOptions.map((t, i) => (variantsList.some((v) => matchesDual(v, null, t, selectedSize)) ? -1 : i)).filter((i) => i >= 0)
    : [];
  const disabledDualSizeIdx = axes.isDualAxis && (selectedBase || selectedTop)
    ? axes.dualSizeOptions.map((s, i) => (variantsList.some((v) => matchesDual(v, selectedBase, selectedTop, s)) ? -1 : i)).filter((i) => i >= 0)
    : [];
  const clearAllDualSelections = () => {
    setBaseIdx(null);
    setTopIdx(null);
    setSizeIdx(null);
  };
  const currencySymbol = (() => {
    switch ((product.currency || "EUR").toUpperCase()) {
      case "USD": return "$";
      case "GBP": return "£";
      case "EUR": default: return "€";
    }
  })();

  // Find the matching variant for the current selection
  const selectedVariant = (() => {
    if (!axes.hasVariants) return null;
    const variants = product.size_variants || [];
    if (axes.isDualAxis) {
      if (!selectedBase || !selectedTop || (hasDualSize && !selectedSize)) return null;
      return variants.find(v =>
        (v.base || "").trim() === selectedBase &&
        (v.top || "").trim() === selectedTop &&
        (!hasDualSize || (v.label || "").trim() === selectedSize)
      ) || null;
    }
    if (axes.isBaseOnly) {
      const base = baseIdx != null && baseIdx >= 0 ? axes.baseOptions[baseIdx] : null;
      if (!base) return null;
      return variants.find(v => (v.base || "").trim() === base) || null;
    }
    // Single-axis split (size × material encoded in label)
    if (axes.hasSingleAxisSplit) {
      const mat = singleSplitMatIdx != null && singleSplitMatIdx >= 0 ? axes.singleMaterialOptions[singleSplitMatIdx] : null;
      const size = singleSplitSizeIdx != null && singleSplitSizeIdx >= 0 ? axes.singleSizeOptions[singleSplitSizeIdx] : null;
      if (!mat && !size) return null;
      const match = axes.singleAxisParsed.find(
        (p) => (!mat || p.material === mat) && (!size || p.size === size),
      );
      return match?.variant || null;
    }
    // single-axis label
    if (sizeIdx != null && sizeIdx >= 0) {
      return variants[sizeIdx] || null;
    }
    return null;
  })();

  const livePrice = selectedVariant?.price_cents
    ? `${currencySymbol}${(selectedVariant.price_cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
    : product.price;

  // Resolve the gallery image to display based on the user's variant pick.
  // Falls back to the product's primary image when no mapping applies.
  const galleryImages = Array.isArray(product.gallery_images) ? product.gallery_images.filter(Boolean) : [];
  const finishMap = buildProductFinishMap(product.variant_image_map);
  const effectiveBase = selectedBase ?? (axes.isDualAxis && axes.baseOptions.length === 1 ? axes.baseOptions[0] : null);
  const effectiveTop = selectedTop ?? (axes.isDualAxis && axes.topOptions.length === 1 ? axes.topOptions[0] : null);
  const effectiveSize = selectedSize ?? (axes.isDualAxis && hasDualSize && axes.dualSizeOptions.length === 1 ? axes.dualSizeOptions[0] : null);
  const variantImageIdx = finishMap && galleryImages.length > 0
    ? resolveVariantImageIndex(finishMap, {
        base: effectiveBase,
        top: effectiveTop,
        size: effectiveSize,
        label: axes.hasSingleAxisSplit ? (selectedVariant?.label || null) : undefined,
        variants: variantsList,
        imageCount: galleryImages.length,
        requireCompletePair: axes.isDualAxis,
      })
    : undefined;
  const activeImageIdx = swatchImageIdx ?? variantImageIdx;
  const activeImageUrl =
    (activeImageIdx !== undefined ? galleryImages[activeImageIdx] : null) || product.image_url;



  const compareItem: CompareItem = {
    pick: {
      title: product.product_name,
      subtitle: product.subtitle,
      image: product.image_url || "",
      hoverImage: product.hover_image_url,
      materials: product.materials ?? undefined,
      dimensions: product.dimensions ?? undefined,
      category: product.category,
      subcategory: product.subcategory,
    },
    designerName: designerDisplay,
    designerId: product.id,
    section: "designers",
    price: product.price,
  };

  return createPortal(
    <AnimatePresence onExitComplete={onClose}>
      {visible && (
      <motion.div
        key="tp-lightbox-overlay"
        {...overlayMotion}
        className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-stretch md:items-center justify-center md:p-8"
        onClick={requestClose}
      >
        <motion.div
          {...panelMotion}
          className="relative max-w-4xl w-full h-[100dvh] md:h-auto md:max-h-[90vh] flex flex-col md:flex-row bg-background/85 backdrop-blur-xl md:rounded-xl rounded-none shadow-2xl overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Mobile header: drag indicator + close */}
          <div className="md:hidden sticky top-0 z-20 flex items-center justify-between px-4 pt-3 pb-2 bg-background/90 backdrop-blur-sm border-b border-border/60">
            <div className="w-8" />
            <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
            <button
              onClick={requestClose}
              className="p-2 rounded-full bg-foreground/15 text-foreground hover:bg-foreground/25 transition-all"
              aria-label={frenchCopy("Close")}
            >
              <X size={18} />
            </button>
          </div>
          {/* Desktop close button */}
          <button
            onClick={requestClose}
            className="hidden md:flex absolute top-3 right-3 z-20 p-2 rounded-full bg-foreground/10 text-foreground hover:bg-foreground/20 transition-all"
            aria-label={frenchCopy("Close")}
          >
            <X size={18} />
          </button>

          {/* Image */}
          <div className="w-full min-w-0 md:w-1/2 flex flex-col">
          <div
            className="relative w-full flex-1 md:min-h-[400px] md:h-auto bg-muted/30 flex items-center justify-center shrink-0 p-2 md:p-8"
            onMouseEnter={() => {
              if (canShowHoverImage && swatchImageIdx === null) setShowHoverImage(true);
            }}
            onMouseLeave={() => setShowHoverImage(false)}
          >
            {activeImageUrl ? (
              <>
                {!imageLoaded && !imageFailed && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-16 h-16 rounded-lg bg-muted animate-pulse" />
                  </div>
                )}
                {imageFailed && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="font-body text-sm text-muted-foreground"><FrenchText text={"Image unavailable"} /></span>
                  </div>
                )}
                <img
                  key={activeImageUrl}
                  src={activeImageUrl}
                  alt={product.product_name}
                  onLoad={() => {
                    setImageLoaded(true);
                    setImageFailed(false);
                  }}
                  onError={() => {
                    setImageFailed(true);
                    setImageLoaded(true);
                    setShowHoverImage(false);
                  }}
                  className={cn(
                    "w-full h-full object-contain transition-opacity duration-300",
                    imageFailed
                      ? "opacity-0"
                      : !imageLoaded
                        ? "opacity-0"
                        : showHoverImage && canShowHoverImage && hoverImageLoaded
                          ? "opacity-0"
                          : "opacity-100"
                  )}
                />
                {canShowHoverImage && product.hover_image_url && (
                  <img
                    src={product.hover_image_url}
                    alt={frenchTemplate("__MA_VALUE_0__ in context", [product.product_name])}
                    onLoad={() => setHoverImageLoaded(true)}
                    onError={() => setHoverImageLoaded(false)}
                    className={cn(
                      "absolute inset-0 w-full h-full object-contain pointer-events-none transition-opacity duration-300",
                      showHoverImage && hoverImageLoaded ? "opacity-100" : "opacity-0"
                    )}
                  />
                )}
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="font-body text-sm text-muted-foreground"><FrenchText text={"No image"} /></span>
              </div>
            )}

            {/* Image caption */}
            {(() => {
              const idx = activeImageIdx ?? 0;
              const cap = product.gallery_captions?.[String(idx)];
              return cap ? (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 max-w-[85%]">
                  <span className="font-body text-[11px] text-muted-foreground bg-background/80 backdrop-blur-sm px-3 py-1 rounded-full border border-border/30 block text-center whitespace-nowrap overflow-hidden text-ellipsis">
                    {cap}
                  </span>
                </div>
              ) : null;
            })()}

            {/* Description overlay on image */}
            <div className="absolute top-3 right-3 z-20">
              <LightboxDescriptionDropdown description={product.description} />
            </div>

            {/* Mobile: secondary action icons overlaid on image bottom-left */}
            <div className="md:hidden absolute bottom-3 left-3 z-10 flex gap-3.5">
              <TradeFavoriteFolderPicker
                productId={product.id}
                meta={{
                  product_name: product.product_name,
                  brand_name: product.brand_name,
                  category: product.category,
                  image_url: product.image_url,
                  dimensions: product.dimensions ?? undefined,
                  materials: product.materials ?? undefined,
                }}
                align="start"
                side="top"
              >
                <button
                  onClick={(e) => e.stopPropagation()}
                  title={product && isFavorited(product.id) ? frenchCopy("Manage folders") : frenchCopy("Favorite")}
                  className={cn(
                    "flex items-center justify-center w-9 h-9 rounded-full backdrop-blur-md transition-all shadow-md",
                    product && isFavorited(product.id)
                      ? "bg-destructive/80 text-white"
                      : "bg-background/70 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Heart size={15} className={cn(product && isFavorited(product.id) && "fill-current")} />
                </button>
              </TradeFavoriteFolderPicker>


              {product && isFavorited(product.id) && (
                <AddToProjectPopover productId={lastFavRealId || product.id} productName={product.product_name}>
                  <button
                    title={frenchCopy("Add to Project")}
                    className="flex items-center justify-center w-9 h-9 rounded-full bg-background/70 backdrop-blur-md text-muted-foreground hover:text-foreground transition-all shadow-md"
                  >
                    <FolderOpen size={15} />
                  </button>
                </AddToProjectPopover>
              )}

              <button
                onClick={() => togglePin(compareItem)}
                title={pinned ? frenchCopy("Pinned") : frenchCopy("Pin to Selection")}
                className={cn(
                  "flex items-center justify-center w-9 h-9 rounded-full backdrop-blur-md transition-all shadow-md",
                  pinned
                    ? "bg-[hsl(var(--gold))]/80 text-white"
                    : "bg-background/70 text-muted-foreground hover:text-foreground",
                  compareItems.length >= 3 && !pinned && "opacity-40 pointer-events-none"
                )}
              >
                <Scale size={15} />
              </button>

              {product.pdf_url && (
                <a
                  href={buildSpecSheetUrl(product.pdf_url, designerDisplay, product.product_name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={frenchCopy("Spec Sheet")}
                  className="flex items-center justify-center w-9 h-9 rounded-full bg-[hsl(var(--pdf-red))] backdrop-blur-md text-white transition-all shadow-md"
                >
                  <FileDown size={15} />
                </a>
              )}
            </div>
          </div>

          <div className="px-2 pb-2 md:px-8 md:pb-8">
            <PicturedFinishesStrip pickId={product.id} activeIndex={showHoverImage && hoverImageLoaded && canShowHoverImage ? galleryImages.indexOf(product.hover_image_url || "") : activeImageIdx ?? galleryImages.indexOf(activeImageUrl || "")} baseLabel={product.base_axis_label} topLabel={product.top_axis_label} biekeLayout={designerDisplay.toLowerCase() === "bieke casteleyn"} />
          </div>
          </div>
          {/* Details */}
          <div className="flex-1 p-5 md:p-8 flex flex-col gap-3 md:gap-4 overflow-y-auto">
            <div>
              <p className="font-body text-[10px] uppercase tracking-[0.15em] text-[hsl(var(--gold))]">
                {designerDisplay}
              </p>
              <h2 className="font-display text-lg md:text-2xl text-foreground mt-1 leading-tight">
                {product.subtitle
                  ? `${product.product_name} ${product.subtitle}`
                  : product.product_name}
              </h2>
            </div>

            <div className="flex flex-col">
              {axes.hasVariants && axes.isDualAxis ? (
                <>
                  {hasDualSize && (
                    <LightboxSpec
                      icon={specIcon("📐")}
                      text={withImperialPerLine(axes.dualSizeOptions.join("\n"))}
                      placeholder={frenchCopy("Select Your Size")}
                      emphasized
                      value={sizeIdx}
                      onChange={(idx) => {
                        if (idx < 0) {
                          clearAllDualSelections();
                          return;
                        }
                        const nextSize = axes.dualSizeOptions[idx] ?? null;
                        if (nextSize && selectedBase && !variantsList.some((v) => matchesDual(v, selectedBase, selectedTop, nextSize))) setBaseIdx(null);
                        if (nextSize && selectedTop && !variantsList.some((v) => matchesDual(v, selectedBase, selectedTop, nextSize))) setTopIdx(null);
                        setSizeIdx(idx);
                      }}
                      disabledIndices={disabledDualSizeIdx}
                    />
                  )}
                  <LightboxSpec
                    icon={specIcon(((axes.baseOptions.length > 0 && axes.baseOptions.every(looksLikeDimension)) || isDimensionAxisLabel(product.base_axis_label)) ? "📐" : "⬗")}
                    text={withImperialPerLine(axes.baseOptions.join("\n"))}
                    placeholder={getBasePlaceholder(product)}
                    emphasized
                    value={baseIdx}
                    onChange={(idx) => {
                      if (idx < 0) {
                        clearAllDualSelections();
                        return;
                      }
                      const nextBase = axes.baseOptions[idx] ?? null;
                      let nextTop = selectedTop;
                      let nextSize = selectedSize;
                      if (nextBase && nextTop && !variantsList.some((v) => matchesDual(v, nextBase, nextTop, nextSize))) {
                        setTopIdx(null);
                        nextTop = null;
                      }
                      if (nextBase && nextSize && !variantsList.some((v) => matchesDual(v, nextBase, nextTop, nextSize))) {
                        setSizeIdx(null);
                        nextSize = null;
                      }
                      if (nextBase && !nextTop) {
                        const compatTopIdx = axes.topOptions.findIndex((t) => variantsList.some((v) => matchesDual(v, nextBase, t, nextSize)));
                        if (compatTopIdx >= 0 && axes.topOptions.filter((t) => variantsList.some((v) => matchesDual(v, nextBase, t, nextSize))).length === 1) {
                          setTopIdx(compatTopIdx);
                        }
                      }
                      setBaseIdx(idx);
                    }}
                    disabledIndices={disabledBaseIdx}
                  />
                  <LightboxSpec
                    icon={specIcon(((axes.topOptions.length > 0 && axes.topOptions.every(looksLikeDimension)) || isDimensionAxisLabel(product.top_axis_label)) ? "📐" : "⬗")}
                    text={withImperialPerLine(axes.topOptions.join("\n"))}
                    placeholder={getTopPlaceholder(product)}
                    emphasized
                    value={topIdx}
                    onChange={(idx) => {
                      if (idx < 0) {
                        clearAllDualSelections();
                        return;
                      }
                      const nextTop = axes.topOptions[idx] ?? null;
                      let nextBase = selectedBase;
                      let nextSize = selectedSize;
                      if (nextTop && nextBase && !variantsList.some((v) => matchesDual(v, nextBase, nextTop, nextSize))) {
                        setBaseIdx(null);
                        nextBase = null;
                      }
                      if (nextTop && nextSize && !variantsList.some((v) => matchesDual(v, nextBase, nextTop, nextSize))) {
                        setSizeIdx(null);
                        nextSize = null;
                      }
                      if (nextTop && !nextBase) {
                        const compatBaseIdx = axes.baseOptions.findIndex((b) => variantsList.some((v) => matchesDual(v, b, nextTop, nextSize)));
                        if (compatBaseIdx >= 0 && axes.baseOptions.filter((b) => variantsList.some((v) => matchesDual(v, b, nextTop, nextSize))).length === 1) {
                          setBaseIdx(compatBaseIdx);
                        }
                      }
                      setTopIdx(idx);
                    }}
                    disabledIndices={disabledTopIdx}
                  />
                </>
              ) : axes.hasVariants && axes.isBaseOnly ? (
                <LightboxSpec
                  icon={specIcon("⬗")}
                  text={withImperialPerLine(axes.baseOptions.join("\n"))}
                  placeholder={getBasePlaceholder(product)}
                  emphasized
                  value={baseIdx}
                  onChange={setBaseIdx}
                />
              ) : axes.hasVariants && axes.hasSingleAxisSplit ? (
                <>
                  <LightboxSpec
                    icon={specIcon("📐")}
                    text={withImperialPerLine(axes.singleSizeOptions.join("\n"))}
                    placeholder={frenchCopy("Select Your Size")}
                    emphasized
                    value={singleSplitSizeIdx}
                    onChange={(idx) => setSingleSplitSizeIdx(idx < 0 ? null : idx)}
                  />
                  <LightboxSpec
                    icon={specIcon("⬗")}
                    text={axes.singleMaterialOptions.join("\n")}
                    placeholder={frenchCopy("Select your finish")}
                    emphasized
                    value={singleSplitMatIdx}
                    onChange={(idx) => setSingleSplitMatIdx(idx < 0 ? null : idx)}
                  />
                </>
              ) : axes.hasVariants ? (
                <LightboxSpec
                  icon={specIcon("📐")}
                  text={withImperialPerLine((product.size_variants || []).map(v => v.label || "").filter(Boolean).join("\n"))}
                  placeholder={getMaterialPlaceholder(product)}
                  emphasized
                  value={sizeIdx}
                  onChange={setSizeIdx}
                />
              ) : (
                <>
                  {product.dimensions && looksLikeDimension(product.dimensions) && (
                    <LightboxSpec
                      icon={specIcon("📐")}
                      text={withImperialPerLine(product.dimensions)}
                      emphasized
                      placeholder={frenchCopy("Select Your Size")}
                    />
                  )}
                  {product.materials && (
                    <LightboxSpec
                      icon={specIcon("⬗")}
                      text={product.materials}
                      placeholder={frenchCopy("Select your finish")}
                      autoSplit
                    />
                  )}
                </>
              )}
              {product.materials_description?.trim() && (
                <LightboxSpec
                  icon={specIcon("⬗")}
                  text={product.materials_description.trim()}
                  emphasized
                />
              )}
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
                  <div className="mt-2 border-t border-b border-border/60 py-4 flex items-start gap-5">
                    {specIcon("✦", "mt-0.5")}
                    <div className="font-body text-sm leading-relaxed text-muted-foreground font-normal">
                      <p>{originLine}</p>
                      {leadLine && <p className="mt-0.5">{leadLine}</p>}
                    </div>
                  </div>
                );
              })()}
            </div>


            {livePrice && (
              <p className="font-display text-base md:text-lg text-accent font-semibold">
                {livePrice}
              </p>
            )}

            {/* Actions */}
            <div className="mt-auto pt-3 md:pt-4 flex flex-col gap-2">
              {/* Primary CTA */}
              <button
                onClick={() => onAddToQuote(product)}
                disabled={isAdding}
                className={cn(
                  "flex items-center justify-center gap-2 px-5 py-3 rounded-md font-body text-xs uppercase tracking-[0.12em] transition-all w-full",
                  isAdded
                    ? "bg-emerald-600 text-white"
                    : "bg-foreground text-background hover:bg-foreground/90",
                  "disabled:opacity-60"
                )}
              >
                {isAdding ? (
                  <DotCircleLoader size="sm" />
                ) : isAdded ? (
                  <Check size={14} />
                ) : (
                  <ShoppingCart size={14} />
                )}
                {isAdded ? frenchCopy("Added to Quote") : frenchCopy("Add to Quote")}
              </button>

              {/* Secondary actions — desktop only (mobile icons are on the image) */}
              <div className="hidden md:flex gap-2">
                {/* Favorite */}
                <TradeFavoriteFolderPicker
                  productId={product.id}
                  meta={{
                    product_name: product.product_name,
                    brand_name: product.brand_name,
                    category: product.category,
                    image_url: product.image_url,
                    dimensions: product.dimensions ?? undefined,
                    materials: product.materials ?? undefined,
                  }}
                  align="start"
                  side="top"
                >
                  <button
                    onClick={(e) => e.stopPropagation()}
                    title={product && isFavorited(product.id) ? frenchCopy("Manage folders") : frenchCopy("Favorite")}
                    className={cn(
                      "flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md font-body text-xs uppercase tracking-[0.12em] transition-all border",
                      product && isFavorited(product.id)
                        ? "border-destructive/30 text-destructive bg-destructive/10"
                        : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
                    )}
                  >
                    <Heart size={13} className={cn(product && isFavorited(product.id) && "fill-current")} />
                    {product && isFavorited(product.id) ? frenchCopy("Saved") : frenchCopy("Favorite")}
                  </button>
                </TradeFavoriteFolderPicker>


                {/* Add to Project */}
                {product && isFavorited(product.id) && (
                  <AddToProjectPopover productId={lastFavRealId || product.id} productName={product.product_name}>
                    <button
                      title={frenchCopy("Add to Project")}
                      className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md font-body text-xs uppercase tracking-[0.12em] transition-all border border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
                    >
                      <FolderOpen size={13} />
                      <FrenchText text={"Add to Project"} /></button>
                  </AddToProjectPopover>
                )}

                {/* Pin to Selection */}
                <button
                  onClick={() => togglePin(compareItem)}
                  title={pinned ? frenchCopy("Pinned") : frenchCopy("Pin to Selection")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md font-body text-xs uppercase tracking-[0.12em] transition-all border",
                    pinned
                      ? "bg-[hsl(var(--gold))]/10 border-[hsl(var(--gold))] text-[hsl(var(--gold))]"
                      : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30",
                    compareItems.length >= 3 && !pinned && "opacity-40 pointer-events-none"
                  )}
                >
                  <Scale size={13} />
                  {pinned ? frenchCopy("Pinned") : frenchCopy("Pin to Selection")}
                </button>

                {/* Spec Sheet */}
                {product.pdf_url && (
                  <a
                    href={buildSpecSheetUrl(product.pdf_url, designerDisplay, product.product_name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={frenchCopy("Spec Sheet")}
                    className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md font-body text-xs uppercase tracking-[0.12em] transition-all border border-[hsl(var(--pdf-red))]/30 text-[hsl(var(--pdf-red))] hover:bg-[hsl(var(--pdf-red))]/10 hover:border-[hsl(var(--pdf-red))]"
                  >
                    <FileDown size={13} />
                    <FrenchText text={"Spec Sheet"} /></a>
                )}
              </div>

              {/* More from this brand */}
              {relatedProducts.length > 0 && (
                <div className="pt-4 border-t border-border">
                  <p className="font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground mb-3">
                    <FrenchText text={"More from "} />{designerDisplay}
                  </p>
                  <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-hide">
                    {relatedProducts.map(rp => (
                      <button
                        key={rp.id}
                        onClick={() => onSelectRelated?.(rp)}
                        className="shrink-0 w-20 group"
                      >
                        <FadeInImage
                          wrapperClassName="aspect-square rounded-md bg-muted/30 border border-border group-hover:border-foreground/30 transition-colors"
                          src={rp.image_url!}
                          alt={rp.product_name}
                          className="object-cover"
                          loading="lazy"
                        />
                        <p className="font-body text-[9px] text-muted-foreground mt-1 truncate group-hover:text-foreground transition-colors">
                          {rp.product_name}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};

export default TradeProductLightbox;
