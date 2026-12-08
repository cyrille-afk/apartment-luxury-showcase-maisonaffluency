import { describe, expect, it } from "vitest";
import { translatePublicText } from "@/lib/publicLanguage";
import { translateViewingRoomLeadTime, translateViewingRoomSpecs } from "@/lib/frenchViewingRoomTranslations";
import { CHINESE_TRADE_TEXT } from "@/lib/chineseTradeTranslations";
import { CHINESE_VIEWING_ROOM_TEXT } from "@/lib/chineseViewingRoomTranslations";
import { CHINESE_ADMIN_TEXT } from "@/lib/chineseAdminTranslations";
import { CHINESE_SCREEN_TEXT } from "@/lib/chineseScreenTranslations";

describe("Chinese Trade/Admin/viewing-room terminology", () => {
  const values = Object.values({ ...CHINESE_TRADE_TEXT, ...CHINESE_VIEWING_ROOM_TEXT, ...CHINESE_ADMIN_TEXT, ...CHINESE_SCREEN_TEXT });
  it("uses 方案 for proposals, never 提案", () => expect(values.filter((v) => v.includes("提案"))).toEqual([]));
  it("uses 单品 for furniture pieces; 作品 only in portfolio/gallery names", () => expect(values.filter((v) => /作品(?!集|展廊)/.test(v))).toEqual([]));
  it("translates the previously English screen labels", () => {
    expect(translatePublicText("zh-CN", "Collection")).not.toBe("Collection");
    expect(translatePublicText("zh-CN", "Hotspot activations")).not.toBe("Hotspot activations");
    expect(translatePublicText("zh-CN", "In review")).toBe("审核中");
  });
});

describe("Chinese residence specs and lead times", () => {
  it("localizes weeks and bedroom/reference-plan labels, keeping numbers", () => {
    expect(translateViewingRoomLeadTime("zh-CN", "16 weeks")).toBe("16 周");
    expect(translateViewingRoomSpecs("zh-CN", "2 Bed · 1,850 sq ft")).toBe("2 卧室 · 1,850 平方英尺");
    expect(translateViewingRoomSpecs("zh-CN", "Sample layout · Residence 04 reference plan")).toBe("样板户型 · 第 04 号住宅参考平面图");
    expect(translateViewingRoomSpecs("zh-CN", "Penthouse · 4,200 sq ft")).toBe("顶层公寓 · 4,200 平方英尺");
    expect(translateViewingRoomSpecs("en", "2 Bed · 1,850 sq ft")).toBe("2 Bed · 1,850 sq ft");
  });
});
