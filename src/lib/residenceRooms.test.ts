import { beforeEach,expect,it,vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(),from: vi.fn(),detect: vi.fn() }));
vi.mock("@tanstack/react-start",() => ({ createServerFn: () => { const b = { middleware: () => b,inputValidator: () => b,handler: (fn: unknown) => fn };return b; } }));
vi.mock("@/integrations/supabase/auth-middleware",() => ({ requireSupabaseAuth: {} }));
vi.mock("./residenceRenderHotspots",() => ({ detectPublishedRenderHotspots: mocks.detect }));
import { getSavedResidenceRoom,saveResidenceRoom,publishStagedRenderToPackage,listResidenceRoomPackages,listMatchingResidenceRooms } from "./residenceRooms.functions";
import { applySavedRoomPins, residenceKeyplanUrl } from "./residenceRooms";
import { buildSurgicalRoomDiffHeader, diffRoomSelections, snapshotRoomChoices } from "./residenceRoomDiff";
type Handler = (args: { data: unknown;context: { supabase: typeof mocks;userId: string } }) => Promise<unknown>;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.detect.mockImplementation(async (_client: unknown, _url: string, slots: Array<{ id: string }>) => Object.fromEntries(slots.map(slot => [slot.id, { x: 51.25, y: 62.75, instruction: "" }])));
});
it("uses the existing residence floor plan when the 3D plan is unassigned", () => {
  expect(residenceKeyplanUrl({ rendered_floorplan_url: null, floorplan_url: "/residence-04.png" })).toBe("/residence-04.png");
  expect(residenceKeyplanUrl({ rendered_floorplan_url: "https://example.com/3d.png", floorplan_url: "/residence-04.png" })).toBe("https://example.com/3d.png");
});
it("only admins can save package-specific room renders",async () => { mocks.rpc.mockResolvedValue({ data: false,error: null });await expect((saveResidenceRoom as unknown as Handler)({ data: {},context: { supabase: mocks,userId: "buyer" } })).rejects.toThrow("Admin access required");expect(mocks.from).not.toHaveBeenCalled(); });
it("only admins can list residence packages for saving views",async () => { mocks.rpc.mockResolvedValue({ data: false,error: null });await expect((listResidenceRoomPackages as unknown as Handler)({ data: {},context: { supabase: mocks,userId: "buyer" } })).rejects.toThrow("Admin access required");expect(mocks.from).not.toHaveBeenCalled(); });
function galleryContext(savedRoom = false) {
  const slot = { id: "11111111-1111-4111-8111-111111111111",product_name: "Rift CTS",brand_name: "Kerstens",category: "Tables",subcategory: null,image_url: null,dimensions: null,width_mm: null,depth_mm: null,height_mm: null,glb_url: null,lead_time: null,materials: {},retail_price: 1000,alternatives: [] };
  mocks.rpc.mockImplementation(async (name: string) => ({ data: name === "has_role" ? true : { items: [slot] },error: null }));
  const upsert = vi.fn();
  const update = vi.fn();
  const room = { id: "saved",residence_layout_id: "layout",room_type: "living_room",shell_url: "https://example.com/original-shell.png",placement_targets: { [slot.id]: { x: 22,y: 33,instruction: "original pin" } },slot_ids: [slot.id],selection_signature: JSON.stringify([{ slot_id: slot.id,product_id: slot.id,finish_key: null,size_key: null,colourway_id: null,axis_colours: {} }]) };
  mocks.from.mockImplementation((table: string) => {
    const result = { data: table === "furniture_packages" ? { moodboard_id: "board" } : table === "residence_layouts" ? { developer_project_id: "dev" } : table === "developer_projects" ? { access_token: "private" } : table === "client_board_items" ? [{ id: slot.id,product_id: "product" }] : savedRoom ? room : null,error: null };
    const mutation = { select: () => mutation,eq: () => mutation,single: async () => ({ data: { id: "saved" },error: null }) };
    const chain = { select: () => chain,eq: () => chain,single: async () => result,maybeSingle: async () => result,then: (fn: (value: typeof result) => unknown) => Promise.resolve(result).then(fn),update: (row: unknown) => { update(row);return mutation; },upsert: (row: unknown) => { upsert(row);return mutation; } };
    return chain;
  });
  const galleryViews = ["Front-Left","Front-Right","Back-Right","Back-Left"].map((label,i) => ({ label,url: `https://example.com/angle-${i}.png` }));
  const data = { layoutId: "layout",packageId: "package",roomName: "Living Room",roomType: "living_room",shellUrl: "https://example.com/shell.png",renderUrl: "https://example.com/angle-0.png",galleryViews,pieces: [{ product_id: "product",product_name: "Rift CTS",brand_name: "Kerstens",target: { x: 50,y: 60,instruction: "" } }] };
  return { data,upsert,update,room };
}
it("saves all four labeled angles in one package-specific write",async () => {
  const { data,upsert } = galleryContext();
  await (saveResidenceRoom as unknown as Handler)({ data,context: { supabase: mocks,userId: "admin" } });
  expect(upsert).toHaveBeenCalledTimes(1);
  expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ gallery_views: data.galleryViews,furniture_package_id: "package",room_name: "Living Room",slot_ids: ["11111111-1111-4111-8111-111111111111"] }));
});
it("refuses publishing angles for a piece outside the chosen package",async () => {
  const { data,upsert } = galleryContext();data.pieces[0] = { product_id: "unapproved",product_name: "Different table",brand_name: "Other",target: { x: 50,y: 60,instruction: "" } };
  await expect((saveResidenceRoom as unknown as Handler)({ data,context: { supabase: mocks,userId: "admin" } })).rejects.toThrow("Each room piece must match");
  expect(upsert).not.toHaveBeenCalled();
});
it("saves the unchanged master followed by both nearby architectural angles",async () => {
  const { data,upsert } = galleryContext();
  data.galleryViews = ["01 · Master Perspective","02 · Terrace Side Angle","03 · Living Wall Angle"].map((label,i) => ({ label,url: `https://example.com/view-${i}.png` }));
  await (saveResidenceRoom as unknown as Handler)({ data,context: { supabase: mocks,userId: "admin" } });
  expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ gallery_views: data.galleryViews }));
});
it("publishes four angles to the matching saved room without rewriting its shell, slots or pins",async () => {
  const { data,room,update,upsert } = galleryContext(true);
  await (saveResidenceRoom as unknown as Handler)({ data: { ...data,savedRoomId: room.id,expectedSignature: room.selection_signature },context: { supabase: mocks,userId: "admin" } });
  expect(update).toHaveBeenCalledTimes(1);
  expect(update).toHaveBeenCalledWith({ gallery_views: data.galleryViews,render_url: data.renderUrl,hotspots: { "11111111-1111-4111-8111-111111111111": { x: 51.25, y: 62.75, instruction: "" } },updated_at: expect.any(String) });
  expect(upsert).not.toHaveBeenCalled();
});
it("refuses gallery publishing after the saved package signature changes",async () => {
  const { data,room,update,upsert } = galleryContext(true);
  await expect((saveResidenceRoom as unknown as Handler)({ data: { ...data,savedRoomId: room.id,expectedSignature: "older-package" },context: { supabase: mocks,userId: "admin" } })).rejects.toThrow("saved room changed");
  expect(update).not.toHaveBeenCalled();expect(upsert).not.toHaveBeenCalled();
});
it("matching saved room discovery requires admin access",async () => {
  mocks.rpc.mockResolvedValue({ data: false,error: null });
  await expect((listMatchingResidenceRooms as unknown as Handler)({ data: {},context: { supabase: mocks,userId: "buyer" } })).rejects.toThrow("Admin access required");
  expect(mocks.from).not.toHaveBeenCalled();
});
it("matches all saved room instances, including two chairs with the same catalogue identity",async () => {
  mocks.rpc.mockResolvedValue({ data: true,error: null });
  const room = { id: "room",residence_layout_id: "layout",furniture_package_id: "package",room_name: "Living Room",slot_ids: ["chair-1","chair-2"],selection_signature: "signature" };
  mocks.from.mockImplementation((table: string) => {
    const result = { data: table === "residence_room_renders" ? [room] : table === "client_board_items" ? [{ id: "chair-1",product_id: "gum" },{ id: "chair-2",product_id: "gum" }] : table === "residence_layouts" ? { name: "Bayfront" } : { tier_name: "Signature" },error: null };
    const chain = { select: () => chain,eq: () => chain,in: () => chain,single: async () => result,then: (fn: (value: typeof result) => unknown) => Promise.resolve(result).then(fn) };return chain;
  });
  const piece = { product_id: "gum",product_name: "GUM",brand_name: "Delcourt" };
  const call = (pieces: typeof piece[]) => (listMatchingResidenceRooms as unknown as Handler)({ data: { roomName: "Living Room",pieces },context: { supabase: mocks,userId: "admin" } });
  expect(await call([piece,piece])).toEqual([{ ...room,pin_count: 0,residence_name: "Bayfront",tier_name: "Signature" }]);
  expect(await call([piece])).toEqual([]);
  expect(await call([piece,{ ...piece,product_id: "other-chair" }])).toEqual([]);
});
it("only admins can load a saved room shell and persistent pins",async () => {
  mocks.rpc.mockResolvedValue({ data: false,error: null });
  await expect((getSavedResidenceRoom as unknown as Handler)({ data: { packageId: "pkg",roomName: "Living Room" },context: { supabase: mocks,userId: "buyer" } })).rejects.toThrow("Admin access required");
  expect(mocks.from).not.toHaveBeenCalled();
});
it("preserves published gallery angles when re-saving pins with the same package signature",async () => {
  const { data,room,upsert } = galleryContext(true);
  const existingGallery = ["01 · Master Perspective","02 · Terrace Side Angle","03 · Living Wall Angle"].map((label,i) => ({ label,url: `https://example.com/v-${i}.png` }));
  (room as Record<string, unknown>)["gallery_views"] = existingGallery;
  const { galleryViews: _ignored, ...withoutGallery } = data;
  await (saveResidenceRoom as unknown as Handler)({ data: withoutGallery,context: { supabase: mocks,userId: "admin" } });
  expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ gallery_views: existingGallery }));
});
it("restores saved pins onto duplicate furniture instances without colliding",() => {
  const restored = applySavedRoomPins(
    [{ id: "pin-a", product_id: "gum" }, { id: "pin-b", product_id: "gum" }, { id: "pin-c", product_id: "rift" }],
    {
      slot_ids: ["slot-1", "slot-2", "slot-3"],
      slot_products: { "slot-1": "gum", "slot-2": "gum", "slot-3": "rift" },
      placement_targets: {
        "slot-1": { x: 34.4, y: 63.5, instruction: "left chair" },
        "slot-2": { x: 67.2, y: 78.0, instruction: "right chair" },
        "slot-3": { x: 44.9, y: 76.5, instruction: "" },
      },
    },
  );
  expect(restored[0]?.target).toEqual({ x: 34.4, y: 63.5, instruction: "left chair" });
  expect(restored[1]?.target).toEqual({ x: 67.2, y: 78.0, instruction: "right chair" });
  expect(restored[2]?.target).toEqual({ x: 44.9, y: 76.5, instruction: "" });
});
it("only admins can publish a staged render to a package", async () => {
  mocks.rpc.mockResolvedValue({ data: false, error: null });
  await expect((publishStagedRenderToPackage as unknown as Handler)({ data: {}, context: { supabase: mocks, userId: "buyer" } })).rejects.toThrow("Admin access required");
  expect(mocks.from).not.toHaveBeenCalled();
});
it("publishes a verified staged render to residence_room_renders while preserving existing shell, camera schematic, and pins", async () => {
  const packageItem = { id: "11111111-1111-4111-8111-111111111111",product_name: "Rift CTS",brand_name: "Kerstens",category: "Tables",subcategory: null,image_url: null,dimensions: null,width_mm: null,depth_mm: null,height_mm: null,glb_url: null,lead_time: null,materials: {},retail_price: 1000,retail_price_from: false,size_options: [],finish_options: [],alternatives: [],is_swappable: true,allow_finish_customization: true };
  mocks.rpc.mockImplementation(async (name: string) => ({ data: name === "has_role" ? true : { items: [packageItem] },error: null }));
  const upsert = vi.fn();
  const existing = {
    id: "room-1",
    room_type: "living_room",
    shell_url: "https://example.com/shell.png",
    camera_schematic_url: "https://example.com/schematic.png",
    camera_schematic_data: { cropBox: { x: 10, y: 10, width: 50, height: 50 }, cameraPos: { x: 20, y: 20 }, targetPos: { x: 40, y: 40 }, floorplanUrl: "https://example.com/plan.png" },
    slot_ids: ["11111111-1111-4111-8111-111111111111"],
    placement_targets: { "11111111-1111-4111-8111-111111111111": { x: 45, y: 70, instruction: "" } },
    selection_signature: "existing-sig",
    gallery_views: [],
  };
  mocks.from.mockImplementation((table: string) => {
    const result = {
      data: table === "furniture_packages" ? { id: "pkg-1", moodboard_id: "board-1", residence_layout_id: "layout-1" }
        : table === "residence_layouts" ? { developer_project_id: "dev-1" }
        : table === "developer_projects" ? { access_token: "private-test-token" }
        : table === "residence_room_renders" ? existing
        : table === "residence_room_shells" ? null
        : [{ id: "11111111-1111-4111-8111-111111111111" }],
      error: null,
    };
    const mutation = { select: () => mutation, single: async () => ({ data: { id: "room-1", render_url: "https://example.com/verified-staged.png" }, error: null }) };
    const chain = { select: () => chain, eq: () => chain, order: () => chain, single: async () => result, maybeSingle: async () => result, then: (fn: (value: typeof result) => unknown) => Promise.resolve(result).then(fn), upsert: (row: unknown, opts?: unknown) => { upsert(row, opts); return mutation; } };
    return chain;
  });
  const out = await (publishStagedRenderToPackage as unknown as Handler)({
    data: { layoutId: "layout-1", packageId: "pkg-1", roomName: "Living Room", roomType: "living_room", renderUrl: "https://example.com/verified-staged.png" },
    context: { supabase: mocks, userId: "admin" },
  });
  expect(out).toEqual({ id: "room-1", renderUrl: "https://example.com/verified-staged.png" });
  expect(upsert).toHaveBeenCalledWith(expect.objectContaining({
    furniture_package_id: "pkg-1",
    room_name: "Living Room",
    shell_url: "https://example.com/shell.png",
    camera_schematic_url: "https://example.com/schematic.png",
    render_url: "https://example.com/verified-staged.png",
    placement_targets: existing.placement_targets,
    hotspots: { "11111111-1111-4111-8111-111111111111": { x: 51.25, y: 62.75, instruction: "" } },
  }), { onConflict: "furniture_package_id,room_name" });
});
it("detects single-item swaps and finish changes and builds an explicit no-extra-furniture preservation prompt", () => {
  const baseSlots = [
    { id: "s1", product_name: "Yoma CLW Console", brand_name: "Kerstens", category: null, subcategory: null, image_url: null, dimensions: null, width_mm: null, depth_mm: null, height_mm: null, glb_url: null, lead_time: null, materials: {}, retail_price: 1000, retail_price_from: false, finish_options: [], size_options: [], alternatives: [], is_swappable: true, allow_finish_customization: true },
    { id: "s2", product_name: "Rift CTS", brand_name: "Kerstens", category: null, subcategory: null, image_url: null, dimensions: null, width_mm: null, depth_mm: null, height_mm: null, glb_url: null, lead_time: null, materials: {}, retail_price: 1000, retail_price_from: false, finish_options: [], size_options: [], alternatives: [], is_swappable: true, allow_finish_customization: true },
    { id: "s3", product_name: "Pia armchair", brand_name: "Collection Particulière", category: null, subcategory: null, image_url: null, dimensions: null, width_mm: null, depth_mm: null, height_mm: null, glb_url: null, lead_time: null, materials: {}, retail_price: 1000, retail_price_from: false, finish_options: [], size_options: [], alternatives: [], is_swappable: true, allow_finish_customization: true },
  ];
  const baseline = snapshotRoomChoices(baseSlots, {});
  const finishChanged = snapshotRoomChoices(baseSlots, { s3: { ...baseSlots[2]!, finish_key: "2", colourway_id: "galena-13" } });
  const diff = diffRoomSelections(baseline, finishChanged);
  expect(diff.changed).toEqual([{ slot_id: "s3", changeKind: "finish", previousProductName: "Pia armchair", currentProductName: "Pia armchair" }]);
  expect(diff.unchangedNames).toEqual(["Yoma CLW Console", "Rift CTS"]);
  const header = buildSurgicalRoomDiffHeader({ modifiedNames: ["Pia armchair"], unchangedNames: diff.unchangedNames, hasFinishSwatches: true });
  expect(header).toContain("Yoma CLW Console, Rift CTS");
  expect(header).toContain("Do NOT add any extra sofas");
  expect(header).toContain("Modify ONLY Pia armchair");
});