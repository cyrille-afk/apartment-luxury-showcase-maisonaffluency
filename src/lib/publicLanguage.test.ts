import { describe, expect, it } from "vitest";
import { isPublicHomePath, publicLanguageFromPath, translatePublicControlText, translatePublicPrice, translatePublicText } from "./publicLanguage";
import { curatingTeam } from "@/components/CuratingTeam";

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

  it("translates directory search labels and provides Chinese founder profiles", () => {
    expect(translatePublicText("zh-CN", "Search directory")).toBe("搜索设计师名录");
    expect(translatePublicText("zh-CN", "Discover the Collection")).toBe("探索完整系列");
    expect(translatePublicText("zh-CN", "Masters")).toBe("设计大师");
    expect(translatePublicText("zh-CN", "Contemporary Talents")).toBe("当代新锐");
    expect(curatingTeam.map((m) => [m.name, m.roleZh])).toEqual([
      ["Cyrille Delval", "联合创始人兼首席执行官"],
      ["Elsa Lemarignier", "联合创始人兼首席产品官"],
    ]);
    expect(curatingTeam.every((m) => Boolean(m.bioZh))).toBe(true);
  });

  it("translates designer profile back and sort controls without touching English", () => {
    expect(translatePublicText("zh-CN", "Default Sorting")).toBe("默认排序");
    expect(translatePublicText("zh-CN", "Price: Low to High")).toBe("价格：从低到高");
    expect(translatePublicText("zh-CN", "New Launch")).toBe("最新推出");
    expect(translatePublicText("zh-CN", "Back to Product")).toBe("返回产品");
    expect(translatePublicText("en", "Default Sorting")).toBe("Default Sorting");
  });
});
