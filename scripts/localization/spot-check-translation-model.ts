/** Explicit 20-string review only: no bulk generation or translation publication. */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { FRENCH_TRADE_TEXT } from '../../src/lib/frenchTradeTranslations';
import { CHINESE_TRADE_TEXT } from '../../src/lib/chineseTradeTranslations';
import { FRENCH_VIEWING_ROOM_TEXT } from '../../src/lib/frenchViewingRoomTranslations';
import { CHINESE_VIEWING_ROOM_TEXT } from '../../src/lib/chineseViewingRoomTranslations';
import { FRENCH_REMAINING_TEXT } from '../../src/lib/frenchRemainingTranslations';
import { CHINESE_REMAINING_TEXT } from '../../src/lib/chineseRemainingTranslations';
import { protectDesignerContent, restoreDesignerContent } from '../../src/lib/designerContentTranslation';
import { TRANSLATION_MODEL, translationJson } from './translationModel';

const keys = [
  'Curation Breakdown',
  'e.g. Warm minimalism, neutral tones, budget €50,000',
  'Save &amp; share',
  'Review & Lock Proposal',
  'Selection locked · proposal requested and PDF downloaded.',
  'A fresh 6-digit access code has been generated and sent to __MA_VALUE_0__ if this address is invited. Enter it below within 10 minutes.',
  'Curated __MA_VALUE_0__ Collection · __MA_VALUE_1__ Pieces',
  'Please request a current invitation from your Maison Affluency contact.',
  'This password reset link is no longer valid. Please request a new one.',
  'Reset Password — Maison Affluency',
];
const dictionaries = {
  fr: { ...FRENCH_TRADE_TEXT, ...FRENCH_VIEWING_ROOM_TEXT, ...FRENCH_REMAINING_TEXT },
  'zh-CN': { ...CHINESE_TRADE_TEXT, ...CHINESE_VIEWING_ROOM_TEXT, ...CHINESE_REMAINING_TEXT },
};
mkdirSync('.localization-cache', { recursive: true });
for (const language of ['fr', 'zh-CN'] as const) {
  const checkpoint = `.localization-cache/gemini-3.8-spot-check-v2-${language}.json`;
  if (existsSync(checkpoint)) { console.log(`Reusing reviewed draft ${checkpoint}`); continue; }
  const originals = keys.map(source => {
    const astra = dictionaries[language][source];
    if (!astra || astra === source) throw new Error(`Missing saved Astra baseline: ${source}`);
    return { source, astra };
  });
  const protectedTexts = keys.map(source => protectDesignerContent(source, [
    'Maison Affluency', 'Felix', ...source.match(/__MA_VALUE_\d+__/g) ?? [],
    ...source.match(/(?:[$€£¥])?\d+(?:[.,]\d+)*/g) ?? [],
  ]));
  const prompt = `Translate each Maison Affluency interface string into fluent, faithful ${language === 'fr' ? 'French' : 'Simplified Chinese'}. Preserve legal, financial and procurement meaning. Preserve every opaque __MA_PROTECTED_####__ token exactly once, HTML, punctuation around placeholders, and line breaks. Do not add information or omit instructions. Return JSON only, with a translations array in input order.`;
  const parsed: unknown = JSON.parse(await translationJson(prompt, protectedTexts.map(value => value.text), 'localization-model-spot-check'));
  if (!parsed || typeof parsed !== 'object' || !('translations' in parsed) || !Array.isArray(parsed.translations) || parsed.translations.length !== keys.length) throw new Error('Sample count mismatch');
  const rows = parsed.translations.map((value: unknown, index: number) => {
    if (typeof value !== 'string' || !value.trim()) throw new Error('Empty translation');
    const gemini = restoreDesignerContent(value, protectedTexts[index]!);
    return { ...originals[index]!, gemini, identical: gemini === originals[index]!.astra };
  });
  writeFileSync(checkpoint, JSON.stringify({ model: TRANSLATION_MODEL, language, rows }, null, 2));
  console.log(`Saved ${rows.length} ${language} samples; protected values passed.`);
}
for (const language of ['fr', 'zh-CN']) console.log(readFileSync(`.localization-cache/gemini-3.8-spot-check-v2-${language}.json`, 'utf8'));