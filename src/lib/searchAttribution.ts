import { classifyPage, parseApplicationSource } from "./visitAttribution";

/** Weeks run Monday to Sunday in Singapore time (UTC+8, no daylight saving). */
const SGT_MS = 8 * 3600_000;
const DAY_MS = 86_400_000;

export function singaporeWeekStart(date: Date): string {
  const local = new Date(date.getTime() + SGT_MS);
  const sinceMonday = (local.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - sinceMonday * DAY_MS).toISOString().slice(0, 10);
}

/** The instant a Singapore week (YYYY-MM-DD Monday) begins. */
export const weekStartInstant = (week: string): Date => new Date(new Date(`${week}T00:00:00Z`).getTime() - SGT_MS);

export interface ApplicationRow { created_at: string; source: string | null }
export interface WeeklyApplications {
  week: string;
  applications: number;
  viaDesignerPage: number;
  viaPiecePage: number;
  /** Of the two counts above, applications made on a later visit than the search arrival. */
  returnedLater: number;
  /** Landing pages of that week's search-attributed applications. */
  landingPages: string[];
}

export function recentWeeks(now: Date, count: number): string[] {
  const latest = new Date(`${singaporeWeekStart(now)}T00:00:00Z`).getTime();
  return Array.from({ length: count }, (_, i) => new Date(latest - i * 7 * DAY_MS).toISOString().slice(0, 10));
}

export function weeklyApplicationOrigins(rows: ApplicationRow[], now: Date, count = 12): WeeklyApplications[] {
  const weeks = new Map<string, WeeklyApplications>(recentWeeks(now, count).map((week) => [week, { week, applications: 0, viaDesignerPage: 0, viaPiecePage: 0, returnedLater: 0, landingPages: [] }]));
  for (const row of rows) {
    const bucket = weeks.get(singaporeWeekStart(new Date(row.created_at)));
    if (!bucket) continue;
    bucket.applications += 1;
    const origin = parseApplicationSource(row.source);
    if (!origin) continue;
    if (origin.pageType === "designer") bucket.viaDesignerPage += 1; else bucket.viaPiecePage += 1;
    if (origin.returning) bucket.returnedLater += 1;
    if (origin.slug) bucket.landingPages.push(origin.slug.replace("__", " / "));
  }
  return [...weeks.values()];
}

/** Visit-side numbers queried from the published site's visitor analytics. */
export interface SearchVisitWeek {
  week: string;
  /** False while the week was still running when the numbers were read. */
  complete: boolean;
  designerPageVisits: number;
  piecePageVisits: number;
  continuedToTradeProgram: number;
  /** Null for weeks before the two tracked moments existed. */
  invitationClicks: number | null;
  applicationsSubmitted: number | null;
}
export interface SearchLandingVisit {
  week: string;
  landingPath: string;
  arrivals: number;
  /** Visits reaching the Trade Program page containing the application form. Not form starts. */
  reachedApplicationPage: number;
}
export interface SearchVisitSnapshot { capturedAt: string; weeks: SearchVisitWeek[]; landingPages: SearchLandingVisit[] }
export interface WeeklyLandingBreakdown {
  week: string;
  pageType: "designer" | "product";
  slug: string | null;
  landingPaths: string[];
  arrivals: number | null;
  reachedApplicationPage: number | null;
  applications: number;
  returnedLater: number;
  qualification: "Unconfirmed";
}

/** Arrival metrics use arrival week; received applications use submission week. Never infer qualification. */
export function weeklyLandingBreakdown(snapshot: SearchVisitSnapshot, applications: ApplicationRow[], now: Date, count = 12): WeeklyLandingBreakdown[] {
  const weeks = new Set(recentWeeks(now, count));
  const rows = new Map<string, WeeklyLandingBreakdown>();
  const getRow = (week: string, pageType: "designer" | "product", slug: string | null) => {
    const key = JSON.stringify([week, pageType, slug]);
    let row = rows.get(key);
    if (!row) {
      row = { week, pageType, slug, landingPaths: [], arrivals: null, reachedApplicationPage: null, applications: 0, returnedLater: 0, qualification: "Unconfirmed" };
      rows.set(key, row);
    }
    return row;
  };
  for (const visit of snapshot.landingPages) {
    if (!weeks.has(visit.week)) continue;
    const origin = classifyPage(visit.landingPath);
    if (origin.pageType !== "designer" && origin.pageType !== "product") continue;
    const row = getRow(visit.week, origin.pageType, origin.slug);
    row.arrivals = (row.arrivals ?? 0) + visit.arrivals;
    row.reachedApplicationPage = (row.reachedApplicationPage ?? 0) + visit.reachedApplicationPage;
    if (!row.landingPaths.includes(visit.landingPath)) row.landingPaths.push(visit.landingPath);
  }
  for (const application of applications) {
    const week = singaporeWeekStart(new Date(application.created_at));
    const origin = parseApplicationSource(application.source);
    if (!weeks.has(week) || !origin) continue;
    const row = getRow(week, origin.pageType, origin.slug);
    row.applications += 1;
    if (origin.returning) row.returnedLater += 1;
  }
  return [...rows.values()].sort((a, b) => b.week.localeCompare(a.week) || b.applications - a.applications || (b.arrivals ?? -1) - (a.arrivals ?? -1) || `${a.pageType}:${a.slug ?? ""}`.localeCompare(`${b.pageType}:${b.slug ?? ""}`));
}

export interface SearchAttributionReport { snapshot: SearchVisitSnapshot; weeks: WeeklyApplications[]; landingBreakdown: WeeklyLandingBreakdown[] }
