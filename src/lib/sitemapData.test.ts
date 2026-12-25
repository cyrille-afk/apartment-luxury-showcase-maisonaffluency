import { describe, expect, it } from "vitest";
import { accountSitemapRoutes, legalSitemapRoutes, indonesianSitemapRoutes, categorySitemapRoutes, chineseSitemapRoutes, readSitemapPages } from "../../scripts/sitemap-data.mjs";
import { localizedPublicHref } from "./publicLocalizedRoutes";
import { CATEGORY_ORDER, SUBCATEGORY_MAP } from "./productTaxonomy";
import { categoryUrl } from "./categorySlugs";

describe("sitemap completeness", () => {
  it("includes every existing legal language address without invented URLs or dates", () => {
    const routes = [...legalSitemapRoutes, ...indonesianSitemapRoutes(legalSitemapRoutes)];
    const locs = routes.map((row) => row.loc);
    expect(locs).toEqual(["/terms", "/privacy", "/id/terms", "/id/privacy"]);
    for (const path of ["/terms", "/privacy"]) {
      for (const language of ["en", "fr", "zh-CN", "id"] as const) {
        expect(locs).toContain(localizedPublicHref(path, language));
      }
    }
    expect(routes.some((row) => "lastmod" in row)).toBe(false);
    expect(chineseSitemapRoutes(legalSitemapRoutes)).toEqual([]);
  });
  it("adds Chinese public content without private routes or fabricated timestamps", () => {
    const routes = chineseSitemapRoutes([
      { loc: "/", changefreq: "weekly", priority: "1.0" },
      { loc: "/designers/adrien-messie/biography", changefreq: "monthly", priority: "0.7" },
      { loc: "/trade/login", changefreq: "monthly", priority: "0.5" },
      ...categorySitemapRoutes(),
    ]);
    expect(routes.map(row => row.loc)).toContain("/zh");
    expect(routes.map(row => row.loc)).toContain("/zh/designers/adrien-messie/biography");
    expect(routes.map(row => row.loc)).toContain("/zh/products-category/seating");
    expect(routes.map(row => row.loc)).not.toContain("/zh/trade/login");
    expect(routes.some(row => "lastmod" in row)).toBe(false);
  });
  it("excludes account entry points from search-discovery sitemap entries", () => {
    expect(accountSitemapRoutes.map((row) => row.loc)).toEqual([]);
    expect(accountSitemapRoutes.map((row) => row.loc)).not.toContain("/reset-password");
    expect(accountSitemapRoutes.map((row) => row.loc)).not.toContain("/trade/register");
  });
  it("uses exactly the public category route inventory without fabricated lastmod", () => {
    const expected = CATEGORY_ORDER.flatMap((cat) => [categoryUrl(cat, null), ...SUBCATEGORY_MAP[cat].map((sub) => categoryUrl(cat, sub))]);
    const routes = categorySitemapRoutes();
    expect(routes.map((row: { loc: string }) => row.loc)).toEqual(expected);
    expect(routes.every((row: object) => !("lastmod" in row))).toBe(true);
    expect(routes.map((row: { loc: string }) => row.loc)).toContain("/products-category/tables/coffee-tables");
  });
  it("reads beyond the first result page", async () => {
    const calls: number[] = [];
    const rows = await readSitemapPages(async (from: number) => {
      calls.push(from);
      return { data: from === 0 ? [{ id: 1 }, { id: 2 }] : from === 2 ? [{ id: 3 }] : [], error: null };
    }, 2);
    expect(rows).toHaveLength(3);
    expect(calls).toEqual([0, 2, 3]);
  });
  it("continues after a response shorter than the requested page size", async () => {
    const calls: number[] = [];
    const rows = await readSitemapPages(async (from: number) => {
      calls.push(from);
      return { data: from < 3 ? [{ id: from + 1 }] : [], error: null };
    }, 250);
    expect(rows.map(row => row.id)).toEqual([1, 2, 3]);
    expect(calls).toEqual([0, 1, 2, 3]);
  });
  it("rejects a later failed page rather than publishing partial results", async () => {
    await expect(readSitemapPages(async (from: number) => from === 0
      ? { data: [{ id: 1 }], error: null }
      : { data: null, error: new Error("Query unavailable") }, 1)).rejects.toThrow("Query unavailable");
  });
});