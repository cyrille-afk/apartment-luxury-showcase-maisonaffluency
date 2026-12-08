/** Runtime-neutral usage capture; never retains prompts, responses or credentials. */
export interface TokenUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
  prompt_tokens_details?: { cached_tokens?: number; cache_write_tokens?: number };
}
export interface UsageRecord {
  feature: string;
  model: string;
  usage?: TokenUsage | null;
  status?: 'ok' | 'error';
  errorCode?: string | null;
  latencyMs?: number;
}
type Logger = (record: UsageRecord) => Promise<void>;
type ObjectValue = Record<string, unknown>;
const object = (value: unknown): ObjectValue => value && typeof value === 'object' ? value as ObjectValue : {};
const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0;

export function normalizeUsage(value: unknown): TokenUsage | null {
  const usage = object(value);
  if (!('input_tokens' in usage) && !('prompt_tokens' in usage)) return null;
  const input = number(usage.input_tokens ?? usage.prompt_tokens);
  const output = number(usage.output_tokens ?? usage.completion_tokens);
  const details = object(usage.input_tokens_details ?? usage.prompt_tokens_details);
  return { prompt_tokens: input, completion_tokens: output, total_tokens: number(usage.total_tokens ?? input + output),
    prompt_tokens_details: { cached_tokens: number(details.cached_tokens), cache_write_tokens: number(details.cache_write_tokens) } };
}

export function createUsageRecorder(feature: string, model: string, logger: Logger) {
  let usage: TokenUsage | null = null;
  let completed = false;
  let errorCode: string | null = null;
  let logged = false;
  const started = Date.now();
  return {
    event(value: unknown) {
      const event = object(value);
      const response = object(event.response);
      usage = normalizeUsage(response.usage ?? event.usage) ?? usage;
      if (event.type === 'response.completed' || event.usage || event.type === 'response.incomplete') completed = true;
      if (event.type === 'response.failed' || event.type === 'response.incomplete' || event.type === 'error') errorCode = String(event.type);
    },
    async finish(error?: string) {
      if (logged) return;
      logged = true;
      const code = error || errorCode || (!completed ? 'usage_unconfirmed' : null);
      try { await logger({ feature, model, usage, status: code ? 'error' : 'ok', errorCode: code, latencyMs: Date.now() - started }); } catch { /* telemetry cannot break generation */ }
    },
  };
}

/** Decorates existing transport without altering models, requests, retries or response bytes. */
export function usageTrackedFetch(feature: string, logger: Logger, transport: typeof fetch = fetch): typeof fetch {
  return async (input, init) => {
    let model = '';
    try { model = String(object(JSON.parse(String(init?.body ?? '{}'))).model ?? ''); } catch { /* not a model request */ }
    if (!model) return transport(input, init);
    const record = createUsageRecorder(feature, model, logger);
    let response: Response;
    try { response = await transport(input, init); }
    catch (error) { await record.finish('transport_error'); throw error; }
    if (!response.ok) { await record.finish(`http_${response.status}`); return response; }
    if (!response.body || !response.headers.get('Content-Type')?.includes('text/event-stream')) {
      try { record.event(await response.clone().json()); } catch { /* unknown usage */ }
      await record.finish();
      return response;
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = '';
    const capture = (text: string, final = false) => {
      pending += text;
      const lines = pending.split('\n');
      pending = final ? '' : lines.pop() ?? '';
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        try { record.event(JSON.parse(line.slice(5).trim())); } catch { /* keepalive */ }
      }
    };
    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const { done, value } = await reader.read();
          if (done) { capture(decoder.decode(), true); await record.finish(); controller.close(); return; }
          capture(decoder.decode(value, { stream: true }));
          controller.enqueue(value);
        } catch (error) { await record.finish('stream_error'); controller.error(error); }
      },
      async cancel(reason) { await record.finish('cancelled'); await reader.cancel(reason); },
    });
    return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
  };
}