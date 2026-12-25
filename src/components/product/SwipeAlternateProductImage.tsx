import { usePublicImageAlt } from "@/hooks/usePublicImageAlt";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { cn } from "@/lib/utils";

interface SwipeAlternateProductImageProps {
  primarySrc: string;
  primarySrcSet?: string;
  alternateSrc?: string | null;
  alternateSrcSet?: string;
  alt: string;
  sizes: string;
  primaryClassName?: string;
  alternateClassName?: string;
  alternateStyle?: React.CSSProperties;
  /** Scale images down-to-fit without stretching to fill the frame. Useful for
   *  grids where tall/narrow pieces (e.g. lamps) should not dominate wide
   *  furniture cards. */
  contain?: boolean;
  /** When false, the component sizes to the primary image's native aspect ratio
   *  instead of filling a fixed parent box. Both images still swap on hover/swipe. */
  fill?: boolean;
}

/** Mobile swipe reveals the alternate view; desktop retains the established hover reveal. */
export default function SwipeAlternateProductImage({
  primarySrc,
  primarySrcSet,
  alternateSrc,
  alternateSrcSet,
  alt,
  sizes,
  primaryClassName,
  alternateClassName,
  alternateStyle,
  contain = false,
  fill = true,
}: SwipeAlternateProductImageProps) {
  const imageAlt = usePublicImageAlt();
  const [showAlternate, setShowAlternate] = useState(false);
  const [primaryLoaded, setPrimaryLoaded] = useState(false);
  const [alternateLoaded, setAlternateLoaded] = useState(false);
  const primaryRef = useRef<HTMLImageElement | null>(null);
  const alternateRef = useRef<HTMLImageElement | null>(null);

  // Cached images can complete before React attaches onLoad.
  useEffect(() => {
    if (primaryRef.current?.complete) setPrimaryLoaded(true);
    if (alternateRef.current?.complete) setAlternateLoaded(true);
  }, [primarySrc, alternateSrc]);
  const pointerStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const suppressClick = useRef(false);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "touch" || !alternateSrc) return;
    pointerStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    suppressClick.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = pointerStart.current;
    pointerStart.current = null;
    if (!start || start.id !== event.pointerId || !alternateSrc) return;

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) >= 28 && Math.abs(dx) > Math.abs(dy)) {
      suppressClick.current = true;
      setShowAlternate((current) => !current);
    }
  };

  return (
    <div
      className={cn("touch-pan-y", fill ? "absolute inset-0" : "relative w-full")}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        pointerStart.current = null;
      }}
      onClickCapture={(event) => {
        if (!suppressClick.current) return;
        event.preventDefault();
        event.stopPropagation();
        suppressClick.current = false;
      }}
    >
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 bg-neutral-100 transition-opacity duration-500 ease-out",
          primaryLoaded ? "opacity-0" : "opacity-100 animate-pulse"
        )}
      />
      <img
        ref={primaryRef}
        onLoad={() => setPrimaryLoaded(true)}
        onError={() => setPrimaryLoaded(true)}
        src={primarySrc}
        srcSet={primarySrcSet}
        sizes={sizes}
        alt={alt}
        className={cn(
          contain
            ? fill
              ? "absolute left-1/2 top-1/2 max-h-full max-w-full -translate-x-1/2 -translate-y-1/2 object-contain p-3 transition-all duration-500 ease-out md:duration-700"
              : "relative block h-auto w-full object-contain object-center p-3 transition-all duration-500 ease-out md:duration-700"
            : fill
              ? "absolute inset-0 h-full w-full object-contain p-3 transition-all duration-500 ease-out md:p-0 md:object-cover md:duration-700"
              : "relative block h-auto w-full object-cover p-0 transition-all duration-500 ease-out md:duration-700",
          alternateSrc && !contain && "md:group-hover:scale-105 md:group-hover:opacity-0",
          showAlternate || !primaryLoaded ? "opacity-0" : "opacity-100",
          primaryClassName
        )}
        loading="lazy"
        draggable={false}
      />
      {alternateSrc && (
        <img
          ref={alternateRef}
          onLoad={() => setAlternateLoaded(true)}
          onError={() => setAlternateLoaded(true)}
          src={alternateSrc}
          srcSet={alternateSrcSet}
          sizes={sizes}
          alt={imageAlt.view(alt, 1)}
          className={cn(
            contain
              ? fill
                ? "absolute left-1/2 top-1/2 max-h-full max-w-full -translate-x-1/2 -translate-y-1/2 object-contain p-3 transition-all duration-500 ease-out md:duration-700"
                : "absolute inset-0 h-full w-full object-contain object-center p-3 transition-all duration-500 ease-out md:duration-700"
              : fill
                ? "absolute inset-0 h-full w-full object-contain p-3 transition-all duration-500 ease-out md:p-0 md:object-cover md:opacity-0 md:duration-700 md:group-hover:scale-105 md:group-hover:opacity-100"
                : "absolute inset-0 h-full w-full object-cover p-0 transition-all duration-500 ease-out md:opacity-0 md:duration-700",
            !contain && "md:opacity-0 md:group-hover:opacity-100",
            showAlternate && alternateLoaded ? "opacity-100" : "opacity-0",
            alternateClassName
          )}
          style={alternateStyle}
          loading="lazy"
          draggable={false}
        />
      )}
    </div>
  );
}