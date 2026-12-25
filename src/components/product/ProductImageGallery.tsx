import OptimizedImage from "@/components/OptimizedImage";
import { optimizedCloudinaryUrl, optimizedImageSources } from "@/lib/optimizedImage";
import { pieceGalleryImageAlt } from "@/lib/imageAlt";
import React, { useState, useCallback, useRef, useEffect } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, Expand, Images } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/use-mobile";
import { isPwaStandaloneDisplay } from "@/lib/pwaMode";
import { useLightboxSwipe } from "@/hooks/useLightboxSwipe";
import PresentationMode from "@/components/product/PresentationMode";
import CornerTooltip from "@/components/product/CornerTooltip";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";



interface ProductImageGalleryProps {
  images: string[];
  alt: string;
  overlay?: React.ReactNode;
  /** Action anchored to the bottom-right corner of the photo. */
  bottomRightOverlay?: React.ReactNode;
  /** Badge rendered top-left of the main image, only when the first photo is active. */
  firstImageBadge?: React.ReactNode;
  /** Optional controlled active index. When provided, the gallery jumps to it whenever it changes. */
  activeIndex?: number;
  /**
   * Optional bump counter. Incrementing this forces the gallery to re-sync to
   * `activeIndex` even when the numeric value is identical to the previous one
   * (e.g. user re-selects the same finish after manually scrolling away).
   */
  activeIndexNonce?: number;
  /** Notifies the parent whenever the active index changes (thumbnail click, arrow nav, dot, etc.) so parent state stays in sync. */
  onIndexChange?: (index: number) => void;
  /** Optional caption displayed below the active image. */
  caption?: string | null;
  /** When true, shrinks the mobile main image height (used while user scrolls past the gallery). */
  compact?: boolean;
  /** Extra items appended to the mobile "more" menu (e.g. Share). */
  mobileMenuItems?: React.ReactNode;
  /** Product pick id used to resolve the active finish caption in presentation mode. */
  pickId?: string | null;
}


/**
 * Main-image renderer with a smooth cross-dissolve between sources.
 * Selecting a new finish/size swaps the hero photo by fading the incoming
 * frame over the outgoing one (never a hard jump), mirroring native
 * iOS/Android transition feel. The incoming image is decoded before the
 * fade starts so the dissolve never flashes an empty frame.
 */
/** The lead photo fills half the page on desktop and the full width on phones. */
const LEAD_SIZES = "(min-width: 1024px) 50vw, 100vw";

