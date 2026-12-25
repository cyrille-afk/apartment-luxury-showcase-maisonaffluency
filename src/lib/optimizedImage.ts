import { withVersion } from "@/lib/cloudinary";

/** Responsive candidate widths for catalogue photography. */
export const OPTIMIZED_WIDTHS = [480, 800, 1200, 1600] as const;

const CLD_RE = /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/image\/(upload|fetch))\/(.+)$/i;
// Cloudinary transformation keys; a leading path segment made only of these is a transformation.
const KEYS = "a|ac|ar|b|bo|br|c|co|cs|d|dl|dn|dpr|du|e|eo|f|fl|g|h|if|ki|l|o|pg|q|r|so|sp|t|u|vc|vs|w|x|y|z";
const TRANSFORM_RE = new RegExp(`^(?:${KEYS})_[^,/]+(?:,(?:${KEYS})_[^,/]+)*$`, "i");

export const isCloudinaryImage = (url: string | null | undefined): url is string => !!url && CLD_RE.test(url);

/**
 * Adds automatic format and `q_auto:good` when the address does not already
 * choose them, and, with a width, a final downscale step. Existing
 * transformations are never rewritten: the resize is chained after them, so a
 * crop or pad the address already carries keeps its framing.
 */
export function optimizedCloudinaryUrl(url: string | null | undefined, width?: number): string {
  if (!url) return "";
  const match = url.match(CLD_RE);
  if (!match) return url;
  const base = match[1] ?? "";
  const kind = (match[2] ?? "").toLowerCase();
  const segments = (match[3] ?? "").split("/");
  let end = 0;
  while (end < segments.length - 1 && TRANSFORM_RE.test(segments[end] ?? "")) end += 1;
  const existing = segments.slice(0, end);
  const tokens = existing.join(",").split(",");
  const has = (key: string) => tokens.some((token) => token.toLowerCase().startsWith(`${key}_`));
  const added: string[] = [];
  if (width) added.push("c_limit", `w_${Math.round(width)}`);
  if (!has("f")) added.push("f_auto");
  if (!has("q")) added.push("q_auto:good");
  const tail = segments.slice(end).join("/");
  return [base, ...existing, ...(added.length ? [added.join(",")] : []), kind === "upload" ? withVersion(tail) : tail].join("/");
}

export interface OptimizedSources { src: string; srcSet?: string; sizes?: string }

/** `src`, `srcSet` and `sizes` for an image; non-Cloudinary addresses pass through untouched. */
export function optimizedImageSources(
  url: string | null | undefined,
  options: { widths?: readonly number[]; sizes?: string } = {},
): OptimizedSources {
  if (!url) return { src: "" };
  if (!isCloudinaryImage(url)) return { src: url };
  const widths = options.widths?.length ? options.widths : OPTIMIZED_WIDTHS;
  const fallback = widths[Math.min(2, widths.length - 1)] ?? 1200;
  return {
    src: optimizedCloudinaryUrl(url, fallback),
    srcSet: widths.map((width) => `${optimizedCloudinaryUrl(url, width)} ${width}w`).join(", "),
    sizes: options.sizes ?? "100vw",
  };
}
