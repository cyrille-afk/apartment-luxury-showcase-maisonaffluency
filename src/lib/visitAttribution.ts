import { hasConsent } from "@/lib/consent/consentStore";

/**
 * Where a visit began: the channel that sent the visitor and the kind of page
 * they landed on. Captured once per page load and carried, for this tab only,
 * to a Trade application so an application can be traced to the designer or
 * piece page a search visitor arrived on. No personal data is involved.
 */
export type EntryChannel = "search" | "ai" | "social" | "referral" | "direct" | "internal";
export type EntryPageType = "designer" | "product" | "trade_program" | "other";
export interface VisitEntry {
  channel: EntryChannel;
  pageType: EntryPageType;
  /** Maker slug, or maker__piece / piece slug, for designer and piece pages. */
  slug: string | null;
}

const AI_HOSTS = /(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com)$/;
const SEARCH_HOSTS = /(^|\.)(google|bing|duckduckgo|yahoo|baidu|yandex|ecosia|naver|sogou)\.[a-z.]+$|(^|\.)search\.brave\.com$/;
const SOCIAL_HOSTS = /(^|\.)(instagram\.com|facebook\.com|linkedin\.com|lnkd\.in|pinterest\.[a-z.]+|t\.co|x\.com|twitter\.com|tiktok\.com|youtube\.com|xiaohongshu\.com|weibo\.com)$/;
const OWN_HOSTS = /(^|\.)(maisonaffluency\.com|lovable\.app|lovable\.dev|lovableproject\.com)$|^localhost$/;

const hostOf = (referrer: string): string => {
  try { return new URL(referrer).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; }
};

export function classifyChannel(referrer: string, ownHost = ""): EntryChannel {
  const host = hostOf(referrer);
  if (!host) return "direct";
  if (host === ownHost.toLowerCase().replace(/^www\./, "") || OWN_HOSTS.test(host)) return "internal";
  if (AI_HOSTS.test(host)) return "ai";
  if (SEARCH_HOSTS.test(host)) return "search";
  if (SOCIAL_HOSTS.test(host)) return "social";
  return "referral";
}

const safe = (value: string) => value.toLowerCase().replace(/[^a-z0-9_-]/g, "");

export function classifyPage(pathname: string): Pick<VisitEntry, "pageType" | "slug"> {
  const parts = pathname.replace(/^\/(zh|id)(?=\/|$)/, "").split("/").filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  const [first, second, third] = parts;
  if (first === "trade-program") return { pageType: "trade_program", slug: null };
  if (first === "designers" && second) {
    if (parts.length === 2 || (parts.length === 3 && third === "biography")) return { pageType: "designer", slug: safe(second) || null };
    if (parts.length === 3 && third) return { pageType: "product", slug: `${safe(second)}__${safe(third)}` };
  }
  if ((first === "products" || first === "product") && second && parts.length === 2) return { pageType: "product", slug: safe(second) || null };
  return { pageType: "other", slug: null };
}

export const classifyVisitEntry = (referrer: string, pathname: string, ownHost = ""): VisitEntry => ({
  channel: classifyChannel(referrer, ownHost),
  ...classifyPage(pathname),
});

/**
 * Origin recorded with a Trade application: only search and AI-assistant
 * visits that landed on a designer or piece page get a code; every other
 * visit keeps the application's existing default origin.
 */
export function applicationSourceCode(entry: VisitEntry | null): string | undefined {
  if (!entry || (entry.channel !== "search" && entry.channel !== "ai")) return undefined;
  if (entry.pageType !== "designer" && entry.pageType !== "product") return undefined;
  return `${entry.channel}-${entry.pageType}${entry.slug ? `__${entry.slug}` : ""}`.slice(0, 80);
}

export interface ApplicationOrigin { channel: "search" | "ai"; pageType: "designer" | "product"; slug: string | null }

export function parseApplicationSource(source: string | null | undefined): ApplicationOrigin | null {
  const match = /^(search|ai)-(designer|product)(?:__(.+))?$/.exec(source ?? "");
  if (!match) return null;
  return { channel: match[1] as "search" | "ai", pageType: match[2] as "designer" | "product", slug: match[3] ?? null };
}

const STORAGE_KEY = "ma_visit_entry_v1";
let current: VisitEntry | null = null;

const isEntry = (value: unknown): value is VisitEntry => {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return ["search", "ai", "social", "referral", "direct"].includes(v["channel"] as string)
    && ["designer", "product", "trade_program", "other"].includes(v["pageType"] as string)
    && (v["slug"] === null || (typeof v["slug"] === "string" && /^[a-z0-9_-]{1,120}$/.test(v["slug"])));
};

/** Call once when the page starts in the browser, before any navigation. */
export function captureVisitEntry(): void {
  if (current || typeof window === "undefined") return;
  const fresh = classifyVisitEntry(document.referrer, window.location.pathname, window.location.hostname);
  try {
    if (fresh.channel === "internal") {
      // A reload inside the site: keep the origin this tab arrived with.
      const saved: unknown = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? "null");
      current = isEntry(saved) ? saved : fresh;
      return;
    }
    current = fresh;
    if (hasConsent("analytics")) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    current = current ?? fresh;
  }
}

export const getVisitEntry = (): VisitEntry | null => current;

/** Test seam only. */
export const resetVisitEntryForTest = (): void => { current = null; };
