import type { ImgHTMLAttributes } from "react";
import { optimizedImageSources } from "@/lib/optimizedImage";

export interface OptimizedImageProps
  extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet" | "sizes" | "alt" | "width" | "height" | "fetchPriority"> {
  src: string | null | undefined;
  /** Descriptive text; pass "" only for a decorative duplicate. */
  alt: string;
  /** Intrinsic box the layout reserves, so the page never shifts as the photo arrives. */
  width: number;
  height: number;
  /** First-screen hero or lead photo: loads eagerly at high priority. Everything else lazy-loads. */
  priority?: boolean;
  /** `sizes` hint for the responsive candidates. Default "100vw". */
  sizes?: string;
  /** Candidate widths. Default 480, 800, 1200, 1600. */
  widths?: readonly number[];
}

/**
 * Catalogue image. Cloudinary addresses get automatic format, `q_auto:good`
 * and a responsive `srcSet`; other addresses are rendered as given.
 */
export function OptimizedImage({
  src, alt, width, height, priority = false, sizes, widths, loading, decoding, ...rest
}: OptimizedImageProps) {
  if (!src) return null;
  const sources = optimizedImageSources(src, { ...(widths ? { widths } : {}), ...(sizes ? { sizes } : {}) });
  return (
    <img
      {...rest}
      src={sources.src}
      srcSet={sources.srcSet}
      sizes={sources.srcSet ? sources.sizes : undefined}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? "eager" : loading ?? "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding={decoding ?? "async"}
    />
  );
}

export default OptimizedImage;
