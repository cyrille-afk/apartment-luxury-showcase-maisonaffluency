import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { ViewingRoomSlot } from "./viewingRoom";
import {
  mergeDetectedRoomHotspots,
  normalizeDetectedRoomHotspots,
  type DetectedRoomHotspot,
  type RoomHotspotDetectionPiece,
  type RoomHotspotTarget,
} from "../../supabase/functions/_shared/roomHotspots";

export function hotspotDetectionPieces(slots: ViewingRoomSlot[], targets?: Record<string, unknown> | null): RoomHotspotDetectionPiece[] {
  return slots.map(slot => {
    const candidate = targets?.[slot.id] as { x?: unknown; y?: unknown; instruction?: unknown } | undefined;
    const target = typeof candidate?.x === "number" && typeof candidate.y === "number"
      ? { x: candidate.x, y: candidate.y, instruction: typeof candidate.instruction === "string" ? candidate.instruction : "" }
      : null;
    return {
      slot_id: slot.id,
      product_name: slot.product_name,
      brand_name: slot.brand_name,
      category: slot.category,
      subcategory: slot.subcategory,
      target,
    };
  });
}

export function returnedHotspots(
  value: unknown,
  pieces: RoomHotspotDetectionPiece[],
): DetectedRoomHotspot[] {
  return normalizeDetectedRoomHotspots(value, pieces);
}

export function mergedHotspots(
  previous: Record<string, RoomHotspotTarget> | null | undefined,
  value: unknown,
  pieces: RoomHotspotDetectionPiece[],
): Record<string, RoomHotspotTarget> {
  return mergeDetectedRoomHotspots(previous, returnedHotspots(value, pieces));
}

/** Admin-only callers use their authenticated client; the render function re-verifies their role. */
export async function detectPublishedRenderHotspots(
  client: SupabaseClient<Database>,
  renderUrl: string,
  slots: ViewingRoomSlot[],
  targets?: Record<string, unknown> | null,
): Promise<Record<string, RoomHotspotTarget>> {
  const pieces = hotspotDetectionPieces(slots, targets);
  if (!pieces.length) throw new Error("This package has no active pieces to locate in the render.");
  const result = await client.functions.invoke("axonometric-generate", {
    body: { mode: "hotspot_detection", imageUrl: renderUrl, placements: pieces },
  });
  const detected = result.data && typeof result.data === "object" && "hotspots" in result.data
    ? returnedHotspots(result.data.hotspots, pieces)
    : [];
  if (result.error || detected.length !== pieces.length) {
    throw new Error("We couldn’t locate every active furniture piece in this render. Nothing was published; please retry with a clearer image.");
  }
  return mergeDetectedRoomHotspots({}, detected);
}
