/** Imports private Chinese translation drafts as the signed-in account. Approval is separate and tool-reviewed. */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { productDescriptionSourceHash } from "../../src/lib/productDescriptionTranslation";
interface SourceRow { source: string; id: string; name: string; description: string }
const source: { rows: SourceRow[]; names: string[] } = JSON.parse(readFileSync(".localization-cache/chinese-products-source.json", "utf8"));
const translated: Record<string, string> = JSON.parse(readFileSync(".localization-cache/chinese-products-translated.json", "utf8"));
const session = JSON.parse(readFileSync("/root/.cache/lovable-auth/session.json", "utf8"));
const env = readFileSync(".env", "utf8");
const value = (key: string) => env.match(new RegExp("^" + key + "=[\"']?([^\"'\\n]+)", "m"))?.[1];
const db = createClient(value("VITE_SUPABASE_URL")!, value("VITE_SUPABASE_PUBLISHABLE_KEY")!, {
  global: { headers: { Authorization: `Bearer ${session.access_token}` } },
  auth: { persistSession: false, autoRefreshToken: false },
});
const keys = new Set<string>();
for (let offset = 0; ; offset += 500) {
  const { data, error } = await db.from("product_description_content_zh").select("source_table,product_id,source_hash").order("source_table").order("product_id").order("source_hash").range(offset, offset + 499);
  if (error) throw error;
  for (const row of data ?? []) keys.add(`${row.source_table}:${row.product_id}:${row.source_hash}`);
  if ((data?.length ?? 0) < 500) break;
}
const selected = process.argv.includes("--partial") ? source.rows.filter((row) => translated[row.description]) : source.rows;
const rows = selected.map((row) => {
  const zh = translated[row.description];
  if (!zh?.trim()) throw new Error(`Missing translation for ${row.source}:${row.id}`);
  return { source_table: row.source, product_id: row.id, source_hash: productDescriptionSourceHash(row.description), source_description: row.description, description_zh: zh };
});
const pending = rows.filter((row) => !keys.has(`${row.source_table}:${row.product_id}:${row.source_hash}`));
for (let i = 0; i < pending.length; i += 40) {
  const { error } = await db.from("product_description_content_zh").insert(pending.slice(i, i + 40));
  if (error) throw error;
  console.log("PRIVATE DRAFTS", Math.min(i + 40, pending.length), "/", pending.length);
}
console.log("IMPORT COMPLETE", rows.length, "source rows; all remain unapproved until reviewed");
