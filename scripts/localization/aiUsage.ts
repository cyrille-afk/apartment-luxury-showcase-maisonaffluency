/** One-off jobs use managed sandbox SQL, never a browser or a service-role secret. */
import { appendFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createUsageRecorder, type UsageRecord } from '../../supabase/functions/_shared/usageTracking';
import { estimateCostUsd } from '../../supabase/functions/_shared/aiUsagePricing';

export async function logAiUsage(input: UsageRecord): Promise<void> {
  const prompt = input.usage?.prompt_tokens ?? 0;
  const completion = input.usage?.completion_tokens ?? 0;
  const row = {
    feature: input.feature, model: input.model, prompt_tokens: prompt, completion_tokens: completion,
    total_tokens: input.usage?.total_tokens ?? prompt + completion,
    estimated_cost_usd: estimateCostUsd(input.model, prompt, completion,
      input.usage?.prompt_tokens_details?.cached_tokens, input.usage?.prompt_tokens_details?.cache_write_tokens),
    status: input.status ?? 'ok', error_code: input.errorCode ?? null, latency_ms: input.latencyMs ?? null,
  };
  try {
    const csv = Object.values(row).map(value => value === null ? '' : '"' + String(value).replaceAll('"', '""') + '"').join(',') + '\n';
    execFileSync('psql', ['-v', 'ON_ERROR_STOP=1', '-c', `COPY public.ai_usage_events (${Object.keys(row).join(',')}) FROM STDIN WITH (FORMAT csv)`], { input: csv, stdio: ['pipe', 'pipe', 'pipe'] });
  } catch {
    mkdirSync('.localization-cache', { recursive: true });
    appendFileSync('.localization-cache/unsaved-ai-usage.jsonl', JSON.stringify(row) + '\n');
    console.warn('AI usage write failed; saved a local usage-only record for recovery.');
  }
}

export async function* trackedTranslationStream<T extends { type: string }>(create: () => Promise<AsyncIterable<T>>, feature: string): AsyncGenerator<T> {
  const recorder = createUsageRecorder(feature, 'openai/gpt-6-astra', logAiUsage);
  let failure: string | undefined;
  try {
    for await (const event of await create()) { recorder.event(event); yield event; }
  } catch (error) { failure = 'translation_stream_error'; throw error; }
  finally { await recorder.finish(failure); }
}