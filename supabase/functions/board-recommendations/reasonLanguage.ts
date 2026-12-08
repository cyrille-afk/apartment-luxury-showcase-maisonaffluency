// Localises recommendation reasons into the visitor's selected language.
// Product and designer names are kept verbatim; on any failure the English
// reasons are returned unchanged so recommendations never disappear.
export type ReasonLanguage = 'en' | 'fr' | 'zh-CN'

export function normalizeReasonLanguage(value: unknown): ReasonLanguage {
  return value === 'fr' || value === 'zh-CN' ? value : 'en'
}

const LANGUAGE_NAME: Record<Exclude<ReasonLanguage, 'en'>, string> = {
  fr: 'French',
  'zh-CN': 'Simplified Chinese',
}

export function buildReasonTranslationPrompt(language: Exclude<ReasonLanguage, 'en'>, protectedNames: string[]): string {
  const zhRules = language === 'zh-CN' ? '\n- Refer to furniture pieces as 单品 (never 作品) and proposals as 方案.' : ''
  return `Translate each interior-design recommendation sentence from English into ${LANGUAGE_NAME[language]}, in a refined editorial voice for professional interior designers.
Rules:
- Keep these product, designer and brand names exactly as written, untranslated: ${protectedNames.join('; ') || '(none)'}.
- Keep numbers and measurements unchanged. Do not add or remove claims.${zhRules}
Return JSON {"translations": ["..."]} with exactly one translation per input, in the same order.`
}

export async function translateReasons(
  reasons: string[], language: ReasonLanguage, protectedNames: string[],
  call: (system: string, user: string) => Promise<string>,
): Promise<string[]> {
  if (language === 'en' || reasons.length === 0) return reasons
  try {
    const content = await call(buildReasonTranslationPrompt(language, protectedNames), JSON.stringify(reasons))
    const parsed = JSON.parse(content)?.translations
    if (!Array.isArray(parsed) || parsed.length !== reasons.length) return reasons
    return parsed.map((text: unknown, i: number) => typeof text === 'string' && text.trim() ? text.trim() : reasons[i])
  } catch {
    return reasons
  }
}
