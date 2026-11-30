import { DEFAULT_EYE_LEVEL_FLOORING, resolveFlooringMaterial, type EyeLevelFlooringMaterial, type EyeLevelSightlineCues } from "./eyeLevelCamera.ts";
import { eyeLevelFlooringPhrase, sightlineRequestsColumn, sightlineRequestsCurvedGlazing, sightlineRequestsPassage } from "./eyeLevelPrompt.ts";

export type ShellCheckCode =
  | "wrong_room"
  | "wrong_camera"
  | "wrong_sightline"
  | "invented_openings"
  | "invented_columns"
  | "straightened_curve"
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
  noInventedColumns: boolean;
  curvedGlazingMatches: boolean;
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
    "noInventedColumns",
    "curvedGlazingMatches",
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
    noInventedColumns: { type: "boolean" },
    curvedGlazingMatches: { type: "boolean" },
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
    "noInventedColumns",
    "curvedGlazingMatches",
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
    noInventedColumns: report["noInventedColumns"] as boolean,
    curvedGlazingMatches: report["curvedGlazingMatches"] as boolean,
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
  if (!report.onlyDrawnOpenings) violations.push({ code: "invented_openings", message: "The render adds or moves windows, doors, doorways, corridors, balcony openings, or glazing not supported by the crop and sightline inputs." });
  if (!report.noInventedColumns) violations.push({ code: "invented_columns", message: "The render adds freestanding columns, pillars, or posts not present in the cropped room plan." });
  if (!report.curvedGlazingMatches) violations.push({ code: "straightened_curve", message: "The interior bay window is straight, jogged, or curves the wrong way instead of matching the curved glazing bay in the plan and sightlines." });
  if (!report.fixedKitchenMatchesPlan) violations.push({ code: "kitchen_mismatch", message: "Fixed kitchen cabinetry or the island is missing, moved, or invented." });
  if (!report.emptyOfMovableFurniture) violations.push({ code: "furniture_in_shell", message: "The empty shell contains movable furniture, rugs, plants, or decor." });
  return { passed: violations.length === 0, violations, report };
}

