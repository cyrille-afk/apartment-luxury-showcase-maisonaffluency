import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn(), getCookie: vi.fn(), setCookie: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({ inputValidator: () => ({ handler: (fn: unknown) => fn }) }) }));
vi.mock("@tanstack/react-start/server", () => ({ getCookie: mocks.getCookie, setCookie: mocks.setCookie, setResponseHeader: vi.fn(), getRequestUrl: () => new URL("https://www.maisonaffluency.com") }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc: mocks.rpc, functions: { invoke: mocks.invoke } } }));
import { addMakerPreviewComment, readMakerPreview, requestMakerPreviewCode, verifyMakerPreviewCode } from "./makerPreviewAccess.functions";
import { isLegacyMakerPreviewToken } from "./makerPreview";
const call = (fn: unknown, data: Record<string, unknown>) => (fn as (input: { data: Record<string, unknown> }) => Promise<unknown>)({ data });
const slug = "achille-salvagni-atelier";
beforeEach(() => { vi.clearAllMocks(); mocks.getCookie.mockReturnValue(undefined); mocks.invoke.mockResolvedValue({ error: null }); });

describe("private maker preview access", () => {
  it("opens nothing from the readable link alone", async () => {
    // A prior visit's valid cookie must not grant a freshly opened page access.
    mocks.getCookie.mockReturnValue("a".repeat(48));
    expect(await call(readMakerPreview, { slug })).toBeNull();
    expect(await call(addMakerPreviewComment, { slug, pieceId: null, body: "Note" })).toBeNull();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("emails the code only to the invited address the database returns", async () => {
    mocks.rpc.mockResolvedValue({ data: { email: "staff@example.com", code: "482913", maker_name: "Achille Salvagni Atelier" }, error: null });
    expect(await call(requestMakerPreviewCode, { slug, email: "staff@example.com" })).toEqual({ ok: true });
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(mocks.invoke.mock.calls[0]![1].body).toMatchObject({ templateName: "maker-preview-access-code", recipientEmail: "staff@example.com", templateData: { code: "482913", makerName: "Achille Salvagni Atelier" } });
  });
  it("sends nothing to an uninvited email and gives the same answer", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    expect(await call(requestMakerPreviewCode, { slug, email: "stranger@example.com" })).toEqual({ ok: true });
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it("grants the current page a proof only after a correct code, paired with an HttpOnly cookie", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    expect(await call(verifyMakerPreviewCode, { slug, email: "staff@example.com", code: "000000" })).toEqual({ ok: false });
    expect(mocks.setCookie).not.toHaveBeenCalled();
    const token = "a".repeat(48);
    mocks.rpc.mockResolvedValue({ data: token, error: null });
    expect(await call(verifyMakerPreviewCode, { slug, email: "staff@example.com", code: "482913" })).toEqual({ ok: true, token });
    expect(mocks.setCookie).toHaveBeenCalledWith(`ma_maker_${slug}`, token, expect.objectContaining({ httpOnly: true, secure: true }));
    expect(mocks.setCookie.mock.calls[0]![2]).not.toHaveProperty("maxAge");
    expect(mocks.setCookie.mock.calls[0]![2]).not.toHaveProperty("expires");
  });
  it("reads and comments only with the current page proof matching its scoped cookie", async () => {
    const token = "a".repeat(48);
    mocks.getCookie.mockReturnValue(token);
    expect(await call(readMakerPreview, { slug, token: "b".repeat(48) })).toBeNull();
    expect(await call(addMakerPreviewComment, { slug, token: "b".repeat(48), pieceId: null, body: "Note" })).toBeNull();
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.rpc.mockResolvedValue({ data: { viewer_email: "staff@example.com" }, error: null });
    expect(await call(readMakerPreview, { slug, token })).toEqual({ viewer_email: "staff@example.com" });
    expect(mocks.rpc).toHaveBeenCalledWith("maker_preview_view", { _token: token });
    mocks.rpc.mockResolvedValue({ data: { id: "saved-comment" }, error: null });
    expect(await call(addMakerPreviewComment, { slug, token, pieceId: null, body: "Note" })).toEqual({ id: "saved-comment" });
  });
  it("recognises earlier long links so they are sent to the readable address", () => {
    expect(isLegacyMakerPreviewToken("16133c66baffe237e3b5769145ce2a81bfd3bfd2ebd6353c")).toBe(true);
    expect(isLegacyMakerPreviewToken(slug)).toBe(false);
  });
});
