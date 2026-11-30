import { z } from "zod";
import { ROOM_TYPES } from "./roomZone";
import type { VisualizationChoice } from "./residenceVisualization";
import { cameraSchematicSchema } from "./residenceCameraSchematic";
import { validEyeLevelTarget, type EyeLevelTarget } from "../../supabase/functions/_shared/eyeLevelPlacement";

export const roomTypeSchema = z.enum(Object.keys(ROOM_TYPES) as [keyof typeof ROOM_TYPES, ...(keyof typeof ROOM_TYPES)[]]);
const placementTargetSchema = z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100), instruction: z.string().max(300) });
export const residenceRoomSchema = z.object({ id: z.string().uuid(), room_name: z.string(), room_type: roomTypeSchema, shell_url: z.string().url(), camera_schematic_url: z.string().url().nullable().optional(), camera_schematic_data: cameraSchematicSchema.nullable().catch(null).optional(), floorplan_url: z.string().url().nullable().optional(), rendered_floorplan_url: z.string().url().nullable().optional(), render_url: z.string().url().nullable(), slot_ids: z.array(z.string().uuid()), selection_signature: z.string(), placement_targets: z.record(z.string(), placementTargetSchema).nullable().catch(null).optional(), hotspots: z.record(z.string(), placementTargetSchema).nullable().catch(null).optional(), gallery_views: z.array(z.object({ label: z.string(),url: z.string().url() })).optional() });
export type ResidenceRoom = z.infer<typeof residenceRoomSchema>;
export function residenceKeyplanUrl(layout: { rendered_floorplan_url: string | null; floorplan_url: string | null }) {
  return layout.rendered_floorplan_url || layout.floorplan_url || null;
}
export function roomChoices(choices: VisualizationChoice[], slotIds: string[]) {
  const ids = new Set(slotIds);
  return choices.filter(choice => ids.has(choice.slot_id));
}
export function roomSelectionKey(choices: VisualizationChoice[], slotIds: string[]) {
  return JSON.stringify(roomChoices(choices,slotIds).sort((a,b) => a.slot_id.localeCompare(b.slot_id)).map(c => ({ slot_id: c.slot_id, product_id: c.product_id, ...((c.quantity ?? 1) > 1 ? { quantity: c.quantity } : {}), finish_key: c.finish_key ?? null, size_key: c.size_key ?? null, colourway_id: c.colourway_id ?? null, axis_colours: Object.fromEntries(Object.entries(c.axis_colours ?? {}).sort(([a],[b]) => a.localeCompare(b))) })));
}

export type SavedRoomPinData = {
  slot_ids: string[];
  slot_products: Record<string, string | null>;
  placement_targets: Record<string, EyeLevelTarget>;
};

export function applySavedRoomPins<T extends { id: string; product_id?: string; target?: EyeLevelTarget }>(pieces: T[], saved: SavedRoomPinData): (T & { target?: EyeLevelTarget })[] {
  const usedSlots = new Set<string>();
  return pieces.map(piece => {
    const pid = piece.product_id ?? piece.id;
    const slotId = saved.slot_ids.find(id => !usedSlots.has(id) && (id === piece.id || (!!pid && saved.slot_products[id] === pid)));
    if (!slotId) return piece;
    usedSlots.add(slotId);
    const target = saved.placement_targets[slotId];
    return validEyeLevelTarget(target) ? { ...piece, target } : piece;
  });
}