export function shellInspectionPrompt(cues: EyeLevelSightlineCues, flooringMaterial: EyeLevelFlooringMaterial = DEFAULT_EYE_LEVEL_FLOORING): string {
  const allowPassage = sightlineRequestsPassage(cues);
  const allowColumn = sightlineRequestsColumn(cues);
  const requiresCurvedGlazing = sightlineRequestsCurvedGlazing(cues);
  const flooring = resolveFlooringMaterial(flooringMaterial);
  const flooringDescription = eyeLevelFlooringPhrase(flooring);
  const flooringRule = flooring === "cream_marble_travertine"
    ? ` Requested flooring is ${flooringDescription}. Mark architectureMatchesCrop false if the floor is rendered as wooden parquet, oak planks, or herringbone wood instead of large-format cream marble/travertine stone slabs.`
    : ` Requested flooring is ${flooringDescription}. Mark architectureMatchesCrop false if the floor renders the wrong material family instead of ${flooringDescription}.`;
  const aheadEndWallRule = allowPassage
    ? "Verify that only the doorway/corridor explicitly stated in the sightline inputs appears and the rest of the end wall stays solid plaster."
    : "Because the sightline inputs do NOT mention any doorway or corridor, aheadMatches MUST be false if the end wall where the camera ray terminates is broken by an invented doorway, corridor, hallway, archway, or dark receding passage instead of a solid, unbroken plaster end wall.";
  const cropEndWallNote = allowPassage
    ? ""
    : " Closing an unmentioned crop-border foyer gap into a solid, unbroken plaster end wall is REQUIRED and must NOT make architectureMatchesCrop false.";
  const cropColumnNote = allowColumn
    ? ""
    : " Omitting freestanding interior columns or pillars (even if a round circle or mark appears near the glazing on the plan) is REQUIRED when sightlines do not state a column, and must NOT make architectureMatchesCrop false.";
  const openingsEndWallRule = allowPassage
    ? "4. onlyDrawnOpenings: false if IMAGE 3 adds or moves ANY window, glass door, doorway, corridor, hallway, balcony opening, or glazed wall beyond what IMAGE 1 and the sightline inputs explicitly support. Unseen reconstructed walls and any unmentioned end-wall sections must remain solid, unbroken plaster."
    : "4. onlyDrawnOpenings: false if IMAGE 3 adds or moves ANY window, glass door, doorway, corridor, hallway, archway, dark receding passage, balcony opening, or glazed wall beyond what IMAGE 1 and the sightline inputs support. Because the sightline inputs do NOT state a doorway or corridor, the end wall where the camera ray terminates MUST be a solid, unbroken plaster wall across its full width (meeting adjacent walls and fixed kitchen cabinetry flush with zero gap); ANY invented doorway, corridor, hallway, or dark opening at the end of the room makes onlyDrawnOpenings false.";
  const columnsRule = allowColumn
    ? "5. noInventedColumns: false if IMAGE 3 adds freestanding interior columns, round pillars, square piers, or structural posts beyond what the sightline inputs and cropped floor plan explicitly show."
    : "5. noInventedColumns: false if IMAGE 3 shows ANY freestanding interior column, round pillar, square pier, or vertical post anywhere inside the room (including along the glass window wall, in the left or right corners, or near the far end wall). Because the sightline inputs do NOT mention any column, the glazing bay and room span must have ZERO freestanding interior columns or pillars; never treat round plan circles, terrace marks, wall stubs, or round plan symbols as interior columns.";
  const curvedGlazingRule = requiresCurvedGlazing
    ? "6. curvedGlazingMatches: REQUIRED CURVED BAY WINDOW CHECK. Look directly at the INTERIOR floor glazing track and ceiling glazing track of the window wall in IMAGE 3. It must be a single, smooth, outward-curving (convex) architectural arc following the balcony edge. Mark false if the interior window wall is straight/linear, has an inward S-curve or wavy glass bend, has a projecting inner glass leaf at the bend, is a straight glass wall with only a small kink/jog/step, relies only on a curved exterior balcony railing beyond straight interior glass, or curves in the opposite direction compared to IMAGE 1. When curvedGlazingMatches is false, also mark the corresponding leftSideMatches/aheadMatches/rightSideMatches false."
    : "6. curvedGlazingMatches: true only when the glazing bay curvature (straight vs curved) in IMAGE 3 matches the window line drawn in IMAGE 1 without flattening a drawn curve or inventing an unsupported curve.";
  return `You are a strict architectural QA inspector. Compare THREE images:
- IMAGE 1: the complete cropped top-down floor plan, possibly inside a neutral matte. This is the ONLY architectural authority.
- IMAGE 2: the same crop with a CAMERA dot and VIEW DIRECTION arrow. Stand at CAMERA and face the arrow tip. In image coordinates +x is right and +y is down.
- IMAGE 3: the candidate eye-level empty-room render.

Required orientation from that exact camera:
- LEFT: ${cues.left}
- AHEAD: ${cues.ahead}
- RIGHT: ${cues.right}

Inspect IMAGE 3 with zero tolerance for a generic or fabricated room:
1. architectureMatchesCrop: true only when the visible room footprint, solid partitions, continuous curved/straight glazing bay, fixed built-ins, and requested floor material are supported by IMAGE 1 from this viewpoint. A generic long gallery, extra window walls, or a different apartment is false.${flooringRule}${cropEndWallNote}${cropColumnNote}
2. cameraDirectionMatches: true only when IMAGE 3 is plausibly photographed from the marked position facing the arrow, not from another corner or the reverse direction.
3. leftSideMatches, aheadMatches, rightSideMatches: independently verify the required architecture on each camera-relative side. Do not mirror left/right and do not approve a missing required zone. ${aheadEndWallRule}
${openingsEndWallRule}
${columnsRule}
${curvedGlazingRule}
7. fixedKitchenMatchesPlan: false if fixed cabinetry/a fixed island is invented, omitted, or moved relative to the crop. Printed movable chairs, stools, tables, sofas, and decor are NOT fixed kitchen cabinetry.
8. emptyOfMovableFurniture: false for ANY dining table/chairs, sofas, armchairs, coffee/side tables, beds, rugs, plants, artwork, or decor. Fixed drawn kitchen cabinetry is allowed.
9. observedLayout: briefly state the actual visible left/ahead/right architecture, floor material rendered (e.g. cream marble/travertine slabs vs wooden parquet/planks), whether the interior glazing floor/ceiling track is straight, jogged, or smoothly curved (and which way it arcs), any freestanding columns/pillars, and any movable objects.
10. summary: one concise factual verdict naming the most serious mismatch, or confirming the exact empty shell.

Do not guess approval. If the crop does not support the candidate, mark the relevant field false.`;
}

