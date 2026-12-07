import { designerContentSourceHash } from "./designerContentTranslation";
import type { PublicLanguage } from "./publicLanguage";

/** Card resolvers normalize whitespace; the revision key must match those views. */
export function productDescriptionSourceHash(description: string): string {
  return designerContentSourceHash({ id: "", slug: "", name: "", biography: description.replace(/\s+/g, " ").trim() });
}

export interface ProductDescriptionTranslation {
  source_hash: string;
  approved: boolean;
  description_fr?: string;
  description_zh?: string;
}

export function localizedProductDescription(
  description: string | null | undefined,
  language: PublicLanguage,
  translation?: ProductDescriptionTranslation | null,
): string | null | undefined {
  if ((language !== "fr" && language !== "zh-CN") || !description || !translation?.approved ||
    translation.source_hash !== productDescriptionSourceHash(description)) return description;
  const translated = language === "fr" ? translation.description_fr : translation.description_zh;
  return translated?.trim() ? translated : description;
}

/** Backward-compatible export for existing French callers and regression tests. */
export const frenchProductDescription = localizedProductDescription;
