import { describe, expect, it } from "vitest";
import { isPublicHomePath, publicLanguageFromPath, translatePublicControlText, translatePublicDimensionText, translatePublicPrice, translatePublicProductDescriptor, translatePublicText } from "./publicLanguage";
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

  it("translates hotspot dimension prose, axes, units and door counts without changing measurements", () => {
    expect(translatePublicDimensionText("zh-CN", "Various sizes available")).toBe("提供多种尺寸");
    expect(translatePublicDimensionText("zh-CN", "Bespoke Dimensions upon request")).toBe("可按要求定制尺寸");
    expect(translatePublicDimensionText("zh-CN", "4 Doors")).toBe("4 扇门");
    expect(translatePublicDimensionText("zh-CN", "W 172 x D 48 x H 81 cm")).toBe("宽 172 × 深 48 × 高 81 厘米");
    expect(translatePublicDimensionText("zh-CN", "W 67.7 x D 18.9 x H 31.9 in")).toBe("宽 67.7 × 深 18.9 × 高 31.9 英寸");
    expect(translatePublicDimensionText("en", "W 172 x D 48 x H 81 cm")).toBe("W 172 x D 48 x H 81 cm");
    expect(translatePublicDimensionText("zh-CN", "Textured oak with wax finish")).toBe("Textured oak with wax finish");
  });

  it("translates the reported material subtitle and trade notice while preserving finish names", () => {
    expect(translatePublicProductDescriptor("zh-CN", "Diasec on Aluminium")).toBe("铝材 Diasec 装裱工艺");
    expect(translatePublicProductDescriptor("zh-CN", "French Bronze")).toBe("French Bronze");
    expect(translatePublicText("zh-CN", "Exclusive trade privileges available. Join our Trade Program to unlock pricing mutations.")).toBe("行业客户可享专属权益。加入我们的行业客户计划，即可解锁价格信息。");
  });

  it("translates designer profile back and sort controls without touching English", () => {
    expect(translatePublicText("zh-CN", "Default Sorting")).toBe("默认排序");
    expect(translatePublicText("zh-CN", "Price: Low to High")).toBe("价格：从低到高");
    expect(translatePublicText("zh-CN", "New Launch")).toBe("最新推出");
    expect(translatePublicText("zh-CN", "Back to Product")).toBe("返回产品");
    expect(translatePublicText("en", "Default Sorting")).toBe("Default Sorting");
  });
});
