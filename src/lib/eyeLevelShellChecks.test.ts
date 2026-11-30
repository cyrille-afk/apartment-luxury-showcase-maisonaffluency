import { describe, expect, it } from "vitest";
import { eyeLevelCurvedGlazingInstruction } from "../../supabase/functions/_shared/eyeLevelPrompt";
import { evaluateShellInspection, parseShellInspectionReport, reverseShellInspectionPrompt, reverseShellRetryFeedback, shellInspectionPrompt, shellRetryFeedback, type ShellInspectionReport } from "../../supabase/functions/_shared/eyeLevelShellChecks";

const cues = {
  left: "Curved floor-to-ceiling terrace glass windows",
  ahead: "Open dining zone & solid far plaster wall",
  right: "Open-plan Italian kitchen island and cabinetry",
};

const exactShell: ShellInspectionReport = {
  architectureMatchesCrop: true,
  cameraDirectionMatches: true,
  leftSideMatches: true,
  aheadMatches: true,
  rightSideMatches: true,
  onlyDrawnOpenings: true,
  noInventedColumns: true,
  curvedGlazingMatches: true,
  fixedKitchenMatchesPlan: true,
  emptyOfMovableFurniture: true,
  observedLayout: "Curved glazing left, solid dining wall ahead, fixed kitchen right; bare floor.",
  summary: "The empty shell matches the crop and camera.",
};

