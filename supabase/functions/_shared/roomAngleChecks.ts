import { roomFurnitureCounts } from "./roomTurntable.ts";

export const MAX_ANGLE_ATTEMPTS = 3;

export type AngleCheckCode =
  | "extra_armchairs"
  | "misplaced_console"
  | "windows_wrapping"
  | "wrong_room"
  | "unchanged_angle"
  | "inspection_failed";

export type ConsolePlacementStatus =
  | "flush_solid_left_wall"
  | "floating_mid_room"
  | "against_glass"
  | "wrong_wall"
  | "not_visible";

export interface AngleInspectionReport {
  masterArmchairCount: number;
  candidateArmchairCount: number;
  consoleVisible: boolean;
  consolePlacement: ConsolePlacementStatus;
  windowsBehindConsole: boolean;
  windowsWrap360: boolean;
  sameRoomArchitecture: boolean;
  distinctCameraAngle: boolean;
  summary: string;
}

export interface AngleViolation {
  code: AngleCheckCode;
  message: string;
}

export interface AngleCheckResult {
  passed: boolean;
  violations: AngleViolation[];
  report: AngleInspectionReport | null;
}

const ARMCHAIR_NAME = /\b(armchair|lounge\s*chair|club\s*chair|accent\s*chair|easy\s*chair|swivel\s*chair|chair|fauteuil|oum|gum|rua\s+leblon|frenchmen\s+street)\b/i;
const CONSOLE_NAME = /\b(console|sideboard|credenza|buffet)\b/i;
const CONSOLE_PLACEMENTS: ReadonlySet<string> = new Set([
  "flush_solid_left_wall",
  "floating_mid_room",
  "against_glass",
  "wrong_wall",
  "not_visible",
]);

export function countExpectedArmchairs(pieces: { product_name: string }[]): number {
  return pieces.filter((p) => ARMCHAIR_NAME.test(p.product_name) && !CONSOLE_NAME.test(p.product_name)).length;
}

export function hasConsolePiece(pieces: { product_name: string }[]): boolean {
  return pieces.some((p) => CONSOLE_NAME.test(p.product_name));
}

export const angleInspectionSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "masterArmchairCount",
    "candidateArmchairCount",
    "consoleVisible",
    "consolePlacement",
    "windowsBehindConsole",
    "windowsWrap360",
    "sameRoomArchitecture",
    "distinctCameraAngle",
    "summary",
  ],
  properties: {
    masterArmchairCount: { type: "integer", minimum: 0, maximum: 20 },
    candidateArmchairCount: { type: "integer", minimum: 0, maximum: 20 },
    consoleVisible: { type: "boolean" },
    consolePlacement: {
      type: "string",
      enum: ["flush_solid_left_wall", "floating_mid_room", "against_glass", "wrong_wall", "not_visible"],
    },
    windowsBehindConsole: { type: "boolean" },
    windowsWrap360: { type: "boolean" },
    sameRoomArchitecture: { type: "boolean" },
    distinctCameraAngle: { type: "boolean" },
    summary: { type: "string" },
  },
} as const;

export function parseAngleInspectionReport(raw: unknown): AngleInspectionReport {
  if (!raw || typeof raw !== "object") throw new Error("Angle check returned malformed data.");
  const r = raw as Record<string, unknown>;
  if (
    typeof r["masterArmchairCount"] !== "number" || !Number.isInteger(r["masterArmchairCount"]) || r["masterArmchairCount"] < 0 ||
    typeof r["candidateArmchairCount"] !== "number" || !Number.isInteger(r["candidateArmchairCount"]) || r["candidateArmchairCount"] < 0 ||
    typeof r["consoleVisible"] !== "boolean" ||
    typeof r["consolePlacement"] !== "string" || !CONSOLE_PLACEMENTS.has(r["consolePlacement"]) ||
    typeof r["windowsBehindConsole"] !== "boolean" ||
    typeof r["windowsWrap360"] !== "boolean" ||
    typeof r["sameRoomArchitecture"] !== "boolean" ||
    typeof r["distinctCameraAngle"] !== "boolean" ||
    typeof r["summary"] !== "string"
  ) {
    throw new Error("Angle check returned incomplete fields.");
  }
  return {
    masterArmchairCount: r["masterArmchairCount"],
    candidateArmchairCount: r["candidateArmchairCount"],
    consoleVisible: r["consoleVisible"],
    consolePlacement: r["consolePlacement"] as ConsolePlacementStatus,
    windowsBehindConsole: r["windowsBehindConsole"],
    windowsWrap360: r["windowsWrap360"],
    sameRoomArchitecture: r["sameRoomArchitecture"],
    distinctCameraAngle: r["distinctCameraAngle"],
    summary: r["summary"].trim().slice(0, 400),
  };
}

