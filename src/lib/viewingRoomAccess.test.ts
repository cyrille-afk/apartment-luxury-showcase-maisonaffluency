import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), resolve: vi.fn(), from: vi.fn(), invoke: vi.fn(), getCookie: vi.fn(), setCookie: vi.fn(), getRequestHeader: vi.fn(), authGetUser: vi.fn(), updates: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: mocks.resolve, from: mocks.from, auth: { getUser: mocks.authGetUser }, functions: { invoke: mocks.invoke } } }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({ inputValidator: () => ({ handler: (fn: unknown) => fn }) }) }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: mocks.getRequestHeader, getCookie: mocks.getCookie, setCookie: mocks.setCookie, setResponseHeader: vi.fn(), getRequestUrl: () => new URL("https://www.maisonaffluency.com") }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: mocks.rpc }) }));
import { checkViewingRoomAccess, clearViewingRoomAccess, getViewingRoom, getViewingRoomPackage, getViewingRoomChoices, lockViewingRoomProposal, redeemViewingRoomAccess, requestViewingRoomEmailCode, verifyViewingRoomEmailCode, getResidenceVisualizationShells, generateResidenceVisualization, rerenderResidencePiece } from "./viewingRoom.functions";
type Handler = (args: { data: Record<string, unknown> }) => Promise<unknown>;
const call = (fn: unknown, data: Record<string, unknown>) => (fn as Handler)({ data });
const room = { name: "Cipriani Residences Miami", project_name: "Cipriani Miami", logo: null, hero: null, layouts: [] };
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("SUPABASE_URL", "https://example.invalid"); vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test-key"); mocks.getRequestHeader.mockReturnValue(undefined); });
it("eight-character code redemption keeps the underlying credential out of the result", async () => {
  mocks.resolve.mockResolvedValue({ data: "private-test-credential", error: null });
  mocks.rpc.mockResolvedValue({ data: room, error: null });
  expect(await call(redeemViewingRoomAccess, { token: "CPR-8492" })).toEqual({ path: "/viewing-room/cipriani-residences-miami" });
  expect(mocks.resolve).toHaveBeenCalledWith("resolve_viewing_room_short_code", { _code: "CPR-8492", _attempt_key: expect.stringMatching(/^[a-f0-9]{64}$/), _allow_ended: false });
  expect(mocks.setCookie.mock.calls[0]?.[1]).toBe("private-test-credential");
});
it.each(["invalid", "expired", "revoked", "rate-limited"])("%s short codes never establish access", async () => {
  mocks.resolve.mockResolvedValue({ data: null, error: null });
  expect(await call(redeemViewingRoomAccess, { token: "CPR-8492" })).toBeNull();
  expect(mocks.setCookie).not.toHaveBeenCalled();
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("a branded address alone grants no room, package, choices or proposal access", async () => {
  mocks.getCookie.mockReturnValue(undefined);
  const data = { token: "cipriani-residences-miami", packageId: "package" };
  for (const fn of [getViewingRoom, getViewingRoomPackage, getViewingRoomChoices]) expect(await call(fn, data)).toBeNull();
  await expect(call(lockViewingRoomProposal, data)).rejects.toThrow("private access code");
  await expect(call(getResidenceVisualizationShells, data)).rejects.toThrow("private access code");
  await expect(call(generateResidenceVisualization, data)).rejects.toThrow("private access code");
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("valid code redemption returns only the branded path and sets secure HttpOnly access", async () => {
  mocks.rpc.mockResolvedValue({ data: room, error: null });
  expect(await call(redeemViewingRoomAccess, { token: "private-test-credential", locator: "cipriani-residences-miami" })).toEqual({ path: "/viewing-room/cipriani-residences-miami" });
  expect(mocks.setCookie).toHaveBeenCalledWith("ma_viewing_room_cipriani-residences-miami", "private-test-credential", { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 604800 });
});
it("clearing room access expires the scoped HttpOnly cookie so the gate opens", async () => {
  expect(await call(clearViewingRoomAccess, { locator: "cipriani-residences-miami" })).toEqual({ cleared: true });
  expect(mocks.setCookie).toHaveBeenCalledWith("ma_viewing_room_cipriani-residences-miami", "", { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 0, expires: new Date(0) });
});
it("invalid or wrong-room codes never establish access", async () => {
  mocks.rpc.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: room, error: null });
  expect(await call(redeemViewingRoomAccess, { token: "invalid-test-credential" })).toBeNull();
  expect(await call(redeemViewingRoomAccess, { token: "private-test-credential", locator: "other-residence" })).toBeNull();
  expect(mocks.setCookie).not.toHaveBeenCalled();
});
it("every cookie read revalidates revocation and exact room scope", async () => {
  mocks.getCookie.mockReturnValue("private-test-credential");
  mocks.rpc.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: room, error: null });
  expect(await call(getViewingRoom, { token: "cipriani-residences-miami" })).toBeNull();
  expect(await call(getViewingRoomPackage, { token: "other-residence", packageId: "package" })).toBeNull();
  expect(mocks.rpc).toHaveBeenCalledTimes(2);
});
it.each(["expired", "revoked"])("%s codes reject redemption and all already-open session operations", async () => {
  mocks.getCookie.mockReturnValue("ended-private-credential");
  mocks.rpc.mockResolvedValue({ data: null, error: null });
  expect(await call(redeemViewingRoomAccess, { token: "ended-private-credential" })).toBeNull();
  expect(mocks.setCookie).not.toHaveBeenCalled();
  const data = { token: "cipriani-residences-miami", packageId: "package", requestKey: "request", choices: [] };
  for (const fn of [getViewingRoom, getViewingRoomPackage, getViewingRoomChoices]) expect(await call(fn, data)).toBeNull();
  await expect(call(lockViewingRoomProposal, data)).rejects.toThrow("private access code");
  await expect(call(getResidenceVisualizationShells, data)).rejects.toThrow("private access code");
  await expect(call(generateResidenceVisualization, data)).rejects.toThrow("private access code");
  expect(mocks.rpc.mock.calls.every(([name]) => name === "get_developer_viewing_room")).toBe(true);
});
it.each(["expired", "revoked"])("access status reports %s codes so clients see the ended-access page", async status => {
  mocks.rpc.mockResolvedValue({ data: status, error: null });
  expect(await call(checkViewingRoomAccess, { token: "ended-private-credential" })).toBe(status);
  expect(mocks.rpc).toHaveBeenCalledWith("get_viewing_room_access_status", { _token: "ended-private-credential" });
});
it("access status stays silent for valid, unknown or malformed lookups", async () => {
  mocks.rpc.mockResolvedValueOnce({ data: "invalid", error: null }).mockResolvedValueOnce({ data: null, error: null });
  expect(await call(checkViewingRoomAccess, { token: "active-private-credential" })).toBeNull();
  expect(await call(checkViewingRoomAccess, { token: "unknown-private-credential" })).toBeNull();
});
it("room view updates require base64 studio photos and forward browserReferenceImages with resolved product ids", async () => {
  const pkgId = "86eb31c3-d6b9-4ee8-9346-167a6801451f";
  const slotId = "e3bcbfdb-82d5-44f0-8347-6e978fd964c0";
  const productId = "b26d428c-98ce-46e3-befa-d5308b894ba6";
  const roomId = "b258c7c3-2b2f-4112-807b-d26a867a5ef3";
  const dataUrl = "data:image/jpeg;base64,AAAA";
  mocks.getCookie.mockReturnValue("private-test-credential");
  const roomWithPkg = { ...room, layouts: [{ id: "11111111-1111-4111-8111-111111111111", name: "Canaletto", floorplan_url: null, specs_label: null, room_environment_glb: null, packages: [{ id: pkgId, tier_name: "Bespoke", package_price: 700000, currency: "USD", description: "", lead_time_weeks: 16 }] }] };
  const personalization = { items: [{ id: slotId, product_name: "Rift CTS", brand_name: "Kerstens", category: "Tables", subcategory: null, image_url: "https://example.com/rift.jpg", dimensions: "108 x 108 x 28 cm", width_mm: 1080, depth_mm: 1080, height_mm: 280, glb_url: null, lead_time: "16 weeks", materials: {}, retail_price: 31962, retail_price_from: false, size_options: [], finish_options: [], alternatives: [], is_swappable: false, allow_finish_customization: true }], allow_alternatives: true };
  const setup = () => {
    mocks.updates.mockClear();
    mocks.rpc.mockReset();
    mocks.rpc
      .mockResolvedValueOnce({ data: roomWithPkg, error: null })
      .mockResolvedValueOnce({ data: personalization, error: null })
      .mockResolvedValueOnce({ data: roomWithPkg, error: null });
    mocks.from.mockImplementation((table: string) => {
      if (table === "residence_room_renders") {
        return { select: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: roomId, room_name: "Living Room", room_type: "living_room", shell_url: "https://example.com/shell.jpg", slot_ids: [slotId], placement_targets: { [slotId]: { x: 50, y: 60, instruction: "" } } }, error: null }) }) }) }) }) };
      }
      if (table === "residence_room_shells") {
        return { select: () => ({ eq: async () => ({ data: [], error: null }) }) };
      }
      if (table === "client_board_items") {
        return { select: () => ({ in: async () => ({ data: [{ id: slotId, product_id: productId }], error: null }) }) };
      }
      return { update: (payload: Record<string, unknown>) => { mocks.updates(payload); return { eq: () => ({ select: () => ({ single: async () => ({ data: { image_url: "https://example.com/out.jpg" }, error: null }) }), in: async () => ({ data: null, error: null }) }) }; } };
    });
    mocks.resolve.mockResolvedValue({ data: "job-1", error: null });
    mocks.invoke.mockResolvedValue({ data: { storedUrl: "https://example.com/out.jpg" }, error: null });
  };
  setup();
  await expect(call(generateResidenceVisualization, { token: "cipriani-residences-miami", packageId: pkgId, shellUrl: "https://example.com/shell.jpg", roomRenderId: roomId, choices: [{ slot_id: slotId, product_id: slotId }] })).rejects.toThrow("product photo could not be prepared");
  setup();
  const res = await call(generateResidenceVisualization, { token: "cipriani-residences-miami", packageId: pkgId, shellUrl: "https://example.com/shell.jpg", roomRenderId: roomId, choices: [{ slot_id: slotId, product_id: slotId }], referenceImages: { [slotId]: dataUrl } });
  expect(res).toEqual({ id: "job-1", url: "https://example.com/out.jpg" });
  const payload = mocks.resolve.mock.calls.find(([name]) => name === "queue_viewing_room_visualization")?.[1]?._payload;
  expect(payload.browserReferenceImages).toBe(true);
  expect(payload.placements[0]).toMatchObject({ id: productId, product_id: productId, product_name: "Rift CTS", reference_image_data: dataUrl });
  const queueArgs = mocks.resolve.mock.calls.find(([name]) => name === "queue_viewing_room_visualization")?.[1];
  expect(queueArgs?._bypass_allowance).toBe(false);
  expect(mocks.updates).toHaveBeenCalledWith(expect.objectContaining({ status: "completed", image_url: "https://example.com/out.jpg", allowance_consumed_at: expect.any(String) }));

  setup();
  const httpError = Object.assign(new Error("Edge Function returned a non-2xx status code"), {
    context: new Response(JSON.stringify({ error: "Empty room shell could not be fetched (HTTP 404)." }), { status: 400, headers: { "content-type": "application/json" } }),
  });
  mocks.invoke.mockResolvedValue({ data: null, error: httpError });
  await expect(call(generateResidenceVisualization, { token: "cipriani-residences-miami", packageId: pkgId, shellUrl: "https://example.com/shell.jpg", roomRenderId: roomId, choices: [{ slot_id: slotId, product_id: slotId }], referenceImages: { [slotId]: dataUrl } })).rejects.toThrow("Empty room shell could not be fetched (HTTP 404).");
  expect(mocks.updates).toHaveBeenCalledWith({ status: "failed" });
  expect(mocks.updates).not.toHaveBeenCalledWith(expect.objectContaining({ allowance_consumed_at: expect.anything() }));
});
it("stages direct Stage 3 displayed cards without blocking on mismatched slot_ids or missing pins", async () => {
  const pkgId = "86eb31c3-d6b9-4ee8-9346-167a6801451f";
  const pinnedSlot = "e3bcbfdb-82d5-44f0-8347-6e978fd964c0";
  const folderOnlySlot = "a9a51a8f-1ce5-4036-9d7e-9ff0fa609fa5";
  const roomId = "b258c7c3-2b2f-4112-807b-d26a867a5ef3";
  const dataUrl1 = "data:image/jpeg;base64,AAAA";
  const dataUrl2 = "data:image/jpeg;base64,BBBB";
  mocks.getCookie.mockReturnValue("private-test-credential");
  mocks.getRequestHeader.mockImplementation((name: string) => name === "authorization" ? "Bearer verified-admin-token" : undefined);
  mocks.authGetUser.mockResolvedValue({ data: { user: { id: "verified-admin-id" } }, error: null });
  const roomWithPkg = { ...room, layouts: [{ id: "11111111-1111-4111-8111-111111111111", name: "Canaletto", floorplan_url: null, specs_label: null, room_environment_glb: null, packages: [{ id: pkgId, tier_name: "Bespoke", package_price: 700000, currency: "USD", description: "", lead_time_weeks: 16 }] }] };
  mocks.rpc.mockReset();
  mocks.rpc.mockResolvedValue({ data: roomWithPkg, error: null });
  mocks.from.mockImplementation((table: string) => {
    if (table === "residence_room_renders") {
      return { select: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: roomId, room_name: "Living Room", room_type: "living_room", shell_url: "https://example.com/old-shell.jpg", slot_ids: [pinnedSlot, "deleted-slot-id"], placement_targets: { [pinnedSlot]: { x: 45, y: 76, instruction: "" } } }, error: null }) }) }) }) }) };
    }
    if (table === "residence_room_shells") {
      return { select: () => ({ eq: async () => ({ data: [{ id: "shell-1", room_name: "Living Room", room_type: "living_room", shell_url: "https://example.com/fresh-shell.jpg" }], error: null }) }) };
    }
    if (table === "client_board_items") {
      return { select: () => ({ in: async () => ({ data: [{ id: pinnedSlot, product_id: "b26d428c-98ce-46e3-befa-d5308b894ba6" }], error: null }) }) };
    }
    return { update: () => ({ eq: () => ({ select: () => ({ single: async () => ({ data: { image_url: "https://example.com/staged.jpg" }, error: null }) }) }) }) };
  });
  mocks.resolve.mockImplementation(async (name: string, args: { _role?: string }) => name === "has_role"
    ? { data: args._role === "admin", error: null }
    : { data: "job-2", error: null });
  mocks.invoke.mockResolvedValue({ data: { storedUrl: "https://example.com/staged.jpg" }, error: null });
  const res = await call(generateResidenceVisualization, {
    token: "cipriani-residences-miami",
    packageId: pkgId,
    shellUrl: "https://example.com/fresh-shell.jpg",
    roomRenderId: roomId,
    choices: [],
    activePieces: [
      { slot_id: pinnedSlot, product_id: pinnedSlot, product_name: "Rift CTS", brand_name: "Kerstens", studio_image_url: "https://example.com/rift.jpg", reference_image_data: dataUrl1, dimensions: "W 108 × D 108 × H 28 cm", selected_finishes: [] },
      { slot_id: folderOnlySlot, product_id: folderOnlySlot, product_name: "Amboseli Armchair", brand_name: "Achille Salvagni Atelier", studio_image_url: "https://example.com/amboseli.jpg", reference_image_data: dataUrl2, dimensions: "W 79 × D 77 × H 67 cm", selected_finishes: [{ axis: "Upholstery", name: "Boucle Ivory", image_url: null }] },
    ],
  });
  expect(res).toEqual({ id: "job-2", url: "https://example.com/staged.jpg" });
  const queueArgs = mocks.resolve.mock.calls.find(([name]) => name === "queue_viewing_room_visualization")?.[1];
  expect(queueArgs?._bypass_allowance).toBe(true);
  expect(mocks.authGetUser).toHaveBeenCalledWith("verified-admin-token");
  const payload = queueArgs?._payload;
  expect(payload.imageUrl).toBe("https://example.com/fresh-shell.jpg");
  expect(payload.browserReferenceImages).toBe(true);
  expect(payload.requirePlacementPins).toBe(false);
  expect(payload.placements).toHaveLength(2);
  expect(payload.placements[0]).toMatchObject({ product_name: "Rift CTS", reference_image_data: dataUrl1, target: { x: 45, y: 76, instruction: "" } });
  expect(payload.placements[1]).toMatchObject({ product_name: "Amboseli Armchair", reference_image_data: dataUrl2, dimensions: "W 79 × D 77 × H 67 cm", selected_finishes: [{ axis: "Upholstery", name: "Boucle Ivory", image_url: null }] });
  expect(payload.placements[1]).not.toHaveProperty("target");
});
it("requesting a fresh viewing-room email code issues and emails a 6-digit code for an invited address", async () => {
  const devId = "4d162109-034f-4c0b-9847-a2799b535852";
  const codeId = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";
  mocks.from.mockReturnValue({
    select: () => ({ is: async () => ({ data: [{ id: devId, developer_name: "Cipriani Residences Miami", access_expires_at: null }], error: null }) }),
  });
  mocks.resolve.mockResolvedValue({
    data: { status: "issued", id: codeId, email: "guest@example.com", code: "482913", developer_name: "Cipriani Residences Miami", developer_logo_url: "https://example.com/logo.png" },
    error: null,
  });
  mocks.invoke.mockResolvedValue({ data: { success: true }, error: null });
  expect(await call(requestViewingRoomEmailCode, { locator: "cipriani-residences-miami", email: "guest@example.com" })).toEqual({ ok: true });
  expect(mocks.resolve).toHaveBeenCalledWith("request_viewing_room_email_code", {
    _developer_project_id: devId,
    _email: "guest@example.com",
    _attempt_key: expect.stringMatching(/^[a-f0-9]{64}$/),
  });
  expect(mocks.invoke).toHaveBeenCalledWith("send-transactional-email", {
    body: {
      templateName: "viewing-room-access-code",
      recipientEmail: "guest@example.com",
      idempotencyKey: `viewing-room-code-${codeId}`,
      templateData: {
        developerName: "Cipriani Residences Miami",
        developerLogoUrl: "https://example.com/logo.png",
        code: "482913",
        link: "https://www.maisonaffluency.com/viewing-room/cipriani-residences-miami?entry=code",
      },
    },
  });
});
it("uninvited emails return a uniform response without emailing, and cooldown/rate-limit block dispatch", async () => {
  const devId = "4d162109-034f-4c0b-9847-a2799b535852";
  mocks.from.mockReturnValue({
    select: () => ({ is: async () => ({ data: [{ id: devId, developer_name: "Cipriani Residences Miami", access_expires_at: null }], error: null }) }),
  });
  mocks.resolve.mockResolvedValueOnce({ data: null, error: null });
  expect(await call(requestViewingRoomEmailCode, { locator: "cipriani-residences-miami", email: "stranger@example.com" })).toEqual({ ok: true });
  expect(mocks.invoke).not.toHaveBeenCalled();
  mocks.resolve.mockResolvedValueOnce({ data: { status: "cooldown" }, error: null });
  expect(await call(requestViewingRoomEmailCode, { locator: "cipriani-residences-miami", email: "guest@example.com" })).toEqual({ ok: false, reason: "cooldown" });
  expect(mocks.invoke).not.toHaveBeenCalled();
});
it("verifying a valid 6-digit email code sets the scoped HttpOnly cookie and rejects invalid codes", async () => {
  const devId = "4d162109-034f-4c0b-9847-a2799b535852";
  mocks.from.mockReturnValue({
    select: () => ({ is: async () => ({ data: [{ id: devId, developer_name: "Cipriani Residences Miami", access_expires_at: null }], error: null }) }),
  });
  mocks.resolve.mockResolvedValueOnce({ data: "private-test-credential", error: null });
  mocks.rpc.mockResolvedValueOnce({ data: room, error: null });
  expect(await call(verifyViewingRoomEmailCode, { locator: "cipriani-residences-miami", email: "guest@example.com", code: "482913" })).toEqual({ path: "/viewing-room/cipriani-residences-miami" });
  expect(mocks.setCookie).toHaveBeenCalledWith("ma_viewing_room_cipriani-residences-miami", "private-test-credential", { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 604800 });
  mocks.resolve.mockResolvedValueOnce({ data: null, error: null });
  expect(await call(verifyViewingRoomEmailCode, { locator: "cipriani-residences-miami", email: "guest@example.com", code: "000000" })).toBeNull();
});
it("re-renders a single pinned piece against a verified room render using only that piece's reference", async () => {
  const pkgId = "86eb31c3-d6b9-4ee8-9346-167a6801451f";
  const slotId = "e3bcbfdb-82d5-44f0-8347-6e978fd964c0";
  const productId = "b26d428c-98ce-46e3-befa-d5308b894ba6";
  const roomId = "b258c7c3-2b2f-4112-807b-d26a867a5ef3";
  const currentRenderUrl = "https://example.com/staged-living.jpg";
  const refData = "data:image/jpeg;base64,RIFTREF";
  const roomWithPkg = { ...room, layouts: [{ id: "11111111-1111-4111-8111-111111111111", name: "Canaletto", floorplan_url: null, specs_label: null, room_environment_glb: null, packages: [{ id: pkgId, tier_name: "Bespoke", package_price: 700000, currency: "USD", description: "", lead_time_weeks: 16 }] }] };
  mocks.getCookie.mockReturnValue(undefined);
  await expect(call(rerenderResidencePiece, {
    token: "cipriani-residences-miami",
    packageId: pkgId,
    roomRenderId: roomId,
    currentRenderUrl,
    pin: { x: 45, y: 76 },
    targetPiece: { slot_id: slotId, product_id: slotId, product_name: "Rift CTS", brand_name: "Kerstens", studio_image_url: "https://example.com/rift.jpg", reference_image_data: refData, dimensions: "W 108 × D 108 × H 28 cm" },
    otherPieces: [],
  })).rejects.toThrow("private access code");

  mocks.getCookie.mockReturnValue("private-test-credential");
  mocks.rpc.mockReset();
  mocks.rpc.mockResolvedValue({ data: roomWithPkg, error: null });
  mocks.from.mockImplementation((table: string) => {
    if (table === "viewing_room_visualizations") {
      return {
        select: () => ({ eq: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: [{ image_url: currentRenderUrl }], error: null }) }) }) }) }),
        update: () => ({ eq: () => ({ select: () => ({ single: async () => ({ data: { image_url: "https://example.com/fixed-rift.jpg" }, error: null }) }), in: async () => ({ data: null, error: null }) }) }),
      };
    }
    if (table === "residence_room_renders") {
      return { select: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: roomId, render_url: null, placement_targets: { [slotId]: { x: 44.9, y: 76.5, instruction: "" } } }, error: null }) }) }) }) }) };
    }
    if (table === "client_board_items") {
      return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { product_id: productId }, error: null }) }) }) };
    }
    return {};
  });
  mocks.resolve.mockResolvedValue({ data: "job-rerender-1", error: null });
  mocks.invoke.mockResolvedValue({ data: { storedUrl: "https://example.com/fixed-rift.jpg" }, error: null });

  await expect(call(rerenderResidencePiece, {
    token: "cipriani-residences-miami",
    packageId: pkgId,
    roomRenderId: roomId,
    currentRenderUrl: "https://evil.example/unverified.jpg",
    pin: { x: 45, y: 76 },
    targetPiece: { slot_id: slotId, product_id: slotId, product_name: "Rift CTS", brand_name: "Kerstens", studio_image_url: "https://example.com/rift.jpg", reference_image_data: refData, dimensions: "W 108 × D 108 × H 28 cm" },
    otherPieces: [],
  })).rejects.toThrow("current room visualization");

  const updated = await call(rerenderResidencePiece, {
    token: "cipriani-residences-miami",
    packageId: pkgId,
    roomRenderId: roomId,
    currentRenderUrl,
    pin: { x: 45, y: 76 },
    targetPiece: { slot_id: slotId, product_id: slotId, product_name: "Rift CTS", brand_name: "Kerstens", studio_image_url: "https://example.com/rift.jpg", reference_image_data: refData, dimensions: "W 108 × D 108 × H 28 cm" },
    otherPieces: [{ product_name: "Mono STS", brand_name: "Kerstens", dimensions: "W 34 x D 26 x H 40 cm" }],
  });
  expect(updated).toEqual({ id: "job-rerender-1", url: "https://example.com/fixed-rift.jpg" });
  const queuedPayload = mocks.resolve.mock.calls.find(([name]) => name === "queue_viewing_room_visualization")?.[1]?._payload;
  expect(queuedPayload.mode).toBe("product_swap");
  expect(queuedPayload.singleItemReferenceReplacement).toBe(true);
  expect(queuedPayload.fullFrameFurnitureEdit).toBe(true);
  expect(queuedPayload.imageUrl).toBe(currentRenderUrl);
  expect(queuedPayload.swaps).toHaveLength(1);
  expect(queuedPayload.swaps[0]).toMatchObject({ productId, productName: "Rift CTS", imageUrl: refData });
  expect(queuedPayload.swaps[0].prompt).toContain("44.9%, 76.5%");
  expect(queuedPayload.swaps[0].prompt).toContain("NOT a round wooden bowl");
});