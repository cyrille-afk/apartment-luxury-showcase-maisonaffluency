/** Imports reviewed Indonesian product copy as private drafts. Approval is a separate tool-reviewed operation. */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { productDescriptionSourceHash } from "../../src/lib/productDescriptionTranslation";

type SourceTable = "designer_curator_picks" | "trade_products";
type ProductRow = {
  name?: string | null;
  designer_name?: string | null;
  slug?: string | null;
  description?: string | null;
  meta_description?: string | null;
};
type Inventory = {
  _meta?: { locale?: string };
  products: Record<SourceTable, Record<string, ProductRow>>;
};

const [englishPath, batchPath] = process.argv.slice(2);
if (!englishPath || !batchPath) {
  throw new Error("Usage: bun scripts/localization/import-product-content-indonesian.ts <en.json> <id-localization-batch.json>");
}
const english = JSON.parse(readFileSync(englishPath, "utf8")) as Inventory;
const batch = JSON.parse(readFileSync(batchPath, "utf8")) as Inventory;
if (batch._meta?.locale !== "id") throw new Error("The uploaded batch is not Indonesian");

const numericTokens = (value: string) => value.match(/\d+(?:[.,]\d+)*/g) ?? [];
const assertCopy = (source: string, translated: string, row: ProductRow, key: string) => {
  if (!translated.trim()) throw new Error(`Empty translation for ${key}`);
  const before = numericTokens(source);
  const after = numericTokens(translated);
  if (JSON.stringify(before) !== JSON.stringify(after)) throw new Error(`Numeric mismatch for ${key}`);
  for (const protectedName of [row.name, row.designer_name]) {
    // "Piece by Maker" titles may translate only the connecting "by"; both name parts must survive.
    const parts = protectedName?.split(/ by /) ?? [];
    const partsKept = parts.length === 2 && parts.every((part) => translated.includes(part));
    if (protectedName && source.includes(protectedName) && !translated.includes(protectedName) && !partsKept) {
      throw new Error(`Protected name missing for ${key}: ${protectedName}`);
    }
  }
};

const rows: Array<Record<string, string | null>> = [];
for (const sourceTable of ["designer_curator_picks", "trade_products"] as const) {
  const sourceRows = english.products[sourceTable];
  const translatedRows = batch.products[sourceTable];
  for (const [productId, translated] of Object.entries(translatedRows)) {
    const source = sourceRows[productId];
    if (!source) throw new Error(`Unknown source product ${sourceTable}:${productId}`);
    for (const identity of ["name", "designer_name", "slug"] as const) {
      if ((source[identity] ?? null) !== (translated[identity] ?? null)) {
        throw new Error(`Protected ${identity} changed for ${sourceTable}:${productId}`);
      }
    }
    const sourceDescription = source.description ?? null;
    const sourceMeta = source.meta_description ?? null;
    const descriptionId = translated.description ?? null;
    const metaDescriptionId = translated.meta_description ?? null;
    const descriptionChanged = descriptionId !== sourceDescription;
    const metaChanged = metaDescriptionId !== sourceMeta;
    if (!descriptionChanged && !metaChanged) continue;
    if (descriptionChanged && (!sourceDescription || !descriptionId)) {
      throw new Error(`Description was added or removed for ${sourceTable}:${productId}`);
    }
    if (metaChanged && (!sourceMeta || !metaDescriptionId)) {
      throw new Error(`Search description was added or removed for ${sourceTable}:${productId}`);
    }
    if (descriptionChanged && sourceDescription && descriptionId) {
      assertCopy(sourceDescription, descriptionId, translated, `${sourceTable}:${productId}:description`);
    }
    if (metaChanged && sourceMeta && metaDescriptionId) {
      assertCopy(sourceMeta, metaDescriptionId, translated, `${sourceTable}:${productId}:meta_description`);
    }
    rows.push({
      source_table: sourceTable,
      product_id: productId,
      source_hash: descriptionChanged && sourceDescription ? productDescriptionSourceHash(sourceDescription) : "",
      source_description: descriptionChanged ? sourceDescription : null,
      description_id: descriptionChanged ? descriptionId : null,
      source_meta_hash: metaChanged && sourceMeta ? productDescriptionSourceHash(sourceMeta) : "",
      source_meta_description: metaChanged ? sourceMeta : null,
      meta_description_id: metaChanged ? metaDescriptionId : null,
    });
  }
}

if (process.env["IMPORT_ROWS_OUT"]) {
  // Sandbox runs without a signed-in session write validated rows for a reviewed SQL insert instead.
  (await import("node:fs")).writeFileSync(process.env["IMPORT_ROWS_OUT"], JSON.stringify(rows));
  console.log("ROWS WRITTEN", rows.length);
  process.exit(0);
}
const session = JSON.parse(readFileSync("/root/.cache/lovable-auth/session.json", "utf8"));
const env = readFileSync(".env", "utf8");
const value = (key: string) => env.match(new RegExp("^" + key + "=[\"']?([^\"'\\n]+)", "m"))?.[1];
const db = createClient(value("VITE_SUPABASE_URL")!, value("VITE_SUPABASE_PUBLISHABLE_KEY")!, {
  global: { headers: { Authorization: `Bearer ${session.access_token}` } },
  auth: { persistSession: false, autoRefreshToken: false },
});
const keys = new Set<string>();
for (let offset = 0; ; offset += 500) {
  const { data, error } = await db.from("product_description_content_id")
    .select("source_table,product_id,source_hash,source_meta_hash")
    .order("source_table").order("product_id").range(offset, offset + 499);
  if (error) throw error;
  for (const row of data ?? []) keys.add(`${row.source_table}:${row.product_id}:${row.source_hash}:${row.source_meta_hash}`);
  if ((data?.length ?? 0) < 500) break;
}
const pending = rows.filter((row) => !keys.has(`${row.source_table}:${row.product_id}:${row.source_hash}:${row.source_meta_hash}`));
for (let index = 0; index < pending.length; index += 40) {
  const { error } = await db.from("product_description_content_id").insert(pending.slice(index, index + 40));
  if (error) throw error;
  console.log("PRIVATE DRAFTS", Math.min(index + 40, pending.length), "/", pending.length);
}
console.log("IMPORT COMPLETE", rows.length, "products;", rows.filter((row) => row.description_id).length, "descriptions;", rows.filter((row) => row.meta_description_id).length, "search descriptions; all remain unapproved until reviewed");
