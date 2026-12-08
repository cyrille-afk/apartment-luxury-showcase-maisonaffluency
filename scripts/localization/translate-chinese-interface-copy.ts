import { trackedTranslationStream } from "./aiUsage";
/** Explicit one-off fixed-interface translation; no runtime calls or catalogue writes. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { streamResponse } from "@lovable.dev/ai-gateway";
import { FRENCH_TRADE_TEXT } from "../../src/lib/frenchTradeTranslations";
import { FRENCH_REMAINING_TEXT } from "../../src/lib/frenchRemainingTranslations";
import { FRENCH_VIEWING_ROOM_TEXT } from "../../src/lib/frenchViewingRoomTranslations";

type Group = "trade" | "admin" | "viewing";
const dictionaries = { trade: FRENCH_TRADE_TEXT, admin: FRENCH_REMAINING_TEXT, viewing: FRENCH_VIEWING_ROOM_TEXT } as const;
const checkpoint = ".localization-cache/chinese-interface-copy.json";
const empty: Record<Group, Record<string, string>> = { trade: {}, admin: {}, viewing: {} };
const saved: Record<Group, Record<string, string>> = existsSync(checkpoint) ? JSON.parse(readFileSync(checkpoint, "utf8")) : empty;
const jobs = (Object.keys(dictionaries) as Group[]).flatMap((group) => Object.keys(dictionaries[group]).filter((key) => dictionaries[group][key] !== key).map((key) => ({ group, key }))).filter(({ group, key }) => !saved[group][key]);
const batches: { group: Group; keys: string[] }[] = [];
for (const group of ["trade", "admin", "viewing"] as Group[]) {
  let keys: string[] = [];
  let size = 0;
  for (const { key } of jobs.filter((job) => job.group === group)) {
    if (keys.length >= 22 || size + key.length > 8500) {
      if (keys.length) batches.push({ group, keys });
      keys = []; size = 0;
    }
    keys.push(key); size += key.length;
  }
  if (keys.length) batches.push({ group, keys });
}
let next = 0;
let failed = false;
const tokens = (text: string) => text.match(/__MA_(?:VALUE|PROTECTED)_\d+__/g) ?? [];
const cn: Record<string,string> = {"一":"1","二":"2","两":"2","三":"3","四":"4","五":"5","六":"6","七":"7","八":"8","九":"9","十":"10"};
const numbers = (text: string) => text.replace(/[一二两三四五六七八九十]/g, (c) => ` ${cn[c]} `).match(/\d+(?:\.\d+)?%?/g) ?? [];
const protectedNames = ["Maison Affluency", "Affluency", "Felix", "Google", "Stripe", "Twilio", "Cloudinary", "Cloudflare", "Turnstile", "Lovable", "Quick Look", "WebXR", "Supabase"];
const assertPreserved = (source: string, translated: string) => {
  if (JSON.stringify(tokens(source)) !== JSON.stringify(tokens(translated))) throw new Error(`Placeholder mismatch: ${source}`);
  if (!/[\u3400-\u9fff]/.test(source)) {
    const expected = numbers(source);
    const remaining = numbers(translated);
    for (const value of expected) {
      const index = remaining.indexOf(value);
      if (index < 0) throw new Error(`Numeric mismatch: ${source}`);
      remaining.splice(index, 1);
    }
  }
  for (const name of protectedNames) if (source.includes(name) && !translated.includes(name)) throw new Error(`Protected name missing (${name}): ${source}`);
};
const total = jobs.length + Object.values(saved).reduce((sum, group) => sum + Object.keys(group).length, 0);
let completed = Object.values(saved).reduce((sum, group) => sum + Object.keys(group).length, 0);

await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < batches.length && !failed) {
    const { group, keys } = batches[next++]!;
    try {
      const stream = trackedTranslationStream(() => streamResponse({
        model: "openai/gpt-6-astra",
        reasoning: { effort: "low" },
        input: [
          { role: "system", content: "Translate every fixed Maison Affluency Admin, Trade workspace or Private Viewing Room interface string into fluent, professional Simplified Chinese. Use precise luxury interior-design and procurement terminology. Return one translation per input in the same order. Keep every designer, maker, brand, product, collection, person, company and service name in its original published spelling. Keep CSS classes, URLs, technical identifiers and enum values unchanged. Preserve every __MA_VALUE_n__ or __MA_PROTECTED_n__ token exactly and in the same order, all numbers/currencies/units, and meaningful line breaks. Values around placeholders are opaque. Do not add claims or omit instructions. Return JSON only." },
          { role: "user", content: JSON.stringify(keys) },
        ],
        text: { format: { type: "json_schema", name: "translations", strict: true, schema: { type: "object", properties: { translations: { type: "array", items: { type: "string" } } }, required: ["translations"], additionalProperties: false } } },
      }), "localization-chinese-interface-copy");
      let output = "";
      for await (const event of stream) if (event.type === "response.output_text.delta") output += event.delta;
      const parsed: unknown = JSON.parse(output);
      if (!parsed || typeof parsed !== "object" || !("translations" in parsed) || !Array.isArray(parsed.translations) || parsed.translations.length !== keys.length) throw new Error("Translation count mismatch");
      parsed.translations.forEach((value: unknown, index: number) => {
        const source = keys[index]!;
        if (typeof value !== "string" || !value.trim()) throw new Error(`Empty translation: ${source}`);
        const translation = source.includes("3D") ? value.replace(/三维/g, "3D") : value;
        assertPreserved(source, translation);
        saved[group][source] = translation;
      });
      completed += keys.length;
      writeFileSync(checkpoint, JSON.stringify(saved));
      console.log("SAVED", completed, "/", total);
    } catch (error) {
      failed = true;
      console.error(error);
      throw error;
    }
  }
}));
console.log("COMPLETE", Object.fromEntries((Object.keys(saved) as Group[]).map((group) => [group, Object.keys(saved[group]).length])));