describe("eye-level shell architecture gate", () => {
  it("accepts only an empty room matching the crop and camera", () => {
    expect(evaluateShellInspection(exactShell).passed).toBe(true);
  });

  it("rejects invented glazing and openings", () => {
    const result = evaluateShellInspection({ ...exactShell, onlyDrawnOpenings: false });
    expect(result.violations).toEqual([expect.objectContaining({ code: "invented_openings" })]);
  });

  it("rejects invented freestanding columns or pillars", () => {
    const result = evaluateShellInspection({ ...exactShell, noInventedColumns: false });
    expect(result.violations).toEqual([expect.objectContaining({ code: "invented_columns" })]);
    const inspectNoColumn = shellInspectionPrompt(cues);
    expect(inspectNoColumn).toContain("ZERO freestanding interior columns or pillars");
    const retryNoColumn = shellRetryFeedback(result.violations, exactShell, cues);
    expect(retryNoColumn).toContain("Render ZERO freestanding interior columns");

    const columnCues = { ...cues, left: "Curved glass windows with a round column" };
    expect(shellInspectionPrompt(columnCues)).toContain("beyond what the sightline inputs and cropped floor plan explicitly show");
    expect(shellRetryFeedback(result.violations, exactShell, columnCues)).toContain("Render ONLY the column or pillar explicitly stated");
  });

  it("rejects straight, jogged, or wrong-way bay windows when curved glazing is requested", () => {
    const result = evaluateShellInspection({ ...exactShell, curvedGlazingMatches: false });
    expect(result.passed).toBe(false);
    expect(result.violations).toEqual([expect.objectContaining({ code: "straightened_curve" })]);
    const promptCurved = eyeLevelCurvedGlazingInstruction(cues);
    expect(promptCurved).toContain("single, smooth, outward-curving (convex) architectural arc following the balcony edge");
    expect(promptCurved).toContain("strictly forbid any inward S-curve, wavy glass bend, or projecting inner glass leaf");
    const inspectCurved = shellInspectionPrompt(cues);
    expect(inspectCurved).toContain("REQUIRED CURVED BAY WINDOW CHECK");
    expect(inspectCurved).toContain("straight/linear");
    expect(inspectCurved).toContain("inward S-curve or wavy glass bend");
    expect(inspectCurved).toContain("projecting inner glass leaf");
    const retryCurved = shellRetryFeedback(result.violations, exactShell, cues);
    expect(retryCurved).toContain("single, smooth, outward-curving (convex) architectural arc following the balcony edge");
    expect(retryCurved).toContain("strictly forbid any inward S-curve, wavy glass bend, or projecting inner glass leaf");
    expect(retryCurved).toContain("NEVER a straight gallery glass wall");

    const straightCues = { ...cues, left: "Straight floor-to-ceiling terrace glass windows" };
    expect(shellInspectionPrompt(straightCues)).not.toContain("REQUIRED CURVED BAY WINDOW CHECK");
  });

  it("rejects blueprint furniture in the empty shell", () => {
    const result = evaluateShellInspection({ ...exactShell, emptyOfMovableFurniture: false });
    expect(result.violations).toEqual([expect.objectContaining({ code: "furniture_in_shell" })]);
  });

  it("rejects a missing, moved, or invented fixed kitchen", () => {
    const result = evaluateShellInspection({ ...exactShell, fixedKitchenMatchesPlan: false });
    expect(result.violations).toEqual([expect.objectContaining({ code: "kitchen_mismatch" })]);
  });

  it("rejects the wrong room, camera, and camera-relative sides", () => {
    const result = evaluateShellInspection({ ...exactShell, architectureMatchesCrop: false, cameraDirectionMatches: false, leftSideMatches: false });
    expect(result.violations.map((violation) => violation.code)).toEqual(["wrong_room", "wrong_camera", "wrong_sightline"]);
  });

  it("returns the observed mismatch and exact cues for regeneration", () => {
    const result = evaluateShellInspection({ ...exactShell, rightSideMatches: false, observedLayout: "Glazing on both sides; no kitchen visible." });
    const feedback = shellRetryFeedback(result.violations, result.report, cues);
    expect(feedback).toContain("Glazing on both sides; no kitchen visible.");
    expect(feedback).toContain("The empty shell matches the crop and camera.");
    expect(feedback).toContain(`RIGHT must be "${cues.right}"`);
    expect(feedback).toContain("REGENERATE FROM THE ORIGINAL CROP");
  });

  it("checks the reverse candidate against both the approved master and the opposite camera", () => {
    const prompt = reverseShellInspectionPrompt(cues);
    expect(prompt).toContain("Compare FIVE images");
    expect(prompt).toContain("IMAGE 1: the APPROVED ORIGINAL MASTER ROOM");
    expect(prompt).toContain("IMAGE 2: the complete cropped top-down floor plan");
    expect(prompt).toContain("IMAGE 3: ORIGINAL camera guide");
    expect(prompt).toContain("IMAGE 4: OPPOSITE camera guide");
    expect(prompt).toContain("IMAGE 5: the candidate reverse eye-level empty-room render");
    expect(prompt).toContain("EXACTLY 180° in the opposite direction");
    expect(prompt).toContain("False for the original direction, a translated camera, a side angle, a mirrored/flipped master");
    expect(prompt).toContain("APPROVED MASTER CONSISTENCY");
    expect(reverseShellRetryFeedback([{ code: "wrong_camera", message: "Wrong direction" }], exactShell, cues)).toContain("rotate IMAGE 1's camera EXACTLY 180° IN PLACE");
    expect(reverseShellInspectionPrompt(cues, { furnishedMaster: true })).toContain("IMAGE 1 contains staged furniture that must be ignored as reference");
  });
  it("rejects incomplete inspection data instead of accepting an unchecked room", () => {
    expect(() => parseShellInspectionReport({ ...exactShell, onlyDrawnOpenings: undefined })).toThrow("incomplete fields");
  });

  it("instructs inspection and retries to reject invented end-wall doorways or corridors unless sightlines request one", () => {
    const inspectSolid = shellInspectionPrompt(cues);
    expect(inspectSolid).toContain("solid, unbroken plaster end wall");
    expect(inspectSolid).toContain("ANY invented doorway, corridor, hallway, or dark opening at the end of the room makes onlyDrawnOpenings false");
    const retrySolid = shellRetryFeedback([{ code: "invented_openings", message: "Invented corridor" }], exactShell, cues);
    expect(retrySolid).toContain("solid, unbroken plaster wall");
    expect(retrySolid).toContain("NO invented doorways, corridors");

    const corridorCues = { ...cues, ahead: "Dining zone with doorway to hallway corridor" };
    const inspectCorridor = shellInspectionPrompt(corridorCues);
    expect(inspectCorridor).toContain("only the doorway/corridor explicitly stated in the sightline inputs");
    expect(inspectCorridor).not.toContain("do NOT state a doorway or corridor");
    const retryCorridor = shellRetryFeedback([{ code: "invented_openings", message: "Extra opening" }], exactShell, corridorCues);
    expect(retryCorridor).toContain("Render ONLY the doorway or corridor explicitly stated in the sightline inputs");
  });

  it("enforces the requested flooring material in shell inspection and retry feedback", () => {
    const marbleInspect = shellInspectionPrompt(cues, "cream_marble_travertine");
    expect(marbleInspect).toContain("large-format light cream polished marble/travertine stone floor tiles with subtle veining (NOT wooden parquet)");
    expect(marbleInspect).toContain("Mark architectureMatchesCrop false if the floor is rendered as wooden parquet");
    const marbleRetry = shellRetryFeedback([{ code: "wrong_room", message: "Wrong floor" }], exactShell, cues, "cream_marble_travertine");
    expect(marbleRetry).toContain("large-format light cream polished marble/travertine stone floor tiles with subtle veining (NOT wooden parquet)");

    const oakInspect = shellInspectionPrompt(cues, "warm_oak_plank");
    expect(oakInspect).toContain("wide-plank warm oak wood flooring");
    const herringboneRetry = shellRetryFeedback([{ code: "wrong_room", message: "Wrong floor" }], exactShell, cues, "herringbone_parquet");
    expect(herringboneRetry).toContain("classic warm wood herringbone parquet flooring");
  });
});
