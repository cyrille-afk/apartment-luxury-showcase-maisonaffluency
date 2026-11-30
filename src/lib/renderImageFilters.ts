import { supabase } from "@/integrations/supabase/client";
import { resignPrivateTradeUrl } from "./privateTradeUpload";

export type RenderImageFilters = {
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
};

export const DEFAULT_RENDER_FILTERS: RenderImageFilters = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
};

const clamp = (value: unknown, min: number, max: number, fallback: number): number => {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
};

export function normalizeRenderFilters(filters?: Partial<RenderImageFilters> | null): RenderImageFilters {
  return {
    brightness: clamp(filters?.brightness, 50, 150, DEFAULT_RENDER_FILTERS.brightness),
    contrast: clamp(filters?.contrast, 50, 150, DEFAULT_RENDER_FILTERS.contrast),
    saturation: clamp(filters?.saturation, 0, 200, DEFAULT_RENDER_FILTERS.saturation),
    warmth: clamp(filters?.warmth, 0, 50, DEFAULT_RENDER_FILTERS.warmth),
  };
}

export function hasActiveRenderFilters(filters?: Partial<RenderImageFilters> | null): boolean {
  const f = normalizeRenderFilters(filters);
  return f.brightness !== 100 || f.contrast !== 100 || f.saturation !== 100 || f.warmth !== 0;
}

export function renderFilterKey(filters?: Partial<RenderImageFilters> | null): string {
  const f = normalizeRenderFilters(filters);
  return `${f.brightness}|${f.contrast}|${f.saturation}|${f.warmth}`;
}

export function buildRenderFilterCss(filters?: Partial<RenderImageFilters> | null): string | undefined {
  const f = normalizeRenderFilters(filters);
  if (!hasActiveRenderFilters(f)) return undefined;
  return `brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturation}%) sepia(${Math.abs(f.warmth)}%)`;
}

export function renderFilterStyle(filters?: Partial<RenderImageFilters> | null): { filter: string } | undefined {
  const filter = buildRenderFilterCss(filters);
  return filter ? { filter } : undefined;
}

export function summarizeRenderFilters(filters?: Partial<RenderImageFilters> | null): string {
  const f = normalizeRenderFilters(filters);
  const parts: string[] = [];
  if (f.brightness !== 100) parts.push(`Brightness ${f.brightness}%`);
  if (f.contrast !== 100) parts.push(`Contrast ${f.contrast}%`);
  if (f.saturation !== 100) parts.push(`Saturation ${f.saturation}%`);
  if (f.warmth !== 0) parts.push(`Warmth ${f.warmth}%`);
  return parts.join(" · ");
}