export function reverseShellInspectionPrompt(cues: EyeLevelSightlineCues, options: { furnishedMaster?: boolean } = {}): string {
  const furnishedNote = options.furnishedMaster
    ? " (IMAGE 1 contains staged furniture that must be ignored as reference; IMAGE 5 itself MUST still be 100% empty of movable furniture.)"
    : "";
  const base = shellInspectionPrompt(cues)
    .replaceAll("IMAGE 3", "IMAGE 5")
    .replace("Compare THREE images:", "Compare FIVE images:")
    .replace(
      "- IMAGE 1: the complete cropped top-down floor plan, possibly inside a neutral matte. This is the ONLY architectural authority.\n- IMAGE 2: the same crop with a CAMERA dot and VIEW DIRECTION arrow. Stand at CAMERA and face the arrow tip. In image coordinates +x is right and +y is down.",
      `- IMAGE 1: the APPROVED ORIGINAL MASTER ROOM photographed along IMAGE 3's arrow. This is the visual identity, floor/wall/ceiling material, glazing mullion and lighting authority.${furnishedNote}\n- IMAGE 2: the complete cropped top-down floor plan. This is the plan geometry authority for the unseen opposite side.\n- IMAGE 3: ORIGINAL camera guide matching IMAGE 1.\n- IMAGE 4: OPPOSITE camera guide. Its CAMERA dot must be identical to IMAGE 3 and its VIEW DIRECTION arrow exactly 180° opposite. In image coordinates +x is right and +y is down.\n- IMAGE 5: the candidate reverse eye-level empty-room render, which must follow IMAGE 4's opposite arrow.`,
    )
    .replaceAll("supported by IMAGE 1", "supported by IMAGE 2 and consistent with IMAGE 1")
    .replaceAll("what IMAGE 1 and the sightline", "what IMAGE 2 and the sightline")
    .replaceAll("drawn in IMAGE 1", "drawn in IMAGE 2")
    .replace(
      "2. cameraDirectionMatches: true only when IMAGE 5 is plausibly photographed from the marked position facing the arrow, not from another corner or the reverse direction.",
      "2. cameraDirectionMatches: compare IMAGE 3's original arrow with IMAGE 4's opposite arrow before judging IMAGE 5. True only when IMAGE 5 is photographed from the SAME marked camera position as IMAGE 1 but facing EXACTLY 180° in the opposite direction. Architecture visible ahead in IMAGE 1 must be behind the reverse camera, not still ahead. False for the original direction, a translated camera, a side angle, a mirrored/flipped master, or another corner.",
    );
  return `${base}\nAPPROVED MASTER CONSISTENCY: IMAGE 5 must be the unseen opposite side of the EXACT room in IMAGE 1, not a redesign. Set architectureMatchesCrop=false for changed room proportions, ceiling profile, wood/stone floor colour or material, plaster wall tone, glazing radius/mullions, or fixed kitchen design (e.g. substituting a generic pale-oak room when IMAGE 1 has warm dark wood flooring). Any surface visible in both views must be recognizably identical. The floor plan (IMAGE 2) resolves hidden geometry only and never authorizes changing IMAGE 1's visible design.`;
}

