import { describe, expect, it } from "vitest";
import { isPublicHomePath, publicLanguageFromPath, translatePublicControlText, translatePublicPrice, translatePublicText } from "./publicLanguage";

describe("public Simplified Chinese localization", () => {
  it("uses a dedicated Chinese homepage without touching the /cn invitation gate", () => {
    expect(publicLanguageFromPath("/zh")).toBe("zh-CN");
    expect(publicLanguageFromPath("/zh/")).toBe("zh-CN");
    expect(publicLanguageFromPath("/")).toBe("en");
    expect(publicLanguageFromPath("/cn")).toBeNull();
    expect(publicLanguageFromPath("/zh/designers/adrien-messie")).toBe("zh-CN");
    expect(publicLanguageFromPath("/designers/adrien-messie")).toBe("en");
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

  it("keeps English unchanged and never invents a translation for an unknown product or designer name", () => {
    expect(translatePublicText("en", "Designers")).toBe("Designers");
    expect(translatePublicText("zh-CN", "Akar Dining Chair")).toBe("Akar Dining Chair");
    expect(translatePublicText("zh-CN", "Pierre Augustin Rose")).toBe("Pierre Augustin Rose");
  });

  it("translates price labels without changing currency or amount", () => {
    expect(translatePublicPrice("zh-CN", "From $3,450")).toBe("起 $3,450");
    expect(translatePublicPrice("zh-CN", "$3,450 / per piece")).toBe("$3,450／件");
    expect(translatePublicPrice("en", "From $3,450")).toBe("From $3,450");
  });

  it("translates product controls while preserving finish values and dimensions", () => {
    expect(translatePublicControlText("zh-CN", "Select Your Base Finish")).toBe("选择底座饰面");
    expect(translatePublicControlText("zh-CN", "12–16 weeks")).toBe("12–16 周");
    expect(translatePublicControlText("zh-CN", "Tundra Leather")).toBe("Tundra Leather");
  });
});
