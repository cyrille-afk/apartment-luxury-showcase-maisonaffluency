import { interpolateFrenchTemplate } from "@/lib/frenchTemplate";
import { usePublicLanguage } from "@/contexts/PublicLanguageValue";

/** Static interface copy only. Never pass catalogue identities or user-authored content. */
export function FrenchText({ text }: { text: string }) {
  const { language, t } = usePublicLanguage();
  const translated = language === "fr" ? text.replace(/\S[\s\S]*\S|\S/, (copy) => t(copy)) : text;
  return <>{translated}</>;
}

export function useFrenchCopy(): (text: string) => string {
  const { language, t } = usePublicLanguage();
  return (text) => language === "fr" ? t(text) : text;
}

/** Values stay opaque, including names, amounts, identifiers and user-entered text. */
export function useFrenchTemplate(): (template: string, values: unknown[]) => string {
  const { language, t } = usePublicLanguage();
  return (template, values) => interpolateFrenchTemplate(language === "fr" ? t(template) : template, values);
}
