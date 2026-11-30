import { describe, expect, it, vi } from "vitest";
const uploadMock = vi.hoisted(() => ({ upload: vi.fn(), getPublicUrl: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({ upload: uploadMock.upload, getPublicUrl: uploadMock.getPublicUrl }),
    },
  },
}));
import {
  applyRenderFiltersToPixels,
  bakeAndUploadFilteredImage,
  buildRenderFilterCss,
  DEFAULT_RENDER_FILTERS,
  effectiveRenderFilters,
  hasActiveRenderFilters,
  isTemporaryImageUrl,
  normalizeRenderFilters,
  renderFilterKey,
  summarizeRenderFilters,
} from "./renderImageFilters";

describe("renderImageFilters", () => {
  it("treats default slider values as inactive and clamps out-of-range inputs", () => {
    expect(hasActiveRenderFilters(DEFAULT_RENDER_FILTERS)).toBe(false);
    expect(buildRenderFilterCss(DEFAULT_RENDER_FILTERS)).toBeUndefined();
    expect(normalizeRenderFilters({ brightness: 10, contrast: 999, saturation: -20, warmth: 80 })).toEqual({
      brightness: 50,
      contrast: 150,
      saturation: 0,
      warmth: 50,
    });
  });

  it("builds exact CSS filter strings and concise summaries for adjusted sliders", () => {
    const filters = { brightness: 120, contrast: 105, saturation: 100, warmth: 30 };
    expect(hasActiveRenderFilters(filters)).toBe(true);
    expect(buildRenderFilterCss(filters)).toBe("brightness(120%) contrast(105%) saturate(100%) sepia(30%)");
    expect(summarizeRenderFilters(filters)).toBe("Brightness 120% · Contrast 105% · Warmth 30%");
  });

  it("prevents double-filtering URLs already baked with the same filter settings, ignoring signed-URL query tokens", () => {
    const filters = { brightness: 118, contrast: 100, saturation: 100, warmth: 25 };
    const baked = new Map<string, string>([
      ["https://cdn.example.com/storage/render-1.png", renderFilterKey(filters)],
    ]);
    expect(effectiveRenderFilters("https://cdn.example.com/storage/render-1.png?token=fresh-sig", filters, baked)).toEqual(DEFAULT_RENDER_FILTERS);
    expect(effectiveRenderFilters("https://cdn.example.com/storage/render-2.png", filters, baked)).toEqual(filters);
    expect(effectiveRenderFilters("https://cdn.example.com/storage/render-1.png", { ...filters, warmth: 40 }, baked)).toEqual({
      brightness: 118,
      contrast: 100,
      saturation: 100,
      warmth: 40,
    });
  });

  it("applies brightness and warmth pixel adjustments deterministically", () => {
    const neutralGray = new Uint8ClampedArray([100, 100, 100, 255]);
    applyRenderFiltersToPixels(neutralGray, { brightness: 120, contrast: 100, saturation: 100, warmth: 40 });
    // Brightness 120% raises 100 -> 120; sepia 40% warms red above green above blue while keeping alpha intact.
    expect(neutralGray[0]).toBeGreaterThan(120);
    expect(neutralGray[0]).toBeGreaterThan(neutralGray[1] ?? 0);
    expect(neutralGray[1]).toBeGreaterThan(neutralGray[2] ?? 0);
    expect(neutralGray[3]).toBe(255);
  });

  it("uploads data and blob URIs to public storage even when filters are inactive, leaving https URLs intact", async () => {
    expect(isTemporaryImageUrl("data:image/png;base64,AAAA")).toBe(true);
    expect(isTemporaryImageUrl("blob:https://example.com/123")).toBe(true);
    expect(isTemporaryImageUrl("https://cdn.example.com/shell.png")).toBe(false);

    uploadMock.upload.mockResolvedValue({ error: null });
    uploadMock.getPublicUrl.mockReturnValue({ data: { publicUrl: "https://storage.example.com/public/assets/shell.png" } });
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      status: 200,
      blob: async () => new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }),
    } as Response);
    try {
      expect(await bakeAndUploadFilteredImage("https://cdn.example.com/shell.png", DEFAULT_RENDER_FILTERS)).toBe("https://cdn.example.com/shell.png");
      expect(uploadMock.upload).not.toHaveBeenCalled();

      const uploaded = await bakeAndUploadFilteredImage("data:image/png;base64,AQID", DEFAULT_RENDER_FILTERS, "axonometric/shells");
      expect(uploaded).toBe("https://storage.example.com/public/assets/shell.png");
      expect(uploadMock.upload).toHaveBeenCalledTimes(1);
      expect(uploadMock.upload.mock.calls[0]?.[0]).toMatch(/^axonometric\/shells\/\d+-.+\.png$/);
    } finally {
      fetchSpy.mockRestore();
      uploadMock.upload.mockReset();
      uploadMock.getPublicUrl.mockReset();
    }
  });
});