export function reverseShellRetryFeedback(violations: ShellViolation[], report: ShellInspectionReport | null, cues: EyeLevelSightlineCues): string {
  return `REVERSE VIEW RETRY: keep APPROVED MASTER ROOM IMAGE 1's exact wood/stone floor colour, wall plaster tone, ceiling, glazing mullions and lighting. Compare ORIGINAL guide IMAGE 3 with OPPOSITE guide IMAGE 4 on floor plan IMAGE 2 and rotate IMAGE 1's camera EXACTLY 180° IN PLACE. Architecture ahead in IMAGE 1 must be behind the reverse camera. Do not create a different pale-oak room, mirror IMAGE 1, move the camera or reuse a rejected candidate.\n${shellRetryFeedback(violations, report, cues)}`;
}

export function shellRetryFeedback(
  violations: ShellViolation[],
  report: ShellInspectionReport | null,
  cues: EyeLevelSightlineCues,
  flooringMaterial: EyeLevelFlooringMaterial = DEFAULT_EYE_LEVEL_FLOORING,
): string {
  const endWallRetryRule = sightlineRequestsPassage(cues)
    ? "Render ONLY the doorway or corridor explicitly stated in the sightline inputs; keep every other portion of the end wall solid, unbroken plaster."
    : "Render the far end wall where the camera ray terminates as a solid, unbroken plaster wall from edge to edge (flush against adjacent walls and kitchen cabinetry) with NO invented doorways, corridors, hallways, or dark receding passages.";
  const columnRetryRule = sightlineRequestsColumn(cues)
    ? "Render ONLY the column or pillar explicitly stated in the sightline inputs; do not add extra columns or pillars."
    : "Render ZERO freestanding interior columns, round pillars, piers, or posts anywhere in the room—keep the glass window wall, left and right corners, and floor-to-ceiling span completely unobstructed.";
  const curvedGlazingRetryRule = sightlineRequestsCurvedGlazing(cues)
    ? "Render the curved floor-to-ceiling glass curtain wall as a single, smooth, outward-curving (convex) architectural arc following the balcony edge—strictly forbid any inward S-curve, wavy glass bend, or projecting inner glass leaf. Keep the floor track, ceiling soffit track, and glass panes sweeping in one continuous outward arc matching IMAGE 1—NEVER a straight gallery glass wall, NEVER a straight wall with a small step/jog, and NEVER curved exterior balcony rails behind straight interior glass."
    : "Match the exact straight or curved glazing geometry drawn in IMAGE 1.";
  const flooringRetryRule = `Flooring MUST be ${eyeLevelFlooringPhrase(flooringMaterial)}, with warm white cove-lit plaster walls and fluted Italian oak kitchen cabinetry.`;
  return `PREVIOUS SHELL REJECTED — REGENERATE FROM THE ORIGINAL CROP, NOT FROM THE REJECTED ROOM.
Observed incorrect result: ${report?.observedLayout || "The automated inspector could not confirm the room."}
Inspector verdict: ${report?.summary || "No reliable architectural match was returned."}
Violations:
${violations.map((violation) => `- ${violation.message}`).join("\n")}
Correct the architecture at its source: LEFT must be "${cues.left}"; AHEAD must be "${cues.ahead}"; RIGHT must be "${cues.right}".
${endWallRetryRule}
${columnRetryRule}
${curvedGlazingRetryRule}
${flooringRetryRule}
Keep only glazing and openings explicitly supported by the cropped plan. Keep fixed kitchen cabinetry exactly where drawn. Remove every movable furniture symbol from the perspective. Return one unfurnished eye-level photograph from CAMERA along VIEW DIRECTION.`;
}
