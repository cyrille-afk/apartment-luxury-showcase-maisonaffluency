import { designerContentSourceHash } from "./designerContentTranslation";
import type { PublicLanguage } from "./publicLanguage";

/** Card resolvers normalize whitespace; the revision key must match those views. */
export function productDescriptionSourceHash(description: string): string {
  return designerContentSourceHash({ id: "", slug: "", name: "", biography: description.replace(/\s+/g, " ").trim() });
}

export function frenchProductDescription(
  description: string | null | undefined,
  language: PublicLanguage,
  translation?: { source_hash: string; description_fr: string; approved: boolean } | null,
): string | null | undefined {
  if (language !== "fr" || !description || !translation?.approved ||
    translation.source_hash !== productDescriptionSourceHash(description)) return description;
  return translation.description_fr;
}