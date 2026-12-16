import { describe, expect, it } from "vitest";
import { fixedMaterialRows } from "./fixedMaterialRows";

describe("fixed product materials", () => {
  it("keeps Sotirio's base and lampshade as two fixed specifications", () => {
    expect(fixedMaterialRows("Base: Bronze\nLampshade: Silk and parchment")).toEqual([
      "Base: Bronze", "Lampshade: Silk and parchment",
    ]);
  });
  it("does not change existing unlabelled finish lists", () => {
    expect(fixedMaterialRows("Bronze, parchment, silk, light fittings")).toBeNull();
    expect(fixedMaterialRows("Bronze\nSilk")).toBeNull();
  });
});