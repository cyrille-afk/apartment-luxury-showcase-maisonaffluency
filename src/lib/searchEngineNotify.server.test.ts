import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const TOKEN = "t".repeat(48);
const KEY = "0123456789abcdef0123456789abcdef";
const ID = "11111111-2222-3333-4444-555555555555";
const tables: Record<string, unknown[]> = {};

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: { token: TOKEN }, error: null }) }),
        in: async () => ({ data: tables[table] ?? [], error: null }),
      }),
    }),
    rpc: async () => ({ data: [], error: null }),
  },
}));

import { notifySearchEngines } from "./searchEngineNotify.server";

const event = { type: "UPDATE", table: "designers", records: [{ id: ID }] };
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  process.env["INDEXNOW_API_KEY"] = KEY;
  fetchMock = vi.fn(async () => new Response(null, { status: 202 }));
  vi.stubGlobal("fetch", fetchMock);
  for (const k of Object.keys(tables)) delete tables[k];
});
afterEach(() => { vi.unstubAllGlobals(); delete process.env["INDEXNOW_API_KEY"]; });

describe("notifySearchEngines", () => {
  it("refuses callers without the internal token and sends nothing", async () => {
    expect((await notifySearchEngines(null, event)).status).toBe(401);
    expect((await notifySearchEngines("x".repeat(48), event)).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("submits a published designer with home and sitemap", async () => {
    tables["designers"] = [{ slug: "felix-agostini", is_published: true, trade_only: false }];
    const result = await notifySearchEngines(TOKEN, event);
    expect(result).toEqual({ status: 200, body: { submitted: true, indexnow_status: 202, pages: 1 } });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.indexnow.org/indexnow");
    expect(JSON.parse(String(init.body))).toEqual({
      host: "maisonaffluency.com",
      key: KEY,
      keyLocation: `https://maisonaffluency.com/${KEY}.txt`,
      urlList: ["https://maisonaffluency.com/designers/felix-agostini", "https://maisonaffluency.com", "https://maisonaffluency.com/sitemap.xml"],
    });
  });
  it("never submits Trade Only or unpublished designers", async () => {
    tables["designers"] = [
      { slug: "hall-haus", is_published: true, trade_only: true },
      { slug: "draft", is_published: false, trade_only: false },
    ];
    expect(await notifySearchEngines(TOKEN, event)).toEqual({ status: 200, body: { submitted: false, reason: "not_public" } });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("ignores deletes and unknown tables", async () => {
    expect((await notifySearchEngines(TOKEN, { ...event, type: "DELETE" })).body).toEqual({ submitted: false, reason: "ignored_event" });
    expect((await notifySearchEngines(TOKEN, { ...event, table: "profiles" })).body).toEqual({ submitted: false, reason: "ignored_event" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("still answers 200 when IndexNow is unreachable", async () => {
    tables["designers"] = [{ slug: "felix-agostini", is_published: true, trade_only: false }];
    fetchMock.mockRejectedValueOnce(new Error("network"));
    expect(await notifySearchEngines(TOKEN, event)).toEqual({ status: 200, body: { submitted: false, reason: "error" } });
  });
});
