import { validRoomZone, type RoomZone } from "./roomZone.ts";
import { STORAGE_EXISTING_SOLID_WALL_RULE, ZERO_NEW_WALLS_ARCHITECTURAL_IMMUTABILITY_RULE } from "./eyeLevelPrompt.ts";

export const ROOM_CORNER_VIEWS = [
  { label: "Front-Left", azimuth: 45, elevation: 8 },
  { label: "Front-Right", azimuth: 135, elevation: 8 },
  { label: "Back-Right", azimuth: 225, elevation: 8 },
  { label: "Back-Left", azimuth: 315, elevation: 8 },
] as const;

export function moveRoomRig(zone: RoomZone, x: number, y: number): RoomZone {
  return { ...zone, x: Math.max(0, Math.min(100-zone.width, x-zone.width/2)), y: Math.max(0, Math.min(100-zone.height, y-zone.height/2)) };
}

export const ROOM_MASTER_VIEWS = [
  { label: "01 · Master Perspective", azimuth: 0, elevation: 8 },
  { label: "02 · Terrace Side Angle", azimuth: -25, elevation: 8 },
  { label: "03 · Living Wall Angle", azimuth: 25, elevation: 8 },
] as const;

export const SIDE_ROOM_ANGLES = [ROOM_MASTER_VIEWS[1], ROOM_MASTER_VIEWS[2]] as const;
export type SideRoomAngle = (typeof SIDE_ROOM_ANGLES)[number];

export function findSideAngle(label: unknown): SideRoomAngle {
  const found = SIDE_ROOM_ANGLES.find((v) => v.label === label);
  if (!found) throw new Error("Choose either 02 · Terrace Side Angle or 03 · Living Wall Angle.");
  return found;
}

export function requireRoomTurntable(zone: unknown, views: unknown, master?: unknown, verified?: unknown): asserts zone is RoomZone {
  if (!validRoomZone(zone) || zone.width > 95 || zone.height > 95) throw new Error("Select a tight crop of one room before generating.");
  if (typeof master !== "string" || !master || verified !== true) throw new Error("Verify the Eye-Level Furniture Proposal master render before generating room angles.");
  if (!Array.isArray(views) || views.length !== 3 || views.some((v, i) => !v || v.label !== ROOM_MASTER_VIEWS[i]?.label || v.azimuth !== ROOM_MASTER_VIEWS[i]?.azimuth || !Number.isFinite(v.elevation) || v.elevation < 0 || v.elevation > 15)) throw new Error("Use the master perspective and only -25° / +25° architectural shifts.");
}

export function roomFurnitureCounts(pieces: { product_name: string }[]) {
  const counts = new Map<string, number>();
  for (const piece of pieces) counts.set(piece.product_name, (counts.get(piece.product_name) ?? 0) + 1);
  return [...counts].map(([name,count]) => ({ name,count }));
}

export function singleAnglePrompt(
  zone: RoomZone,
  angle: SideRoomAngle,
  master: string,
  verified: boolean,
  pieces: { product_name: string }[],
  correctionClause?: string,
): string {
  requireRoomTurntable(zone, [...ROOM_MASTER_VIEWS], master, verified);
  if (!pieces.length) throw new Error("Attach every placed catalogue piece from the master render.");
  const shift = angle.azimuth < 0
    ? `${angle.azimuth}° Terrace Side perspective: physically reposition the camera ~2 meters to the RIGHT closer to the curved terrace glass, turned ~25° LEFT to look diagonally across the coffee table and both armchairs toward the solid plaster left wall and console. The right glazing moves closer to the right foreground edge, the solid left wall and console angle clearly across the left/center background, and floorboard/ceiling perspective visibly shifts — do NOT return a copy of IMAGE 1's straight-on viewpoint`
    : `+${angle.azimuth}° Living Wall perspective: physically reposition the camera ~2 meters to the LEFT closer to the solid plaster wall, turned ~25° RIGHT to look diagonally past the console and across the seating group toward the curved glass terrace bay. The solid left wall and console sit foreshortened closer to the left foreground edge, the curved terrace glazing opens wider across the right/center, and floorboard/ceiling perspective visibly shifts — do NOT return a copy of IMAGE 1's straight-on viewpoint`;
  return `IMAGE 1 is the VERIFIED EYE-LEVEL FURNITURE PROPOSAL MASTER for ${zone.room_name}. It is the sole architectural, furniture-placement and finish authority. Never reconstruct the apartment from a floor plan.
Generate ONE single full-frame photorealistic interior view: ${angle.label} (${shift}). Output ONE single photograph only — NOT a split screen, NOT a two-panel contact sheet, NOT a collage, no borders or text.
Camera height 1.5m, architectural 30mm lens, straight verticals. Reposition ONLY the camera by a clear ${angle.azimuth > 0 ? `+${angle.azimuth}°` : `${angle.azimuth}°`} from IMAGE 1 (clearly distinct parallax from IMAGE 1, never a copy of IMAGE 1, and never a reverse 180° view, rear camera, bedroom or unrelated room). Keep every piece of furniture frozen in its exact floor position and orientation.
STRICT ARCHITECTURE LOCK: ${ZERO_NEW_WALLS_ARCHITECTURAL_IMMUTABILITY_RULE} ${STORAGE_EXISTING_SOLID_WALL_RULE} Preserve the solid plaster wall on the LEFT and the single continuous curved glass bay on the FRONT/RIGHT. Glazing NEVER wraps 360° or appears behind the console. Preserve walls, flooring, terrace door and openings exactly as IMAGE 1. No added windows, doors, balcony openings, partitions or islands; unknown walls remain solid plaster.
STRICT INSTANCE INVENTORY (${pieces.length} pieces total): ${roomFurnitureCounts(pieces).map(p => `${p.count} × ${p.name}`).join("; ")}.
Count every instance strictly. For the client's five-piece scene: strictly 2 OUM/GUM armchairs, 1 Rift CTS coffee table, 1 Moco/Mono STS side table and 1 Yoma CLW Console. OUM/GUM and Moco/Mono are aliases, NOT extra pieces. NEVER add a 3rd armchair. Do not clone, omit, substitute or redesign any piece.
The Yoma CLW Console MUST stay FLUSH AGAINST THE SOLID PLASTER LEFT WALL at its IMAGE 1 position — never floating mid-room, never detached from the wall, never in front of windows. Retain the coffee table, side table and two armchairs at their exact master floor positions, with natural occlusion. Preserve Rift CTS's 108 × 108 cm rounded-square stone slab and wood legs.
${correctionClause ? `\n${correctionClause}` : ""}`.trim();
}

