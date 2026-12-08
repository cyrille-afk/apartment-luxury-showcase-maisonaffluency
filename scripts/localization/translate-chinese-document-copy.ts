import { trackedTranslationStream } from "./aiUsage";
/** Explicit one-off static-copy translation. Never runs on visits or writes catalogue records. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import { streamResponse } from "@lovable.dev/ai-gateway";

const files = [
  "src/lib/quotePdf.ts",
  "src/lib/purchaseOrderPdf.ts",
  "src/lib/hkDapPdf.ts",
  "src/lib/ukDdpPdf.ts",
];
const keys = new Set<string>([
  "PURCHASE ORDER", "Affluency Etc Pte Ltd · Trade Procurement", "Supplier", "Issued", "Item", "Qty", "DISC.",
  "WHOLESALE COST", "Terms", "Billed to: Maison Affluency (merchant of record)", "Total payable by Maison Affluency",
  "Maison Affluency is the direct billing client for this transaction; the end buyer is not a party to it.",
  "Wholesale cost is fixed at confirmation and is not affected by retail markdowns or trade discounts.",
  "Please issue your invoice quoting this purchase order reference for settlement matching.",
  "Order", "Contract tier", "Retail reference", "Page", "of", "Hello", "Unknown",
  "Your quote has been priced",
  "Our team has finished pricing your quote. Please log in to the trade portal to review the line items, request changes if needed, or accept and confirm to start the order.",
  "Notes from Maison Affluency", "Product", "Brand", "Qty", "Unit", "Total", "Subtotal",
  "Quotes are valid for 30 days based on live manufacturer data. Final verification required before purchase.",
  "Maison Affluency · Trade Portal",
]);

for (const file of files) {
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && ["pdfCopy", "pdfTemplate"].includes(node.expression.text)) {
      const copy = node.arguments[1];
      if (copy && (ts.isStringLiteral(copy) || ts.isNoSubstitutionTemplateLiteral(copy))) keys.add(copy.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

const sourceKeys = [...keys].sort();
const checkpoint = ".localization-cache/chinese-document-copy.json";
const saved: Record<string, string> = existsSync(checkpoint) ? JSON.parse(readFileSync(checkpoint, "utf8")) : {};
const pending = sourceKeys.filter((key) => !saved[key]);
const batches: string[][] = [];
for (let i = 0; i < pending.length; i += 18) batches.push(pending.slice(i, i + 18));
let next = 0;
let failed = false;
const tokens = (text: string) => text.match(/__MA_VALUE_\d+__/g) ?? [];
const numbers = (text: string) => text.match(/(?<![A-Za-z])\d+(?:\.\d+)?%?/g) ?? [];
const assertPreserved = (source: string, translated: string) => {
  if (JSON.stringify(tokens(source)) !== JSON.stringify(tokens(translated))) throw new Error(`Placeholder mismatch: ${source}`);
  if (JSON.stringify(numbers(source)) !== JSON.stringify(numbers(translated))) throw new Error(`Numeric mismatch: ${source}`);
  for (const name of ["Maison Affluency", "Stripe", "GB", "HK", "HKD", "GBP", "EUR", "DDP", "DAP"]) {
    if (source.includes(name) && !translated.includes(name)) throw new Error(`Protected value missing (${name}): ${source}`);
  }
};

await Promise.all(Array.from({ length: 2 }, async () => {
  while (next < batches.length && !failed) {
    const batch = batches[next++]!;
    try {
      const stream = trackedTranslationStream(() => streamResponse({
        model: "openai/gpt-6-astra",
        reasoning: { effort: "low" },
        input: [
          { role: "system", content: "Translate each fixed luxury-design commerce document/interface label into fluent, professional Simplified Chinese. Preserve legal and financial meaning. Return one translation per input in the same order. Keep Maison Affluency, Stripe, currencies, country codes, incoterms, product/designer names and every __MA_VALUE_n__ placeholder exactly unchanged. Preserve all numbers, punctuation around placeholders and line breaks. Do not add or omit meaning. Return JSON only." },
          { role: "user", content: JSON.stringify(batch) },
        ],
        text: { format: { type: "json_schema", name: "translations", strict: true, schema: { type: "object", properties: { translations: { type: "array", items: { type: "string" } } }, required: ["translations"], additionalProperties: false } } },
      }), "localization-chinese-document-copy");
      let output = "";
      for await (const event of stream) if (event.type === "response.output_text.delta") output += event.delta;
      const parsed: unknown = JSON.parse(output);
      if (!parsed || typeof parsed !== "object" || !("translations" in parsed) || !Array.isArray(parsed.translations) || parsed.translations.length !== batch.length) throw new Error("Translation count mismatch");
      parsed.translations.forEach((value: unknown, index: number) => {
        const source = batch[index]!;
        if (typeof value !== "string" || !value.trim()) throw new Error(`Empty translation: ${source}`);
        assertPreserved(source, value);
        saved[source] = value;
      });
      writeFileSync(checkpoint, JSON.stringify(saved, null, 2));
      console.log("SAVED", Object.keys(saved).length, "/", sourceKeys.length);
    } catch (error) {
      failed = true;
      console.error(error);
      throw error;
    }
  }
}));
console.log("COMPLETE", Object.keys(saved).length, "fixed Chinese document strings");
