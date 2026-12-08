import { trackedTranslationStream } from "./aiUsage";
/** One-off resumable generation; no original catalogue writes or runtime AI calls. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { streamResponse } from "@lovable.dev/ai-gateway";
import { protectDesignerContent, restoreDesignerContent } from "../../src/lib/designerContentTranslation";
interface SourceRow { source: string; id: string; name: string; description: string }
const source: { rows: SourceRow[]; names: string[] } = JSON.parse(readFileSync(".localization-cache/chinese-products-source.json", "utf8"));
const checkpoint = ".localization-cache/chinese-products-translated.json";
const saved: Record<string, string> = existsSync(checkpoint) ? JSON.parse(readFileSync(checkpoint, "utf8")) : {};
const names = [...source.names, "Maison Affluency", "Felix"];
const pending = [...new Set(source.rows.map((row) => row.description))].filter((text) => !saved[text]);
const batches: string[][] = [];
let batch: string[] = [], size = 0;
for (const text of pending) {
  if (batch.length >= 12 || size + text.length > 9500) { if (batch.length) batches.push(batch); batch = []; size = 0; }
  batch.push(text); size += text.length;
}
if (batch.length) batches.push(batch);
const numbers = (text: string) => text.match(/\d+(?:[.,]\d+)?/g) ?? [];
const currencies = (text: string) => text.match(/[$€£¥]|\b(?:USD|EUR|GBP|SGD|HKD|CNY|RMB)\b/g) ?? [];
const units = (text: string) => Array.from(text.matchAll(/\d+(?:[.,]\d+)?\s*(mm|cm|m|in|inches|kg|g|lb|lbs|sqm|m2|weeks?|days?)\b|\d+(?:[.,]\d+)?\s*(m²)/gi)).map((match) => (match[1] ?? match[2])!.toLowerCase());
const numericSpans = (text: string) => text.match(/(?:USD|EUR|GBP|SGD|HKD|CNY|RMB|[$€£¥])?\s*\d+(?:[.,]\d+)?(?:\s*(?:mm|cm|m|in|inches|kg|g|lb|lbs|sqm|m2|weeks?|days?)\b|\s*m²)?/gi) ?? [];
function assertValues(sourceText: string, translated: string) {
  const requireSameMultiset = (label: string, expected: string[], actual: string[]) => {
    const remaining = [...actual];
    for (const value of expected) {
      const index = remaining.indexOf(value);
      if (index < 0) throw new Error(`An original ${label} is missing in translation`);
      remaining.splice(index, 1);
    }
  };
  requireSameMultiset("number", numbers(sourceText), numbers(translated));
  requireSameMultiset("currency", currencies(sourceText), currencies(translated));
  requireSameMultiset("unit", units(sourceText), units(translated));
  if (/__MA_PROTECTED_\d+__/.test(translated)) throw new Error("Unresolved protection token");
  if (!/[\u3400-\u9fff]/.test(translated)) throw new Error("No Simplified Chinese prose detected");
}
let next = 0, done = 0, failed = false;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < batches.length && !failed) {
    const current = batches[next++]!;
    try {
      const protectedTexts = current.map((text) => protectDesignerContent(text, [...names, ...numericSpans(text)]));
      const stream = trackedTranslationStream(() => streamResponse({
        model: "openai/gpt-6-astra", reasoning: { effort: "low" },
        input: [
          { role: "system", content: "Translate every product description into fluent, faithful Simplified Chinese for Maison Affluency. Preserve meaning, every sentence and paragraph, and all product/designer/brand/person names, URLs, HTML, Markdown, numbers, prices, currencies and units EXACTLY. Opaque __MA_PROTECTED_####__ tokens must appear once in the corresponding output, unchanged. Do not add claims, facts, prices or marketing exaggeration; do not summarise. Return one translation per input in order. Return JSON only." },
          { role: "user", content: JSON.stringify(protectedTexts.map((protectedText) => protectedText.text)) },
        ],
        text: { format: { type: "json_schema", name: "translations", strict: true, schema: { type: "object", properties: { translations: { type: "array", items: { type: "string" } } }, required: ["translations"], additionalProperties: false } } },
      }), "localization-product-descriptions-chinese");
      let output = "";
      for await (const event of stream) if (event.type === "response.output_text.delta") output += event.delta;
      const parsed: unknown = JSON.parse(output);
      if (!parsed || typeof parsed !== "object" || !("translations" in parsed) || !Array.isArray(parsed.translations) || parsed.translations.length !== current.length) throw new Error("Translation count mismatch");
      const restored = parsed.translations.map((value: unknown, index: number) => {
        if (typeof value !== "string" || !value.trim()) throw new Error("Empty translation");
        const translation = restoreDesignerContent(value, protectedTexts[index]!);
        assertValues(current[index]!, translation);
        return translation;
      });
      current.forEach((text, index) => saved[text] = restored[index]!);
      writeFileSync(checkpoint, JSON.stringify(saved));
      console.log("BATCH", ++done, "/", batches.length, "UNIQUE", Object.keys(saved).length);
    } catch (error) { failed = true; console.error(error); throw error; }
  }
}));
console.log("COMPLETE", source.rows.length, "source rows;", Object.keys(saved).length, "unique descriptions");
