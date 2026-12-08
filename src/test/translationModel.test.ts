// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { streamChatCompletion } from '@lovable.dev/ai-gateway';
import { execFileSync } from 'node:child_process';
import { TRANSLATION_MODEL, translationJson } from '../../scripts/localization/translationModel';
import { readFileSync } from 'node:fs';

vi.mock('@lovable.dev/ai-gateway', () => ({ streamChatCompletion: vi.fn() }));
vi.mock('node:child_process', () => ({ execFileSync: vi.fn(() => '') }));

describe('Gemini bulk translation transport', () => {
  beforeEach(() => vi.clearAllMocks());
  const stream = (reason: 'stop' | 'length' | 'content_filter' | null = 'stop', content = '{"translations":["中文"]}'): Awaited<ReturnType<typeof streamChatCompletion>> => ({
    async *[Symbol.asyncIterator]() {
      const metadata = { id: 'test', model: TRANSLATION_MODEL, created: 0, object: 'chat.completion.chunk' as const };
      yield { ...metadata, choices: [{ index: 0, delta: { content }, finish_reason: null }] };
      yield { ...metadata, choices: [{ index: 0, delta: {}, finish_reason: reason }] };
      yield { ...metadata, choices: [], usage: { prompt_tokens: 123, completion_tokens: 45, total_tokens: 168 } };
    },
    toResponse: () => new Response(),
  });
  it('uses Gemini 3.8 structured streaming and logs its actual model and terminal tokens once', async () => {
    vi.mocked(streamChatCompletion).mockResolvedValue(stream());
    expect(await translationJson('Return JSON only.', ['English'], 'localization-test')).toBe('{"translations":["中文"]}');
    expect(streamChatCompletion).toHaveBeenCalledWith(expect.objectContaining({
      model: 'google/gemini-3.8-flash', reasoning_effort: 'low', stream_options: { include_usage: true },
      response_format: expect.objectContaining({ type: 'json_schema' }),
    }));
    expect(execFileSync).toHaveBeenCalledTimes(1);
    const logged = String(vi.mocked(execFileSync).mock.calls[0]?.[2]?.input);
    expect(logged).toContain(`"${TRANSLATION_MODEL}","123","45","168"`);
    expect(logged).not.toContain('中文');
  });
  it.each(['length', 'content_filter', null] as const)('rejects an incomplete finish (%s) without replay', async reason => {
    vi.mocked(streamChatCompletion).mockResolvedValue(stream(reason));
    await expect(translationJson('Return JSON.', ['English'], 'localization-test')).rejects.toThrow();
    expect(streamChatCompletion).toHaveBeenCalledTimes(1);
  });
  it('routes every existing translation generator through the shared model without changing import approval', () => {
    for (const name of ['translate-french', 'translate-product-descriptions-french', 'translate-product-descriptions-chinese', 'translate-chinese-interface-copy', 'translate-chinese-document-copy']) {
      const source = readFileSync(`scripts/localization/${name}.ts`, 'utf8');
      expect(source).toContain('await translationJson(');
      expect(source).not.toContain('streamResponse');
    }
  });
  it('rejects a removed HTML entity rather than accepting altered formatting', async () => {
    vi.mocked(streamChatCompletion).mockResolvedValue(stream());
    await expect(translationJson('Return JSON.', ['Save &amp; share'], 'localization-test')).rejects.toThrow('HTML entity missing');
    expect(streamChatCompletion).toHaveBeenCalledWith(expect.objectContaining({
      messages: expect.arrayContaining([expect.objectContaining({ content: '["Save __MA_ENTITY_0__ share"]' })]),
    }));
  });
  it('restores original HTML entities exactly without changing their count', async () => {
    vi.mocked(streamChatCompletion).mockResolvedValue(stream('stop', '{"translations":["保存 __MA_ENTITY_0__ 分享"]}'));
    expect(JSON.parse(await translationJson('Return JSON.', ['Save &amp; share'], 'localization-test')).translations).toEqual(['保存 &amp; 分享']);
  });
});