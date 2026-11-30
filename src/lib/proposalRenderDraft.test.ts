import { describe, expect, it } from "vitest";
import { activeEyeLevelShell, cameraHeading, cameraSideNormals, DEFAULT_EYE_LEVEL_FLOORING, defaultSightlineCues, EYE_LEVEL_FLOORING_OPTIONS, eyeLevelCameraKey, formatPinDimensions, formatPinProductLabel, planPoint, resolveFlooringMaterial, restoreProposalRenderDraft, reverseEyeLevelCamera, reverseSightlineCues, sameShellKey, validEyeLevelCamera, requireEyeLevelTargets, validEyeLevelTarget } from "./proposalRenderDraft";
import { eyeLevelColumnInstruction, eyeLevelCurvedGlazingInstruction, eyeLevelEndWallInstruction, eyeLevelExactQuantityPrompt, eyeLevelFlooringInstruction, eyeLevelFunctionalRole, eyeLevelReverseShellPrompt, eyeLevelShellPrompt, eyeLevelStagingPrompt, eyeLevelZoneGroupingPrompt, sightlineRequestsColumn, sightlineRequestsCurvedGlazing, sightlineRequestsPassage } from "../../supabase/functions/_shared/eyeLevelPrompt";
import { EYE_LEVEL_HEIGHT_M, EYE_LEVEL_LENS_MM } from "../../supabase/functions/_shared/eyeLevelCamera";
const camera = { position: { x: 60, y: 70 }, target: { x: 60, y: 20 } };
const leftCamera = { position: { x: 77, y: 74 }, target: { x: 55, y: 74 } };
const upRightCamera = { position: { x: 15, y: 90 }, target: { x: 70, y: 20 } };
describe("eye-level proposal rules", () => {
  it("uses screen-space left (dy, -dx) and right (-dy, dx) normals for an up-right sightline", () => {
    expect(cameraSideNormals(upRightCamera)).toEqual({ left: { x: -70, y: -55 }, right: { x: 70, y: 55 } });
    expect(defaultSightlineCues(upRightCamera)).toEqual({
      left: "Open-plan Italian kitchen island and cabinetry",
      ahead: "Open living and dining zone & solid far plaster wall",
      right: "Curved floor-to-ceiling terrace glass windows",
    });
  });
  it("rotates the camera exactly 180° in place and swaps left/right without mirroring the room", () => {
    const original = { position: { x: 55, y: 91 }, target: { x: 70, y: 73 } };
    const reversed = reverseEyeLevelCamera(original);
    expect(reversed.position).toEqual(original.position);
    const forward = { x: original.target.x - 55, y: original.target.y - 91 };
    const backward = { x: reversed.target.x - 55, y: reversed.target.y - 91 };
    expect((forward.x * backward.x + forward.y * backward.y) / (Math.hypot(forward.x, forward.y) * Math.hypot(backward.x, backward.y))).toBeCloseTo(-1, 10);
    expect(validEyeLevelCamera(reversed)).toBe(true);
    const originalCues = { left: "Dining wall", ahead: "Kitchen", right: "Curved glazing" };
    expect(reverseSightlineCues(original, originalCues)).toEqual({ left: "Curved glazing", ahead: defaultSightlineCues(reversed).ahead, right: "Dining wall" });
    const prompt = eyeLevelReverseShellPrompt(reversed, "living_room", reverseSightlineCues(original, originalCues));
    expect(prompt).toContain("EXACT OPPOSITE 180°");
    expect(prompt).toContain("IMAGE 1 = the APPROVED MASTER ROOM");
    expect(prompt).toContain("IMAGE 2 = cropped top-down floor plan");
    expect(prompt).toContain("IMAGE 3 = ORIGINAL camera guide");
    expect(prompt).toContain("IMAGE 4 = OPPOSITE camera guide");
    expect(prompt).toContain("NOT a new room design");
    expect(prompt).toContain("Do not translate the camera");
    const furnishedPrompt = eyeLevelReverseShellPrompt(reversed, "living_room", reverseSightlineCues(original, originalCues), { furnishedMaster: true });
    expect(furnishedPrompt).toContain("IGNORE and COMPLETELY REMOVE all consoles, tables, armchairs");
  });
  it("uses the requested 1.5m eye height and 30mm architectural lens", () => { expect(EYE_LEVEL_HEIGHT_M).toBe(1.5); expect(EYE_LEVEL_LENS_MM).toBe(30); expect(() => eyeLevelShellPrompt(camera)).not.toThrow(); });
  it("translates a left-pointing camera into explicit Left/Center/Right architectural cues and forbids invented openings", () => {
    expect(cameraHeading(leftCamera)).toBe("left");
    const cues = defaultSightlineCues(leftCamera);
    expect(cues).toEqual({
      left: "Curved floor-to-ceiling terrace glass windows",
      ahead: "Open dining zone & solid far plaster wall",
      right: "Open-plan Italian kitchen island and cabinetry",
    });
    const prompt = eyeLevelShellPrompt(leftCamera, "living_room", cues);
    expect(prompt).toContain("Generate a photorealistic 1.5m eye-level unfurnished architectural interior strictly matching the attached cropped floor plan from the exact CAMERA position looking along the VIEW DIRECTION arrow—placing windows, solid walls, and the open kitchen strictly on the exact left/center/right sides shown in the plan.");
    expect(prompt).toContain("LEFT OF CAMERA: Curved floor-to-ceiling terrace glass windows");
    expect(prompt).toContain("STRAIGHT AHEAD (CENTER): Open dining zone & solid far plaster wall");
    expect(prompt).toContain("RIGHT OF CAMERA: Open-plan Italian kitchen island and cabinetry");
    expect(prompt).toContain("it is the ONLY window system in the room");
    expect(prompt).toContain("DO NOT ADD ANY WINDOWS, DOORS, BALCONY DOORS, BALCONIES OR OTHER OPENINGS");
    expect(prompt).toContain("continuous solid surfaces with no new openings");
    expect(prompt).toContain("SOLID UNBROKEN END-WALL LOCK");
    expect(prompt).toContain("render a solid, unbroken plaster end wall");
    expect(prompt).toContain("NEVER invent a doorway, corridor, hallway");
    expect(prompt).not.toContain("wrapping the front and right");
    expect(prompt).not.toContain("STRICTLY FORBIDDEN in this room: kitchen islands, kitchen cabinetry");
  });
  it("requires a solid unbroken plaster end wall unless sightline inputs explicitly request a doorway or corridor", () => {
    const solidCues = { left: "Curved floor-to-ceiling terrace glass windows", ahead: "Open dining zone & solid far plaster wall", right: "Open-plan Italian kitchen island and cabinetry" };
    expect(sightlineRequestsPassage(solidCues)).toBe(false);
    expect(sightlineRequestsPassage({ ...solidCues, ahead: "Solid far plaster wall, no doorways or corridors" })).toBe(false);
    expect(eyeLevelEndWallInstruction(solidCues)).toContain("solid, unbroken plaster end wall");
    expect(eyeLevelEndWallInstruction(solidCues)).toContain("NEVER invent a doorway, corridor");

    const corridorCues = { ...solidCues, ahead: "Open dining zone leading to a bedroom corridor doorway" };
    expect(sightlineRequestsPassage(corridorCues)).toBe(true);
    const corridorPrompt = eyeLevelShellPrompt(leftCamera, "living_room", corridorCues);
    expect(corridorPrompt).toContain("END-WALL OPENING LOCK");
    expect(corridorPrompt).toContain("Render ONLY the doorway, corridor or passage explicitly stated in the sightline inputs");
    expect(corridorPrompt).not.toContain("SOLID UNBROKEN END-WALL LOCK");
  });
  it("forbids invented columns or pillars unless sightline inputs explicitly request one", () => {
    const plainCues = { left: "Curved floor-to-ceiling terrace glass windows", ahead: "Open dining zone & solid far plaster wall", right: "Open-plan Italian kitchen island and cabinetry" };
    expect(sightlineRequestsColumn(plainCues)).toBe(false);
    expect(sightlineRequestsColumn({ ...plainCues, left: "Curved terrace glass windows, no columns or pillars" })).toBe(false);
    expect(eyeLevelColumnInstruction(plainCues)).toContain("NO INVENTED COLUMNS LOCK");
    expect(eyeLevelColumnInstruction(plainCues)).toContain("Render ZERO freestanding interior columns");

    const plainPrompt = eyeLevelShellPrompt(leftCamera, "living_room", plainCues);
    expect(plainPrompt).toContain("NO INVENTED COLUMNS LOCK");
    expect(plainPrompt).not.toContain("walls, structural columns");
    expect(plainPrompt).not.toContain("structural column positions");

    const columnCues = { ...plainCues, left: "Curved glass windows with one round structural column" };
    expect(sightlineRequestsColumn(columnCues)).toBe(true);
    const columnPrompt = eyeLevelShellPrompt(leftCamera, "living_room", columnCues);
    expect(columnPrompt).toContain("COLUMN LOCK");
    expect(columnPrompt).not.toContain("NO INVENTED COLUMNS LOCK");
  });
  it("locks interior curved bay window geometry when curved glazing is requested in sightlines", () => {
    const curvedCues = { left: "Curved floor-to-ceiling terrace glass windows", ahead: "Open dining zone & solid far plaster wall", right: "Open-plan Italian kitchen island and cabinetry" };
    expect(sightlineRequestsCurvedGlazing(curvedCues)).toBe(true);
    expect(sightlineRequestsCurvedGlazing({ ...curvedCues, left: "Straight floor-to-ceiling glass windows, no curved glazing" })).toBe(false);
    const lock = eyeLevelCurvedGlazingInstruction(curvedCues);
    expect(lock).toContain("CURVED BAY WINDOW LOCK (LEFT OF CAMERA)");
    expect(lock).toContain("STRICTLY FORBIDDEN: straightening or flattening the interior glazing");
    expect(eyeLevelShellPrompt(leftCamera, "living_room", curvedCues)).toContain("CURVED BAY WINDOW LOCK (LEFT OF CAMERA)");

    const straightCues = { ...curvedCues, left: "Straight floor-to-ceiling terrace glass windows" };
    expect(sightlineRequestsCurvedGlazing(straightCues)).toBe(false);
    expect(eyeLevelCurvedGlazingInstruction(straightCues)).toContain("GLAZING GEOMETRY LOCK");
  });
  it("cleans up OUM armchair pin labels and strips erroneous weight suffixes from dimensions", () => {
    expect(formatPinProductLabel("GUM armchair by Christophe Delcourt")).toBe("OUM armchair by Christophe Delcourt");
    expect(formatPinProductLabel("GUM armchair")).toBe("OUM armchair");
    expect(formatPinProductLabel("Yoma CLW Console")).toBe("Yoma CLW Console");
    expect(formatPinDimensions("255 × 70 × H 100 cm — 810 kg")).toBe("255 × 70 × H 100 cm");
    expect(formatPinDimensions("W 108 × D 108 × H 28 cm – 254 kg")).toBe("W 108 × D 108 × H 28 cm");
    expect(formatPinDimensions("W 90 x D 77 x H 75 cm")).toBe("W 90 x D 77 x H 75 cm");
    expect(formatPinDimensions("")).toBe("Dimensions unconfirmed");
    expect(formatPinDimensions(undefined)).toBe("Dimensions unconfirmed");
  });
  it("persists edited sightline cues in the proposal render draft", () => {
    const edited = { left: "Curved terrace glazing", ahead: "Solid travertine wall", right: "Open marble kitchen" };
    const restored = restoreProposalRenderDraft({ sourceKey: "plan", camera: leftCamera, sightlineCues: edited }, "plan");
    expect(restored?.sightlineCues).toEqual(edited);
  });
  it("upgrades only the legacy automatic cues on a restored up-right arrow", () => {
    const legacy = { left: "Open dining zone & solid interior plaster wall", ahead: "Open-plan Italian kitchen island, cabinetry & interior walls", right: "Solid interior partition wall" };
    const restored = restoreProposalRenderDraft({ sourceKey: "plan", camera: upRightCamera, sightlineCues: legacy }, "plan");
    expect(restored?.sightlineCues).toEqual(defaultSightlineCues(upRightCamera));
    const edited = { left: "Custom kitchen cue", ahead: "Custom ahead cue", right: "Custom window cue" };
    expect(restoreProposalRenderDraft({ sourceKey: "plan", camera: upRightCamera, sightlineCues: edited }, "plan")?.sightlineCues).toEqual(edited);
    expect(eyeLevelShellPrompt(upRightCamera, "living_room", legacy)).toContain("LEFT OF CAMERA: Open-plan Italian kitchen island and cabinetry");
  });
  it("erases every printed furniture symbol while retaining only architecture and fixed kitchen built-ins", () => {
    const prompt = eyeLevelShellPrompt(upRightCamera, "living_room");
    expect(prompt).toContain("STRICT BLUEPRINT FURNITURE ERASURE — 100% EMPTY SHELL");
    expect(prompt).toContain("IGNORE AND ERASE EVERY printed 2D furniture icon");
    expect(prompt).toContain("NO dining tables, NO dining chairs, NO sofas");
    expect(prompt).toContain("NO rugs");
    expect(prompt).toContain("completely bare, continuous and unobstructed");
    expect(prompt).toContain("only fixed built-in kitchen islands/cabinetry explicitly drawn");
  });
  it("maps camera coordinates against actual image bounds", () => { expect(planPoint(300, 450, { left: 100, top: 50, width: 400, height: 500 })).toEqual({ x: 50, y: 80 }); });
  it("rejects coincident or outside-plan sightlines", () => { expect(validEyeLevelCamera({ position: camera.position, target: camera.position })).toBe(false); expect(validEyeLevelCamera({ ...camera, position: { x: 101, y: 50 } })).toBe(false); });
  it("invalidates a shell when camera, target or plan changes", () => { const key = eyeLevelCameraKey("plan-a", camera); expect(eyeLevelCameraKey("plan-b", camera)).not.toBe(key); expect(eyeLevelCameraKey("plan-a", { ...camera, target: { x: 50, y: 20 } })).not.toBe(key); });
  it("keeps a generated shell valid across re-signed private floorplan tokens", () => {
    const first = eyeLevelCameraKey("https://example.com/storage/plan.png?token=old-token", camera);
    const second = eyeLevelCameraKey("https://example.com/storage/plan.png?token=new-token", camera);
    expect(first).toBe(second);
    expect(sameShellKey(`["https://example.com/storage/plan.png?token=legacy-token",60,70,60,20,1.5,30]`, second)).toBe(true);
  });
  it("never restores another room's camera, shell or furniture", () => { expect(restoreProposalRenderDraft({ sourceKey: "old", camera }, "new")).toBeNull(); });
  it("retains separate views and drops transient image bytes", () => { const restored = restoreProposalRenderDraft({ sourceKey: "plan", camera, view: "eye-level", shellUrl: "data:image/png;base64,abc", axonometricResult: "https://example.com/axo.png", eyeLevelResult: "https://example.com/eye.png" }, "plan"); expect(restored?.shellUrl).toBeNull(); expect(restored?.axonometricResult).toBe("https://example.com/axo.png"); expect(restored?.eyeLevelResult).toBe("https://example.com/eye.png"); });
  it("requires a bounded selected collection before staging", () => { expect(() => eyeLevelStagingPrompt([])).toThrow(); expect(() => eyeLevelStagingPrompt(Array.from({ length: 11 }, () => ({ product_name: "Coffee table" })))).toThrow(); });
  it("groups dining chairs, lighting and lounge pieces into their functional zones", () => {
    const pieces = [
      { product_name: "Dining Table", category: "Tables", subcategory: "Dining Tables" },
      { product_name: "Dining Chair", category: "Seating", subcategory: "Dining Chairs" },
      { product_name: "Songe Pendant Light", category: "Lighting", subcategory: "Pendants" },
      { product_name: "Amboseli Armchair", category: "Seating", subcategory: "Armchairs" },
      { product_name: "Rift CTS", category: "Tables", subcategory: "Coffee Tables" },
      { product_name: "Yoma Console", category: "Tables", subcategory: "Consoles" },
      { product_name: "Floor Lamp", category: "Lighting", subcategory: "Floor Lamps" },
    ];
    expect(pieces.map(eyeLevelFunctionalRole)).toEqual(["dining_table", "dining_chair", "pendant", "lounge_chair", "coffee_table", "console", "floor_lamp"]);
    const prompt = eyeLevelZoneGroupingPrompt(pieces);
    expect(prompt).toContain("NEVER strand a dining chair");
    expect(prompt).toContain("centred directly above the dining table");
    expect(prompt).toContain("around the coffee_table");
    expect(prompt).toContain("immediately beside a lounge chair");
    expect(prompt).toContain("LEFT SOLID WALL");
    expect(eyeLevelStagingPrompt(pieces)).toContain("COHESIVE FUNCTIONAL ZONES");
  });
  it("enforces exact item counts, six-chair dining placement and tightly paired side tables", () => {
    const pieces = [
      { product_name: "OUM Armchair", category: "Seating", subcategory: "Armchairs", quantity: 1 },
      { product_name: "Jules & Jim Dining Chairs", category: "Seating", subcategory: "Dining Chairs", quantity: 6 },
      { product_name: "Vence Dining Table", category: "Tables", subcategory: "Dining Tables", quantity: 1 },
      { product_name: "Moco STS", category: "Tables", subcategory: "Side Tables", quantity: 1 },
    ];
    const prompt = eyeLevelStagingPrompt(pieces);
    expect(prompt).toContain("Render EXACTLY 1 × OUM Armchair");
    expect(prompt).toContain("Render EXACTLY 6 × Jules & Jim Dining Chairs");
    expect(prompt).toContain("place 2 along each long side and 1 at each end/head of the Vence Dining Table");
    expect(prompt).toContain("within 20 cm directly beside the arm of an armchair/lounge_chair or sofa");
    expect(prompt).toContain("never floating isolated in the open middle of the rug");
    expect(eyeLevelExactQuantityPrompt(pieces)).toContain("Never invent additional copies");
    expect(() => eyeLevelExactQuantityPrompt([{ product_name: "OUM Armchair", quantity: 0 }])).toThrow("Invalid exact quantity");
  });
  it("forbids inventing new walls/partitions and snaps sideboards, consoles, and bookshelves to already-existing solid walls only", () => {
    const pieces = [
      { product_name: "Anjos Sideboard", category: "Storage", subcategory: "Sideboards" },
      { product_name: "Yoma CLW Console", category: "Tables", subcategory: "Consoles" },
      { product_name: "Arch Bookshelf", category: "Storage", subcategory: "Bookshelves" },
    ];
    expect(pieces.map(eyeLevelFunctionalRole)).toEqual(["console", "console", "console"]);
    const prompt = eyeLevelStagingPrompt(pieces);
    expect(prompt).toContain("NEVER build, extend, or invent any new walls, drywall partitions, nib walls, or columns. Keep 100% of the existing architecture, window spans, and open floor plan of the base room shell completely unchanged.");
    expect(prompt).toContain("Locate and place sideboards, consoles, and bookshelves flush against an ALREADY-EXISTING solid plaster wall shown in the base room shell (never in front of glass windows and never by generating a new wall behind the piece). If an open-backed bookshelf is positioned between two zones, render it free-standing without adding a wall behind it.");
    expect(prompt).toContain("STORAGE WALL-SNAP: place flush against an ALREADY-EXISTING solid plaster wall shown in IMAGE 1");
  });
  it("requires a numbered target for every admin-staged product", () => {
    expect(() => eyeLevelStagingPrompt([{ product_name: "Yoma CLW Console" }], { requireTargets: true })).toThrow();
    expect(() => requireEyeLevelTargets([{ product_name: "Yoma CLW Console", target: { x: 20, y: 65, instruction: "against solid left wall" } }, { product_name: "Coffee table" }])).toThrow();
    expect(() => requireEyeLevelTargets([{ product_name: "Yoma CLW Console", target: { x: 20, y: 65, instruction: "against solid left wall" } }])).not.toThrow();
  });
  it("rejects off-image targets and oversized placement notes", () => {
    expect(validEyeLevelTarget({ x: 101, y: 50, instruction: "against left wall" })).toBe(false);
    expect(validEyeLevelTarget({ x: 20, y: NaN, instruction: "against left wall" })).toBe(false);
    expect(validEyeLevelTarget({ x: 20, y: 60, instruction: "a".repeat(301) })).toBe(false);
  });
  it("stages all four selected pieces with pins even when three notes are empty", () => {
    const products = [
      { id: "gum", product_name: "GUM armchair by Christophe Delcourt", x: 53.6, y: 67.6, instruction: "right side angled toward coffee table, clear of sliding glass doors" },
      { id: "rift", product_name: "Rift CTS", x: 40.4, y: 80.6, instruction: "" },
      { id: "frenchmen", product_name: "Frenchmen Street Lounge Chair", x: 64.6, y: 85.5, instruction: " " },
      { id: "rua", product_name: "Rua Leblon", x: 16.8, y: 71.6, instruction: "" },
    ].map(({ x, y, instruction, ...piece }) => ({ ...piece, brand_name: "Recorded maker", image_url: "https://example.com/product.jpg", target: { x, y, instruction } }));
    expect(() => requireEyeLevelTargets(products)).not.toThrow();
    const prompt = eyeLevelStagingPrompt(products, { requireTargets: true, hasLayout: false });
    for (const [index, piece] of products.entries()) {
      expect(prompt).toContain(piece.product_name);
      expect(prompt).toContain(`PIN ${index + 1}: floor-contact/footprint centre at (${piece.target.x.toFixed(2)}%, ${piece.target.y.toFixed(2)}%)`);
    }
    const restored = restoreProposalRenderDraft({ sourceKey: "plan", products }, "plan");
    expect(restored?.products.map(p => p.target)).toEqual(products.map(p => p.target));
  });
  it("restores uploaded shell provenance and exact product target without requiring a blueprint camera", () => {
    const target = { x: 20, y: 65, instruction: "against solid left wall" };
    const restored = restoreProposalRenderDraft({ sourceKey: "plan", shellSource: "upload", shellUrl: "https://example.com/room.jpg", products: [{ id: "one", product_name: "Yoma CLW Console", brand_name: "Kerstens", image_url: "https://example.com/console.jpg", target }] }, "plan");
    expect(restored?.shellSource).toBe("upload"); expect(restored?.camera).toBeNull(); expect(restored?.products[0]?.target).toEqual(target);
  });
  it("drops a generated shell saved without approval so unchecked AI shells never reload", () => {
    const restored = restoreProposalRenderDraft({ sourceKey: "plan", shellSource: "generated", shellUrl: "https://example.com/old.png", shellKey: "k", products: [] }, "plan");
    expect(restored?.shellUrl).toBeNull(); expect(restored?.shellKey).toBeNull();
  });
  it("restores a generated shell that was approved", () => {
    const restored = restoreProposalRenderDraft({ sourceKey: "plan", shellSource: "generated", shellApproved: true, shellUrl: "https://example.com/ok.png", shellKey: "k", products: [] }, "plan");
    expect(restored?.shellUrl).toBe("https://example.com/ok.png"); expect(restored?.shellApproved).toBe(true);
  });
  it("restores a legacy generated shell when an eye-level proposal was already built on it", () => {
    const restored = restoreProposalRenderDraft({ sourceKey: "plan", shellSource: "generated", shellUrl: "https://example.com/ref2-shell.png", eyeLevelResult: "https://example.com/ref2-proposal.png", shellKey: "k", products: [] }, "plan");
    expect(restored?.shellUrl).toBe("https://example.com/ref2-shell.png");
    expect(restored?.shellApproved).toBe(true);
  });
  it("persists a reverse candidate with its own camera until explicit approval", () => {
    const reverseCamera = reverseEyeLevelCamera(upRightCamera);
    const candidate = {
      url: "https://example.com/reverse.png", shellKey: "reverse-key", attempt: 1,
      check: { passed: true, violations: [], report: null }, retryFeedback: null,
      direction: "reverse" as const, camera: reverseCamera,
      sightlineCues: reverseSightlineCues(upRightCamera, null),
    };
    const restored = restoreProposalRenderDraft({ sourceKey: "plan", camera: upRightCamera, pendingShellCandidate: candidate, products: [] }, "plan");
    expect(restored?.camera).toEqual(upRightCamera);
    expect(restored?.pendingShellCandidate).toEqual(candidate);
  });
  it("preserves a pending shell review candidate across reloads without promoting it into the active shell", () => {
    const candidate = {
      url: "https://example.com/candidate.png",
      shellKey: "k",
      attempt: 2,
      check: { passed: false, violations: [{ code: "wrong_room" as const, message: "Mismatch" }], report: null },
      retryFeedback: "Fix left glazing",
    };
    const restored = restoreProposalRenderDraft({ sourceKey: "plan", shellSource: "generated", shellUrl: null, pendingShellCandidate: candidate, products: [] }, "plan");
    expect(restored?.shellUrl).toBeNull();
    expect(restored?.pendingShellCandidate).toEqual(candidate);
    const transient = restoreProposalRenderDraft({ sourceKey: "plan", pendingShellCandidate: { ...candidate, url: "data:image/png;base64,abc" }, products: [] }, "plan");
    expect(transient?.pendingShellCandidate).toBeUndefined();
  });
  it("persists durable recent generated shells and strips transient data URLs", () => {
    const restored = restoreProposalRenderDraft({
      sourceKey: "plan",
      products: [],
      recentShells: [
        { url: "https://example.com/shell-1.png", createdAt: "2026-11-29T23:58:40Z", direction: "original" },
        { url: "data:image/png;base64,abc", createdAt: "2026-11-30T00:01:00Z" },
      ],
    }, "plan");
    expect(restored?.recentShells).toEqual([{ url: "https://example.com/shell-1.png", createdAt: "2026-11-29T23:58:40Z", direction: "original" }]);
  });
  it("defaults eye-level shell flooring to cream marble/travertine slabs, supports warm oak and herringbone, and wires the 3D axonometric material reference", () => {
    expect(DEFAULT_EYE_LEVEL_FLOORING).toBe("cream_marble_travertine");
    expect(EYE_LEVEL_FLOORING_OPTIONS).toEqual({
      cream_marble_travertine: "Large-Format Cream Marble / Travertine Slabs",
      warm_oak_plank: "Warm Oak Plank",
      herringbone_parquet: "Herringbone Parquet",
    });
    expect(resolveFlooringMaterial(undefined)).toBe("cream_marble_travertine");
    expect(resolveFlooringMaterial("invalid")).toBe("cream_marble_travertine");
    expect(resolveFlooringMaterial("warm_oak_plank")).toBe("warm_oak_plank");
    expect(resolveFlooringMaterial("herringbone_parquet")).toBe("herringbone_parquet");

    const marblePrompt = eyeLevelShellPrompt(leftCamera, "living_room", defaultSightlineCues(leftCamera), {
      flooringMaterial: "cream_marble_travertine",
      hasMaterialReference: true,
    });
    expect(marblePrompt).toContain("Match the exact interior finishes of the 3D axonometric plan—specifically large-format light cream polished marble/travertine stone floor tiles with subtle veining (NOT wooden parquet), warm white cove-lit plaster walls, and fluted Italian oak kitchen cabinetry.");
    expect(marblePrompt).not.toContain("oak/stone flooring");

    const oakInstruction = eyeLevelFlooringInstruction("warm_oak_plank", true);
    expect(oakInstruction).toContain("wide-plank warm oak wood flooring");
    expect(oakInstruction).toContain("NOT marble/stone tiles and NOT herringbone parquet");

    const herringboneInstruction = eyeLevelFlooringInstruction("herringbone_parquet", true);
    expect(herringboneInstruction).toContain("classic warm wood herringbone parquet flooring");
    expect(herringboneInstruction).toContain("NOT marble/stone slabs and NOT straight wide planks");

    expect(restoreProposalRenderDraft({ sourceKey: "plan", flooringMaterial: "herringbone_parquet", products: [] }, "plan")?.flooringMaterial).toBe("herringbone_parquet");
    expect(restoreProposalRenderDraft({ sourceKey: "plan", flooringMaterial: "unknown_material", products: [] }, "plan")?.flooringMaterial).toBeUndefined();
  });
  it("keeps an approved, uploaded, or sandbox eye-level shell usable for proposal staging without matching the latest camera key, while blocking unapproved generated shells", () => {
    expect(activeEyeLevelShell("https://example.com/approved-shell.png", "generated", true)).toBe("https://example.com/approved-shell.png");
    expect(activeEyeLevelShell("https://example.com/unapproved-shell.png", "generated", false)).toBeNull();
    expect(activeEyeLevelShell("https://example.com/uploaded-shell.png", "upload", false)).toBe("https://example.com/uploaded-shell.png");
    expect(activeEyeLevelShell("https://example.com/sandbox-shell.png", "sandbox", false)).toBe("https://example.com/sandbox-shell.png");
    expect(activeEyeLevelShell(null, "generated", true)).toBeNull();
  });
});
