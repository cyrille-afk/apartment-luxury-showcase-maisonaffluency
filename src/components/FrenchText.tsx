import { interpolateFrenchTemplate } from "@/lib/frenchTemplate";
import { usePublicLanguage } from "@/contexts/PublicLanguageValue";

/** Static interface copy only. Never pass catalogue identities or user-authored content. */
export function FrenchText({ text }: { text: string }) {
  const { language, t } = usePublicLanguage();
  const exact = language !== "en" ? t(text) : text;
  const translated = language !== "en" && exact === text ? text.replace(/\S[\s\S]*\S|\S/, (copy) => t(copy)) : exact;
  return <>{translated}</>;
}

export function useFrenchCopy(): (text: string) => string {
  const { language, t } = usePublicLanguage();
  return (text) => language !== "en" ? t(text) : text;
}

/** Values stay opaque, including names, amounts, identifiers and user-entered text. */
export function useFrenchTemplate(): (template: string, values: unknown[]) => string {
  const { language, t } = usePublicLanguage();
  // Chinese has no plural suffixes: English "s"/"es" fillers are dropped so labels never show stray Latin endings.
  return (template, values) => language === "zh-CN" && t(template) !== template
    ? interpolateFrenchTemplate(t(template), values.map((value) => value === "s" || value === "es" ? "" : value))
    : interpolateFrenchTemplate(language !== "en" ? t(template) : template, values);
}
