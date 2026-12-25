import { parseApplicationSource } from "./visitAttribution";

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
export interface SearchVisitSnapshot { capturedAt: string; weeks: SearchVisitWeek[] }
export interface SearchAttributionReport { snapshot: SearchVisitSnapshot; weeks: WeeklyApplications[] }