const CrossfadeImage: React.FC<{ src: string; alt: string; pointerEventsNone?: boolean; backdropClass?: string }> = ({
  src,
  alt,
  pointerEventsNone,
  // Soft museum-matting backdrop: empty letterbox areas melt into the
  // warm off-white frame instead of flashing a dark rectangle mid-fade.
  backdropClass = "bg-cream",
}) => {
  // The outgoing frame stays fully opaque underneath; only the incoming frame
  // fades in on top. Cross-dissolving *both* layers made the backdrop
  const [current, setCurrent] = useState(src);
  const [incoming, setIncoming] = useState<string | null>(null);
  const [fading, setFading] = useState(false);
  const settleRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (src === current) {
      setIncoming(null);
      setFading(false);
      return;
    }
    // A new source arriving mid-fade: commit the in-flight frame first so we
    // never stack three layers or snap back to a stale photo.
    settleRef.current();
    let cancelled = false;
    setIncoming(src);
    setFading(false);
    const start = () => {
      if (cancelled) return;
      requestAnimationFrame(() => !cancelled && setFading(true));
    };
    const preload = new Image();
    const lead = optimizedImageSources(src, { sizes: LEAD_SIZES });
    if (lead.srcSet) {
      preload.sizes = lead.sizes ?? "100vw";
      preload.srcset = lead.srcSet;
    }
    preload.src = lead.src;
    if (preload.decode) preload.decode().then(start).catch(start);
    else {
      preload.onload = start;
      preload.onerror = start;
    }
    // Safety net if neither decode nor load resolves promptly.
    const t = window.setTimeout(start, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  const settle = useCallback(() => {
    setIncoming((inc) => {
      if (!inc) return null;
      setCurrent(inc);
      setFading(false);
      return null;
    });
  }, []);
  settleRef.current = settle;

  // `transitionend` never fires for a hidden container (the desktop layer on a
  // phone, and vice-versa), so also settle on a timer matching the fade.
  useEffect(() => {
    if (!incoming || !fading) return;
    const t = window.setTimeout(settle, 400);
    return () => window.clearTimeout(t);
  }, [incoming, fading, settle]);


  const base = cn(
    "h-full w-full object-contain object-center p-6 rounded-luxury-sharp",
    pointerEventsNone && "pointer-events-none"
  );

  return (
    <span className="absolute inset-0 flex items-center justify-center">
      <OptimizedImage
        src={current}
        alt={alt}
        width={1200}
        height={1200}
        sizes={LEAD_SIZES}
        priority
        draggable={false}
        className={cn(base, "opacity-100")}
      />
      {incoming && (
        <span
          onTransitionEnd={settle}
          className={cn(
            "absolute inset-0 flex items-center justify-center transition-opacity duration-300 ease-out",
            backdropClass,
            fading ? "opacity-100" : "opacity-0"
          )}
          aria-hidden="true"
        >
          <OptimizedImage src={incoming} alt="" width={1200} height={1200} sizes={LEAD_SIZES} loading="eager" draggable={false} className={base} />
        </span>
      )}
    </span>
  );
};



const ProductImageGallery: React.FC<ProductImageGalleryProps> = ({ images, alt, overlay, bottomRightOverlay, firstImageBadge, activeIndex: controlledIndex, activeIndexNonce, onIndexChange, caption, compact, mobileMenuItems, pickId }) => {
  const { language, t } = usePublicLanguage();
  const isMobile = useIsMobile();
  const isPwa = isPwaStandaloneDisplay();
  const isMobileOrPwa = isMobile || isPwa;

  const [activeIndex, setActiveIndex] = useState(controlledIndex ?? 0);

  // Sync with external controlled index. Re-runs whenever the index *or* the
  // nonce changes, so parent-initiated re-selections always force a jump even
  // if the numeric index hasn't moved.
  useEffect(() => {
    if (controlledIndex != null) {
      setActiveIndex(Math.max(0, Math.min(controlledIndex, images.length - 1)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controlledIndex, activeIndexNonce]);

  const [presentOpen, setPresentOpen] = useState(false);

  // Landing engagement cue: a minimal "View Editorial Gallery" label sits next
  // to the presentation icon for 3s, then fades out and unmounts; the icon
  // itself carries a delicate 3-beat pulse (see index.css) that stops on its own.
  const [galleryHintVisible, setGalleryHintVisible] = useState(true);
  const [galleryHintMounted, setGalleryHintMounted] = useState(true);
  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setGalleryHintVisible(false), 3000);
    const unmountTimer = window.setTimeout(() => setGalleryHintMounted(false), 3900);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(unmountTimer);
    };
  }, []);

  const thumbsRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const expandedFrameHeightRef = useRef(0);

  // Keep the visual controls proportional to the live frame throughout its
  // compact transition. The fixed wrappers remain corner anchors; only their
  // centered visual contents scale, so icons never drift toward the artwork.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || typeof ResizeObserver === "undefined") return;

    const updateScale = () => {
      const frameHeight = frame.getBoundingClientRect().height;
      if (!compact) {
        expandedFrameHeightRef.current = Math.max(expandedFrameHeightRef.current, frameHeight);
      }
      const expandedHeight = expandedFrameHeightRef.current || frameHeight;
      const scale = Math.max(0.55, Math.min(1, frameHeight / Math.max(expandedHeight, 1)));
      frame.style.setProperty("--gallery-control-scale", scale.toFixed(3));
      frame.style.setProperty("--gallery-control-offset", `${Math.round(16 * scale)}px`);
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [compact]);

  // Embla owns only the physical track position. The logical image index stays
  // in React state and is never derived from the compact frame's changing CSS
  // dimensions, preventing resize/scroll transitions from corrupting a swipe.
  const [mobileEmblaRef, mobileEmblaApi] = useEmblaCarousel({
    loop: images.length > 1,
    align: "start",
    containScroll: false,
    slidesToScroll: 1,
    dragFree: false,
    duration: 24,
  });
  const activeIndexRef = useRef(activeIndex);
  const onIndexChangeRef = useRef(onIndexChange);
  activeIndexRef.current = activeIndex;
  onIndexChangeRef.current = onIndexChange;

  useEffect(() => {
    if (!mobileEmblaApi) return;
    const syncFromCarousel = () => {
      const next = mobileEmblaApi.selectedScrollSnap();
      if (next === activeIndexRef.current) return;
      activeIndexRef.current = next;
      setActiveIndex(next);
      onIndexChangeRef.current?.(next);
    };
    syncFromCarousel();
    mobileEmblaApi.on("select", syncFromCarousel);
    mobileEmblaApi.on("reInit", syncFromCarousel);
    return () => {
      mobileEmblaApi.off("select", syncFromCarousel);
      mobileEmblaApi.off("reInit", syncFromCarousel);
    };
  }, [mobileEmblaApi]);

  // Swipe support for the inline main image.
  const inlineSwipeRef = useRef<HTMLDivElement>(null);
  const noZoomRef = useRef(false); // gallery doesn't pinch-zoom; required by hook signature.


  // When the active index changes because the user clicked/hovered a thumbnail
  // in the vertical strip, we must NOT scrollIntoView — doing so slides a
  // different thumb under the cursor and triggers a hover feedback loop that
  // keeps snapping the strip back to the top. Only auto-scroll for index
  // changes coming from arrows, swipes, dots, or the parent (finish sync).
  const suppressThumbAutoScrollRef = useRef(false);

  const goTo = useCallback((i: number, opts?: { fromThumbStrip?: boolean }) => {
    const len = images.length;
    if (len === 0) return;
    // Wrap around so the last image loops back to the first (and vice versa).
    const next = ((i % len) + len) % len;
    if (opts?.fromThumbStrip) suppressThumbAutoScrollRef.current = true;
    activeIndexRef.current = next;
    setActiveIndex(next);
    onIndexChange?.(next);
    if (isMobileOrPwa && !presentOpen) mobileEmblaApi?.scrollTo(next);
  }, [images.length, isMobileOrPwa, mobileEmblaApi, onIndexChange, presentOpen]);

  const closePresentationAt = useCallback(() => {
    // Closing the editorial presentation always returns the gallery to
    // picture 1, regardless of where the user stopped inside the viewer.
    activeIndexRef.current = 0;
    setActiveIndex(0);
    onIndexChangeRef.current?.(0);
    setPresentOpen(false);

    // Safari may have resized the compact frame while body scroll was locked.
    // Re-measure first, then animate the inline track back to the first image.
    window.requestAnimationFrame(() => {
      mobileEmblaApi?.reInit();
      mobileEmblaApi?.scrollTo(0);
    });
  }, [mobileEmblaApi]);

  // External finish/variant changes use the same logical index, then ask Embla
  // to move its physical track. Compact sizing never participates in indexing.
  useEffect(() => {
    if (!mobileEmblaApi || !isMobileOrPwa || presentOpen) return;
    if (mobileEmblaApi.selectedScrollSnap() !== activeIndex) {
      mobileEmblaApi.scrollTo(activeIndex);
    }
  }, [activeIndex, isMobileOrPwa, mobileEmblaApi, presentOpen]);

  // Re-measure after the compact frame's width transition without changing the
  // logical index. The immediate snap prevents a half-visible slide at either
  // end while Safari is recomputing the sticky frame.
  useEffect(() => {
    if (!mobileEmblaApi || !isMobileOrPwa) return;
    const settle = () => {
      mobileEmblaApi.reInit();
      mobileEmblaApi.scrollTo(activeIndexRef.current, true);
    };
    const frame = window.requestAnimationFrame(settle);
    const timer = window.setTimeout(settle, 360);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [compact, isMobileOrPwa, mobileEmblaApi]);

  // A real return to the page's absolute top resets both state and track. This
  // runs only after the visitor has scrolled away, so finish-driven image jumps
  // made while already at the top are preserved.
  useEffect(() => {
    if (typeof window === "undefined") return;
    let wasAwayFromTop = window.scrollY > 2;
    const resetAtTop = () => {
      const atTop = window.scrollY === 0;
      if (atTop && wasAwayFromTop) {
        suppressThumbAutoScrollRef.current = true;
        activeIndexRef.current = 0;
        setActiveIndex(0);
        onIndexChangeRef.current?.(0);
        mobileEmblaApi?.scrollTo(0, true);
      }
      wasAwayFromTop = !atTop;
    };
    window.addEventListener("scroll", resetAtTop, { passive: true });
    return () => window.removeEventListener("scroll", resetAtTop);
  }, [mobileEmblaApi]);

  useLightboxSwipe({
    containerRef: inlineSwipeRef,
    // On touch devices the native snap-scroll carousel handles swipes.
    enabled: images.length > 1 && !isMobileOrPwa,
    imageZoomedRef: noZoomRef,
    onSwipeLeft: () => goTo(activeIndex + 1),
    onSwipeRight: () => goTo(activeIndex - 1),
  });


  // Keep active thumbnail in view when navigating with arrows/swipes/dots.
  // Skip when the change originated from clicking/hovering a thumbnail — the
  // user is already looking at that thumb, and scrolling it would create a
  // hover feedback loop that snaps the strip back to the top.
  useEffect(() => {
    if (suppressThumbAutoScrollRef.current) {
      suppressThumbAutoScrollRef.current = false;
      return;
    }
    const el = thumbsRef.current;
    if (!el) return;
    const child = el.children[activeIndex] as HTMLElement | undefined;
    child?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeIndex]);

  // Hover-triggered auto-scrolling on the thumbnail column was removed —
  // it made the strip drift and loop endlessly. The column now scrolls only
  // on explicit user scroll / navigation.


  // Double-tap on the photo opens the fullscreen viewer so clients can inspect
  // stone grain / weave. Guarded so a tap that was really a swipe never fires.
  const lastTapRef = useRef<{ t: number; x: number; y: number } | null>(null);
  const handleTouchEndForDoubleTap = useCallback((e: React.TouchEvent) => {
    const touch = e.changedTouches[0];
    if (!touch) return;
    const now = Date.now();
    const prev = lastTapRef.current;
    if (
      prev &&
      now - prev.t < 300 &&
      Math.abs(touch.clientX - prev.x) < 30 &&
      Math.abs(touch.clientY - prev.y) < 30
    ) {
      lastTapRef.current = null;
      setPresentOpen(true);
      return;
    }
    lastTapRef.current = { t: now, x: touch.clientX, y: touch.clientY };
  }, []);

  if (images.length === 0) return null;


  return (
    <div className="flex gap-4 items-stretch">
      {/* Vertical thumbnails — height-matched to the main image frame */}
      {images.length > 1 && (
        <div className="hidden md:block w-24 shrink-0 self-stretch relative">

          <div
            ref={thumbsRef}
            className={cn(
              "absolute inset-0 overflow-y-scroll overscroll-contain flex flex-col scrollbar-hide [&::-webkit-scrollbar]:hidden",
              images.length > 4 ? "justify-start gap-3" : "justify-between gap-2"
            )}
            style={{
              scrollbarWidth: "none",
              msOverflowStyle: "none",
              WebkitOverflowScrolling: "touch",
              // Luxury fade-out on the bottom-most visible thumbnail
              ...(images.length > 4
                ? {
                    WebkitMaskImage:
                      "linear-gradient(to bottom, #000 0%, #000 78%, rgba(0,0,0,0.25) 93%, transparent 100%)",
                    maskImage:
                      "linear-gradient(to bottom, #000 0%, #000 78%, rgba(0,0,0,0.25) 93%, transparent 100%)",
                  }
                : {}),
            }}
          >


            {images.map((img, i) => (
              <button
                key={i}
                onClick={() => goTo(i, { fromThumbStrip: true })}
                onMouseEnter={() => goTo(i, { fromThumbStrip: true })}
                className={cn(
                  "aspect-square w-full max-h-24 rounded-luxury-sharp overflow-hidden border-2 transition-all shrink-0 grow-0",
                  i === activeIndex
                    ? "border-foreground"
                    : "border-border hover:border-foreground/30"
                )}
              >
                <img
                  src={optimizedCloudinaryUrl(img, 240)}
                  alt=""
                  width={96}
                  height={96}
                  className="w-full h-full object-cover"
                  loading={i < 5 || Math.abs(i - activeIndex) <= 2 ? "eager" : "lazy"}
                  fetchPriority={
                    i === activeIndex
                      ? "high"
                      : Math.abs(i - activeIndex) <= 2
                        ? "high"
                        : "auto"
                  }
                  decoding="async"
                />
              </button>
            ))}
          </div>
        </div>

      )}

      {/* Main image + (mobile) thumb strip below */}
      <div className="flex-1 flex w-full flex-col items-center gap-3 min-w-0">
        <div className="relative group w-full min-w-0" ref={inlineSwipeRef}>
        <div
          ref={frameRef}
          className={cn("product-image-frame relative aspect-square w-full overflow-hidden rounded-luxury-sharp bg-[hsl(var(--canvas))] transition-[width] duration-300 ease-out", compact && "product-image-frame--compact")}
          style={{ touchAction: "pan-x pan-y" }}
          onDoubleClick={() => setPresentOpen(true)}
          onTouchEnd={handleTouchEndForDoubleTap}
        >
          {/* Main image — presentation mode is the only fullscreen viewer.
              Double-tap / double-click opens it for grain-level inspection. */}
          {isMobileOrPwa && images.length > 1 ? (
            /* Mobile/PWA: a looped Embla track keeps 8 → 1 moving forward
               instead of rewinding across every intermediate image. */
            <div
              ref={mobileEmblaRef}
              className="absolute inset-0 overflow-hidden overscroll-x-contain"
              style={{ touchAction: "pan-y pinch-zoom" }}
            >
              <div className="flex h-full touch-pan-y">
                {images.map((img, i) => (
                  <div key={`${img}-${i}`} className="flex h-full min-w-0 flex-[0_0_100%] items-center justify-center">
                    <OptimizedImage
                      src={img}
                      alt={pieceGalleryImageAlt(alt, i, language)}
                      width={1200}
                      height={1200}
                      sizes={LEAD_SIZES}
                      draggable={false}
                      priority={i === 0}
                      loading={i <= 1 ? "eager" : "lazy"}
                      className="h-full w-full select-none object-contain object-center p-6 rounded-luxury-sharp"
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-[inherit]">
              <CrossfadeImage src={images[activeIndex]} alt={alt} />
            </div>
          )}



          {/* Presentation action — its outer edge stays locked to the frame
              while the complete button scales with the live frame height. */}
          <div
            className={cn(
              "absolute z-50 h-10 w-10 shrink-0 origin-bottom-right scale-[var(--gallery-control-scale,1)]",
              "bottom-[var(--gallery-control-offset,1rem)] right-[var(--gallery-control-offset,1rem)]",
              "[&_button]:!h-10 [&_button]:!w-10 [&_button]:!min-h-10 [&_button]:!min-w-10 [&_button]:!shrink-0",
              "transition-[transform,opacity] duration-300 ease-out",
            )}
          >
            {galleryHintMounted && (
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute right-full top-1/2 isolate mr-2.5 -translate-y-1/2 whitespace-nowrap py-1",
                  "font-body text-[10px] font-light uppercase tracking-[0.34em] text-primary-foreground drop-shadow-lg",
                  "before:absolute before:-inset-x-3 before:-inset-y-1.5 before:-z-10 before:rounded-sm before:bg-foreground/35 before:backdrop-blur-[2px] before:[mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_100%)]",
                  "transition-opacity duration-700 ease-out",
                  galleryHintVisible ? "opacity-100" : "opacity-0",
                )}
              >
                {t("View Editorial Gallery")}
              </span>
            )}
            {isMobileOrPwa && mobileMenuItems ? (
              <DropdownMenu>
                <CornerTooltip label={t("Editorial Gallery")} side="top" align="end">
                  <DropdownMenuTrigger
                    aria-label={t("Editorial Gallery and more actions")}
                    className="relative isolate flex h-10 w-10 min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full border border-primary-foreground/35 bg-transparent text-primary-foreground shadow-none touch-manipulation animate-gallery-icon-pulse hover:bg-transparent hover:text-primary-foreground before:absolute before:-inset-1 before:-z-10 before:rounded-full before:bg-foreground/35 before:backdrop-blur-[2px] before:[mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_100%)]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Images size={20} strokeWidth={1.5} className="text-primary-foreground" />
                  </DropdownMenuTrigger>
                </CornerTooltip>
                <DropdownMenuContent align="end" className="min-w-[190px]">
                  <DropdownMenuItem onSelect={() => setPresentOpen(true)} className="gap-2.5 font-body text-[11px] uppercase tracking-[0.16em]">
                    <Expand size={16} strokeWidth={1.5} /> {t("Presentation")}
                  </DropdownMenuItem>
                  {mobileMenuItems}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <CornerTooltip label={t("Editorial Gallery")} side="top" align="end">
                <button
                  type="button"
                  aria-label={t("Editorial Gallery")}
                  className="relative isolate flex h-10 w-10 min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full border border-primary-foreground/35 bg-transparent text-primary-foreground shadow-none touch-manipulation animate-gallery-icon-pulse hover:bg-transparent hover:text-primary-foreground before:absolute before:-inset-1 before:-z-10 before:rounded-full before:bg-foreground/35 before:backdrop-blur-[2px] before:[mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_100%)]"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPresentOpen(true);
                  }}
                >
                  <Images size={20} strokeWidth={1.5} className="text-primary-foreground" />
                </button>
              </CornerTooltip>
            )}
          </div>







          {/* Hover-to-navigate now lives on the vertical thumbnail strip (see above). */}

          {/* Fractional gallery counter — clean numerals in the lower-left corner. */}
          {images.length > 1 && (
            <div className="absolute bottom-[var(--gallery-control-offset,1rem)] left-[var(--gallery-control-offset,1rem)] z-20 origin-bottom-left scale-[var(--gallery-control-scale,1)] pointer-events-none transition-transform duration-300 ease-out">
              <span className="inline-block px-2.5 py-1 rounded-full bg-white/70 backdrop-blur-sm font-body text-[11px] font-light tracking-widest text-neutral-600 tabular-nums">
                {activeIndex + 1} / {images.length}
              </span>
            </div>
          )}


          {overlay && (
            <div className="absolute top-[var(--gallery-control-offset,1rem)] right-[var(--gallery-control-offset,1rem)] z-50 h-10 w-auto shrink-0 origin-top-right scale-[var(--gallery-control-scale,1)] pointer-events-none transition-transform duration-300 ease-out">
              <div className="pointer-events-auto h-10 w-auto shrink-0 [&_button]:!h-10 [&_button]:!min-h-10 [&_button]:!shrink-0 [&_button]:!border-border/50 [&_button]:!bg-background/90 [&_button]:!shadow-sm [&_button]:!backdrop-blur-sm">{overlay}</div>
            </div>
          )}
          {bottomRightOverlay && (
            <div className="absolute top-[var(--gallery-control-offset,1rem)] left-[var(--gallery-control-offset,1rem)] z-50 h-10 w-10 shrink-0 origin-top-left scale-[var(--gallery-control-scale,1)] pointer-events-none transition-transform duration-300 ease-out">
              <div className="pointer-events-auto h-10 w-10 shrink-0 [&_button]:!h-10 [&_button]:!w-10 [&_button]:!min-h-10 [&_button]:!min-w-10 [&_button]:!shrink-0 [&_button]:!border-border/50 [&_button]:!bg-background/90 [&_button]:!shadow-sm [&_button]:!backdrop-blur-sm">{bottomRightOverlay}</div>
            </div>
          )}
          {firstImageBadge && activeIndex === 0 && (
            <div
              className={cn(
                "absolute left-3 z-20 pointer-events-none",
                bottomRightOverlay ? "top-[calc(var(--gallery-control-offset,1rem)+3.25rem)]" : "top-3"
              )}
            >
              <div className="pointer-events-auto">{firstImageBadge}</div>
            </div>
          )}
        </div>

          {/* Preload neighboring main images so navigation feels instant */}
          <div aria-hidden="true" className="hidden">
            {[1, 2].map((offset) => {
              const next = images[activeIndex + offset];
              const prev = images[activeIndex - offset];
              return (
                <React.Fragment key={offset}>
                  {next && (
                    <img
                      {...optimizedImageSources(next, { sizes: LEAD_SIZES })}
                      alt=""
                      loading="eager"
                      fetchPriority="high"
                      decoding="async"
                    />
                  )}
                  {prev && (
                    <img
                      {...optimizedImageSources(prev, { sizes: LEAD_SIZES })}
                      alt=""
                      loading="eager"
                      fetchPriority={offset === 1 ? "high" : "auto"}
                      decoding="async"
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>

        {/* Prev / Next arrows — desktop only, revealed on hover */}
        {images.length > 1 && (
          <>
            <button
              onClick={() => goTo(activeIndex - 1)}
              aria-label={t("Previous image")}
              className="hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-background/80 backdrop-blur-sm border border-border/50 items-center justify-center transition-opacity opacity-0 group-hover:opacity-100"
            >
              <ChevronLeft size={20} className="text-foreground" />
            </button>
            <button
              onClick={() => goTo(activeIndex + 1)}
              aria-label={t("Next image")}
              className="hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-background/80 backdrop-blur-sm border border-border/50 items-center justify-center transition-opacity opacity-0 group-hover:opacity-100"
            >
              <ChevronRight size={20} className="text-foreground" />
            </button>
          </>
        )}

        </div>

        {/* Horizontal progress line — desktop only. On touch devices the
            hairline rail was too small to see or hit, so the corner counter
            plus swipe carries navigation there. */}
        {images.length > 1 && (
          <div className="mt-2 hidden md:flex items-center gap-2 px-2">
            {images.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => goTo(i)}
                aria-label={language === "zh-CN" ? `查看第 ${i + 1} 张图片，共 ${images.length} 张` : `View image ${i + 1} of ${images.length}`}
                className={cn(
                  "flex-1 rounded-full transition-all duration-200",
                  i === activeIndex
                    ? "h-[3px] bg-foreground"
                    : "h-px bg-foreground/25"
                )}
              />
            ))}
          </div>
        )}


        {/* Caption */}
        {caption && (
          <p className="font-body text-xs text-muted-foreground text-center px-2 -mt-1">
            {caption}
          </p>
        )}

        {/* Mobile thumb strip removed — arrows on the main image + swipe handle navigation. */}
      </div>


      <PresentationMode
        open={presentOpen}
        images={images}
        alt={alt}
        index={activeIndex}
        onIndexChange={goTo}
        pickId={pickId}
        isMobileOrPwa={isMobileOrPwa}
        onClose={closePresentationAt}
      />

    </div>
  );
};

export default ProductImageGallery;
