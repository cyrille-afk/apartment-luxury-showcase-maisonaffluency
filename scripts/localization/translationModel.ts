import { streamChatCompletion } from '@lovable.dev/ai-gateway';
import { trackedTranslationStream } from './aiUsage';

export const TRANSLATION_MODEL = 'google/gemini-3.8-flash' as const;

/** Sandbox-only translation transport. Callers retain their own integrity checks. */
export async function translationJson(prompt: string, texts: string[], feature: string): Promise<string> {
  const entities = texts.map(() => new Map<string, string>());
  const protectedTexts = texts.map((text, index) => text.replace(/&(?:#[0-9]+|#x[0-9a-f]+|[a-z][a-z0-9]+);/gi, entity => {
    const token = `__MA_ENTITY_${entities[index]!.size}__`;
    entities[index]!.set(token, entity);
    return token;
  }));
  const glossary = ' This is furniture selection, not an art exhibition. In French translate curation as sélection, not curation. In Simplified Chinese translate curation as 选品, proposal as 方案, access code as 访问码, and current invitation as 有效邀请. Translate "proposal requested" as 已申请方案, never 已请求方案; "Selection locked · proposal requested and PDF downloaded." must be 选品已锁定 · 已申请方案并下载 PDF。 Translate furniture collection piece counts using 件单品, never 件作品; preserve the original count placeholder unchanged. Preserve every __MA_ENTITY_n__ token exactly once unchanged; it represents original HTML formatting. Preserve PDF and other technical abbreviations.';
  const stream = trackedTranslationStream(() => streamChatCompletion({
    model: TRANSLATION_MODEL,
    reasoning_effort: 'low',
    messages: [{ role: 'system', content: prompt + glossary }, { role: 'user', content: JSON.stringify(protectedTexts) }],
    response_format: { type: 'json_schema', json_schema: {
      name: 'translations', strict: true,
      schema: { type: 'object', properties: { translations: { type: 'array', items: { type: 'string' } } }, required: ['translations'], additionalProperties: false },
    } },
    stream_options: { include_usage: true },
  }), feature, TRANSLATION_MODEL);
  let output = '';
  let completed = false;
  let failure: string | undefined;
  for await (const event of stream) {
    for (const choice of event.choices) {
      if (choice.delta.refusal) failure = 'Translation refused';
      output += choice.delta.content ?? '';
      if (choice.finish_reason === 'stop') completed = true;
      else if (choice.finish_reason) failure = `Incomplete translation: ${choice.finish_reason}`;
    }
  }
  if (failure) throw new Error(failure);
  if (!completed) throw new Error('Translation ended without confirmed completion');
  const parsed: unknown = JSON.parse(output);
  if (!parsed || typeof parsed !== 'object' || !('translations' in parsed) || !Array.isArray(parsed.translations) || parsed.translations.length !== texts.length) throw new Error('Translation count mismatch');
  const translations = parsed.translations.map((value: unknown, index: number) => {
    if (typeof value !== 'string' || !value.trim()) throw new Error('Empty translation');
    let restored = value;
    for (const [token, entity] of entities[index]!) {
      if (restored.split(token).length !== 2) throw new Error('HTML entity missing or duplicated');
      restored = restored.replace(token, entity);
    }
    if (/__MA_ENTITY_\d+__/.test(restored)) throw new Error('Unexpected HTML entity token');
    return restored;
  });
  return JSON.stringify({ translations });
}