import { describe, expect, it } from "vitest";
import { centerCropOffset, clampCropOffset, cropCoverScale, cropOutputSize, cropSourceRect } from "./developerRenderCrop";

describe("developer render crop geometry", () => {
  it("fits a wide render into a square crop without empty pixels", () => {
    const image = { width: 4000, height: 2000 };
    const frame = { width: 800, height: 800 };
    const scale = cropCoverScale(image, frame);
    expect(scale).toBe(0.4);
    expect(centerCropOffset(image, frame, scale)).toEqual({ x: -400, y: 0 });
  });

  it("clamps panning to the image and centres a fitted axis", () => {
    const image = { width: 4000, height: 2000 };
    const frame = { width: 800, height: 800 };
    expect(clampCropOffset({ x: -5000, y: 100 }, image, frame, 0.4)).toEqual({ x: -800, y: 0 });
    expect(clampCropOffset({ x: 100, y: -100 }, image, frame, 0.4)).toEqual({ x: 0, y: 0 });
  });

  it("maps the visible crop back to exact source pixels", () => {
    const rect = cropSourceRect(
      { x: -400, y: 0 },
      { width: 4000, height: 2000 },
      { width: 800, height: 800 },
      0.4,
    );
    expect(rect).toEqual({ x: 1000, y: 0, width: 2000, height: 2000 });
  });

  it("keeps the complete original image at its original aspect ratio", () => {
    const image = { width: 2400, height: 1600 };
    const frame = { width: 900, height: 600 };
    const scale = cropCoverScale(image, frame);
    const offset = centerCropOffset(image, frame, scale);
    expect(cropSourceRect(offset, image, frame, scale)).toEqual({ x: 0, y: 0, width: 2400, height: 1600 });
  });

  it("caps large exports without changing their proportions", () => {
    expect(cropOutputSize({ width: 8000, height: 4000 })).toEqual({ width: 4096, height: 2048 });
    expect(cropOutputSize({ width: 1600, height: 900 })).toEqual({ width: 1600, height: 900 });
  });
});
