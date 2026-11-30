import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => { const b = { middleware: () => b, inputValidator: () => b, handler: (fn: unknown) => fn }; return b; } }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { publishResidenceArchitecture, publishResidenceFloorplan, listResidenceArchitecture } from "./residenceArchitecture.functions";
type Handler = (args: { data: unknown; context: { supabase: typeof mocks; userId: string } }) => Promise<unknown>;
beforeEach(() => vi.resetAllMocks());
it("publishes all three visuals in a single atomic operation", async () => {
  mocks.rpc.mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: "saved", error: null });
  const data = { layoutId: "layout", roomName: "Living Room", roomType: "living_room", shellUrl: "https://example.com/shell.png", schematicUrl: "https://example.com/camera.png", floorplanUrl: "https://example.com/3d.png" };
  await (publishResidenceArchitecture as unknown as Handler)({ data, context: { supabase: mocks, userId: "admin" } });
  expect(mocks.rpc).toHaveBeenLastCalledWith("publish_complete_residence_architecture", { _layout_id: "layout", _room_name: "Living Room", _room_type: "living_room", _shell_url: data.shellUrl, _schematic_url: data.schematicUrl, _floorplan_url: data.floorplanUrl });
  expect(mocks.from).not.toHaveBeenCalled();
});
it("rejects missing camera schematics without saving the floor plan", async () => {
  mocks.rpc.mockResolvedValue({ data: true, error: null });
  await expect((publishResidenceArchitecture as unknown as Handler)({ data: { floorplanUrl: "https://example.com/3d.png", schematicUrl: null }, context: { supabase: mocks, userId: "admin" } })).rejects.toThrow("camera schematic");
  expect(mocks.rpc).toHaveBeenCalledTimes(1); expect(mocks.from).not.toHaveBeenCalled();
});
it("atomically publishes the exact camera, crop and source floor plan alongside the shell", async () => {
  mocks.rpc.mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: "saved", error: null });
  const cameraSchematicData = { cropBox: { x: 20, y: 40, width: 60, height: 30 }, cameraPos: { x: 74, y: 55 }, targetPos: { x: 26, y: 55 }, floorplanUrl: "https://example.com/source.png" };
  await (publishResidenceArchitecture as unknown as Handler)({ data: { layoutId: "layout", roomName: "Living Room", roomType: "living_room", shellUrl: "https://example.com/shell.png", schematicUrl: "https://example.com/camera.png", floorplanUrl: "https://example.com/3d.png", cameraSchematicData }, context: { supabase: mocks, userId: "admin" } });
  expect(mocks.rpc).toHaveBeenLastCalledWith("publish_residence_architecture_with_camera", { _layout_id: "layout", _room_name: "Living Room", _room_type: "living_room", _shell_url: "https://example.com/shell.png", _schematic_url: "https://example.com/camera.png", _floorplan_url: "https://example.com/3d.png", _camera_schematic_data: cameraSchematicData });
  expect(mocks.from).not.toHaveBeenCalled();
});
it("standalone floor-plan publishing is admin-only", async () => {
  mocks.rpc.mockResolvedValue({ data: false, error: null });
  await expect((publishResidenceFloorplan as unknown as Handler)({ data: {}, context: { supabase: mocks, userId: "trade" } })).rejects.toThrow("Admin access required");
  expect(mocks.from).not.toHaveBeenCalled();
});
it("standalone publishing writes only the residence 3D plan", async () => {
  mocks.rpc.mockResolvedValue({ data: true, error: null });
  const update = vi.fn();
  const chain = { update: (row: unknown) => { update(row); return chain; }, eq: vi.fn(() => chain), select: () => chain, single: async () => ({ data: { id: "layout" }, error: null }) };
  mocks.from.mockReturnValue(chain);
  await (publishResidenceFloorplan as unknown as Handler)({ data: { layoutId: "layout", floorplanUrl: "https://example.com/3d.png" }, context: { supabase: mocks, userId: "admin" } });
  expect(mocks.from).toHaveBeenCalledWith("residence_layouts"); expect(update).toHaveBeenCalledWith({ rendered_floorplan_url: "https://example.com/3d.png" });
  expect(chain.eq).toHaveBeenCalledWith("id", "layout");
});
it("rejects non-admin shell publishing before any room write", async () => {
  mocks.rpc.mockResolvedValue({ data: false, error: null });
  await expect((publishResidenceArchitecture as unknown as Handler)({ data: {}, context: { supabase: mocks, userId: "trade" } })).rejects.toThrow("Admin access required");
  expect(mocks.from).not.toHaveBeenCalled();
});
it("rejects failed role checks when listing architectural room assignments", async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: new Error("Unavailable") });
  await expect((listResidenceArchitecture as unknown as Handler)({ data: {}, context: { supabase: mocks, userId: "trade" } })).rejects.toThrow("Admin access required");
  expect(mocks.from).not.toHaveBeenCalled();
});
it("publishes the named empty shell and camera schematic without writing package selections or pins", async () => {
  mocks.rpc.mockResolvedValue({ data: true, error: null });
  const upsert = vi.fn();
  mocks.from.mockImplementation(() => {
    const chain = { select: () => chain, eq: () => chain, upsert: (value: unknown) => { upsert(value); return chain; }, single: async () => ({ data: { id: "saved" }, error: null }) }; return chain;
  });
  const data = { layoutId: "layout", roomName: "Living Room", roomType: "living_room", shellUrl: "https://example.com/empty.png", schematicUrl: "https://example.com/camera.png" };
  await (publishResidenceArchitecture as unknown as Handler)({ data, context: { supabase: mocks, userId: "admin" } });
  expect(upsert).toHaveBeenCalledWith({ residence_layout_id: "layout", room_name: "Living Room", room_type: "living_room", shell_url: data.shellUrl, camera_schematic_url: data.schematicUrl, updated_at: expect.any(String) });
});