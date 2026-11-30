import { DEFAULT_EYE_LEVEL_FLOORING, resolveFlooringMaterial, resolveSightlineCues, validEyeLevelCamera, EYE_LEVEL_HEIGHT_M, EYE_LEVEL_LENS_MM, type EyeLevelCamera, type EyeLevelFlooringMaterial, type EyeLevelSightlineCues } from "./eyeLevelCamera.ts";
import { requireEyeLevelTargets, validEyeLevelTarget, type EyeLevelTarget } from "./eyeLevelPlacement.ts";
import { roomArchitectureConstraint, type RoomType } from "./roomZone.ts";
import { isEyeLevelSurface, surfaceStagingInstruction, type SurfaceProduct } from "./eyeLevelSurfaces.ts";

// Normalize only recorded measurements; never infer missing axes from a photo.
export function eyeLevelMetricDimensions(text?: string | null) {
  if (!text) return null;
  const number = "([0-9]+(?:\\.[0-9]+)?)";
  const unit = "(mm|cm|m|inches|inch|in|\")?";
  const sharedUnit = text.match(/\b(mm|cm|m|inches|inch|in)\b|"/i)?.[0]?.toLowerCase() ?? "cm";
  const convert = (value: string, recordedUnit: string | undefined) => {
    const n = Number(value);
    const u = recordedUnit?.toLowerCase() || sharedUnit;
    return Number((n * (u === "mm" ? 0.1 : u === "m" ? 100 : ["inches", "inch", "in", '"'].includes(u) ? 2.54 : 1)).toPrecision(12));
  };
  const axis = (label: string) => {
    const match = text.match(new RegExp(`(?:^|[^a-z])${label}\\s*[:=]?\\s*${number}\\s*${unit}(?![a-z])`, "i"));
    return match?.[1] ? convert(match[1], match[2]) : null;
  };
  const triple = text.match(new RegExp(`${number}\\s*${unit}\\s*[×x*]\\s*${number}\\s*${unit}\\s*[×x*]\\s*H?\\s*${number}\\s*${unit}`, "i"));
  const w = axis("W") ?? (triple?.[1] ? convert(triple[1], triple[2]) : null);
  const d = axis("D") ?? (triple?.[3] ? convert(triple[3], triple[4]) : null);
  const h = axis("H") ?? (triple?.[5] ? convert(triple[5], triple[6]) : null);
  if (w === null || d === null || h === null || ![w, d, h].every(n => Number.isFinite(n) && n > 0)) return null;
  return { w, d, h, footprintRatio: w / d, seatHeight: axis("SH") };
}

export function eyeLevelShapeGuardrail(piece: { product_name: string; dimensions?: string | null }) {
  const metric = eyeLevelMetricDimensions(piece.dimensions);
  const size = metric ? `EXACT METRIC SIZE: width ${metric.w} × depth ${metric.d} × height ${metric.h} cm; true ground-plane W:D ratio ${metric.footprintRatio.toFixed(4)}:1${metric.seatHeight !== null ? `; recorded seat-cushion height ${metric.seatHeight} cm` : ""}` : `dimensions unconfirmed: ${piece.dimensions || "not recorded"}; do not invent missing measurements`;
  const callout = eyeLevelSilhouetteCallout(piece);
  return `${size}. SHAPE LOCK: preserve this item's photographed silhouette, footprint aspect ratio, top thickness, legs and base; perspective may foreshorten the footprint but must NEVER deform its geometry or stretch one axis independently. STRUCTURAL CALLOUT: ${callout}`;
}

export function eyeLevelSilhouetteCallout(piece: {
  product_name: string;
  brand_name?: string | null;
  category?: string | null;
  subcategory?: string | null;
  dimensions?: string | null;
  materials?: string | null;
  selected_finishes?: { axis: string; name: string }[];
}): string {
  const name = piece.product_name?.trim() || "Catalog piece";
  const metric = eyeLevelMetricDimensions(piece.dimensions);
  if (/\brift\s+cts\b/i.test(name)) {
    const isSquare = metric !== null && Math.abs(metric.footprintRatio - 1) <= 0.08;
    const planDesc = isSquare
      ? "1:1 rounded-square (squircle) footprint with FOUR softly bowed sides and FOUR broad rounded corners (equal width and depth in floor perspective), NEVER an elongated oval, NEVER a racetrack/capsule, and NEVER a plain circle"
      : "compact rounded-square (squircle) footprint with four softly bowed sides and broad rounded corners, NEVER an elongated oval";
    return `Rift CTS: thick rough-hewn carved grey travertine stone slab top with visible porous stone fissure edge, flat inset oak surface with paired square timber tenons, and recessed walnut/oak square block legs lifting the slab clearly off the floor—NOT a round wooden bowl and NEVER resting flat on the floor without legs; ${planDesc}.`;
  }
  if (/\bvence\b/i.test(name) && /\btable\b/i.test(`${name} ${piece.subcategory ?? ""} ${piece.category ?? ""}`)) {
    return `${name}: exact sculptural dining table shown in its attached studio photo—two interlocking organic rounded freeform brown/taupe veined travertine marble slabs joined by a curved puzzle-like central seam, resting on two thick grooved cylindrical sculptural travertine stone pedestal bases; NEVER a plain rectangular wooden dining table and NEVER four straight table legs.`;
  }
  if (/\b(?:mono|moco)\s+sts\b/i.test(name)) {
    return `${name}: exact sculptural side table shown in its attached studio photo—single monolithic sculpted stone pedestal column base flaring smoothly outward at the top into a thicker rounded-corner rectangular cantilevered stone slab cap, NOT intersecting flat cross-legs or a generic plank side table.`;
  }
  const finishes = (piece.selected_finishes ?? []).map(f => `${f.axis}: ${f.name}`).join(", ");
  const details = [piece.subcategory || piece.category || null, piece.dimensions || null, finishes || piece.materials || null].filter(Boolean).join(" · ");
  return `${name}: exact sculptural silhouette, proportions, legs/base, joinery, and material finish shown in its attached studio photo${details ? ` (${details})` : ""}—NOT a generic or simplified substitute.`;
}

export const EYE_LEVEL_SHELL_ARCHITECTURE_LOCK = `IMAGE 1 is the sole architectural authority. Preserve its exact footprint, floor material, built-ins, glazing rhythm, mullions and daylight direction strictly on the EXACT left/center/right sides relative to the CAMERA position looking along the VIEW DIRECTION arrow—never mirror or swap left and right. Preserve every continuous curved or straight window bay strictly on the side and in the exact curvature shown in the plan—never flatten or straighten a curved bay window into a straight glass wall; it is the ONLY window system in the room. Never split it into separate windows, move it to the opposite wall, or add a second window system on a solid wall. Built-in kitchen cabinetry/islands and any sightline-specified openings visible in IMAGE 1 stay strictly on the exact side shown in the plan; never render unrequested doorways, foyer gaps, hallways or corridors at the end of the room. DO NOT ADD ANY WINDOWS, DOORS, BALCONY DOORS, BALCONIES OR OTHER OPENINGS anywhere, including on reconstructed or unseen walls. Never invent freestanding interior columns, pillars, piers or structural posts. Restore walls and ceiling omitted solely by the cutaway convention as continuous solid surfaces with no new openings. Never infer extra openings or structural columns from symmetry, conventional apartment layouts, exterior views or ambiguous plan marks. Do not redesign the room, expand beyond the crop or invent an exterior skyline.`;

export const ZERO_NEW_WALLS_ARCHITECTURAL_IMMUTABILITY_RULE = `ZERO NEW WALLS / ARCHITECTURAL IMMUTABILITY: NEVER build, extend, or invent any new walls, drywall partitions, nib walls, or columns. Keep 100% of the existing architecture, window spans, and open floor plan of the base room shell completely unchanged.`;

export const STORAGE_EXISTING_SOLID_WALL_RULE = `STORAGE PLACEMENT (SIDEBOARDS, CONSOLES & BOOKSHELVES): Locate and place sideboards, consoles, and bookshelves flush against an ALREADY-EXISTING solid plaster wall shown in the base room shell (never in front of glass windows and never by generating a new wall behind the piece). If an open-backed bookshelf is positioned between two zones, render it free-standing without adding a wall behind it.`;

export function isStorageWallPiece(piece: Pick<EyeLevelPlacement, "product_name" | "category" | "subcategory" | "category_role">): boolean {
  const text = `${piece.category_role ?? ""} ${piece.category ?? ""} ${piece.subcategory ?? ""} ${piece.product_name}`.toLowerCase();
  return /\b(?:consoles?|sideboards?|credenzas?|buffets?|bookshel(?:f|ves)|bookcases?|shelving|etageres?|étagères?)\b/.test(text);
}

const PASSAGE_TERMS = "(?:door|doors|doorway|doorways|corridor|corridors|hallway|hallways|passage|passageway|archway|archways|entryway|foyer|vestibule|threshold|portal|opening|openings)";
const NEGATED_PASSAGE_PATTERN = new RegExp(`\\b(?:no|without|zero|never)\\s+(?:(?:any|visible|dark|invented|recessed|end|far|extra)\\s+)*${PASSAGE_TERMS}(?:\\s*(?:,|\\/|\\bor\\b|\\band\\b)\\s*(?:(?:any|visible|dark|invented|recessed|end|far|extra)\\s+)*${PASSAGE_TERMS})*\\b`, "gi");
const EXPLICIT_PASSAGE_PATTERN = new RegExp(`\\b${PASSAGE_TERMS}\\b`, "i");

export function sightlineRequestsPassage(cues?: EyeLevelSightlineCues | null): boolean {
  if (!cues) return false;
  const combined = `${cues.left} ${cues.ahead} ${cues.right}`.replace(NEGATED_PASSAGE_PATTERN, " ");
  return EXPLICIT_PASSAGE_PATTERN.test(combined);
}

const COLUMN_TERMS = "(?:column|columns|pillar|pillars|pier|piers|post|posts)";
const NEGATED_COLUMN_PATTERN = new RegExp(`\\b(?:no|without|zero|never)\\s+(?:(?:any|visible|round|square|structural|freestanding|interior|invented|extra)\\s+)*${COLUMN_TERMS}(?:\\s*(?:,|\\/|\\bor\\b|\\band\\b)\\s*(?:(?:any|visible|round|square|structural|freestanding|interior|invented|extra)\\s+)*${COLUMN_TERMS})*\\b`, "gi");
const EXPLICIT_COLUMN_PATTERN = new RegExp(`\\b${COLUMN_TERMS}\\b`, "i");

export function sightlineRequestsColumn(cues?: EyeLevelSightlineCues | null): boolean {
  if (!cues) return false;
  const combined = `${cues.left} ${cues.ahead} ${cues.right}`.replace(NEGATED_COLUMN_PATTERN, " ");
  return EXPLICIT_COLUMN_PATTERN.test(combined);
}

export function eyeLevelColumnInstruction(cues?: EyeLevelSightlineCues | null): string {
  if (sightlineRequestsColumn(cues)) {
    return `COLUMN LOCK: Render ONLY the column or pillar explicitly stated in the sightline inputs, strictly where drawn inside the cropped floor plan. Never invent additional freestanding columns, pillars, piers or posts.`;
  }
  return `NO INVENTED COLUMNS LOCK: The sightline inputs do NOT state any column, pillar or structural post. Render ZERO freestanding interior columns, round pillars, square piers or vertical posts anywhere in the room—especially along the glass window wall, near the left or right corners, and next to the far plaster end wall. Keep the glazing wall, floor and ceiling completely unobstructed from wall to wall. Never reinterpret round plan circles, terrace circles, wall stubs, exterior facade marks, plant pots or round plan symbols as an interior column.`;
}

const CURVE_TERMS = "(?:curved|curving|bowed|arced|arcing|sweeping\\s+curved|rounded\\s+glass|curved\\s+bay)";
const NEGATED_CURVE_PATTERN = new RegExp(`\\b(?:no|not|without|never)\\s+(?:(?:any|visible)\\s+)*${CURVE_TERMS}\\b`, "gi");
const EXPLICIT_CURVE_PATTERN = new RegExp(`\\b${CURVE_TERMS}\\b`, "i");
const GLAZING_TERMS = /\b(?:window|windows|glazing|glass|bay|terrace|facade|curtain\s+wall)\b/i;

export function sightlineRequestsCurvedGlazing(cues?: EyeLevelSightlineCues | null): boolean {
  if (!cues) return false;
  return [cues.left, cues.ahead, cues.right].some((side) => {
    const cleaned = side.replace(NEGATED_CURVE_PATTERN, " ");
    return EXPLICIT_CURVE_PATTERN.test(cleaned) && GLAZING_TERMS.test(cleaned);
  });
}

export function eyeLevelCurvedGlazingInstruction(cues?: EyeLevelSightlineCues | null): string {
  if (!sightlineRequestsCurvedGlazing(cues)) {
    return `GLAZING GEOMETRY LOCK: Preserve the exact straight or curved plan geometry of every window bay drawn in IMAGE 1. Never flatten a curved bay into a straight wall or invent a curve on a straight wall.`;
  }
  const curvedSides = [
    cues && EXPLICIT_CURVE_PATTERN.test(cues.left.replace(NEGATED_CURVE_PATTERN, " ")) && GLAZING_TERMS.test(cues.left) ? "LEFT OF CAMERA" : null,
    cues && EXPLICIT_CURVE_PATTERN.test(cues.ahead.replace(NEGATED_CURVE_PATTERN, " ")) && GLAZING_TERMS.test(cues.ahead) ? "STRAIGHT AHEAD" : null,
    cues && EXPLICIT_CURVE_PATTERN.test(cues.right.replace(NEGATED_CURVE_PATTERN, " ")) && GLAZING_TERMS.test(cues.right) ? "RIGHT OF CAMERA" : null,
  ].filter(Boolean);
  const sideLabel = curvedSides.length ? curvedSides.join(" and ") : "the requested window side";
  return `CURVED BAY WINDOW LOCK (${sideLabel}): The sightlines and cropped floor plan explicitly require a CURVED floor-to-ceiling bay window. Render the curved floor-to-ceiling glass curtain wall as a single, smooth, outward-curving (convex) architectural arc following the balcony edge—strictly forbid any inward S-curve, wavy glass bend, or projecting inner glass leaf. The INTERIOR glazing wall itself—its floor track, ceiling soffit track, and continuous glass panels—MUST visibly sweep along that single smooth continuous outward arc matching IMAGE 1. STRICTLY FORBIDDEN: straightening or flattening the interior glazing into a straight gallery window wall, replacing the smooth arc with a straight wall plus a small step/jog/kink, introducing any inward S-curve or wavy bend, adding a projecting inner glass leaf/door panel at the bend, or curving only the exterior balcony railing while leaving the interior glass straight.`;
}

export function eyeLevelEndWallInstruction(cues?: EyeLevelSightlineCues | null): string {
  if (sightlineRequestsPassage(cues)) {
    return `END-WALL OPENING LOCK: Render ONLY the doorway, corridor or passage explicitly stated in the sightline inputs, strictly where supported by the cropped floor plan. Keep every other portion of the end wall where the camera ray terminates as a solid, unbroken plaster end wall with no additional invented doorways, corridors, hallways or dark receding passages.`;
  }
  return `SOLID UNBROKEN END-WALL LOCK: The sightline inputs do NOT state any doorway, corridor, hallway or passage. Where the camera ray terminates on the floor plan, render a solid, unbroken plaster end wall spanning continuously from the left architectural edge to the right architectural edge (meeting any adjacent wall or fixed kitchen cabinetry flush with zero gap). NEVER invent a doorway, corridor, hallway, archway, recessed dark alcove or receding passage at the end of the room or beside the kitchen cabinetry—even if a foyer gap, corridor, or adjacent room appears near the crop border on the apartment plan. Seal and close the entire end of the room as one continuous, evenly lit solid plaster wall.`;
}

export function eyeLevelFlooringPhrase(material: EyeLevelFlooringMaterial = DEFAULT_EYE_LEVEL_FLOORING): string {
  switch (resolveFlooringMaterial(material)) {
    case "warm_oak_plank":
      return "wide-plank warm oak wood flooring (NOT marble/stone slabs and NOT herringbone parquet)";
    case "herringbone_parquet":
      return "classic warm wood herringbone parquet flooring (NOT marble/stone slabs and NOT straight wide planks)";
    case "cream_marble_travertine":
    default:
      return "large-format light cream polished marble/travertine stone floor tiles with subtle veining (NOT wooden parquet)";
  }
}

export function eyeLevelFlooringInstruction(
  material: EyeLevelFlooringMaterial = DEFAULT_EYE_LEVEL_FLOORING,
  hasMaterialReference = false,
): string {
  const resolved = resolveFlooringMaterial(material);
  const refScope = hasMaterialReference
    ? " Use the attached 3D axonometric material reference image strictly for interior finishes, lighting warmth, wall plaster tone, and fixed cabinetry materials ONLY—NEVER copy its overhead camera angle, full-apartment framing, adjacent rooms, or any movable furniture shown in it."
    : "";
  switch (resolved) {
    case "warm_oak_plank":
      return `FLOORING & INTERIOR FINISH LOCK: Render wide-plank warm oak wood flooring with natural straight plank joints (NOT marble/stone tiles and NOT herringbone parquet), paired with warm white cove-lit plaster walls and fluted Italian oak kitchen cabinetry${hasMaterialReference ? " matching the non-floor interior finishes of the 3D axonometric plan" : ""}.${refScope}`;
    case "herringbone_parquet":
      return `FLOORING & INTERIOR FINISH LOCK: Render classic warm wood herringbone parquet flooring (NOT marble/stone slabs and NOT straight wide planks), paired with warm white cove-lit plaster walls and fluted Italian oak kitchen cabinetry${hasMaterialReference ? " matching the non-floor interior finishes of the 3D axonometric plan" : ""}.${refScope}`;
    case "cream_marble_travertine":
    default:
      return `FLOORING & INTERIOR FINISH LOCK: ${hasMaterialReference ? "Match the exact interior finishes of the 3D axonometric plan—specifically large-format light cream polished marble/travertine stone floor tiles with subtle veining (NOT wooden parquet), warm white cove-lit plaster walls, and fluted Italian oak kitchen cabinetry." : "Render large-format light cream polished marble/travertine stone floor tiles with subtle veining (NOT wooden parquet, NOT oak planks, NOT herringbone), warm white cove-lit plaster walls, and fluted Italian oak kitchen cabinetry."} Every visible floor surface in the living and dining areas must be continuous large-format cream marble/travertine stone slabs—NEVER substitute wood planks or parquet flooring.${refScope}`;
  }
}

export function eyeLevelShellPrompt(
  camera: EyeLevelCamera,
  roomType?: RoomType,
  sightlineCues?: EyeLevelSightlineCues | null,
  options: { flooringMaterial?: EyeLevelFlooringMaterial; hasMaterialReference?: boolean } = {},
): string {
  if (!validEyeLevelCamera(camera)) throw new Error("Place the camera and sightline at different points inside the plan.");
  const cues = resolveSightlineCues(camera, sightlineCues);
  const allowOpenKitchen = /\b(kitchen|island|cabinetry)\b/i.test(`${cues.left} ${cues.ahead} ${cues.right}`);
  const flooring = resolveFlooringMaterial(options.flooringMaterial);
  const hasMaterialReference = options.hasMaterialReference === true;
  const endWallLock = eyeLevelEndWallInstruction(cues);
  const columnLock = eyeLevelColumnInstruction(cues);
  const curvedGlazingLock = eyeLevelCurvedGlazingInstruction(cues);
  const flooringLock = eyeLevelFlooringInstruction(flooring, hasMaterialReference);
  const flooringPhrase = eyeLevelFlooringPhrase(flooring);
  const extraReferenceNote = hasMaterialReference
    ? "The attached 3D AXONOMETRIC MATERIAL REFERENCE is strictly for interior finishes (flooring, warm white cove-lit plaster walls, fluted Italian oak kitchen cabinetry and daylight warmth), NEVER a camera reference, full-apartment framing cue, furniture source, or permission to add openings."
    : "IMAGE 2, when provided, is the original floor plan for verifying architecture, not a camera reference or permission to introduce additional openings.";
  return `Generate a photorealistic 1.5m eye-level unfurnished architectural interior strictly matching the attached cropped floor plan from the exact CAMERA position looking along the VIEW DIRECTION arrow—placing windows, solid walls, and the open kitchen strictly on the exact left/center/right sides shown in the plan.
${roomType ? roomArchitectureConstraint(roomType, allowOpenKitchen) : ""}
CAMERA: image coordinates are percentages, origin top-left; x increases right, y increases down.
The attached CAMERA DIRECTION GUIDE shows the same cropped floor plan overlaid with a bold "CAMERA" marker and a "VIEW DIRECTION" arrow: stand at the CAMERA marker and face straight along the VIEW DIRECTION arrow tip. Use it strictly to lock camera location and left/center/right orientation; never copy the markers, arrow or text labels into the generated photograph.
Stand at (${camera.position.x.toFixed(2)}%, ${camera.position.y.toFixed(2)}%) and look toward (${camera.target.x.toFixed(2)}%, ${camera.target.y.toFixed(2)}%). These are image-space room locations, NOT compass headings or metres.
MANDATORY LEFT / CENTER / RIGHT ARCHITECTURAL ORIENTATION (relative to standing at CAMERA facing along VIEW DIRECTION — NEVER mirror or swap left and right):
- LEFT OF CAMERA: ${cues.left || "Follow the exact architectural edge to the left of the VIEW DIRECTION arrow in the plan."}
- STRAIGHT AHEAD (CENTER): ${cues.ahead || "Follow the exact far wall and architectural zone straight ahead of the VIEW DIRECTION arrow in the plan."}
- RIGHT OF CAMERA: ${cues.right || "Follow the exact architectural edge to the right of the VIEW DIRECTION arrow in the plan."}
${endWallLock}
${columnLock}
${curvedGlazingLock}
${flooringLock}
Before rendering, READ every printed room name and dimension inside the crop. Preserve the recorded room length, width, footprint ratio, wall geometry, and the actual adjacency/distance between glazing, kitchen, dining zone and CAMERA. Do not substitute a generic long gallery or compress these into a narrower generic room. The architecture must be a spatial reconstruction of THIS crop, not a stylistically similar apartment.
Camera height exactly ${EYE_LEVEL_HEIGHT_M}m above the floor; natural ${EYE_LEVEL_LENS_MM}mm full-frame architectural lens, horizontal optical axis, straight verticals, crisp undistorted proportions. No ultra-wide 16mm framing, fisheye, barrel distortion, foreground enlargement or edge stretching. Frame only the room containing the camera, looking along the indicated sightline; never widen the lens to fit more furniture.
${EYE_LEVEL_SHELL_ARCHITECTURE_LOCK} ${extraReferenceNote}
STRICT BLUEPRINT FURNITURE ERASURE — 100% EMPTY SHELL: IMAGE 1 and the camera guide are annotated top-down floor plans. IGNORE AND ERASE EVERY printed 2D furniture icon, symbol, silhouette and furnishing annotation. Render NO dining tables, NO dining chairs, NO sofas, NO armchairs, NO coffee or side tables, NO beds, NO rugs, NO decor, NO plants and NO artwork. Never reinterpret a top-down furniture symbol as a fixed built-in or carry it into the perspective. Render strictly the empty architectural shell: continuous warm white cove-lit plaster walls, ceiling, the recorded curved glass windows, ${flooringPhrase}, and only fixed built-in kitchen islands/cabinetry explicitly drawn in the cropped plan (in fluted Italian oak)—with zero invented columns or pillars. Every other floor area must be completely bare, continuous and unobstructed, ready for later furniture pins. No movable furniture from any reference may enter the shell. Never invent a kitchen island, peninsula, cabinetry or partition that is not visible in the cropped floor plan. Preserve realistic material texture, reflections and natural daylight through the recorded windows.
Output one immersive edge-to-edge EYE-LEVEL interior photograph. No axonometric, overhead, dollhouse, inset plan, camera pin, arrow, text, watermark or drafting border.`;
}

export function eyeLevelReverseShellPrompt(camera: EyeLevelCamera, roomType?: RoomType, sightlineCues?: EyeLevelSightlineCues | null, options: { furnishedMaster?: boolean } = {}): string {
  if (!validEyeLevelCamera(camera)) throw new Error("Place the reversed camera and sightline inside the plan.");
  const cues = resolveSightlineCues(camera, sightlineCues);
  const allowOpenKitchen = /\b(kitchen|island|cabinetry)\b/i.test(`${cues.left} ${cues.ahead} ${cues.right}`);
  const furnishedNote = options.furnishedMaster
    ? " IMAGE 1 contains staged movable furniture: IGNORE and COMPLETELY REMOVE all consoles, tables, armchairs, sofas, rugs, lamps and decor from IMAGE 1, preserving ONLY its architectural shell and finishes."
    : "";
  return `Create the EXACT OPPOSITE 180° eye-level view of the SAME approved empty room. This is a camera rotation in place, NOT a new room design.
IMAGE ORDER: IMAGE 1 = the APPROVED MASTER ROOM and sole visual identity, material, floor, wall, ceiling, glazing, lighting and craftsmanship authority; IMAGE 2 = cropped top-down floor plan for hidden-side geometry only; IMAGE 3 = ORIGINAL camera guide matching IMAGE 1's viewing direction; IMAGE 4 = OPPOSITE camera guide with the arrow rotated exactly 180° around the SAME camera dot. Compare IMAGE 3 against IMAGE 4 before rendering: identical CAMERA dots and exactly opposite arrows are mandatory.
Stand at the IDENTICAL camera position used for IMAGE 1, at (${camera.position.x.toFixed(2)}%, ${camera.position.y.toFixed(2)}%) on the plan, and rotate the camera EXACTLY 180° in place to face (${camera.target.x.toFixed(2)}%, ${camera.target.y.toFixed(2)}%). Do not translate the camera, move to another corner, mirror IMAGE 1, flip its pixels, or return a side angle. Render the genuinely unseen architecture behind the original camera.
${roomType ? roomArchitectureConstraint(roomType, allowOpenKitchen) : ""}
REVERSED LEFT / CENTER / RIGHT:
- LEFT OF CAMERA: ${cues.left}
- STRAIGHT AHEAD: ${cues.ahead}
- RIGHT OF CAMERA: ${cues.right}
APPROVED MASTER LOCK: IMAGE 1 is the approved room and must not be redesigned.${furnishedNote} Reproduce IMAGE 1's exact room proportions, ceiling height and recessed downlights, warm plaster wall colour and baseboards, exact wood/stone floor colour, sheen and plank direction, curved glazing radius, mullion colour and transom rhythm, fixed kitchen design, daylight warmth and material quality in the reverse view. Surfaces visible in both views must remain recognizably identical. NEVER substitute a generic pale-oak apartment, different wood tone, different wall colour or stylistically similar room.
${eyeLevelEndWallInstruction(cues)}
${eyeLevelColumnInstruction(cues)}
${eyeLevelCurvedGlazingInstruction(cues)}
The floor plan (IMAGE 2) only resolves geometry hidden behind IMAGE 1's camera; it never overrides IMAGE 1's visible materials or design. Keep every reconstructed wall without a drawn opening solid. Add NO windows, doors, corridors, columns, furniture, rugs, plants, decor or artwork. Erase all printed plan furniture. The fixed kitchen, glazing and partitions must remain the SAME room elements in their SAME plan positions, now observed from the opposite direction.
Camera height exactly ${EYE_LEVEL_HEIGHT_M}m; natural ${EYE_LEVEL_LENS_MM}mm full-frame architectural lens, horizontal optical axis and straight verticals. Output ONE unfurnished eye-level interior photograph, with no plan inset, arrows, labels, collage, watermark or border.`;
}

export type EyeLevelPlacement = SurfaceProduct & { product_name: string; brand_name?: string; category?: string | null; subcategory?: string | null; quantity?: number; dimensions?: string | null; materials?: string | null; material_override?: string | null; room_section?: string | null; target?: EyeLevelTarget; selected_finishes?: { axis: string; name: string; image_url?: string | null }[] };

export type EyeLevelFunctionalRole = "dining_table" | "dining_chair" | "pendant" | "lounge_chair" | "sofa" | "coffee_table" | "side_table" | "floor_lamp" | "console" | "other";
export function eyeLevelFunctionalRole(piece: Pick<EyeLevelPlacement, "product_name" | "category" | "subcategory" | "category_role">): EyeLevelFunctionalRole {
  const role = (piece.category_role ?? "").toLowerCase();
  const text = `${role} ${piece.category ?? ""} ${piece.subcategory ?? ""} ${piece.product_name}`.toLowerCase();
  if (/\b(?:pendants?|chandeliers?|suspensions?|ceiling\s+lights?)\b/.test(text)) return "pendant";
  if (/\b(?:floor\s*lamps?|standing\s+lamps?)\b/.test(text)) return "floor_lamp";
  if (/\bdining[\s_-]*chairs?\b/.test(text) || (/\bdining\b/.test(text) && /\b(?:chairs?|side\s+chairs?|armchairs?)\b/.test(text))) return "dining_chair";
  if (isStorageWallPiece(piece)) return "console";
  if (/\b(?:coffee[\s_-]*tables?|cocktail\s+tables?|centre\s+tables?|center\s+tables?)\b/.test(text)) return "coffee_table";
  if (/\bdining[\s_-]*tables?\b/.test(text) || (/\bdining\b/.test(text) && /\btables?\b/.test(text))) return "dining_table";
  if (/\b(?:side|end|occasional)[\s_-]*tables?\b/.test(text)) return "side_table";
  if (/\b(?:sofas?|settees?|loveseats?|sectionals?)\b/.test(text)) return "sofa";
  if (/\b(?:armchairs?|lounge[\s_-]*chairs?|club\s+chairs?|occasional\s+chairs?)\b/.test(text)) return "lounge_chair";
  if (/\bchairs?\b/.test(text) && !/\b(?:armchairs?|lounge|club|occasional|accent|swivel)\b/.test(text)) return "dining_chair";
  return "other";
}

export const SIDE_TABLE_SEATING_PAIRING_RULE = `SIDE-TABLE PAIRING: Place every side table (including Moco/Mono STS) tucked within 20 cm directly beside the arm of an armchair/lounge_chair or sofa—never floating isolated in the open middle of the rug.`;

export function eyeLevelExactQuantityPrompt(placements: EyeLevelPlacement[]): string {
  if (!placements.length) return "";
  const counts = placements.map(piece => {
    const quantity = piece.quantity ?? 1;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw new Error(`Invalid exact quantity for ${piece.product_name}.`);
    return `- Render EXACTLY ${quantity} × ${piece.product_name}. Never invent additional copies, omit copies, or merge repeated instances.`;
  });
  const diningTable = placements.find(piece => eyeLevelFunctionalRole(piece) === "dining_table");
  const diningArrangement = placements.flatMap(piece => {
    if (eyeLevelFunctionalRole(piece) !== "dining_chair" || piece.quantity !== 6 || !diningTable) return [];
    return [`- For the 6 ${piece.product_name}, place 2 along each long side and 1 at each end/head of the ${diningTable.product_name}.`];
  });
  return `EXACT ITEM COUNTS — NON-NEGOTIABLE:\n${counts.join("\n")}\n${diningArrangement.join("\n")}`;
}

/** A named inventory, exact quantities and explicit grouping rules prevent dining chairs drifting into the lounge. */
export function eyeLevelZoneGroupingPrompt(placements: EyeLevelPlacement[]): string {
  const inventory = placements.map((piece, index) => `${index + 1}. ${piece.product_name} = ${eyeLevelFunctionalRole(piece)}`).join("\n");
  return `COHESIVE FUNCTIONAL ZONES — MANDATORY GROUPING:
Classify every active item as follows before placing it:
${inventory}
${eyeLevelExactQuantityPrompt(placements)}
DINING ZONE: Place every dining_table in the dining area. Arrange ALL dining_chair pieces neatly tucked around or beside that same dining table, with seat orientations facing the table and realistic clearances—NEVER strand a dining chair by itself in the foreground lounge or beside the coffee table. Suspend every pendant/chandelier centred directly above the dining table, sharing the table's centre axis. If a pin would isolate a dining chair away from its selected table, correct only that chair's position within the dining zone so the group reads as one usable dining set.
LOUNGE ZONE: Group all armchair/lounge_chair and sofa pieces around the coffee_table in the foreground living zone, oriented toward the table and one another as a conversation group. ${SIDE_TABLE_SEATING_PAIRING_RULE} Place every floor_lamp immediately beside a lounge chair, never in the dining set or blocking glazing/circulation. Keep every console/sideboard flush against the LEFT SOLID WALL (or another ALREADY-EXISTING solid plaster wall shown in the base room shell), rear face parallel to that wall; never against curved glazing and never floating in the room. ${STORAGE_EXISTING_SOLID_WALL_RULE}
Functional grouping works with the saved pins and architecture: preserve every valid zone assignment, never move a piece through a wall or fixed built-in, and make only the minimum dining-chair correction needed to eliminate an isolated, unusable placement.`;
}

export function eyeLevelStagingPrompt(placements: EyeLevelPlacement[], options: { requireTargets?: boolean; hasLayout?: boolean; refinement?: string; roomType?: RoomType; maxPieces?: number } = {}): string {
  const maxPieces = options.maxPieces ?? 10;
  if (!placements.length || placements.length > maxPieces) throw new Error(`Select between 1 and ${maxPieces} products.`);
  if (options.requireTargets) requireEyeLevelTargets(placements);
  const surfaces = placements.map((p, i) => isEyeLevelSurface(p) ? surfaceStagingInstruction(p, i + 2) : "").filter(Boolean);
  return `Stage the client's EXACT collectible furniture inside the EMPTY EYE-LEVEL SHELL.
${options.roomType ? roomArchitectureConstraint(options.roomType) : ""}
IMAGE ORDER: IMAGE 1 = empty eye-level shell (PRIMARY image and absolute camera/architecture authority). IMAGE 2 through IMAGE ${placements.length + 1} = original studio product photos, one per numbered product below, in exactly that order. Subsequent explicitly labelled images = selected finish swatches and additional angles of those same pieces.${options.hasLayout === false ? " NO blueprint is provided or required." : " A labelled top-down layout may follow ALL furniture references for secondary furniture zones only; never copy its camera or furniture designs."}
${placements.map((p, i) => `${i + 1}. ${p.product_name} by ${p.brand_name || "recorded maker"}; ${eyeLevelShapeGuardrail(p)}; ${validEyeLevelTarget(p.target) ? `PIN ${i + 1}: floor-contact/footprint centre at (${p.target.x.toFixed(2)}%, ${p.target.y.toFixed(2)}%) of IMAGE 1; placement instruction: ${p.target.instruction.trim() || "No additional note; keep the assigned pin and follow INTERIOR SAFETY below."}` : `zone: ${p.room_section || "safe matching furniture zone"}`}${isStorageWallPiece(p) ? "; STORAGE WALL-SNAP: place flush against an ALREADY-EXISTING solid plaster wall shown in IMAGE 1 (never in front of glass windows and never invent a new wall/partition behind it; if open-backed between two zones, render free-standing with no added wall)" : ""}; recorded materials: ${p.materials || "as photographed"}; selected finishes: ${(p.selected_finishes || []).map(f => `${f.axis}: ${f.name}`).join("; ") || "as photographed"}${p.material_override ? `; explicit finish override: ${p.material_override}` : ""}`).join("\n")}
${eyeLevelZoneGroupingPrompt(placements)}
IMMUTABLE ARCHITECTURAL BASE: IMAGE 1 is a supplied interior photograph/render, not a blueprint to reinterpret. ${ZERO_NEW_WALLS_ARCHITECTURAL_IMMUTABILITY_RULE} Keep its actual camera, lens, crop, every wall/window/door edge, glazing mullion, floor line, ceiling, material, built-in, daylight direction and shadow exactly unchanged. New generated shells use natural ${EYE_LEVEL_LENS_MM}mm eye-level architectural framing; on an uploaded/captured shell preserve its existing camera instead of reprojecting the room. Never introduce ultra-wide 16mm foreground distortion, fisheye or oval stretching when inserting furniture. Only new furniture, its contact shadows/reflections and its physically necessary occlusion may alter the base. Never add, remove, enlarge or move a kitchen island, peninsula, counter, cabinet, partition or opening. No invented islands, fake walls or relocated glass doors. NEVER use an overhead reference camera.
STRICT VISUAL REPLICA: PRODUCT n MUST replicate IMAGE n+1, its actual studio photograph. Reproduce the EXACT sculptural silhouette, proportions, leg count/shape/spacing, joinery, arms, backrest, cushions, edge profiles, top/base construction and materials visible in that product's own photos. Names and descriptions identify references; NEVER generate furniture from text names alone. Generic chairs, generic consoles, category approximations, simplified geometry, redesigned furniture, borrowing another selected product's silhouette, and substituting a more familiar design are strictly forbidden. Only viewpoint and physically correct perspective may differ, never the product design. Change only the specified finish axes, using their swatches; unspecified axes stay as photographed. Keep independent seat/backrest/frame/top materials distinct. Respect recorded dimensions and plausible scale, floor contact, natural perspective, contact shadows and reflections.
TRUE RELATIVE SCALE AND LOW PROFILE: use one coherent centimetre scale and the shell's floor perspective for ALL pieces. Compare true W × D × H between the coffee table and surrounding chairs, allowing only correct distance-based perspective scaling. A coffee table recorded at 35 cm must remain strictly below surrounding armchair seat cushions (typically about 42–45 cm, a contextual guide only; recorded seat heights override this range). Never confuse an armchair's total back height with its seat height. Keep the table low, its top/base thickness true to the reference and its footprint proportional to the chairs; never enlarge the table to fill foreground space, raise it to dining height, stretch it into an elongated oval or shrink chairs to accommodate it. Rounded-square (squircle) and compact tables must show their true equal/compact front-to-back depth in floor perspective with distinct softly rounded corners rather than flattening into a long narrow oval. Preserve each distinct selected design in exactly its stated quantity, never substitute another selected chair, omit a requested copy or add an unrequested duplicate.
SURFACE PLACEMENTS override furniture floor-contact rules for the named rug/artwork ONLY:
${surfaces.join("\n") || "No selected 2D surfaces."}
SPATIAL PIN AUTHORITY: coordinates are percentages of IMAGE 1, origin top-left, x rightward, y downward; they are not blueprint coordinates or metres. Artwork pins identify vertical wall centres, not floor footprints. Rugs use the centre coffee-table floor area with natural furniture occlusion. For other furniture, anchor the ground-contact/footprint centre at its assigned pin and obey its spatial instruction. Do not relocate a piece to make the composition prettier. Scale W × D × H in the recorded units (cm unless explicitly labelled otherwise) using perspective and architectural scale cues; never resize to fill the image. Missing dimensions remain unconfirmed, never fabricated.
INTERIOR SAFETY: ${STORAGE_EXISTING_SOLID_WALL_RULE} Glass is never a solid wall. Never place consoles or sideboards in the middle of the living floor, attached to a kitchen island or floating at an opening. Tables belong on open living floor; armchairs face their assigned table/orientation. Keep doors, glazing, circulation, kitchen work zones and furniture footprints clear. Never overlap furniture with counters, islands, glass doors or another piece. If a pin/instruction is impossible, report the conflict without inventing architecture or silently moving the piece.
${options.refinement ? `Requested furniture-only refinement (architecture and pins still win): ${options.refinement}` : ""}
Pieces outside this camera's field of view remain outside it. Do not widen the room or collect other rooms' furniture in this shot. Do not add unselected furniture, accessories or rugs. Copy ONLY the selected studio product designs, NEVER furniture seen in a layout or style reference. Output ONE photorealistic interior photograph, no plan inset, pins, annotations, labels or watermark.`;
}