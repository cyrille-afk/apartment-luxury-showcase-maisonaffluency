import { expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { ViewingRoomSlot } from "./viewingRoom";
import { detectPublishedRenderHotspots } from "./residenceRenderHotspots";
import {
  mergeDetectedRoomHotspots,
  normalizeDetectedRoomHotspots,
  parseDetectedRoomHotspots,
  roomHotspotDetectionPrompt,
  type RoomHotspotDetectionPiece,
} from "../../supabase/functions/_shared/roomHotspots";

const pieces: RoomHotspotDetectionPiece[] = [
  { slot_id: "slot-yoma", product_name: "Yoma CLW Console", brand_name: "KERSTENS", category: "Storage", subcategory: "Consoles", target: { x: 12, y: 67 } },
  { slot_id: "slot-rift", product_name: "Rift CTS", brand_name: "KERSTENS", category: "Tables", subcategory: "Coffee Tables" },
];

it("asks vision for visible bounding-box centers, never floor, shadow, wall, or copied approximate pins", () => {
  const prompt = roomHotspotDetectionPrompt(pieces);
  expect(prompt).toContain("Yoma CLW Console");
  expect(prompt).toContain("visible bounding-box center");
  expect(prompt).toContain("never on empty floor");
  expect(prompt).toContain("Previous approximate pin (12.0%, 67.0%) is ONLY an instance-disambiguation hint, never the answer");
  expect(prompt).toContain("never invent coordinates");
});

it("accepts only known, in-frame, unique piece coordinates", () => {
  const parsed = parseDetectedRoomHotspots(JSON.stringify({ pieces: [
    { id: "slot-yoma", x: 23.456, y: 54.321 },
    { id: "slot-yoma", x: 80, y: 80 },
    { id: "slot-rift", x: 0, y: 70 },
    { id: "invented-piece", x: 40, y: 40 },
  ] }), pieces);
  expect(parsed).toEqual([{ id: "slot-yoma", x: 23.46, y: 54.32 }]);
});

it("updates detected centers while retaining prior pins for undetected pieces and their instructions", () => {
  const merged = mergeDetectedRoomHotspots({
    "slot-yoma": { x: 12, y: 67, instruction: "Existing solid wall" },
    "slot-rift": { x: 45, y: 70, instruction: "Lounge center" },
  }, [{ id: "slot-yoma", x: 18.5, y: 59.25 }]);
  expect(merged).toEqual({
    "slot-yoma": { x: 18.5, y: 59.25, instruction: "Existing solid wall" },
    "slot-rift": { x: 45, y: 70, instruction: "Lounge center" },
  });
});

const slot = (id: string, name: string): ViewingRoomSlot => ({
  id, product_name: name, brand_name: "KERSTENS", category: "Tables", subcategory: "Consoles", image_url: null,
  dimensions: null, width_mm: null, depth_mm: null, height_mm: null, glb_url: null, lead_time: null, materials: {},
  retail_price: 1000, retail_price_from: false, size_options: [], finish_options: [], alternatives: [], is_swappable: true,
  allow_finish_customization: true,
});

it("publishes exact detected centers for every active package slot", async () => {
  const invoke = vi.fn().mockResolvedValue({ data: { hotspots: [{ id: "slot-yoma", x: 18.5, y: 59.25 }] }, error: null });
  const client = { functions: { invoke } } as unknown as SupabaseClient<Database>;
  const result = await detectPublishedRenderHotspots(client, "https://example.com/render.jpg", [slot("slot-yoma", "Yoma CLW Console")]);
  expect(invoke).toHaveBeenCalledWith("axonometric-generate", {
    body: { mode: "hotspot_detection", imageUrl: "https://example.com/render.jpg", placements: [expect.objectContaining({ slot_id: "slot-yoma", product_name: "Yoma CLW Console" })] },
  });
  expect(result).toEqual({ "slot-yoma": { x: 18.5, y: 59.25, instruction: "" } });
});

it("blocks publication when any active piece is missing instead of inventing a coordinate", async () => {
  const invoke = vi.fn().mockResolvedValue({ data: { hotspots: [{ id: "slot-yoma", x: 18.5, y: 59.25 }] }, error: null });
  const client = { functions: { invoke } } as unknown as SupabaseClient<Database>;
  await expect(detectPublishedRenderHotspots(client, "https://example.com/render.jpg", [slot("slot-yoma", "Yoma CLW Console"), slot("slot-rift", "Rift CTS")])).rejects.toThrow("Nothing was published");
  expect(normalizeDetectedRoomHotspots([{ id: "slot-rift", x: 50, y: 50 }], pieces)).toHaveLength(1);
});