export function normalizeRenderImageKey(url: string | null | undefined): string | null {
  const trimmed = (url ?? "").trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return trimmed;
  return trimmed.split(/[?#]/, 1)[0] || trimmed;
}

export function effectiveRenderFilters(
  url: string | null | undefined,
  filters?: Partial<RenderImageFilters> | null,
  bakedKeys?: ReadonlyMap<string, string> | null,
): RenderImageFilters {
  const normalized = normalizeRenderFilters(filters);
  if (!hasActiveRenderFilters(normalized) || !url || !bakedKeys) return normalized;
  const key = normalizeRenderImageKey(url);
  if (key && bakedKeys.get(key) === renderFilterKey(normalized)) return DEFAULT_RENDER_FILTERS;
  return normalized;
}

const clampByte = (value: number): number => (value <= 0 ? 0 : value >= 255 ? 255 : Math.round(value));

/** Exact W3C CSS Filter Effects Level 1 pixel transform (brightness -> contrast -> saturate -> sepia). */
export function applyRenderFiltersToPixels(data: Uint8ClampedArray, filters?: Partial<RenderImageFilters> | null): void {
  const f = normalizeRenderFilters(filters);
  if (!hasActiveRenderFilters(f)) return;
  const br = f.brightness / 100;
  const ct = f.contrast / 100;
  const sat = f.saturation / 100;
  const sep = f.warmth / 100;
  const invSep = 1 - sep;
  const sr00 = 0.213 + 0.787 * sat, sr01 = 0.715 - 0.715 * sat, sr02 = 0.072 - 0.072 * sat;
  const sr10 = 0.213 - 0.213 * sat, sr11 = 0.715 + 0.285 * sat, sr12 = 0.072 - 0.072 * sat;
  const sr20 = 0.213 - 0.213 * sat, sr21 = 0.715 - 0.715 * sat, sr22 = 0.072 + 0.928 * sat;
  const sp00 = 0.393 + 0.607 * invSep, sp01 = 0.769 - 0.769 * invSep, sp02 = 0.189 - 0.189 * invSep;
  const sp10 = 0.349 - 0.349 * invSep, sp11 = 0.686 + 0.314 * invSep, sp12 = 0.168 - 0.168 * invSep;
  const sp20 = 0.272 - 0.272 * invSep, sp21 = 0.534 - 0.534 * invSep, sp22 = 0.131 + 0.869 * invSep;

  for (let i = 0; i < data.length; i += 4) {
    let r = clampByte((data[i] ?? 0) * br);
    let g = clampByte((data[i + 1] ?? 0) * br);
    let b = clampByte((data[i + 2] ?? 0) * br);
    if (ct !== 1) {
      r = clampByte((r - 127.5) * ct + 127.5);
      g = clampByte((g - 127.5) * ct + 127.5);
      b = clampByte((b - 127.5) * ct + 127.5);
    }
    if (sat !== 1) {
      const nr = clampByte(r * sr00 + g * sr01 + b * sr02);
      const ng = clampByte(r * sr10 + g * sr11 + b * sr12);
      const nb = clampByte(r * sr20 + g * sr21 + b * sr22);
      r = nr; g = ng; b = nb;
    }
    if (sep > 0) {
      const nr = clampByte(r * sp00 + g * sp01 + b * sp02);
      const ng = clampByte(r * sp10 + g * sp11 + b * sp12);
      const nb = clampByte(r * sp20 + g * sp21 + b * sp22);
      r = nr; g = ng; b = nb;
    }
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
}

async function fetchImageBlob(imageUrl: string): Promise<Blob> {
  const resolved = imageUrl.startsWith("data:") || imageUrl.startsWith("blob:")
    ? imageUrl
    : await resignPrivateTradeUrl(imageUrl);
  const response = await fetch(resolved);
  if (!response.ok) throw new Error("The image could not be loaded to apply filters.");
  const blob = await response.blob();
  if (!blob.type.startsWith("image/") && blob.type !== "") throw new Error("The source file is not an image.");
  return blob;
}

export async function bakeImageFiltersToBlob(imageUrl: string, filters?: Partial<RenderImageFilters> | null): Promise<Blob> {
  const blob = await fetchImageBlob(imageUrl);
  const normalized = normalizeRenderFilters(filters);
  if (!hasActiveRenderFilters(normalized)) return blob;
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, bitmap.width);
    canvas.height = Math.max(1, bitmap.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image filtering is unavailable in this browser.");
    const css = buildRenderFilterCss(normalized);
    if (css && typeof ctx.filter === "string") {
      ctx.filter = css;
      ctx.drawImage(bitmap, 0, 0);
      ctx.filter = "none";
    } else {
      ctx.drawImage(bitmap, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      applyRenderFiltersToPixels(imgData.data, normalized);
      ctx.putImageData(imgData, 0, 0);
    }
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((out) => (out ? resolve(out) : reject(new Error("The filtered image could not be prepared."))), "image/png"),
    );
  } finally {
    bitmap.close();
  }
}

export async function bakeImageFiltersToDataUrl(imageUrl: string, filters?: Partial<RenderImageFilters> | null): Promise<string> {
  if (!hasActiveRenderFilters(filters)) return imageUrl;
  const blob = await bakeImageFiltersToBlob(imageUrl, filters);
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not prepare filtered image.")));
    reader.onerror = () => reject(new Error("Could not prepare filtered image."));
    reader.readAsDataURL(blob);
  });
}

export function isTemporaryImageUrl(imageUrl: string): boolean {
  return /^(?:data:|blob:)/i.test(imageUrl.trim());
}

async function uploadPublicAssetBlob(blob: Blob, folder: string): Promise<string> {
  const mime = blob.type && blob.type.startsWith("image/") ? blob.type : "image/png";
  const ext = mime === "image/jpeg" ? "jpg" : mime === "image/webp" ? "webp" : "png";
  const path = `${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("assets").upload(path, blob, { contentType: mime, upsert: false });
  if (error) throw new Error(error.message || "Could not upload image to public storage.");
  return supabase.storage.from("assets").getPublicUrl(path).data.publicUrl;
}

export async function ensurePublicStorageImageUrl(
  imageUrl: string,
  folder = "axonometric/shells",
): Promise<string> {
  const trimmed = imageUrl.trim();
  if (!isTemporaryImageUrl(trimmed)) return trimmed;
  const blob = await fetchImageBlob(trimmed);
  return uploadPublicAssetBlob(blob, folder);
}

export async function bakeAndUploadFilteredImage(
  imageUrl: string,
  filters?: Partial<RenderImageFilters> | null,
  folder = "axonometric/filtered",
): Promise<string> {
  if (!hasActiveRenderFilters(filters)) {
    return isTemporaryImageUrl(imageUrl) ? ensurePublicStorageImageUrl(imageUrl, folder) : imageUrl;
  }
  const blob = await bakeImageFiltersToBlob(imageUrl, filters);
  return uploadPublicAssetBlob(blob, folder);
}

export async function downloadFilteredImage(
  imageUrl: string,
  filename: string,
  filters?: Partial<RenderImageFilters> | null,
): Promise<void> {
  const blob = await bakeImageFiltersToBlob(imageUrl, filters);
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(blobUrl);
}