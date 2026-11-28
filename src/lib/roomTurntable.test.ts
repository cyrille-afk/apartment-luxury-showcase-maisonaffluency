import { expect,it } from "vitest";
import { ROOM_MASTER_VIEWS,findSideAngle,moveRoomRig,requireRoomTurntable,roomFurnitureCounts,singleAnglePrompt } from "../../supabase/functions/_shared/roomTurntable";
import { angleRetryFeedback,countExpectedArmchairs,evaluateAngleInspection,hasConsolePiece,parseAngleInspectionReport } from "../../supabase/functions/_shared/roomAngleChecks";
import { FLASH_IMAGE_MODEL,PRO_IMAGE_MODEL,resolveImageRenderModel } from "../../supabase/functions/_shared/imageRenderTier";
import { publishableRoomAngles } from "./roomTurntable";
const zone = { x: 48,y: 60,width: 38,height: 38,room_type: "living_room" as const,room_name: "Living Room" };
const fivePieces = [{ product_name: "GUM" },{ product_name: "GUM" },{ product_name: "Rift CTS" },{ product_name: "Mono STS" },{ product_name: "Yoma CLW Console" }];
const cleanReport = { masterArmchairCount: 2,candidateArmchairCount: 2,consoleVisible: true,consolePlacement: "flush_solid_left_wall" as const,windowsBehindConsole: false,windowsWrap360: false,sameRoomArchitecture: true,distinctCameraAngle: true,summary: "2 armchairs, console flush against solid left wall, distinct 25° shift." };
it("uses exactly master, -25 and +25 degree shifts",() => { expect(ROOM_MASTER_VIEWS.map(v => v.azimuth)).toEqual([0,-25,25]); });
it("requires a verified master render",() => { expect(() => requireRoomTurntable(zone,ROOM_MASTER_VIEWS)).toThrow();expect(() => requireRoomTurntable(zone,ROOM_MASTER_VIEWS,"https://example.com/master.png",false)).toThrow();expect(() => requireRoomTurntable(zone,ROOM_MASTER_VIEWS,"https://example.com/master.png",true)).not.toThrow(); });
it("rejects reverse cameras",() => { expect(() => requireRoomTurntable(zone,ROOM_MASTER_VIEWS.map(v => ({ ...v,azimuth: 180 })),"master",true)).toThrow(); });
it("counts two armchair instances rather than adding a third",() => { expect(roomFurnitureCounts([{ product_name: "OUM Armchair" },{ product_name: "OUM Armchair" },{ product_name: "Rift CTS" },{ product_name: "Moco STS" },{ product_name: "Yoma CLW Console" }])).toEqual([{ name: "OUM Armchair",count: 2 },{ name: "Rift CTS",count: 1 },{ name: "Moco STS",count: 1 },{ name: "Yoma CLW Console",count: 1 }]); });
it("keeps crop movement bounded",() => { expect(moveRoomRig(zone,98,98)).toEqual({ ...zone,x: 62,y: 62 }); });
it("derives armchair count and console presence from room inventory",() => { expect(countExpectedArmchairs(fivePieces)).toBe(2);expect(hasConsolePiece(fivePieces)).toBe(true); });
it("passes a clean angle with exact armchairs, flush console and solid left wall",() => { expect(evaluateAngleInspection(cleanReport,fivePieces).passed).toBe(true); });
it("rejects an angle with a third armchair",() => {
  const res = evaluateAngleInspection({ ...cleanReport,candidateArmchairCount: 3 },fivePieces);
  expect(res.passed).toBe(false);
  expect(res.violations.map(v => v.code)).toContain("extra_armchairs");
});
it("rejects a floating, glass-backed, or moved console",() => {
  for (const placement of ["floating_mid_room","against_glass","wrong_wall"] as const) {
    const res = evaluateAngleInspection({ ...cleanReport,consolePlacement: placement },fivePieces);
    expect(res.passed).toBe(false);
    expect(res.violations.map(v => v.code)).toContain("misplaced_console");
  }
});
it("rejects windows wrapping behind the console or 360 degrees around the room",() => {
  const behind = evaluateAngleInspection({ ...cleanReport,windowsBehindConsole: true },fivePieces);
  expect(behind.passed).toBe(false);
  expect(behind.violations.map(v => v.code)).toContain("windows_wrapping");
  const wrap = evaluateAngleInspection({ ...cleanReport,windowsWrap360: true },fivePieces);
  expect(wrap.passed).toBe(false);
  expect(wrap.violations.map(v => v.code)).toContain("windows_wrapping");
});
it("feeds every failed rule into the regeneration prompt",() => {
  const res = evaluateAngleInspection({ ...cleanReport,candidateArmchairCount: 3,consolePlacement: "floating_mid_room",windowsBehindConsole: true },fivePieces);
  const feedback = angleRetryFeedback(res.violations,res.report,fivePieces);
  const prompt = singleAnglePrompt(zone,findSideAngle("03 · Living Wall Angle"),"https://example.com/master.png",true,fivePieces,feedback);
  expect(prompt).toContain("PREVIOUS ATTEMPT REJECTED");
  expect(prompt).toContain("at most 2 armchairs");
  expect(prompt).toContain("solid plaster left wall");
  expect(prompt).toContain("SOLID PLASTER");
});
it("fails closed when the automated check returns malformed data",() => {
  expect(() => parseAngleInspectionReport({ candidateArmchairCount: "two" })).toThrow();
  expect(() => parseAngleInspectionReport(null)).toThrow();
});
it("rejects a near-duplicate copy of the master camera",() => {
  const res = evaluateAngleInspection({ ...cleanReport,distinctCameraAngle: false },fivePieces);
  expect(res.passed).toBe(false);
  expect(res.violations.map(v => v.code)).toContain("unchanged_angle");
});
it("refuses to publish when any side angle was rejected",async () => {
  await expect(publishableRoomAngles([
    { label: "02 · Terrace Side Angle",url: "https://example.com/a.png",passed: true },
    { label: "03 · Living Wall Angle",url: null,passed: false },
  ],"https://example.com/master.png")).rejects.toThrow("automated checks");
});
it("routes default image renders to Flash and reserves Pro for explicit premium/hi-res requests",() => {
  expect(resolveImageRenderModel({})).toBe(FLASH_IMAGE_MODEL);
  expect(resolveImageRenderModel({ qualityTier: "standard" })).toBe(FLASH_IMAGE_MODEL);
  expect(resolveImageRenderModel({ qualityTier: "draft" })).toBe(FLASH_IMAGE_MODEL);
  expect(resolveImageRenderModel({ qualityTier: "premium" })).toBe(PRO_IMAGE_MODEL);
  expect(resolveImageRenderModel({ qualityTier: "hi-res" })).toBe(PRO_IMAGE_MODEL);
  expect(resolveImageRenderModel({ highRes: true })).toBe(PRO_IMAGE_MODEL);
  expect(resolveImageRenderModel({ premium: true })).toBe(PRO_IMAGE_MODEL);
});
