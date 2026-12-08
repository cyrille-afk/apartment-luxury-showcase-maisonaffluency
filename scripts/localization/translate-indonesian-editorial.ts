import { translationJson } from "./translationModel";
import { sanitizeBiographyCitations } from "../../src/lib/sanitizeBiographyCitations";
/** One-off sandbox Indonesian editorial translation (designer profiles + journal). Never imported by app runtime. */
import { execFileSync } from "node:child_process";
import { protectDesignerContent, restoreDesignerContent, designerContentSourceHash } from "../../src/lib/designerContentTranslation";
const q = (sql: string) => JSON.parse(execFileSync("psql", ["-At", "-v", "ON_ERROR_STOP=1", "-c", `select coalesce(json_agg(t),'[]') from (${sql}) t`], { maxBuffer: 1 << 28 }).toString());
const designers = q("select id, slug, name, display_name, founder, specialty, biography, philosophy, notable_works from designers where is_published = true and trade_only = false").map((d: any) => ({ ...d, biography: sanitizeBiographyCitations(d.biography) }));
const productNames: string[] = q("select distinct title from designer_curator_picks where title is not null").map((r: any) => r.title);
const articles = q("select id, slug, title, excerpt, content from journal_articles where is_published = true");
const names = [...designers.flatMap((d: any) => [d.name, d.display_name, d.founder].filter(Boolean)), ...productNames, "Maison Affluency", "Felix"];
async function translate(texts: string[]): Promise<string[]> {
  const p = texts.map((t) => protectDesignerContent(t, names));
  const out = await translationJson("Translate the supplied strings into fluent, professional Bahasa Indonesia (formal register) for a luxury collectible-design and architecture gallery. Translate prose only: designer/product names, brands, opaque __MA_PROTECTED_####__ tokens, Markdown formatting, HTML and URLs must remain EXACTLY unchanged. Preserve every token once, paragraph breaks, numbers, dates, units and meaning. Do not add information, omit sentences, summarise or comment. Keep layout directives, image metadata, CSS and identifiers unchanged. Return JSON only.", p.map((x) => x.text), "localization-indonesian-editorial");
  const parsed = JSON.parse(out).translations;
  if (!Array.isArray(parsed) || parsed.length !== texts.length) throw new Error("count mismatch");
  return parsed.map((t: string, i: number) => restoreDesignerContent(t, p[i]!));
}
const copy = (table: string, row: Record<string, unknown>, conflict: string) => {
  const cols = Object.keys(row);
  const vals = Object.values(row).map((v) => `'${String(v ?? "").replaceAll("'", "''")}'`).join(",");
  // The sandbox role may insert but not update; stale rows are removed by the caller's source-hash check first.
  execFileSync("psql", ["-v", "ON_ERROR_STOP=1", "-q"], { input: `insert into public.${table} (${cols.join(",")}) values (${vals}) on conflict (${conflict}) do nothing;` });
};
const saved = new Map(q("select designer_id, source_hash from designer_content_translations where locale='id'").map((r: any) => [r.designer_id, r.source_hash]));
const aSaved = new Map(q("select article_id, source_hash from journal_content_id").map((r: any) => [r.article_id, r.source_hash]));
const fields = ["biography", "philosophy", "notable_works", "specialty"] as const;
const tasks: (() => Promise<void>)[] = [];
let done = 0; const failures: string[] = [];
for (const d of designers) {
  const hash = designerContentSourceHash(d);
  if (saved.get(d.id) === hash) continue;
  tasks.push(async () => {
    const input = fields.map((f) => d[f] || "");
    const idx = input.map((t, i) => ({ t, i })).filter((v) => v.t.trim());
    const res = idx.length ? await translate(idx.map((v) => v.t)) : [];
    const row: Record<string, unknown> = { designer_id: d.id, locale: "id", source_hash: hash, updated_at: new Date().toISOString() };
    fields.forEach((f, i) => { const k = idx.findIndex((v) => v.i === i); row[f] = k >= 0 ? res[k] : ""; });
    copy("designer_content_translations", row, "designer_id, locale");
    console.log("PROFILE", ++done, d.slug);
  });
}
for (const a of articles) {
  const hash = designerContentSourceHash({ id: a.id, slug: a.slug, name: a.title, biography: a.content, philosophy: a.excerpt });
  if (aSaved.get(a.id) === hash) continue;
  tasks.push(async () => {
    const [title, excerpt, content] = await translate([a.title, a.excerpt ?? "", a.content ?? ""]);
    copy("journal_content_id", { article_id: a.id, source_hash: hash, title, excerpt, content, updated_at: new Date().toISOString() }, "article_id");
    console.log("ARTICLE", a.slug);
  });
}
console.log("TASKS", tasks.length);
let next = 0;
await Promise.all(Array.from({ length: 5 }, async () => { while (next < tasks.length) { const t = tasks[next++]!; for (let a = 0; a < 3; a++) { try { await t(); break; } catch (e) { if (a === 2) { failures.push(String(e)); console.error("FAILED", String(e).slice(0, 300)); } } } } }));
console.log("COMPLETE failures", failures.length);
