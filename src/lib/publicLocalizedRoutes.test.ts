import { describe, expect, it } from "vitest";
import { localizedPublicHref, hasChineseRoute, publicLanguageLinks } from "./publicLocalizedRoutes";

describe("dedicated Chinese addresses", () => {
  it("preserves English slugs, queries and fragments", () => {
    expect(localizedPublicHref("/designers/adrien-messie?section=works#collection", "zh-CN"))
      .toBe("/zh/designers/adrien-messie?section=works#collection");
    expect(localizedPublicHref("/zh/designers/adrien-messie", "en")).toBe("/designers/adrien-messie");
  });
  it("never localizes private or untranslated addresses", () => {
    expect(hasChineseRoute("/trade/gallery/adrien-messie")).toBe(false);
    expect(localizedPublicHref("/cn", "zh-CN")).toBe("/cn");
    expect(localizedPublicHref("https://example.com", "zh-CN")).toBe("https://example.com");
  });
  it("pairs Chinese with the unchanged English default", () => {
    expect(publicLanguageLinks("/zh/products-category/seating").map(link => link.href)).toEqual([
      "https://maisonaffluency.com/products-category/seating",
      "https://maisonaffluency.com/zh/products-category/seating",
      "https://maisonaffluency.com/id/products-category/seating",
      "https://maisonaffluency.com/products-category/seating",
    ]);
  });
});