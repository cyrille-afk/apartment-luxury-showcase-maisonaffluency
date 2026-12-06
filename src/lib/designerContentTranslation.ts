export interface DesignerContentSource {
  id: string;
  slug: string;
  name: string;
  display_name?: string | null;
  founder?: string | null;
  specialty?: string | null;
  biography?: string | null;
  philosophy?: string | null;
  notable_works?: string | null;
}

export interface ChineseDesignerContent {
  biography: string;
  philosophy: string;
  notable_works: string;
  specialty: string;
}

export const DESIGNER_TRANSLATION_FIELDS = ["biography", "philosophy", "notable_works", "specialty"] as const;
export type DesignerTranslationField = (typeof DESIGNER_TRANSLATION_FIELDS)[number];

export function originalDesignerContent(designer: DesignerContentSource): ChineseDesignerContent {
  return {
    biography: designer.biography || "",
    philosophy: designer.philosophy || "",
    notable_works: designer.notable_works || "",
    specialty: designer.specialty || "",
  };
}

/** Non-security change detector: any source edit invalidates the saved translation. */
export function designerContentSourceHash(designer: DesignerContentSource): string {
  const text = JSON.stringify([
    designer.name,
    designer.display_name || "",
    designer.founder || "",
    ...DESIGNER_TRANSLATION_FIELDS.map((field) => designer[field] || ""),
  ]);
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x01000197);
  }
  return `${(first >>> 0).toString(16).padStart(8, "0")}${(second >>> 0).toString(16).padStart(8, "0")}`;
}

export interface ProtectedContent {
  text: string;
  tokens: Record<string, string>;
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Replace structural markup and published names with opaque tokens before AI
 * translation. Restoration rejects a missing/duplicated token rather than
 * risking a renamed designer, product, link or media URL.
 */
export function protectDesignerContent(source: string, publishedNames: string[]): ProtectedContent {
  const tokens: Record<string, string> = {};
  let text = source;
  const protect = (value: string) => {
    const token = `__MA_PROTECTED_${String(Object.keys(tokens).length + 1).padStart(4, "0")}__`;
    tokens[token] = value;
    return token;
  };

  // Protect markup and destinations before names so replacement cannot alter HTML.
  const structural = /<!--[\s\S]*?-->|<[^>]+>|\]\((?:https?:\/\/|\/)[^)\s]+\)|https?:\/\/[^\s|<>"']+/g;
  const names = Array.from(new Set(publishedNames.map((name) => name.trim()).filter((name) => name.length >= 2)))
    .sort((a, b) => b.length - a.length);
  // One pass: short names such as MA must never match inside generated tokens.
  const pattern = [structural.source, ...names.map(escapeRegExp)].join("|");
  text = text.replace(new RegExp(pattern, "g"), (match) => protect(match));
  return { text, tokens };
}

/** Bound requests without splitting a protected name, URL or markup token. */
export function chunkProtectedDesignerContent(text: string, limit = 2000): string[] {
  const chunks: string[] = [];
  let chunk = "";
  for (const part of text.match(/__MA_PROTECTED_\d+__|[\s\S]/g) || []) {
    if (chunk.length + part.length > limit && chunk) {
      chunks.push(chunk);
      chunk = "";
    }
    chunk += part;
  }
  if (chunk) chunks.push(chunk);
  return chunks;
}

export function restoreDesignerContent(translated: string, protectedContent: ProtectedContent): string {
  let restored = translated.trim();
  for (const [token, original] of Object.entries(protectedContent.tokens)) {
    const occurrences = restored.split(token).length - 1;
    if (occurrences !== 1) throw new Error(`Translation changed protected content token ${token}`);
    restored = restored.split(token).join(original);
  }
  if (/__MA_PROTECTED_\d+__/.test(restored)) throw new Error("Translation retained an unknown protection token");
  return restored;
}

export function collectDesignerAndProductNames(
  designers: DesignerContentSource[],
  productTitles: string[],
): string[] {
  return [
    ...designers.flatMap((designer) => [designer.name, designer.display_name || "", designer.founder || ""]),
    ...productTitles,
  ].filter(Boolean);
}
