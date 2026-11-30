import { afterEach, expect, it, vi } from "vitest";
import { formatPdfMoney } from "./pdfFormatting";
import { viewingRoomProposalHtml } from "./viewingRoomProposal";
import type { ViewingRoomChoice } from "./viewingRoom";

const item: ViewingRoomChoice = {
  id: "11111111-1111-4111-8111-111111111111", product_name: "Jules & Jim Chair", brand_name: "Michel Amar Studio",
  category: "Seating", subcategory: "Dining Chairs", image_url: null, dimensions: "W 50 × D 50 × H 80 cm",
  width_mm: 500, depth_mm: 500, height_mm: 800, glb_url: null, lead_time: "12 weeks", materials: {},
  quantity: 4, retail_price: 2500, retail_price_from: false, finish_options: [], size_options: [],
};

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("prints the exact quantity, unit price and multiplied line total in the proposal schedule", async () => {
  class MockImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    naturalWidth = 100;
    naturalHeight = 100;
    crossOrigin = "";
    set src(_value: string) { queueMicrotask(() => this.onload?.()); }
  }
  vi.stubGlobal("Image", MockImage);
  vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 })));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AAAA");
  const html = await viewingRoomProposalHtml({ package: "Essential", currency: "USD", total: 150000, items: [item] }, "Canaletto", "Cipriani");
  expect(html).toContain("Quantity · 4 · US$ 2,500.00 each");
  expect(html).toContain(formatPdfMoney(1000000, "USD"));
});
