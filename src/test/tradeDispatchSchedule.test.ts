import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyDispatch } from "@/lib/tradeDispatchEmail";

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: mocks.from, rpc: mocks.rpc },
}));

import { sendSavedWeeklyDispatch } from "@/lib/tradeDispatch.server";
import { tuesdayMorning } from "@/lib/workflows";

const attemptKey = "11111111-1111-4111-8111-111111111111";
const updatedBy = "22222222-2222-4222-8222-222222222222";
const content = {
  ...emptyDispatch(),
  subject: "Cosmedin by Achille Salvagni Atelier · Trade Dispatch",
  productTitle: "Cosmedin",
  designerName: "Achille Salvagni Atelier",
  heroImage: "https://res.cloudinary.com/x/image/upload/v1/hero.png",
  curatorialNote: "A side table in cast bronze.",
  productUrl: "https://www.maisonaffluency.com/trade/products/achille-salvagni-atelier/cosmedin",
};

function scheduleRow(enabled: boolean, includeNewsletter = false) {
  return {
    enabled,
    content,
    pick_id: null,
    include_newsletter: includeNewsletter,
    updated_by: updatedBy,
  };
}

function mockDatabase(schedule: ReturnType<typeof scheduleRow> | null, insertError: { code: string } | null = null, earlier: { id: string }[] = []) {
  const insert = vi.fn(() => ({
    select: () => ({
      single: async () => ({ data: insertError ? null : { id: "dispatch-id" }, error: insertError }),
    }),
  }));
  const update = vi.fn(() => ({ eq: async () => ({ error: null }) }));
  mocks.from.mockImplementation((table: string) => {
    if (table === "trade_dispatch_schedules") {
      return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: schedule, error: null }) }) }) };
    }
    if (table === "trade_dispatches") {
      const select = () => ({ gt: () => ({ eq: () => ({ limit: async () => ({ data: earlier, error: null }) }) }) });
      return { insert, update, select };
    }
    throw new Error(`Unexpected table: ${table}`);
  });
  return { insert, update };
}

beforeEach(() => {
  vi.stubEnv("LOVABLE_API_KEY", "test");
  vi.stubEnv("RESEND_API_KEY", "test");
  mocks.rpc.mockResolvedValue({
    data: [{ email: "member@example.com", first_name: "Member", token: "a".repeat(64) }],
    error: null,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("saved Weekly Trade Dispatch schedule", () => {
  it("runs Tuesdays during the 09:00 hour in Singapore without overlapping runs", () => {
    expect(tuesdayMorning).toMatchObject({
      type: "schedule",
      enabled: true,
      timeZone: "Asia/Singapore",
      overlapPolicy: "skip",
      cadence: { kind: "weekly", on: ["tue"], at: [9] },
    });
  });

  it.each([null, scheduleRow(false)])("sends nothing when no issue is enabled", async (schedule) => {
    mockDatabase(schedule);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(sendSavedWeeklyDispatch(attemptKey)).resolves.toEqual({
      ok: true,
      status: "skipped",
      recipients: 0,
      sent: 0,
      failed: 0,
      detail: "No enabled weekly issue is saved.",
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([false, true])("uses the saved newsletter choice: %s", async (includeNewsletter) => {
    const { insert } = mockDatabase(scheduleRow(true, includeNewsletter));
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendSavedWeeklyDispatch(attemptKey);

    expect(result).toMatchObject({ ok: true, status: "sent", recipients: 1, sent: 1, failed: 0 });
    expect(mocks.rpc).toHaveBeenCalledWith("trade_dispatch_audience", { p_include_newsletter: includeNewsletter });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      attempt_key: attemptKey,
      sent_by: updatedBy,
      include_newsletter: includeNewsletter,
      recipient_count: 1,
    }));
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("never sends the same saved piece on a second Tuesday", async () => {
    const { insert } = mockDatabase(scheduleRow(true), null, [{ id: "earlier-dispatch" }]);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(sendSavedWeeklyDispatch(attemptKey)).resolves.toMatchObject({ ok: true, status: "skipped", sent: 0 });
    expect(insert).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not contact Resend again for a duplicate dispatch reference", async () => {
    mockDatabase(scheduleRow(true), { code: "23505" });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(sendSavedWeeklyDispatch(attemptKey)).resolves.toEqual({
      ok: false,
      error: "This dispatch has already been sent.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
