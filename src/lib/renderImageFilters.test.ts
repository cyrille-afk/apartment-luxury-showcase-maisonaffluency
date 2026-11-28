import { describe, expect, it } from "vitest";
import {
  applyRenderFiltersToPixels,
  buildRenderFilterCss,
  DEFAULT_RENDER_FILTERS,
  effectiveRenderFilters,
  hasActiveRenderFilters,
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
});