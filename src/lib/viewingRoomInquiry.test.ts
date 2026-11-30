import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn(), getCookie: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { functions: { invoke: mocks.invoke } } }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({ inputValidator: () => ({ handler: (fn: unknown) => fn }) }) }));
vi.mock("@tanstack/react-start/server", () => ({ getCookie: mocks.getCookie, setResponseHeader: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: mocks.rpc }) }));
import { submitViewingRoomAlternativeRequest } from "./viewingRoomInquiry.functions";

type Handler = (args: { data: Record<string, unknown> }) => Promise<{ success: boolean; advisorNotified: boolean }>;
const call = (data: Record<string, unknown>) => (submitViewingRoomAlternativeRequest as unknown as Handler)({ data });
const packageId = "86eb31c3-d6b9-4ee8-9346-167a6801451f";
const pieceId = "e3bcbfdb-82d5-44f0-8347-6e978fd964c0";
const data = { token: "cipriani-residences-miami", packageId, pieceId, name: "Test Buyer", email: "buyer@example.com", message: "Please quote this armchair in leather.", turnstileToken: "verified-token" };
const room = { name: "Cipriani Residences Miami", project_name: "Cipriani Miami", logo: null, hero: null, layouts: [{ id: "11111111-1111-4111-8111-111111111111", name: "Canaletto Penthouse", floorplan_url: null, specs_label: null, room_environment_glb: null, packages: [{ id: packageId, tier_name: "Bespoke", package_price: 700000, currency: "USD", description: "", lead_time_weeks: 16 }] }] };
const choice = { id: pieceId, product_name: "Amboseli Armchair", brand_name: "Yoma", category: "Seating", subcategory: "Armchairs", image_url: null, dimensions: null, width_mm: null, depth_mm: null, height_mm: null, glb_url: null, lead_time: null, materials: {}, retail_price: null, retail_price_from: false, finish_options: [{ key: "leather", label: "Tundra leather", retail_price: 0, materials: {}, image_url: null, lead_time: null, colourways: [], axes: [] }], finish_key: "leather", size_options: [], alternatives: [], is_swappable: false, allow_finish_customization: true };
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("SUPABASE_URL", "https://example.invalid"); vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test-key"); });
function allowRequest(advisorNotified = true) {
  mocks.getCookie.mockReturnValue("private-test-credential");
  mocks.rpc.mockResolvedValueOnce({ data: room, error: null }).mockResolvedValueOnce({ data: { items: [choice], allow_alternatives: true }, error: null });
  mocks.invoke.mockResolvedValue({ data: { success: true, advisorNotified }, error: null });
}
it("requires an active private-room session before submitting", async () => {
  mocks.getCookie.mockReturnValue(undefined);
  await expect(call(data)).rejects.toThrow("private access code");
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect(mocks.invoke).not.toHaveBeenCalled();
});
it("validates the selected piece and residence before sending the exact request to the advisor pipeline", async () => {
  allowRequest();
  expect(await call(data)).toEqual({ success: true, advisorNotified: true });
  expect(mocks.rpc).toHaveBeenNthCalledWith(2, "get_viewing_room_personalization", { _token: "private-test-credential", _package_id: packageId });
  expect(mocks.invoke).toHaveBeenCalledWith("send-inquiry", { body: {
    name: "Test Buyer", email: "buyer@example.com", firm: "", phone: "",
    subject: "Buyer alternative / price request — Amboseli Armchair",
    message: "Private Viewing Room: Cipriani Residences Miami\nResidence: Canaletto Penthouse\nCollection: Bespoke\nPiece: Amboseli Armchair\n\nPlease quote this armchair in leather.",
    productName: "Amboseli Armchair", designerName: "Yoma", selectedFinish: "Tundra leather", source: "contact_form", turnstileToken: "verified-token", viewingRoomCredential: "private-test-credential",
  } });
});
it("rejects a piece outside the buyer’s approved collection without sending", async () => {
  allowRequest();
  await expect(call({ ...data, pieceId: "99999999-9999-4999-8999-999999999999" })).rejects.toThrow("no longer in your collection");
  expect(mocks.invoke).not.toHaveBeenCalled();
});
it("reports a delayed advisor email without discarding the saved inquiry", async () => {
  allowRequest(false);
  expect(await call(data)).toEqual({ success: true, advisorNotified: false });
});
