// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { trackedTranslationStream, translationCostUsd } from '../../scripts/localization/aiUsage';

vi.mock('node:child_process', () => ({ execFileSync: vi.fn(() => '') }));

describe('one-off translation usage logging', () => {
  beforeEach(() => vi.clearAllMocks());
  it('estimates Gemini provider-list cost with cached tokens and the published January price change', () => {
    const record = { feature: 'localization-test', model: 'google/gemini-3.8-flash', usage: {
      prompt_tokens: 1000, completion_tokens: 1000, prompt_tokens_details: { cached_tokens: 500 },
    } };
    expect(translationCostUsd(record, Date.parse('2026-12-08T00:00:00Z'))).toBe(0.004163);
    expect(translationCostUsd(record, Date.parse('2027-01-01T00:00:00Z'))).toBe(0.008325);
  });
  it('keeps text intact and writes terminal token usage once per batch', async () => {
    const create = vi.fn(async () => (async function* () {
      yield { type: 'response.output_text.delta', delta: '翻译' };
      yield { type: 'response.completed', response: { usage: { input_tokens: 1000, output_tokens: 1000, total_tokens: 2000 } } };
    })());
    const events = [];
    for await (const event of trackedTranslationStream(create, 'localization-test')) events.push(event);
    expect(create).toHaveBeenCalledTimes(1);
    expect(events[0]).toMatchObject({ delta: '翻译' });
    expect(execFileSync).toHaveBeenCalledTimes(1);
    const input = String(vi.mocked(execFileSync).mock.calls[0]?.[2]?.input);
    expect(input).toContain('"1000","1000","2000","0.06","ok"');
    expect(input).not.toContain('翻译');
  });
  it('records a failed initiation without retrying or inventing tokens', async () => {
    const create = vi.fn(async (): Promise<AsyncIterable<{ type: string }>> => { throw new Error('gateway failure'); });
    await expect((async () => { for await (const _event of trackedTranslationStream(create, 'localization-test')) { /* drain */ } })()).rejects.toThrow('gateway failure');
    expect(create).toHaveBeenCalledTimes(1);
    expect(execFileSync).toHaveBeenCalledTimes(1);
    expect(String(vi.mocked(execFileSync).mock.calls[0]?.[2]?.input)).toContain('"0","0","0","0","error","translation_stream_error"');
  });
});