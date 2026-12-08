import { translationJson } from "./translationModel";
/** Explicit one-off public-interface Indonesian translation; no runtime calls or catalogue writes. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const input = process.argv[2] ?? "/tmp/idjob/missing.json";
const checkpoint = process.argv[3] ?? "/tmp/idjob/id-public-copy.json";
const sources: string[] = JSON.parse(readFileSync(input, "utf8"));
const saved: Record<string, string> = existsSync(checkpoint) ? JSON.parse(readFileSync(checkpoint, "utf8")) : {};
const rejected: Record<string, string> = {};
const jobs = sources.filter((key) => !saved[key]);
const batches: string[][] = [];
let current: string[] = []; let size = 0;
for (const key of jobs) {
  if (current.length >= 30 || size + key.length > 9000) { if (current.length) batches.push(current); current = []; size = 0; }
  current.push(key); size += key.length;
}
if (current.length) batches.push(current);
const tokens = (text: string) => text.match(/__MA_(?:VALUE|PROTECTED)_\d+__/g) ?? [];
const numbers = (text: string) => (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(",", "."));
const protectedNames = ["Maison Affluency", "Affluency", "Felix", "Google", "Stripe", "WhatsApp", "Lovable", "Turnstile", "Instagram", "UNESCO"];
const check = (source: string, out: string) => {
  if (JSON.stringify(tokens(source)) !== JSON.stringify(tokens(out))) return "placeholders";
  const remaining = numbers(out);
  for (const value of numbers(source)) { const i = remaining.indexOf(value); if (i < 0) return "numbers"; remaining.splice(i, 1); }
  for (const name of protectedNames) if (source.includes(name) && !out.includes(name)) return `name ${name}`;
  return null;
};
let next = 0; let done = Object.keys(saved).length;
const prompt = "Translate every fixed public website interface string for Maison Affluency, a luxury collectible-design and furniture gallery, into fluent, natural, professional Bahasa Indonesia (formal 'Anda'). Use refined interior-design terminology: furniture piece = karya or produk as context fits, finish = finishing, upholstery = pelapis, lead time = waktu produksi, Price upon Request = Harga atas Permintaan, From (price prefix) = Mulai dari, Trade = Profesional, moodboard stays moodboard. Return one translation per input in the same order. Keep every designer, maker, brand, product, collection, person, company, place and service name in its original published spelling. Keep CSS classes, URLs, emails, technical identifiers and enum values unchanged. Preserve every __MA_VALUE_n__ or __MA_PROTECTED_n__ token exactly and in the same order, all numbers, currencies, prices and units, leading/trailing spaces and punctuation, and meaningful line breaks. Keep ALL-CAPS strings in caps. Do not add claims or omit content. Return JSON only.";
await Promise.all(Array.from({ length: 6 }, async () => {
  while (next < batches.length) {
    const keys = batches[next++]!;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const parsed = JSON.parse(await translationJson(prompt, keys, "localization-indonesian-public-copy")) as { translations?: unknown[] };
        if (!Array.isArray(parsed.translations) || parsed.translations.length !== keys.length) throw new Error("count mismatch");
        parsed.translations.forEach((value, index) => {
          const source = keys[index]!;
          if (typeof value !== "string" || !value.trim()) { rejected[source] = "empty"; return; }
          const lead = source.match(/^\s*/)?.[0] ?? ""; const trail = source.match(/\s*$/)?.[0] ?? "";
          const out = lead + value.trim() + trail;
          const problem = check(source, out);
          if (problem) rejected[source] = problem; else { saved[source] = out; delete rejected[source]; }
        });
        done += keys.length;
        writeFileSync(checkpoint, JSON.stringify(saved));
        writeFileSync(checkpoint.replace(/\.json$/, ".rejected.json"), JSON.stringify(rejected, null, 1));
        console.log("SAVED", done, "/", sources.length);
        break;
      } catch (error) { console.error("retry", attempt, String(error).slice(0, 200)); }
    }
  }
}));
console.log("COMPLETE", Object.keys(saved).length, "rejected", Object.keys(rejected).length);