export function evaluateAngleInspection(
  report: AngleInspectionReport,
  pieces: { product_name: string }[],
): AngleCheckResult {
  const violations: AngleViolation[] = [];
  const expectedArmchairs = countExpectedArmchairs(pieces);
  const armchairCap = expectedArmchairs > 0 ? expectedArmchairs : report.masterArmchairCount;
  if (report.candidateArmchairCount > armchairCap) {
    violations.push({
      code: "extra_armchairs",
      message: `Extra armchairs detected: found ${report.candidateArmchairCount}, expected at most ${armchairCap}.`,
    });
  }

  if (hasConsolePiece(pieces)) {
    if (report.consolePlacement === "floating_mid_room") {
      violations.push({
        code: "misplaced_console",
        message: "Console is floating mid-room instead of flush against the solid left wall.",
      });
    } else if (report.consolePlacement === "against_glass") {
      violations.push({
        code: "misplaced_console",
        message: "Console is placed against glazing instead of the solid left wall.",
      });
    } else if (report.consolePlacement === "wrong_wall") {
      violations.push({
        code: "misplaced_console",
        message: "Console moved away from the solid left wall.",
      });
    } else if (report.consoleVisible && report.consolePlacement !== "flush_solid_left_wall") {
      violations.push({
        code: "misplaced_console",
        message: "Console is not flush against the solid left wall.",
      });
    }
  }

  if (report.windowsBehindConsole) {
    violations.push({
      code: "windows_wrapping",
      message: "Windows or glazing wrap behind the console instead of a solid plaster wall.",
    });
  } else if (report.windowsWrap360) {
    violations.push({
      code: "windows_wrapping",
      message: "Windows wrap onto the solid left wall instead of staying on the front/right bay.",
    });
  }

  if (!report.sameRoomArchitecture) {
    violations.push({
      code: "wrong_room",
      message: "Angle broke the master room architecture or turned into a different room.",
    });
  }

  if (!report.distinctCameraAngle) {
    violations.push({
      code: "unchanged_angle",
      message: "Camera did not shift to a distinct side angle from the master perspective.",
    });
  }

  return { passed: violations.length === 0, violations, report };
}

