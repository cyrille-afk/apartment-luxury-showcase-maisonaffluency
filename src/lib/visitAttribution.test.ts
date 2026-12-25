import { describe, expect, it } from "vitest";
import { applicationSourceCode, classifyChannel, classifyPage, classifyVisitEntry, parseApplicationSource, readRememberedEntry, resolveApplicationOrigin } from "./visitAttribution";
import { singaporeWeekStart, weeklyApplicationOrigins } from "./searchAttribution";

describe("visit origin", () => {
  it("recognises search engines, AI assistants and other sources", () => {
    expect(classifyChannel("https://www.google.com.sg/")).toBe("search");
    expect(classifyChannel("https://www.bing.com/search?q=x")).toBe("search");
    expect(classifyChannel("https://gemini.google.com/app")).toBe("ai");
    expect(classifyChannel("https://chatgpt.com/")).toBe("ai");
    expect(classifyChannel("https://www.instagram.com/")).toBe("social");
    expect(classifyChannel("https://example-magazine.com/a")).toBe("referral");
    expect(classifyChannel("")).toBe("direct");
    expect(classifyChannel("https://www.maisonaffluency.com/designers", "maisonaffluency.com")).toBe("internal");
  });

  it("recognises designer and piece pages in every language", () => {
    expect(classifyPage("/designers/alexander-lamont")).toEqual({ pageType: "designer", slug: "alexander-lamont" });
    expect(classifyPage("/zh/designers/alexander-lamont/biography")).toEqual({ pageType: "designer", slug: "alexander-lamont" });
    expect(classifyPage("/id/designers/atelier-fevrier/nautilus")).toEqual({ pageType: "product", slug: "atelier-fevrier__nautilus" });
    expect(classifyPage("/products/nautilus")).toEqual({ pageType: "product", slug: "nautilus" });
    expect(classifyPage("/designers")).toEqual({ pageType: "other", slug: null });
    expect(classifyPage("/trade-program/apply")).toEqual({ pageType: "trade_program", slug: null });
  });

  it("credits an application only to search or AI visits that began on a designer or piece page", () => {
    const code = applicationSourceCode(classifyVisitEntry("https://www.google.com/", "/designers/alexander-lamont"));
    expect(code).toBe("search-designer__alexander-lamont");
    expect(parseApplicationSource(code)).toEqual({ channel: "search", pageType: "designer", returning: false, slug: "alexander-lamont" });
    expect(applicationSourceCode(classifyVisitEntry("https://www.google.com/", "/"))).toBeUndefined();
    expect(applicationSourceCode(classifyVisitEntry("", "/designers/alexander-lamont"))).toBeUndefined();
    expect(applicationSourceCode(classifyVisitEntry("https://www.instagram.com/", "/products/nautilus"))).toBeUndefined();
    expect(applicationSourceCode(null)).toBeUndefined();
    for (const existing of ["trade-program", "spec_sheet_gate", "moodboard", "legacy_trade_register", null]) expect(parseApplicationSource(existing)).toBeNull();
  });

  it("keeps the recorded origin within what the application accepts", () => {
    const code = applicationSourceCode(classifyVisitEntry("https://perplexity.ai/", `/designers/${"a".repeat(60)}/${"b".repeat(60)}`));
    expect(code).toMatch(/^[a-z0-9_-]{1,80}$/);
    expect(parseApplicationSource(code)?.pageType).toBe("product");
  });
});

describe("returning visitors", () => {
  const search = classifyVisitEntry("https://www.google.com/", "/designers/alexander-lamont");
  const saved = (at: string, entry: unknown = search) => JSON.stringify({ entry, at });
  const now = new Date("2026-12-25T08:00:00Z");

  it("connects a later direct visit to the earlier search arrival for 90 days", () => {
    const remembered = readRememberedEntry(saved("2026-10-01T08:00:00Z"), now);
    const origin = resolveApplicationOrigin(classifyVisitEntry("", "/trade-program"), remembered);
    expect(origin).toEqual({ entry: search, returning: true });
    const code = applicationSourceCode(origin?.entry ?? null, origin?.returning);
    expect(code).toBe("search-designer-return__alexander-lamont");
    expect(parseApplicationSource(code)).toEqual({ channel: "search", pageType: "designer", returning: true, slug: "alexander-lamont" });
  });

  it("forgets a search arrival older than 90 days and rejects tampered records", () => {
    expect(readRememberedEntry(saved("2026-09-25T07:00:00Z"), now)).toBeNull();
    expect(readRememberedEntry(saved("2027-01-01T00:00:00Z"), now)).toBeNull();
    expect(readRememberedEntry(saved("2026-12-20T00:00:00Z", { channel: "direct", pageType: "designer", slug: "x" }), now)).toBeNull();
    expect(readRememberedEntry(saved("2026-12-20T00:00:00Z", { channel: "search", pageType: "designer", slug: "<script>" }), now)).toBeNull();
    expect(readRememberedEntry("not json", now)).toBeNull();
    expect(readRememberedEntry(null, now)).toBeNull();
  });

  it("prefers this visit's own search arrival and credits nothing without one", () => {
    const today = classifyVisitEntry("https://www.bing.com/", "/products/nautilus");
    expect(resolveApplicationOrigin(today, search)).toEqual({ entry: today, returning: false });
    expect(resolveApplicationOrigin(classifyVisitEntry("", "/trade-program"), null)).toBeNull();
  });
});

describe("weekly report", () => {
  it("starts weeks on Monday in Singapore time", () => {
    expect(singaporeWeekStart(new Date("2026-12-20T15:59:00Z"))).toBe("2026-12-14");
    expect(singaporeWeekStart(new Date("2026-12-20T16:00:00Z"))).toBe("2026-12-21");
  });

  it("counts each week's applications and those that began with search", () => {
    const weeks = weeklyApplicationOrigins([
      { created_at: "2026-12-22T03:00:00Z", source: "search-designer__alexander-lamont" },
      { created_at: "2026-12-23T03:00:00Z", source: "ai-product-return__atelier-fevrier__nautilus" },
      { created_at: "2026-12-24T03:00:00Z", source: "trade-program" },
      { created_at: "2026-12-15T03:00:00Z", source: null },
      { created_at: "2026-01-05T03:00:00Z", source: "search-designer" },
    ], new Date("2026-12-25T08:00:00Z"), 12);
    expect(weeks).toHaveLength(12);
    expect(weeks[0]).toEqual({ week: "2026-12-21", applications: 3, viaDesignerPage: 1, viaPiecePage: 1, returnedLater: 1, landingPages: ["alexander-lamont", "atelier-fevrier / nautilus"] });
    expect(weeks[1]).toMatchObject({ week: "2026-12-14", applications: 1, viaDesignerPage: 0, viaPiecePage: 0 });
    expect(weeks.reduce((n, w) => n + w.applications, 0)).toBe(4);
  });
});
