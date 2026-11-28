export const FLASH_IMAGE_MODEL = "google/gemini-3.1-flash-image" as const;
export const PRO_IMAGE_MODEL = "google/gemini-3-pro-image" as const;

export type ImageRenderModel = typeof FLASH_IMAGE_MODEL | typeof PRO_IMAGE_MODEL;

export function isExplicitPremiumImageRequest(input: {
  qualityTier?: unknown;
  highRes?: unknown;
  premium?: unknown;
}): boolean {
  const tier = typeof input.qualityTier === "string" ? input.qualityTier.trim().toLowerCase() : "";
  return tier === "premium" || tier === "hi-res" || tier === "hires" || input.highRes === true || input.premium === true;
}

export function resolveImageRenderModel(input: {
  qualityTier?: unknown;
  highRes?: unknown;
  premium?: unknown;
}): ImageRenderModel {
  return isExplicitPremiumImageRequest(input) ? PRO_IMAGE_MODEL : FLASH_IMAGE_MODEL;
}