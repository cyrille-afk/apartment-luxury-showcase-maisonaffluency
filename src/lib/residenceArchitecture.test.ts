import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => { const b = { middleware: () => b, inputValidator: () => b, handler: (fn: unknown) => fn }; return b; } }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { publishResidenceArchitecture, listResidenceArchitecture } from "./residenceArchitecture.functions";
type Handler = (args: { data: unknown; context: { supabase: typeof mocks; userId: string } }) => Promise<unknown>;
beforeEach(() => vi.resetAllMocks());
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