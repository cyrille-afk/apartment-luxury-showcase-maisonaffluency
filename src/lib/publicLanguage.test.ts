import { describe, expect, it } from "vitest";
import { isPublicHomePath, publicLanguageFromPath, translatePublicText } from "./publicLanguage";

describe("public Simplified Chinese localization", () => {
  it("uses a dedicated Chinese homepage without touching the /cn invitation gate", () => {
    expect(publicLanguageFromPath("/zh")).toBe("zh-CN");
    expect(publicLanguageFromPath("/zh/")).toBe("zh-CN");
    expect(publicLanguageFromPath("/")).toBe("en");
    expect(publicLanguageFromPath("/cn")).toBeNull();
  });

  it("recognizes only the English and Chinese homepages", () => {
    expect(isPublicHomePath("/")).toBe(true);
    expect(isPublicHomePath("/zh")).toBe(true);
    expect(isPublicHomePath("/designers")).toBe(false);
    expect(isPublicHomePath("/cn")).toBe(false);
  });

  it("translates navigation and catalogue labels without changing their English identities", () => {
    expect(translatePublicText("zh-CN", "Designers")).toBe("设计师");
    expect(translatePublicText("zh-CN", "All Categories")).toBe("全部分类");
    expect(translatePublicText("zh-CN", "Buffets, Cabinets And Sideboards")).toBe("餐边柜、橱柜与边柜");
    expect(translatePublicText("zh-CN", "Singapore Gallery Preview")).toBe("新加坡画廊预览");
  });

  it("keeps English unchanged and never invents a translation for an unknown product name", () => {
    expect(translatePublicText("en", "Designers")).toBe("Designers");
    expect(translatePublicText("zh-CN", "Akar Dining Chair")).toBe("Akar Dining Chair");
  });
});
