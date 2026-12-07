/** One-off signed-in source export and original-row checksums; no catalogue writes. */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const session = JSON.parse(readFileSync("/root/.cache/lovable-auth/session.json", "utf8"));
const env = readFileSync(".env", "utf8");
const value = (key: string) => env.match(new RegExp("^" + key + "=[\"']?([^\"'\\n]+)", "m"))?.[1];
const db = createClient(value("VITE_SUPABASE_URL")!, value("VITE_SUPABASE_PUBLISHABLE_KEY")!, {
  global: { headers: { Authorization: `Bearer ${session.access_token}` } },
  auth: { persistSession: false, autoRefreshToken: false },
});
const checksum = (rows: unknown[]) => createHash("md5").update(JSON.stringify(rows)).digest("hex");
async function allRows(table: "designer_curator_picks" | "trade_products") {
  const rows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += 400) {
    const { data, error } = await db.from(table).select("*").not("is_hidden", "is", true).order("id").range(offset, offset + 399);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < 400) return rows;
  }
}
const [picks, trade, designers] = await Promise.all([
  allRows("designer_curator_picks"), allRows("trade_products"),
  db.from("designers").select("name,display_name,founder,additional_founders").then((result) => {
    if (result.error) throw result.error;
    return result.data ?? [];
  }),
]);
const rows = [
  ...picks.filter((row) => typeof row.description === "string" && row.description.trim()).map((row) => ({ source: "designer_curator_picks", id: String(row.id), name: String(row.title ?? ""), description: String(row.description) })),
  ...trade.filter((row) => typeof row.description === "string" && row.description.trim()).map((row) => ({ source: "trade_products", id: String(row.id), name: String(row.product_name ?? ""), description: String(row.description) })),
];
const names = new Set<string>(["Maison Affluency", "Felix"]);
for (const row of rows) if (row.name) names.add(row.name);
for (const row of picks) if (typeof row.title === "string" && row.title) names.add(row.title);
for (const row of trade) {
  if (typeof row.product_name === "string" && row.product_name) names.add(row.product_name);
  if (typeof row.brand_name === "string" && row.brand_name) names.add(row.brand_name);
}
for (const designer of designers) {
  for (const field of ["name", "display_name", "founder", "additional_founders"] as const) {
    const value = designer[field];
    if (typeof value === "string" && value.trim()) names.add(value);
    else if (Array.isArray(value)) for (const item of value) if (typeof item === "string" && item.trim()) names.add(item);
  }
}
const manifest = { rows, names: [...names] };
writeFileSync(".localization-cache/chinese-products-source.json", JSON.stringify(manifest));
writeFileSync(".localization-cache/chinese-products-original-checksums.json", JSON.stringify({
  designer_curator_picks: checksum(picks), trade_products: checksum(trade),
  pickRows: picks.length, tradeRows: trade.length,
}, null, 2));
console.log("EXPORTED", rows.length, "rows;", new Set(rows.map((row) => row.description)).size, "unique descriptions;", names.size, "protected names");
