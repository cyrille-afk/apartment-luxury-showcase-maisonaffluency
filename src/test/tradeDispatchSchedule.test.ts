import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDispatch } from "@/lib/tradeDispatchEmail";

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: mocks.from, rpc: mocks.rpc },
}));

import { nextDispatchTuesday, refreshDispatchQueueItem, rescheduleDispatchQueueItem, sendSavedWeeklyDispatch } from "@/lib/tradeDispatch.server";
import { tuesdayMorning } from "@/lib/workflows";

const queueId = "11111111-1111-4111-8111-111111111111";
const createdBy = "22222222-2222-4222-8222-222222222222";
const content = {
  ...emptyDispatch(),
  subject: "Cosmedin by Achille Salvagni Atelier · Trade Dispatch",
  productTitle: "Cosmedin",
  designerName: "Achille Salvagni Atelier",
  heroImage: "https://res.cloudinary.com/x/image/upload/v1/hero.png",
  curatorialNote: "A side table in cast bronze.",
  productUrl: "https://www.maisonaffluency.com/trade/products/achille-salvagni-atelier/cosmedin",
};

function queueRow(includeNewsletter = false) {
  return {
    id: queueId,
    scheduled_for: "2026-12-22",
    content,
    pick_id: null,
    include_newsletter: includeNewsletter,
    status: "sending",
    created_by: createdBy,
    created_at: "2026-12-16T00:00:00Z",
    completed_at: null,
  };
}

function mockQueue(issue: ReturnType<typeof queueRow> | null, insertError: { code: string } | null = null) {
  const insert = vi.fn(() => ({
    select: () => ({ single: async () => ({ data: insertError ? null : { id: "dispatch-id" }, error: insertError }) }),
  }));
  const update = vi.fn(() => ({ eq: async () => ({ error: null }) }));
  mocks.from.mockImplementation((table: string) => {
    if (table === "trade_dispatches") return { insert, update };
    throw new Error(`Unexpected table: ${table}`);
  });
  mocks.rpc.mockImplementation((fn: string) => {
    if (fn === "claim_trade_dispatch_issue") return Promise.resolve({ data: issue ? [issue] : [], error: null });
    if (fn === "trade_dispatch_audience") return Promise.resolve({
      data: [{ email: "member@example.com", first_name: "Member", token: "a".repeat(64) }], error: null,
    });
    if (fn === "complete_trade_dispatch_issue") return Promise.resolve({ data: null, error: null });
    throw new Error(`Unexpected RPC: ${fn}`);
  });
  return { insert, update };
}

beforeEach(() => {
  vi.stubEnv("LOVABLE_API_KEY", "test");
  vi.stubEnv("RESEND_API_KEY", "test");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  mocks.from.mockReset();
  mocks.rpc.mockReset();
});

describe("queued Weekly Trade Dispatch", () => {
  it("runs Tuesdays during the 09:00 hour in Singapore without overlapping runs", () => {
    expect(tuesdayMorning).toMatchObject({
      type: "schedule", enabled: true, timeZone: "Asia/Singapore", overlapPolicy: "skip",
      cadence: { kind: "weekly", on: ["tue"], at: [9] },
    });
  });

  it("allocates consecutive Tuesdays instead of replacing the first queued piece", () => {
    expect(nextDispatchTuesday("2026-12-16")).toBe("2026-12-22");
    expect(nextDispatchTuesday("2026-12-16", "2026-12-22")).toBe("2026-12-29");
    expect(nextDispatchTuesday("2026-12-16", "2026-12-29")).toBe("2027-01-05");
  });

  it("moves to the following Tuesday when adding on a Tuesday", () => {
    expect(nextDispatchTuesday("2026-12-15")).toBe("2026-12-22");
    expect(nextDispatchTuesday("2026-12-22")).toBe("2026-12-29");
  });

  it("allows only future Tuesdays when changing a queued date", async () => {
    await expect(rescheduleDispatchQueueItem(queueId, "2026-12-30")).resolves.toEqual({
      ok: false, error: "Dispatches can be scheduled only on Tuesdays.",
    });
    await expect(rescheduleDispatchQueueItem(queueId, "2020-01-07")).resolves.toEqual({
      ok: false, error: "Choose a future Tuesday.",
    });
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("refuses a Tuesday already occupied by another piece", async () => {
    mocks.from.mockReturnValue({
      update: () => ({ eq: () => ({ eq: () => ({ select: async () => ({ data: null, error: { code: "23505" } }) }) }) }),
    });
    await expect(rescheduleDispatchQueueItem(queueId, "2099-01-06")).resolves.toEqual({
      ok: false, error: "Another piece is already scheduled for that Tuesday.",
    });
  });

  it("refreshes only the same queued piece's content, preserving its Tuesday and audience", async () => {
    const select = vi.fn(async () => ({ data: [{ scheduled_for: "2026-12-22" }], error: null }));
    const eqStatus = vi.fn(() => ({ select }));
    const eqPick = vi.fn(() => ({ eq: eqStatus }));
    const eqId = vi.fn(() => ({ eq: eqPick }));
    const update = vi.fn((_value: Record<string, unknown>) => ({ eq: eqId }));
    mocks.from.mockReturnValue({ update });
    const refreshed = { ...content, heroCaption: "Cosmedin in Bronze · Achille Salvagni Atelier", swatchName1: "Bronze" };

    await expect(refreshDispatchQueueItem({ id: queueId, pickId: createdBy, content: refreshed })).resolves.toEqual({
      ok: true, scheduledFor: "2026-12-22",
    });
    expect(update).toHaveBeenCalledWith({ content: expect.objectContaining({
      heroCaption: "Cosmedin in Bronze · Achille Salvagni Atelier", swatchName1: "Bronze",
    }) });
    expect(update.mock.calls[0]?.[0]).not.toHaveProperty("scheduled_for");
    expect(update.mock.calls[0]?.[0]).not.toHaveProperty("include_newsletter");
    expect(eqId).toHaveBeenCalledWith("id", queueId);
    expect(eqPick).toHaveBeenCalledWith("pick_id", createdBy);
    expect(eqStatus).toHaveBeenCalledWith("status", "queued");
  });

  it("sends nothing when the queue is empty or disabled", async () => {
    mockQueue(null);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(sendSavedWeeklyDispatch()).resolves.toEqual({
      ok: true, status: "skipped", recipients: 0, sent: 0, failed: 0,
      detail: "The dispatch queue is empty or disabled.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([false, true])("uses each queued piece's newsletter choice: %s", async (includeNewsletter) => {
    const { insert } = mockQueue(queueRow(includeNewsletter));
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendSavedWeeklyDispatch();

    expect(result).toMatchObject({ ok: true, status: "sent", recipients: 1, sent: 1, failed: 0 });
    expect(mocks.rpc).toHaveBeenCalledWith("trade_dispatch_audience", { p_include_newsletter: includeNewsletter });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      attempt_key: queueId, sent_by: createdBy, include_newsletter: includeNewsletter, recipient_count: 1,
    }));
    expect(mocks.rpc).toHaveBeenCalledWith("complete_trade_dispatch_issue", { p_id: queueId, p_status: "sent" });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("uses the queue entry as its stable once-only send reference", async () => {
    mockQueue(queueRow(), { code: "23505" });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(sendSavedWeeklyDispatch()).resolves.toEqual({ ok: false, error: "This dispatch has already been sent." });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalledWith("complete_trade_dispatch_issue", expect.anything());
  });
});
