import { expect, it } from "vitest";
import { parseCameraSchematic, residenceCameraGeometry, residenceSchematicMode } from "./residenceCameraSchematic";

const data = { cropBox: { x: 20, y: 40, width: 60, height: 30 }, cameraPos: { x: 74, y: 55 }, targetPos: { x: 26, y: 55 }, floorplanUrl: "https://example.com/plan.png" };
it("preserves exact crop and left-pointing camera coordinates in source pixels", () => {
  const result = residenceCameraGeometry(data, 2000, 1000);
  expect(result.crop).toEqual({ x: 400, y: 400, width: 1200, height: 300 });
  expect(result.guide.position).toEqual({ x: 1080, y: 150 });
  expect(result.guide.target).toEqual({ x: 120, y: 150 });
});
it("retains the reversed camera direction without mirroring the floor plan", () => {
  const result = residenceCameraGeometry({ ...data, cameraPos: data.targetPos, targetPos: data.cameraPos }, 2000, 1000);
  expect(result.guide.position.x).toBe(120);
  expect(result.guide.target.x).toBe(1080);
  expect(result.crop.x).toBe(400);
});
it("falls back for absent, empty or invalid coordinates instead of inventing a camera", () => {
  for (const value of [null, {}, { ...data, cropBox: { x: 90, y: 0, width: 60, height: 30 } }, { ...data, floorplanUrl: "javascript:alert(1)" }]) expect(parseCameraSchematic(value)).toBeNull();
  expect(parseCameraSchematic(data)).toEqual(data);
});
it("collapses legacy camera panels rather than duplicating the uncropped residence plan", () => {
  expect(residenceSchematicMode(null, null, [data.floorplanUrl])).toBeNull();
  expect(residenceSchematicMode({}, data.floorplanUrl, [data.floorplanUrl])).toBeNull();
  expect(residenceSchematicMode(null, `${data.floorplanUrl}?token=new`, [`${data.floorplanUrl}?token=old`])).toBeNull();
});
it("uses published crop coordinates ahead of image fallbacks", () => {
  expect(residenceSchematicMode(data, data.floorplanUrl, [data.floorplanUrl])).toBe("live");
});
it("retains a separately published camera schematic for legacy shells", () => {
  expect(residenceSchematicMode(null, "https://example.com/camera.png", [data.floorplanUrl])).toBe("image");
});