export function angleInspectionPrompt(
  angleLabel: string,
  azimuth: number,
  pieces: { product_name: string }[],
): string {
  const inventory = roomFurnitureCounts(pieces).map((p) => `${p.count} × ${p.name}`).join("; ");
  const expectedArmchairs = countExpectedArmchairs(pieces);
  const consoleExpected = hasConsolePiece(pieces);
  return `You are a strict architectural QA inspector comparing TWO interior images of the SAME room:
- IMAGE 1: VERIFIED MASTER RENDER (ground truth for walls, glazing, console position and furniture count).
- IMAGE 2: CANDIDATE SIDE ANGLE (${angleLabel}, ${azimuth > 0 ? `+${azimuth}°` : `${azimuth}°`} subtle camera shift from IMAGE 1).

Placed room inventory (${pieces.length} pieces total): ${inventory}.
Expected armchair/lounge chair count: ${expectedArmchairs > 0 ? expectedArmchairs : "match IMAGE 1"}.
Console present in room: ${consoleExpected ? "YES (must sit flush against the solid plaster left wall, never floating mid-room or against glass)" : "NO"}.

Inspect IMAGE 2 with zero tolerance for hallucinations:
1. ARMCHAIRS: Count EVERY armchair, lounge chair, or accent chair visible in IMAGE 1 (masterArmchairCount) and IMAGE 2 (candidateArmchairCount), including partially cropped chairs at frame edges. Do not miss a 3rd chair added in the background or foreground.
2. CONSOLE PLACEMENT: Locate the console/sideboard in IMAGE 2. Set consoleVisible=true if any part of it appears. Set consolePlacement:
   - "flush_solid_left_wall": its back sits directly flush against the solid plaster wall on the left side (matching IMAGE 1).
   - "floating_mid_room": pulled away into open floor space, freestanding, or rotated away from the wall.
   - "against_glass": sitting in front of or against windows/glazing.
   - "wrong_wall": moved onto a different wall than IMAGE 1.
   - "not_visible": console is genuinely cropped out of frame.
3. WINDOWS WRAPPING: In IMAGE 1, the left wall behind the console is solid plaster and glazing sits on the front/right bay. Set windowsBehindConsole=true if ANY window, glass panel, glass door or terrace glazing appears behind the console. Set windowsWrap360=true if glazing wraps around onto the solid left wall or 360° around the room.
4. SAME ROOM ARCHITECTURE: Set sameRoomArchitecture=false if IMAGE 2 shows a split-screen/collage, a bedroom, a reversed/mirrored room, or fundamentally different architecture from IMAGE 1.
5. DISTINCT CAMERA ANGLE: Compare viewpoint parallax between IMAGE 1 and IMAGE 2. Set distinctCameraAngle=false if IMAGE 2 is virtually identical to IMAGE 1 (negligible camera shift or pixel copy). Set distinctCameraAngle=true ONLY if the camera noticeably shifted by roughly 20°–35° (different perspective on walls, floorboards and furniture).
6. summary: One concise factual sentence describing the armchair count, console contact, wall behind the console, and camera shift in IMAGE 2.`;
}

export function angleRetryFeedback(
  violations: AngleViolation[],
  report: AngleInspectionReport | null,
  pieces: { product_name: string }[],
): string {
  const expectedArmchairs = countExpectedArmchairs(pieces);
  const lines = violations.map((v) => {
    if (v.code === "extra_armchairs") {
      const cap = expectedArmchairs > 0 ? expectedArmchairs : (report?.masterArmchairCount ?? 2);
      return `- ${v.message} REMOVE the extra chair(s): render strictly at most ${cap} armchairs in the entire frame, matching IMAGE 1.`;
    }
    if (v.code === "misplaced_console") {
      return `- ${v.message} Keep the console strictly FLUSH with its back touching the solid plaster left wall at its IMAGE 1 position; never float it mid-room or near glass.`;
    }
    if (v.code === "windows_wrapping") {
      return `- ${v.message} Keep the entire left wall behind the console SOLID PLASTER with zero windows or glass doors; keep glazing strictly on the front/right curved bay as in IMAGE 1.`;
    }
    if (v.code === "wrong_room") {
      return `- ${v.message} Output ONE single cohesive photograph of the exact IMAGE 1 room with only a subtle camera shift.`;
    }
    if (v.code === "unchanged_angle") {
      return `- ${v.message} Do NOT copy IMAGE 1's camera position. Physically move the camera ~2 meters sideways and rotate ~25° so the walls, floorboard perspective and furniture parallax clearly change while keeping the exact same room and furniture count.`;
    }
    return `- ${v.message} Follow IMAGE 1 strictly with exact furniture counts and solid left wall.`;
  });
  return `PREVIOUS ATTEMPT REJECTED BY AUTOMATED CHECK — FIX EVERY VIOLATION BELOW:\n${lines.join("\n")}`;
}