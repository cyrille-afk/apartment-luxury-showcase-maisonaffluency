import { absoluteUrl } from "@/config/site";
import type { PublicLanguage } from "./publicLanguage";

/** Language address prefixes. English and French use the unprefixed English URLs. */
const LANGUAGE_PREFIXES = [["zh-CN", "/zh"], ["id", "/id"]] as const;
type PrefixedLanguage = (typeof LANGUAGE_PREFIXES)[number][0];

/** Language whose address prefix the path carries, if any. */
export function prefixedLanguageOf(path: string): PrefixedLanguage | null {
  for (const [language, prefix] of LANGUAGE_PREFIXES) {
    if (path === prefix || path.startsWith(`${prefix}/`)) return language;
  }
  return null;
}

/** Only translated public content gets a language address; private routes never do. */
export function englishPublicPath(path: string): string {
  for (const [, prefix] of LANGUAGE_PREFIXES) {
    if (path === prefix) return "/";
    if (path.startsWith(`${prefix}/`)) return path.slice(prefix.length);
  }
  return path;
}

const normalizedBase = (path: string) => englishPublicPath(path).replace(/\/+$/, "") || "/";

function isCatalogueRoute(base: string): boolean {
  return base === "/" || ["/designers", "/products", "/new-in", "/search", "/gallery"].includes(base)
    || /^\/designers\/[^/]+(?:\/[^/]+)?$/.test(base)
    || /^\/products\/[^/]+$/.test(base)
    || /^\/products-category\/[^/]+(?:\/[^/]+)?$/.test(base);
}

export function hasChineseRoute(path: string): boolean {
  return isCatalogueRoute(normalizedBase(path));
}

/** Indonesian covers the Chinese catalogue set plus the translated editorial, legal and Trade Program pages. */
export function hasIndonesianRoute(path: string): boolean {
  const base = normalizedBase(path);
  return isCatalogueRoute(base) || ["/journal", "/terms", "/privacy", "/trade-program", "/contact"].includes(base)
    || /^\/journal\/[^/]+$/.test(base);
}

/** True when some language has its own address for this page. */
export function hasLocalizedRoute(path: string): boolean {
  return hasChineseRoute(path) || hasIndonesianRoute(path);
}

const withPrefix = (prefix: string, base: string) => (base === "/" ? prefix : `${prefix}${base}`);

export function localizedPublicHref(href: string, language: PublicLanguage): string {
  const match = href.match(/^([^?#]*)(.*)$/);
  const path = match?.[1] || "";
  const rest = match?.[2] || "";
  if (!hasLocalizedRoute(path)) return href;
  const base = englishPublicPath(path);
  if (language === "zh-CN" && hasChineseRoute(base)) return withPrefix("/zh", base) + rest;
  if (language === "id" && hasIndonesianRoute(base)) return withPrefix("/id", base) + rest;
  return base + rest;
}

export function publicLanguageLinks(path: string) {
  if (!hasLocalizedRoute(path)) return [];
  const base = englishPublicPath(path);
  const en = absoluteUrl(localizedPublicHref(base, "en"));
  return [
    { rel: "alternate", hrefLang: "en", href: en },
    ...(hasChineseRoute(base) ? [{ rel: "alternate", hrefLang: "zh-CN", href: absoluteUrl(localizedPublicHref(base, "zh-CN")) }] : []),
    ...(hasIndonesianRoute(base) ? [{ rel: "alternate", hrefLang: "id", href: absoluteUrl(localizedPublicHref(base, "id")) }] : []),
    { rel: "alternate", hrefLang: "x-default", href: en },
  ];
}

/** Leaf-route canonical plus existing language alternates; private callers keep the alternate-only helper. */
export function publicPageLinks(path: string) {
  return [{ rel: "canonical", href: absoluteUrl(path) }, ...publicLanguageLinks(path)];
}
