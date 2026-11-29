import type { EyeLevelSightlineCues } from "./eyeLevelCamera.ts";

export const MAX_SHELL_ATTEMPTS = 3;

export type ShellCheckCode =
  | "wrong_room"
  | "wrong_camera"
  | "wrong_sightline"
  | "invented_openings"
  | "kitchen_mismatch"
  | "furniture_in_shell"
  | "inspection_failed";

export interface ShellViolation {
  code: ShellCheckCode;
  message: string;
}

export interface ShellInspectionReport {
  architectureMatchesCrop: boolean;
  cameraDirectionMatches: boolean;
  leftSideMatches: boolean;
  aheadMatches: boolean;
  rightSideMatches: boolean;
  onlyDrawnOpenings: boolean;
  fixedKitchenMatchesPlan: boolean;
  emptyOfMovableFurniture: boolean;
  observedLayout: string;
  summary: string;
}

export interface ShellCheckResult {
  passed: boolean;
  violations: ShellViolation[];
  report: ShellInspectionReport | null;
}

export const shellInspectionSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "architectureMatchesCrop",
    "cameraDirectionMatches",
    "leftSideMatches",
    "aheadMatches",
    "rightSideMatches",
    "onlyDrawnOpenings",
    "fixedKitchenMatchesPlan",
    "emptyOfMovableFurniture",
    "observedLayout",
    "summary",
  ],
  properties: {
    architectureMatchesCrop: { type: "boolean" },
    cameraDirectionMatches: { type: "boolean" },
    leftSideMatches: { type: "boolean" },
    aheadMatches: { type: "boolean" },
    rightSideMatches: { type: "boolean" },
    onlyDrawnOpenings: { type: "boolean" },
    fixedKitchenMatchesPlan: { type: "boolean" },
    emptyOfMovableFurniture: { type: "boolean" },
    observedLayout: { type: "string" },
    summary: { type: "string" },
  },
} as const;

export function parseShellInspectionReport(raw: unknown): ShellInspectionReport {
  if (!raw || typeof raw !== "object") throw new Error("Shell check returned malformed data.");
  const report = raw as Record<string, unknown>;
  const booleans = [
    "architectureMatchesCrop",
    "cameraDirectionMatches",
    "leftSideMatches",
    "aheadMatches",
    "rightSideMatches",
    "onlyDrawnOpenings",
    "fixedKitchenMatchesPlan",
    "emptyOfMovableFurniture",
  ] as const;
  if (booleans.some((key) => typeof report[key] !== "boolean") || typeof report["observedLayout"] !== "string" || typeof report["summary"] !== "string") {
    throw new Error("Shell check returned incomplete fields.");
  }
  return {
    architectureMatchesCrop: report["architectureMatchesCrop"] as boolean,
    cameraDirectionMatches: report["cameraDirectionMatches"] as boolean,
    leftSideMatches: report["leftSideMatches"] as boolean,
    aheadMatches: report["aheadMatches"] as boolean,
    rightSideMatches: report["rightSideMatches"] as boolean,
    onlyDrawnOpenings: report["onlyDrawnOpenings"] as boolean,
    fixedKitchenMatchesPlan: report["fixedKitchenMatchesPlan"] as boolean,
    emptyOfMovableFurniture: report["emptyOfMovableFurniture"] as boolean,
    observedLayout: (report["observedLayout"] as string).trim().slice(0, 500),
    summary: (report["summary"] as string).trim().slice(0, 400),
  };
}

