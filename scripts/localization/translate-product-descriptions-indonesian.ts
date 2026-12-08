import { translationJson } from "./translationModel";
/** One-off sandbox Indonesian product copy for products without an approved Indonesian row. Originals untouched. */
import { execFileSync } from "node:child_process";
import { productDescriptionSourceHash } from "../../src/lib/productDescriptionTranslation";
import { protectDesignerContent, restoreDesignerContent } from "../../src/lib/designerContentTranslation";
const q = (sql: string) => JSON.parse(execFileSync("psql", ["-At", "-v", "ON_ERROR_STOP=1", "-c", `select coalesce(json_agg(t),'[]') from (${sql}) t`], { maxBuffer: 1 << 28 }).toString());
const submitter = q("select distinct submitted_by from product_description_content_id limit 1")[0].submitted_by;
const rows = [
  ...q(`select 'designer_curator_picks' st, p.id, p.title name, d.name maker, p.description, p.meta_description from designer_curator_picks p left join designers d on d.id=p.designer_id where coalesce(p.description,'')<>'' and not exists (select 1 from product_description_content_id i where i.product_id=p.id and i.source_table='designer_curator_picks' and i.approved)`),
  ...q(`select 'trade_products' st, p.id, p.product_name name, p.brand_name maker, p.description, p.meta_description from trade_products p where coalesce(p.description,'')<>'' and not exists (select 1 from product_description_content_id i where i.product_id=p.id and i.source_table='trade_products' and i.approved)`),
];
const allNames: string[] = [...q("select distinct name from designers where name is not null").map((r: any) => r.name), "Maison Affluency"];
const nums = (s: string) => (s.match(/\d+(?:[.,]\d+)*/g) ?? []).sort().join("|");
const prompt = "Translate each product description into fluent, refined Bahasa Indonesia for a luxury collectible-design and furniture gallery. Keep designer, maker, brand, product, collection and material trade names, opaque __MA_PROTECTED_####__ tokens, HTML, Markdown and URLs EXACTLY unchanged. Preserve every number literally as digit characters, including year numbers and spelled-out numeric symbols. Never convert digits to words. Preserve every dimension, unit, price and currency. Do not add, omit or summarise. Return JSON only.";
const sql = (v: unknown) => v === null || v === undefined ? "null" : `'${String(v).replaceAll("'", "''")}'`;
let next = 0, done = 0; const failed: string[] = [];
const batches: any[][] = []; for (let i = 0; i < rows.length; i += 1) batches.push(rows.slice(i, i + 1));
console.log("ROWS", rows.length);
await Promise.all(Array.from({ length: 6 }, async () => {
  while (next < batches.length) {
    const batch = batches[next++]!;
    const texts: { row: any; field: "description" | "meta_description"; p: ReturnType<typeof protectDesignerContent> }[] = [];
    for (const row of batch) for (const field of ["description", "meta_description"] as const) if (row[field]?.trim()) texts.push({ row, field, p: protectDesignerContent(row[field], [row.name, row.maker, ...allNames, ...(row[field].match(/\d+(?:[.,]\d+)*|\b(?:early )?(?:twentieth|nineteenth|eighteenth|seventeenth|twenty-first|twenty|fifteen|fifty|sixteenth)(?:-century)?\b/gi) ?? [])].filter(Boolean)) });
    let out: string[] | null = null;
    for (let a = 0; a < 3 && !out; a++) { try { out = JSON.parse(await translationJson(prompt, texts.map((t) => t.p.text), "localization-indonesian-products")).translations; } catch (e) { console.error("retry", String(e).slice(0, 150)); } }
    if (!out || out.length !== texts.length) { failed.push(...batch.map((r) => r.id)); continue; }
    const result = new Map<string, Record<string, string>>();
    texts.forEach((t, i) => { try { const v = restoreDesignerContent(out![i]!, t.p); if (nums(v) !== nums(t.row[t.field])) throw new Error(`numbers ${nums(t.row[t.field])} -> ${nums(v)}`); result.set(t.row.id, { ...(result.get(t.row.id) ?? {}), [t.field]: v }); } catch (e) { console.error("FIELD", t.row.name, t.field, String(e).slice(0,200)); } });
    let stmts = "";
    for (const row of batch) {
      const r = result.get(row.id);
      if (!r?.description) { failed.push(row.id); continue; }
      const meta = r.meta_description && row.meta_description;
      stmts += `insert into public.product_description_content_id (source_table,product_id,source_hash,source_description,description_id,source_meta_hash,source_meta_description,meta_description_id,submitted_by,approved) values (${sql(row.st)},${sql(row.id)},${sql(productDescriptionSourceHash(row.description))},${sql(row.description)},${sql(r.description)},${sql(meta ? productDescriptionSourceHash(row.meta_description) : "")},${sql(meta ? row.meta_description : null)},${sql(meta ? r.meta_description : null)},${sql(submitter)},true) on conflict do nothing;\n`;
      done++;
    }
    if (stmts) execFileSync("psql", ["-v", "ON_ERROR_STOP=1", "-q"], { input: stmts });
    console.log("SAVED", done, "/", rows.length);
  }
}));
console.log("COMPLETE", done, "failed", failed.length, JSON.stringify(failed));
