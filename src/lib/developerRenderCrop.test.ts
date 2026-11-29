import { describe, expect, it } from "vitest";
import {
  centerCropOffset,
  clampCropOffset,
  clampCropZoom,
  cropCoverScale,
  cropOffsetForCenter,
  cropOutputSize,
  cropPresetCenter,
  cropSourceRect,
} from "./developerRenderCrop";
import {
  findCropPresetByName,
  formatCropPresetSummary,
  normalizeCropPresetName,
  validateCropPresetName,
} from "./developerRenderCropPresets";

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

  it("reproduces the exact source crop across desktop and phone frame sizes", () => {
    const image = { width: 4000, height: 2250 };
    const desktopFrame = { width: 800, height: 450 };
    const desktopScale = cropCoverScale(image, desktopFrame) * 1.6;
    const desktopOffset = clampCropOffset({ x: -320, y: -110 }, image, desktopFrame, desktopScale);
    const expectedSource = cropSourceRect(desktopOffset, image, desktopFrame, desktopScale);
    const center = cropPresetCenter(desktopOffset, image, desktopFrame, desktopScale);

    const phoneFrame = { width: 320, height: 180 };
    const phoneScale = cropCoverScale(image, phoneFrame) * 1.6;
    const phoneOffset = cropOffsetForCenter(center, image, phoneFrame, phoneScale);
    const restoredSource = cropSourceRect(phoneOffset, image, phoneFrame, phoneScale);

    expect(restoredSource.x).toBeCloseTo(expectedSource.x, 4);
    expect(restoredSource.y).toBeCloseTo(expectedSource.y, 4);
    expect(restoredSource.width).toBeCloseTo(expectedSource.width, 4);
    expect(restoredSource.height).toBeCloseTo(expectedSource.height, 4);
  });

  it("keeps proportional framing on a differently sized render and clamps edge centres", () => {
    const sourceImage = { width: 4000, height: 2000 };
    const frame = { width: 800, height: 450 };
    const scaleA = cropCoverScale(sourceImage, frame) * 1.5;
    const offsetA = clampCropOffset({ x: -50, y: -20 }, sourceImage, frame, scaleA);
    const center = cropPresetCenter(offsetA, sourceImage, frame, scaleA);

    const halfResImage = { width: 2000, height: 1000 };
    const scaleB = cropCoverScale(halfResImage, frame) * 1.5;
    const offsetB = cropOffsetForCenter(center, halfResImage, frame, scaleB);
    const rectA = cropSourceRect(offsetA, sourceImage, frame, scaleA);
    const rectB = cropSourceRect(offsetB, halfResImage, frame, scaleB);
    expect(rectB.x / halfResImage.width).toBeCloseTo(rectA.x / sourceImage.width, 4);
    expect(rectB.y / halfResImage.height).toBeCloseTo(rectA.y / sourceImage.height, 4);

    const extremeOffset = cropOffsetForCenter({ x: 0.99, y: 0.01 }, halfResImage, frame, scaleB);
    const extremeRect = cropSourceRect(extremeOffset, halfResImage, frame, scaleB);
    expect(extremeRect.x + extremeRect.width).toBeLessThanOrEqual(halfResImage.width + 1e-6);
    expect(extremeRect.y).toBeGreaterThanOrEqual(0);
  });

  it("clamps preset zoom and validates preset names", () => {
    expect(clampCropZoom(0.2)).toBe(1);
    expect(clampCropZoom(8)).toBe(4);
    expect(clampCropZoom(Number.NaN)).toBe(1);
    expect(normalizeCropPresetName("  Penthouse   Living  ")).toBe("Penthouse Living");
    expect(validateCropPresetName("   ")).toBe("Enter a name for this crop preset.");
    expect(validateCropPresetName("a".repeat(81))).toContain("80");
    expect(validateCropPresetName("Living 16:9")).toBeNull();
    const existing = [
      { id: "1", name: "Living 16:9", aspect: "16:9" as const, zoom: 1.5, centerX: 0.5, centerY: 0.5 },
    ];
    expect(findCropPresetByName(existing, "  living  16:9 ")?.id).toBe("1");
    expect(formatCropPresetSummary({ aspect: "16:9", zoom: 1.5 })).toBe("16:9 · 150%");
    expect(formatCropPresetSummary({ aspect: "4:3", zoom: 1 })).toBe("4:3");
  });
});
