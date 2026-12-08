// Shared helper: log a Lovable AI Gateway call to ai_usage_events.
// Await before ending server work; never throws or interrupts the caller.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

// Estimated USD per 1M tokens (input / output). Update when Lovable pricing changes.
// Image models are billed as a flat per-image cost recorded in `flatPerCall`.
import { estimateCostUsd } from "./aiUsagePricing.ts";
export { estimateCostUsd } from "./aiUsagePricing.ts";

export interface LogAiUsageInput {
  feature: string;
  model: string;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
    prompt_tokens_details?: { cached_tokens?: number; cache_write_tokens?: number };
  } | null;
  status?: "ok" | "error";
  errorCode?: string | null;
  userId?: string | null;
  latencyMs?: number | null;
  /** True when the response was served from `ai_response_cache` (zero upstream cost). */
  cached?: boolean;
  /** SHA-256 of the rendered prompt — see `_shared/prompts.ts#hashPrompt`. */
  promptHash?: string | null;
  /** Tier label from MODEL_TIERS: 'cheap' | 'balanced' | 'strong' | 'image'. */
  tier?: string | null;
}

export async function logAiUsage(input: LogAiUsageInput): Promise<void> {
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return;

    const prompt = input.usage?.prompt_tokens ?? 0;
    const completion = input.usage?.completion_tokens ?? 0;
    const total = input.usage?.total_tokens ?? prompt + completion;
    // Cached responses cost nothing upstream.
    const cost = input.cached ? 0 : estimateCostUsd(input.model, prompt, completion, input.usage?.prompt_tokens_details?.cached_tokens, input.usage?.prompt_tokens_details?.cache_write_tokens);

    const sb = createClient(url, key, { auth: { persistSession: false } });
    const { error } = await sb.from("ai_usage_events").insert({
      feature: input.feature,
      model: input.model,
      prompt_tokens: prompt,
      completion_tokens: completion,
      total_tokens: total,
      estimated_cost_usd: cost,
      user_id: input.userId ?? null,
      status: input.status ?? "ok",
      error_code: input.errorCode ?? null,
      latency_ms: input.latencyMs ?? null,
      cached: input.cached ?? false,
      prompt_hash: input.promptHash ?? null,
      tier: input.tier ?? null,
    });
    if (error) console.warn("AI usage record could not be saved", error.code);
  } catch (_e) {
    // Never let logging break the caller.
  }
}