export function evaluateShellInspection(report: ShellInspectionReport): ShellCheckResult {
  const violations: ShellViolation[] = [];
  if (!report.architectureMatchesCrop) violations.push({ code: "wrong_room", message: "The generated room does not match the cropped plan’s architecture." });
  if (!report.cameraDirectionMatches) violations.push({ code: "wrong_camera", message: "The view is not from the marked CAMERA position looking along VIEW DIRECTION." });
  if (!report.leftSideMatches || !report.aheadMatches || !report.rightSideMatches) violations.push({ code: "wrong_sightline", message: "The left, ahead, or right architecture does not match the marked sightline." });
  if (!report.onlyDrawnOpenings) violations.push({ code: "invented_openings", message: "The render adds or moves windows, doors, balcony openings, or glazing not supported by the crop." });
  if (!report.fixedKitchenMatchesPlan) violations.push({ code: "kitchen_mismatch", message: "Fixed kitchen cabinetry or the island is missing, moved, or invented." });
  if (!report.emptyOfMovableFurniture) violations.push({ code: "furniture_in_shell", message: "The empty shell contains movable furniture, rugs, plants, or decor." });
  return { passed: violations.length === 0, violations, report };
}

export function shellInspectionPrompt(cues: EyeLevelSightlineCues): string {
  return `You are a strict architectural QA inspector. Compare THREE images:
- IMAGE 1: the complete cropped top-down floor plan, possibly inside a neutral matte. This is the ONLY architectural authority.
- IMAGE 2: the same crop with a CAMERA dot and VIEW DIRECTION arrow. Stand at CAMERA and face the arrow tip. In image coordinates +x is right and +y is down.
- IMAGE 3: the candidate eye-level empty-room render.

Required orientation from that exact camera:
- LEFT: ${cues.left}
- AHEAD: ${cues.ahead}
- RIGHT: ${cues.right}

Inspect IMAGE 3 with zero tolerance for a generic or fabricated room:
1. architectureMatchesCrop: true only when the visible room footprint, solid partitions, continuous curved/straight glazing bay, columns, fixed built-ins, and floor material are supported by IMAGE 1 from this viewpoint. A generic long gallery, extra window walls, or a different apartment is false.
2. cameraDirectionMatches: true only when IMAGE 3 is plausibly photographed from the marked position facing the arrow, not from another corner or the reverse direction.
3. leftSideMatches, aheadMatches, rightSideMatches: independently verify the required architecture on each camera-relative side. Do not mirror left/right and do not approve a missing required zone.
4. onlyDrawnOpenings: false if IMAGE 3 adds or moves ANY window, glass door, doorway, balcony opening, or glazed wall beyond what IMAGE 1 supports. Unseen reconstructed walls must remain solid.
5. fixedKitchenMatchesPlan: false if fixed cabinetry/a fixed island is invented, omitted, or moved relative to the crop. Printed movable chairs, stools, tables, sofas, and decor are NOT fixed kitchen cabinetry.
6. emptyOfMovableFurniture: false for ANY dining table/chairs, sofas, armchairs, coffee/side tables, beds, rugs, plants, artwork, or decor. Fixed drawn kitchen cabinetry is allowed.
7. observedLayout: briefly state the actual visible left/ahead/right architecture and any movable objects.
8. summary: one concise factual verdict naming the most serious mismatch, or confirming the exact empty shell.

Do not guess approval. If the crop does not support the candidate, mark the relevant field false.`;
}

export function shellRetryFeedback(violations: ShellViolation[], report: ShellInspectionReport | null, cues: EyeLevelSightlineCues): string {
  return `PREVIOUS SHELL REJECTED — REGENERATE FROM THE ORIGINAL CROP, NOT FROM THE REJECTED ROOM.
Observed incorrect result: ${report?.observedLayout || "The automated inspector could not confirm the room."}
Inspector verdict: ${report?.summary || "No reliable architectural match was returned."}
Violations:
${violations.map((violation) => `- ${violation.message}`).join("\n")}
Correct the architecture at its source: LEFT must be "${cues.left}"; AHEAD must be "${cues.ahead}"; RIGHT must be "${cues.right}".
Keep only glazing and openings explicitly supported by the cropped plan. Keep fixed kitchen cabinetry exactly where drawn. Remove every movable furniture symbol from the perspective. Return one unfurnished eye-level photograph from CAMERA along VIEW DIRECTION.`;
}
