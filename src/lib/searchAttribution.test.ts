import { describe, expect, it } from "vitest";
import { weeklyLandingBreakdown, type SearchVisitSnapshot } from "./searchAttribution";
import { searchAttributionSnapshot } from "./searchAttributionSnapshot.server";
import { classifyPage } from "./visitAttribution";

const now = new Date("2026-12-25T10:00:00Z");
const snapshot: SearchVisitSnapshot = {
  capturedAt: now.toISOString(), weeks: [], landingPages: [
    { week: "2026-12-21", landingPath: "/designers/alexander-lamont", arrivals: 2, reachedApplicationPage: 1 },
    { week: "2026-12-21", landingPath: "/zh/designers/alexander-lamont/biography", arrivals: 3, reachedApplicationPage: 2 },
    { week: "2026-12-21", landingPath: "/id/designers/atelier-fevrier/nautilus", arrivals: 4, reachedApplicationPage: 1 },
  ],
};

describe("weekly landing-page breakdown", () => {
  it("combines language and biography arrivals for the same designer without mixing product arrivals", () => {
    const rows = weeklyLandingBreakdown(snapshot, [], now);
    expect(rows.find((r) => r.pageType === "designer")).toMatchObject({ slug: "alexander-lamont", arrivals: 5, reachedApplicationPage: 3, applications: 0, landingPaths: ["/designers/alexander-lamont", "/zh/designers/alexander-lamont/biography"] });
    expect(rows.find((r) => r.pageType === "product")).toMatchObject({ slug: "atelier-fevrier__nautilus", arrivals: 4, reachedApplicationPage: 1 });
  });

  it("matches search and AI submissions to their recorded designer/product origins, excluding campaigns", () => {
    const rows = weeklyLandingBreakdown(snapshot, [
      { created_at: "2026-12-22T03:00:00Z", source: "search-designer__alexander-lamont" },
      { created_at: "2026-12-23T03:00:00Z", source: "ai-product-return__atelier-fevrier__nautilus" },
      { created_at: "2026-12-24T03:00:00Z", source: "trade-program" },
    ], now);
    expect(rows.find((r) => r.pageType === "designer")).toMatchObject({ applications: 1, returnedLater: 0 });
    expect(rows.find((r) => r.pageType === "product")).toMatchObject({ applications: 1, returnedLater: 1 });
    expect(rows.reduce((n, r) => n + r.applications, 0)).toBe(2);
  });

  it("puts returning applications in their submission week without moving earlier arrivals", () => {
    const rows = weeklyLandingBreakdown({ ...snapshot, landingPages: [{ week: "2026-12-14", landingPath: "/designers/alexander-lamont", arrivals: 1, reachedApplicationPage: 0 }] }, [
      { created_at: "2026-12-20T16:00:00Z", source: "search-designer-return__alexander-lamont" },
    ], now);
    expect(rows.find((r) => r.week === "2026-12-21")).toMatchObject({ arrivals: null, reachedApplicationPage: null, applications: 1, returnedLater: 1 });
    expect(rows.find((r) => r.week === "2026-12-14")).toMatchObject({ arrivals: 1, applications: 0 });
  });

  it("keeps missing and truncated origin snapshots unknown rather than inventing a zero or match", () => {
    const rows = weeklyLandingBreakdown(snapshot, [{ created_at: "2026-12-22T00:00:00Z", source: "search-designer__alexander" }], now);
    expect(rows.find((r) => r.slug === "alexander")).toMatchObject({ arrivals: null, reachedApplicationPage: null, landingPaths: [], applications: 1 });
    expect(rows.find((r) => r.slug === "alexander-lamont")).toMatchObject({ applications: 0 });
  });

  it("never infers qualification from arrivals, onward visits or submissions", () => {
    const rows = weeklyLandingBreakdown(snapshot, [{ created_at: "2026-12-22T00:00:00Z", source: "search-designer__alexander-lamont" }], now);
    expect(rows.map((r) => r.qualification)).toEqual(["Unconfirmed", "Unconfirmed"]);
  });

  it("limits the report to the requested Singapore weeks", () => {
    expect(weeklyLandingBreakdown({ ...snapshot, landingPages: [{ week: "2026-12-14", landingPath: "/products/nautilus", arrivals: 1, reachedApplicationPage: 1 }] }, [{ created_at: "2026-12-20T15:59:59Z", source: "search-product__nautilus" }], now, 1)).toEqual([]);
  });

  it("reconciles the verified snapshot's landing rows with the weekly arrival and onward totals", () => {
    for (const week of searchAttributionSnapshot.weeks) {
      const rows = searchAttributionSnapshot.landingPages.filter((r) => r.week === week.week);
      expect(rows.filter((r) => classifyPage(r.landingPath).pageType === "designer").reduce((n, r) => n + r.arrivals, 0)).toBe(week.designerPageVisits);
      expect(rows.filter((r) => classifyPage(r.landingPath).pageType === "product").reduce((n, r) => n + r.arrivals, 0)).toBe(week.piecePageVisits);
      expect(rows.reduce((n, r) => n + r.reachedApplicationPage, 0)).toBe(week.continuedToTradeProgram);
    }
  });
});