import { describe, expect, it } from "vitest";
import { eyeLevelFrame, eyeLevelOutputBounds, fitImageWithin, PRIVATE_ROOM_IMAGE_CONFIG, PRIVATE_ROOM_PRODUCT_MAX_PX, PRIVATE_ROOM_SHELL_MAX_PX, requireStableRoomFrame, stableRoomFrameTolerance } from "../../supabase/functions/_shared/eyeLevelFraming";
import { cameraGuideGeometry } from "./eyeLevelCameraGuide";
import { roomCropCamera } from "./roomZone";

describe("complete eye-level room framing", () => {
  it("requests memory-safe 16:9 output with 1024px shell and 512px product bounds for private rooms", () => {
    expect(PRIVATE_ROOM_IMAGE_CONFIG).toEqual({ aspect_ratio: "16:9", image_size: "1K" });
    expect(PRIVATE_ROOM_SHELL_MAX_PX).toBe(1024);
    expect(PRIVATE_ROOM_PRODUCT_MAX_PX).toBe(512);
    const resizedShell = fitImageWithin(1496, 813, PRIVATE_ROOM_SHELL_MAX_PX);
    expect(resizedShell).toEqual({ width: 1024, height: 556 });
    const resizedProduct = fitImageWithin(1200, 1600, PRIVATE_ROOM_PRODUCT_MAX_PX);
    expect(resizedProduct).toEqual({ width: 384, height: 512 });
    const frame = eyeLevelFrame(resizedShell.width, resizedShell.height, PRIVATE_ROOM_IMAGE_CONFIG.aspect_ratio);
    expect(frame.canvasWidth / frame.canvasHeight).toBe(16 / 9);
    expect(frame.width).toBe(1024);
    expect(frame.height).toBe(556);
  });
  it("rejects substantial room-only background changes instead of applying a redesigned room", () => {
    expect(() => requireStableRoomFrame([200, 200, 200], [100, 100, 100])).toThrow("changed the room framing");
    expect(() => requireStableRoomFrame([200, 200, 200], [200, 200, 200])).not.toThrow();
    expect(stableRoomFrameTolerance([{ product_name: "EZE Suspension" }], true)).toBe(0.24);
    expect(stableRoomFrameTolerance([{ product_name: "Rift CTS" }], true)).toBe(0.14);
    expect(stableRoomFrameTolerance([{ product_name: "Rift CTS" }], false)).toBe(0.08);
    expect(() => requireStableRoomFrame([200, 200, 200], [160, 160, 160], 0.24)).not.toThrow();
  });
  it("keeps every pixel of the 1312 × 800 shell inside the native canvas", () => {
    const f = eyeLevelFrame(1312, 800);
    expect(f.width / f.height).toBe(1.64);
    expect(f.x).toBeGreaterThanOrEqual(0); expect(f.y).toBeGreaterThanOrEqual(0);
    expect(f.x + f.width).toBeLessThanOrEqual(f.canvasWidth);
    expect(f.y + f.height).toBeLessThanOrEqual(f.canvasHeight);
    expect(f.canvasWidth / f.canvasHeight).toBe(16 / 9);
    expect(eyeLevelOutputBounds(f, f.canvasWidth, f.canvasHeight)).toEqual({ x: f.x, y: f.y, width: 1312, height: 800 });
  });
  it("rejects the square output that previously cut off the wide shell", () => {
    expect(() => eyeLevelOutputBounds(eyeLevelFrame(1312, 800), 1024, 1024)).toThrow("changed the room framing");
  });
  it("retains full portrait and square source crops without stretching", () => {
    for (const [w, h] of [[800, 1312], [1024, 1024], [1328, 817]]) {
      if (!w || !h) throw new Error("Missing test dimensions");
      const f = eyeLevelFrame(w, h);
      expect(eyeLevelOutputBounds(f, f.canvasWidth, f.canvasHeight)).toMatchObject({ width: w, height: h });
    }
  });
  it("draws the crop-local camera direction at its actual room pixels", () => {
    const local = roomCropCamera({ position: { x: 40, y: 65 }, target: { x: 50, y: 40 } }, { x: 20, y: 30, width: 40, height: 50, room_name: "Living Room", room_type: "living_room" });
    const guide = cameraGuideGeometry(local, 1328, 817);
    expect(guide.position).toEqual({ x: 664, y: 571.9 });
    expect(guide.target).toEqual({ x: 996, y: 163.4 });
    expect(guide.left.x).toBeLessThan(guide.target.x);
    expect(guide.right.y).toBeGreaterThan(guide.target.y);
    expect(guide.cameraBadge.x).toBeGreaterThan(0);
    expect(guide.cameraBadge.x).toBeLessThan(1328);
    expect(guide.directionBadge.x).toBeGreaterThan(0);
    expect(guide.directionBadge.x).toBeLessThan(1328);
    expect(Math.hypot(guide.cameraBadge.x - guide.directionBadge.x, guide.cameraBadge.y - guide.directionBadge.y)).toBeGreaterThan(20);
  });
});