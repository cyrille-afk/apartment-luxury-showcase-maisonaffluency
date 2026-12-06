import { absoluteUrl } from "@/config/site";
import type { PublicLanguage } from "./publicLanguage";

/** Only translated public content gets a language address; private routes never do. */
export function englishPublicPath(path: string): string {
  return path === "/zh" ? "/" : path.startsWith("/zh/") ? path.slice(3) : path;
}

export function hasChineseRoute(path: string): boolean {
  const base = englishPublicPath(path).replace(/\/+$/, "") || "/";
  return base === "/" || ["/designers", "/products", "/new-in", "/search", "/gallery"].includes(base)
    || /^\/designers\/[^/]+(?:\/[^/]+)?$/.test(base)
    || /^\/products\/[^/]+$/.test(base)
    || /^\/products-category\/[^/]+(?:\/[^/]+)?$/.test(base);
}

export function localizedPublicHref(href: string, language: PublicLanguage): string {
  const match = href.match(/^([^?#]*)(.*)$/);
  const path = match?.[1] || "";
  if (!hasChineseRoute(path)) return href;
  const base = englishPublicPath(path);
  return (language === "zh-CN" ? base === "/" ? "/zh" : `/zh${base}` : base) + (match?.[2] || "");
}

export function publicLanguageLinks(path: string) {
  if (!hasChineseRoute(path)) return [];
  return [
    { rel: "alternate", hrefLang: "en", href: absoluteUrl(localizedPublicHref(path, "en")) },
    { rel: "alternate", hrefLang: "zh-CN", href: absoluteUrl(localizedPublicHref(path, "zh-CN")) },
    { rel: "alternate", hrefLang: "x-default", href: absoluteUrl(localizedPublicHref(path, "en")) },
  ];
}