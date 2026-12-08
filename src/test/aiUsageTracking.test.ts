// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createUsageRecorder, normalizeUsage, usageTrackedFetch, type UsageRecord } from '../../supabase/functions/_shared/usageTracking';
import { estimateCostUsd } from '../../supabase/functions/_shared/aiUsagePricing';

describe('provider-list Astra estimates', () => {
  it('uses verified standard input/output pricing, not zero', () => {
    expect(estimateCostUsd('openai/gpt-6-astra', 1000, 1000)).toBe(0.06);
  });
  it('switches at the 272k input context boundary', () => {
    expect(estimateCostUsd('openai/gpt-6-astra', 272000, 1000)).toBe(2.77);
    expect(estimateCostUsd('openai/gpt-6-astra', 272001, 1000)).toBe(5.51502);
  });
  it('honors cached-input and cache-write pricing without charging input twice', () => {
    expect(estimateCostUsd('openai/gpt-6-astra', 1000, 100, 500, 200)).toBe(0.011);
  });
  it('records embeddings as input-only and preserves existing model estimates', () => {
    expect(estimateCostUsd('openai/text-embedding-3-small', 1000, 0)).toBe(0.00002);
    expect(estimateCostUsd('google/gemini-3.5-flash', 1000, 1000)).toBe(0.0005);
  });
});

describe('AI usage transport recording', () => {
  it('normalizes response and embedding token fields', () => {
    expect(normalizeUsage({ input_tokens: 12, output_tokens: 4, total_tokens: 16, input_tokens_details: { cached_tokens: 5 } }))
      .toMatchObject({ prompt_tokens: 12, completion_tokens: 4, total_tokens: 16, prompt_tokens_details: { cached_tokens: 5 } });
    expect(normalizeUsage({ prompt_tokens: 10, total_tokens: 10 })).toMatchObject({ completion_tokens: 0 });
  });
  it('records JSON usage once before application parsing and preserves the response', async () => {
    const log = vi.fn(async (_input: UsageRecord) => {});
    const body = { usage: { prompt_tokens: 12, completion_tokens: 4, total_tokens: 16 }, choices: [] };
    const fetcher = usageTrackedFetch('ingest-leads', log, vi.fn(async () => Response.json(body)));
    const response = await fetcher('https://example.test', { body: JSON.stringify({ model: 'openai/gpt-6-astra' }) });
    expect(await response.json()).toEqual(body);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]?.[0]).toMatchObject({ status: 'ok', usage: { prompt_tokens: 12 } });
  });
  it('captures split terminal SSE frames and the final unterminated line unchanged', async () => {
    const log = vi.fn(async (_input: UsageRecord) => {});
    const text = 'data: {"type":"response.output_text.delta","delta":"bonjour"}\n\ndata: {"type":"response.completed","response":{"usage":{"input_tokens":21,"output_tokens":7,"total_tokens":28}}}';
    const bytes = new TextEncoder().encode(text);
    const stream = new ReadableStream({ start(c) { for (let i = 0; i < bytes.length; i += 7) c.enqueue(bytes.slice(i, i + 7)); c.close(); } });
    const fetcher = usageTrackedFetch('trade-radar', log, vi.fn(async () => new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } })));
    const response = await fetcher('https://example.test', { body: JSON.stringify({ model: 'openai/gpt-6-astra' }) });
    expect(await response.text()).toBe(text);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]?.[0]).toMatchObject({ status: 'ok', usage: { prompt_tokens: 21, completion_tokens: 7 } });
  });
  it('captures the Gemini chat final usage chunk', async () => {
    const log = vi.fn(async (_input: UsageRecord) => {});
    const fetcher = usageTrackedFetch('concierge-public-stream', log, vi.fn(async () => new Response('data: {"choices":[],"usage":{"prompt_tokens":33,"completion_tokens":8,"total_tokens":41}}\n\ndata: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } })));
    await (await fetcher('https://example.test', { body: JSON.stringify({ model: 'google/gemini-3.5-flash' }) })).text();
    expect(log.mock.calls[0]?.[0]).toMatchObject({ status: 'ok', usage: { total_tokens: 41 } });
  });
  it('records failures without automatically retrying inference', async () => {
    const log = vi.fn(async (_input: UsageRecord) => {});
    const transport = vi.fn(async () => new Response('unavailable', { status: 503 }));
    await usageTrackedFetch('embed-product', log, transport)('https://example.test', { body: JSON.stringify({ model: 'openai/gpt-6-astra' }) });
    expect(transport).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]?.[0]).toMatchObject({ status: 'error', errorCode: 'http_503' });
  });
  it('records usage once even when a failed stream has final usage and cleanup repeats', async () => {
    const log = vi.fn(async (_input: UsageRecord) => {});
    const recorder = createUsageRecorder('localization-test', 'openai/gpt-6-astra', log);
    recorder.event({ type: 'response.failed', response: { usage: { input_tokens: 42, output_tokens: 2 } } });
    await recorder.finish(); await recorder.finish();
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]?.[0]).toMatchObject({ status: 'error', usage: { prompt_tokens: 42 } });
  });
  it('does not report an interrupted stream as successful zero-token generation', async () => {
    const log = vi.fn(async (_input: UsageRecord) => {});
    const recorder = createUsageRecorder('test', 'openai/gpt-6-astra', log);
    await recorder.finish();
    expect(log.mock.calls[0]?.[0]).toMatchObject({ status: 'error', errorCode: 'usage_unconfirmed', usage: null });
  });
  it('does not expose prompts or let logging failures break the response', async () => {
    const log = vi.fn(async (_input: UsageRecord) => { throw new Error('logging unavailable'); });
    const fetcher = usageTrackedFetch('test', log, vi.fn(async () => Response.json({ usage: { prompt_tokens: 1 } })));
    const response = await fetcher('https://example.test', { body: JSON.stringify({ model: 'openai/gpt-6-astra', input: 'private text' }) });
    expect(response.status).toBe(200);
    expect(JSON.stringify(log.mock.calls)).not.toContain('private text');
  });
});