export function roomTurntablePrompt(zone: RoomZone, views: { label: string; azimuth: number; elevation: number }[], master: string, verified: boolean, pieces: { product_name: string }[]): string {
  requireRoomTurntable(zone, views, master, verified);
  if (!pieces.length) throw new Error("Attach every placed catalogue piece from the master render.");
  return `IMAGE 1 is the VERIFIED EYE-LEVEL FURNITURE PROPOSAL MASTER for ${zone.room_name}. It is the sole architectural, furniture-placement and finish authority. Never reconstruct the apartment from a floor plan.
The gallery has THREE views: 01 · Master Perspective is the original IMAGE 1, preserved unchanged by the application. Generate ONLY 02 · Terrace Side Angle (-25° shift) and 03 · Living Wall Angle (+25° shift) as nearby architectural perspectives of THIS EXACT SAME scene. No reverse views, rear cameras, 360° orbit, bedrooms or unrelated rooms.
Camera height 1.5m, architectural 30mm lens, straight verticals. Move only the camera a small -25° or +25° relative to the master. Do not rotate or relocate furniture.
STRICT ARCHITECTURE LOCK: ${ZERO_NEW_WALLS_ARCHITECTURAL_IMMUTABILITY_RULE} ${STORAGE_EXISTING_SOLID_WALL_RULE} Preserve the solid plaster wall on the LEFT and the single continuous curved glass bay on the FRONT/RIGHT. Glazing NEVER wraps 360° or continues behind the console. Preserve walls, flooring, terrace door and openings exactly as IMAGE 1. No additional windows, doors, balcony openings, partitions or islands; unknown walls remain solid plaster.
STRICT INSTANCE INVENTORY (${pieces.length} pieces total): ${roomFurnitureCounts(pieces).map(p => `${p.count} × ${p.name}`).join("; ")}.
This inventory is exact across BOTH generated panels, not per-reference suggestions. For the client's five-piece scene: exactly 2 OUM/GUM armchairs, 1 Rift CTS coffee table, 1 Moco/Mono STS side table and 1 Yoma CLW Console. OUM/GUM and Moco/Mono are name aliases, NOT additional pieces; follow the supplied studio photos and inventory. Never add a third armchair. Do not omit, clone, substitute or redesign any piece.
The Yoma CLW Console stays FLUSH AGAINST THE SOLID LEFT WALL at its master position; never float it mid-room or put glazing behind it. Retain the coffee table, side table and two chairs at their exact master floor positions, with natural occlusion. Original studio photos confirm identity only, never permission to restage or change locked finishes. Preserve Rift CTS's 108 × 108 cm rounded-square stone slab and wood legs.
Output ONE 16:9 two-panel contact sheet: equal LEFT and RIGHT halves, no gutters, borders, text or extra panels. LEFT = Terrace Side Angle (-25°); RIGHT = Living Wall Angle (+25°). Do NOT regenerate the master perspective.`;
}
