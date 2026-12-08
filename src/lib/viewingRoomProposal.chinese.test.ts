import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { viewingRoomProposalHtml } from "./viewingRoomProposal";
import { chineseProposalFinishName, chineseProposalLeadTime, chineseProposalSpecs } from "./chineseViewingRoomProposal";
import type { ViewingRoomChoice } from "./viewingRoom";

const piece = {
  id: "chair", product_name: "OUM Armchair", brand_name: "Christophe Delcourt",
  category: "Seating", subcategory: "Armchairs", image_url: null, dimensions: "W 800 × D 700 × H 650 mm",
  width_mm: 800, depth_mm: 700, height_mm: 650, glb_url: null, lead_time: "12–16 weeks",
  retail_price: 4200.25, retail_price_from: false, quantity: 2, finish_options: [], size_options: [],
  materials: { fabric: { id: "fabric", name: "Bouclé Écru", category: "Upholstery", brand_name: "Christophe Delcourt", image_url: null, material_type: null, color_family: null } },
} as ViewingRoomChoice;

describe("Chinese private viewing-room proposal PDF", () => {
  beforeEach(() => {
    class MockImage {
      onload: (() => void) | null = null;
      naturalWidth = 100; naturalHeight = 100;
      set src(_value: string) { queueMicrotask(() => this.onload?.()); }
    }
    vi.stubGlobal("Image", MockImage);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array([1, 2, 3]))));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AAAA");
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it("preserves every identity, selected finish, note, quantity and retail amount without mutating the snapshot", async () => {
    const snapshot = { package: "Bespoke", currency: "USD", total: 999999, items: [piece, { ...piece, id: "unpriced", product_name: "Vega B", retail_price: null }] };
    const original = structuredClone(snapshot);
    const html = await viewingRoomProposalHtml(snapshot, "Canaletto Penthouse", "Cipriani Residences Miami", { language: "zh-CN", specs: "3 Bed · 2,640 sq ft", clientName: "M. Laurent 王", projectNotes: "Keep original note 2026." });
    expect(html).toContain('lang="zh-CN"');
    expect(html).toContain("ProposalChinese");
    for (const name of ["OUM Armchair", "Christophe Delcourt", "Bouclé Écru", "Canaletto Penthouse", "Cipriani Residences Miami", "Bespoke", "M. Laurent 王", "Keep original note 2026."]) expect(html).toContain(name);
    expect(html).toContain("US$ 8,400.50");
    expect(html).toContain("数量 · 2 · 每件 US$ 4,200.25");
    expect(html).toContain("3 卧室 · 2,640 sq ft");
    expect(html).toContain("12–16 周");
    expect(html).toContain("价格待确认");
    expect(html).not.toContain("999,999");
    expect(snapshot).toEqual(original);
  });

  it("keeps default, explicit English and partial Indonesian output identical without loading the Chinese font", async () => {
    const snapshot = { package: "Bespoke", currency: "USD", total: 8400.50, items: [piece] };
    const defaultHtml = await viewingRoomProposalHtml(snapshot, "Canaletto Penthouse", "Developer");
    const englishHtml = await viewingRoomProposalHtml(snapshot, "Canaletto Penthouse", "Developer", { language: "en" });
    const indonesianHtml = await viewingRoomProposalHtml(snapshot, "Canaletto Penthouse", "Developer", { language: "id" });
    expect(englishHtml).toBe(defaultHtml);
    expect(indonesianHtml).toBe(defaultHtml);
    expect(defaultHtml).toContain("PRIVATE CLIENT PRESENTATION");
    expect(defaultHtml).toContain("12–16 weeks");
    expect(defaultHtml).not.toContain("ProposalChinese");
  });

  it("translates only recorded lead-time and bedroom qualifiers, leaving unknown content and real finish names untouched", () => {
    expect(chineseProposalLeadTime("1 week")).toBe("1 周");
    expect(chineseProposalLeadTime("10-14 days")).toBe("10-14 天");
    expect(chineseProposalLeadTime("3 months")).toBe("3 个月");
    expect(chineseProposalLeadTime(null)).toBe("待确认");
    expect(chineseProposalLeadTime("In stock")).toBe("现货");
    expect(chineseProposalSpecs("Sample layout · Residence 03 reference plan · 2 Bed · 1,500 sq ft")).toBe("示例布局 · 住宅 03 参考平面图 · 2 卧室 · 1,500 sq ft");
    expect(chineseProposalFinishName("Bouclé Écru")).toBe("Bouclé Écru");
    expect(chineseProposalFinishName("Selected material — name to be confirmed")).toBe("所选材质 — 名称待确认");
  });
});