/** Explicit one-off: Chinese copy for remaining Trade/Admin/viewing-room screen labels. Review-only checkpoint; no catalogue writes. */
import { readFileSync, writeFileSync } from "node:fs";
import { translationJson } from "./translationModel";
const skip = new Set(["WhatsApp", "Maison Affluency", "Every", "Incoming", "partner", "— Collection", "3 Bed · 2,400 sq ft"]);
const source: string[] = JSON.parse(readFileSync(".localization-cache/zh-screens-source.json", "utf8")).map((s: string) => s.trim()).filter((s: string) => !skip.has(s));
const out: Record<string, string> = {};
for (let i = 0; i < source.length; i += 25) {
  const keys = source.slice(i, i + 25);
  const raw = await translationJson("Translate each fixed Maison Affluency Trade workspace, Admin or Private Viewing Room interface label into concise, professional Simplified Chinese. Return one translation per input in order. Keep brand, product, service and file-format names (Felix, Stripe, WhatsApp, MCP, CAD, GLB, AR, OG, CSV, TMS, SEO, AI, NDA, MSRP, Essential, Signature, Bespoke, Project Studio) unchanged. Keep numbers, symbols and units. Use 方案 for proposal and 单品 for furniture pieces. Return JSON only.", keys, "localization-chinese-screen-gaps");
  const parsed = JSON.parse(raw) as { translations: string[] };
  if (parsed.translations.length !== keys.length) throw new Error("count mismatch");
  keys.forEach((k, j) => { const v = parsed.translations[j]!.trim(); if (!v) throw new Error(`empty ${k}`); out[k] = v; });
  console.log("batch", i);
}
writeFileSync(".localization-cache/zh-screens-draft.json", JSON.stringify(out, null, 1));
console.log("DONE", Object.keys(out).length);
