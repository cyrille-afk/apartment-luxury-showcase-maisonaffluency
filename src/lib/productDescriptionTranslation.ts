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
  description_id?: string | null;
  source_meta_hash?: string | null;
  meta_description_id?: string | null;
}

export function localizedProductDescription(
  description: string | null | undefined,
  language: PublicLanguage,
  translation?: ProductDescriptionTranslation | null,
): string | null | undefined {
  if ((language !== "fr" && language !== "zh-CN" && language !== "id") || !description || !translation?.approved ||
    translation.source_hash !== productDescriptionSourceHash(description)) return description;
  const translated = language === "fr"
    ? translation.description_fr
    : language === "zh-CN"
      ? translation.description_zh
      : translation.description_id;
  return translated?.trim() ? translated : description;
}

/** Indonesian search summaries use their own source revision; product names and prices stay opaque. */
export function localizedProductMetaDescription(
  metaDescription: string | null | undefined,
  language: PublicLanguage,
  translation?: ProductDescriptionTranslation | null,
): string | null | undefined {
  if (language !== "id" || !metaDescription || !translation?.approved || !translation.meta_description_id?.trim() ||
    translation.source_meta_hash !== productDescriptionSourceHash(metaDescription)) return metaDescription;
  return translation.meta_description_id;
}

/** Backward-compatible export for existing French callers and regression tests. */
export const frenchProductDescription = localizedProductDescription;
