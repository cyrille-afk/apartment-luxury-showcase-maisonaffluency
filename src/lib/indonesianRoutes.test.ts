import { describe, expect, it } from "vitest";
import { localizedPublicHref, publicLanguageLinks, englishPublicPath } from "./publicLocalizedRoutes";
import { publicLanguageFromPath, resolvePublicLanguage } from "./publicLanguage";
import { indonesianSitemapRoutes } from "../../scripts/sitemap-data.mjs";

describe("Indonesian public addresses", () => {
  it("maps public pages to /id and back without touching English or Chinese", () => {
    expect(localizedPublicHref("/designers/kira?x=1", "id")).toBe("/id/designers/kira?x=1");
    expect(localizedPublicHref("/", "id")).toBe("/id");
    expect(localizedPublicHref("/id/journal/abc", "en")).toBe("/journal/abc");
    expect(localizedPublicHref("/id/designers/kira", "zh-CN")).toBe("/zh/designers/kira");
    expect(localizedPublicHref("/journal", "zh-CN")).toBe("/journal");
    expect(localizedPublicHref("/trade/login", "id")).toBe("/trade/login");
    expect(englishPublicPath("/id")).toBe("/");
  });
  it("treats an /id address as Indonesian regardless of the saved language", () => {
    expect(publicLanguageFromPath("/id/designers/kira")).toBe("id");
    expect(resolvePublicLanguage("id", "fr")).toBe("id");
  });
  it("lists every language version in hreflang, Chinese only where it exists", () => {
    const langs = (path: string) => publicLanguageLinks(path).map((l) => `${l.hrefLang}:${l.href}`);
    expect(langs("/id/designers/kira")).toEqual([
      "en:https://www.maisonaffluency.com/designers/kira",
      "zh-CN:https://www.maisonaffluency.com/zh/designers/kira",
      "id:https://www.maisonaffluency.com/id/designers/kira",
      "x-default:https://www.maisonaffluency.com/designers/kira",
    ]);
    expect(langs("/journal")).toEqual([
      "en:https://www.maisonaffluency.com/journal",
      "id:https://www.maisonaffluency.com/id/journal",
      "x-default:https://www.maisonaffluency.com/journal",
    ]);
    expect(publicLanguageLinks("/trade/login")).toEqual([]);
  });
  it("adds Indonesian sitemap entries for public pages only", () => {
    const locs = indonesianSitemapRoutes([
      { loc: "/", changefreq: "weekly", priority: "1.0" },
      { loc: "/journal/a-story", changefreq: "monthly", priority: "0.7" },
      { loc: "/products-category/seating", changefreq: "weekly", priority: "0.7" },
      { loc: "/trade/login", changefreq: "monthly", priority: "0.5" },
    ]).map((r) => r.loc);
    expect(locs).toEqual(["/id", "/id/journal/a-story", "/id/products-category/seating"]);
  });
});
