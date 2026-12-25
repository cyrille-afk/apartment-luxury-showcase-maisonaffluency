/** Pure rules for IndexNow submissions: which records qualify and which public address each maps to. */
export const INDEXNOW_HOST = "maisonaffluency.com";
export const INDEXNOW_SITE = `https://${INDEXNOW_HOST}`;
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
export const INDEXNOW_MAX_RECORDS = 500;

export type IndexNowSource = "designers" | "picks" | "journal";

const TABLES: Record<string, IndexNowSource> = {
  designers: "designers",
  designer_curator_picks: "picks",
  designer_curator_picks_public: "picks",
  journal_articles: "journal",
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[^\s/?#]+$/;

export const sourceForTable = (table: unknown): IndexNowSource | null =>
  typeof table === "string" && Object.hasOwn(TABLES, table) ? TABLES[table] ?? null : null;

export const isInsertOrUpdate = (type: unknown): boolean =>
  typeof type === "string" && ["INSERT", "UPDATE"].includes(type.toUpperCase());

export const isIndexNowKey = (key: unknown): key is string =>
  typeof key === "string" && /^[a-f0-9]{32}$/.test(key);

/** Record ids from a database webhook payload (`record`) or a batched one (`records`). */
export function recordIds(payload: unknown): string[] {
  const p = (payload ?? {}) as { record?: unknown; records?: unknown };
  const rows: unknown[] = Array.isArray(p.records) ? p.records : p.record ? [p.record] : [];
  const ids = new Set<string>();
  for (const row of rows) {
    const id = (row as { id?: unknown } | null)?.id;
    if (typeof id === "string" && UUID.test(id)) ids.add(id.toLowerCase());
    if (ids.size >= INDEXNOW_MAX_RECORDS) break;
  }
  return [...ids];
}

const clean = (slug: unknown): string | null =>
  typeof slug === "string" && SLUG.test(slug) ? slug : null;

/** A designer profile is submitted only when published and not Trade Only. */
export function designerUrl(row: { slug?: unknown; is_published?: unknown; trade_only?: unknown }): string | null {
  const slug = clean(row.slug);
  return slug && row.is_published === true && row.trade_only === false ? `${INDEXNOW_SITE}/designers/${slug}` : null;
}

/** A journal article is submitted only once published with a publication date. */
export function journalUrl(row: { slug?: unknown; is_published?: unknown; published_at?: unknown }): string | null {
  const slug = clean(row.slug);
  return slug && row.is_published === true && row.published_at ? `${INDEXNOW_SITE}/journal/${slug}` : null;
}

/** A piece is submitted only from the public projection, under a publicly credited maker. */
export function pickUrl(row: { slug?: unknown; is_hidden?: unknown }, makerSlug: unknown): string | null {
  const slug = clean(row.slug);
  const maker = clean(makerSlug);
  return slug && maker && row.is_hidden !== true ? `${INDEXNOW_SITE}/designers/${maker}/${slug}` : null;
}

export function buildSubmission(key: string, urls: string[]) {
  const urlList = [...new Set([...urls, INDEXNOW_SITE, `${INDEXNOW_SITE}/sitemap.xml`])];
  return { host: INDEXNOW_HOST, key, keyLocation: `${INDEXNOW_SITE}/${key}.txt`, urlList };
}
