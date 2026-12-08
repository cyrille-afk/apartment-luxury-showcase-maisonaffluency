// Provider-list USD estimates, not actual credit deductions. Astra: https://developers.openai.com/api/docs/pricing (verified 2026-12-08).
const MODEL_PRICING: Record<
  string,
  { in?: number; out?: number; flatPerCall?: number }
> = {
  "google/gemini-3-flash-preview": { in: 0.075, out: 0.3 },
  "google/gemini-3.5-flash": { in: 0.1, out: 0.4 },
  "google/gemini-3.1-flash-lite": { in: 0.05, out: 0.2 },
  "google/gemini-3.1-pro-preview": { in: 1.25, out: 5 },
  "google/gemini-2.5-flash": { in: 0.075, out: 0.3 },
  "google/gemini-2.5-flash-lite": { in: 0.04, out: 0.15 },
  "google/gemini-2.5-pro": { in: 1.25, out: 5 },
  "google/gemini-2.5-flash-image": { flatPerCall: 0.039 },
  "google/gemini-3-flash-preview-image": { flatPerCall: 0.039 },
  "google/gemini-3.1-flash-image": { flatPerCall: 0.039 },
  "google/gemini-3-pro-image": { flatPerCall: 0.12 },
  "openai/gpt-6-astra": { in: 10, out: 50 },
  "openai/text-embedding-3-small": { in: 0.02, out: 0 },
  "openai/gpt-5": { in: 1.25, out: 10 },
  "openai/gpt-5-mini": { in: 0.25, out: 2 },
  "openai/gpt-5-nano": { in: 0.05, out: 0.4 },
  "openai/gpt-5.2": { in: 1.25, out: 10 },
  "openai/gpt-5.4": { in: 2, out: 12 },
  "openai/gpt-5.4-mini": { in: 0.4, out: 3 },
  "openai/gpt-5.4-nano": { in: 0.1, out: 0.6 },
  "openai/gpt-5.4-pro": { in: 5, out: 20 },
  "openai/gpt-5.5": { in: 2.5, out: 15 },
  "openai/gpt-5.5-pro": { in: 6, out: 24 },
};

export function estimateCostUsd(
  model: string,
  promptTokens: number,
  completionTokens: number,
  cachedTokens = 0,
  cacheWriteTokens = 0,
): number {
  if (model === "openai/gpt-6-astra") {
    const large = promptTokens > 272_000;
    const cached = Math.min(promptTokens, Math.max(0, cachedTokens));
    const written = Math.min(promptTokens - cached, Math.max(0, cacheWriteTokens));
    return Number((((promptTokens - cached - written) * (large ? 20 : 10)
      + cached * (large ? 2 : 1) + written * (large ? 25 : 12.5)
      + completionTokens * (large ? 75 : 50)) / 1_000_000).toFixed(6));
  }
  const p = MODEL_PRICING[model];
  if (!p) return 0;
  if (p.flatPerCall) return p.flatPerCall;
  const inCost = ((p.in ?? 0) * promptTokens) / 1_000_000;
  const outCost = ((p.out ?? 0) * completionTokens) / 1_000_000;
  return Number((inCost + outCost).toFixed(6));
}

