/** Stable input identity: neither item order nor duplicate rows changes the set. */
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') return Object.fromEntries(
    Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, canonical(v)]),
  )
  return value
}

export async function recommendationCacheKey(ids: string[], options: Record<string, unknown> = {}): Promise<string> {
  const normalized = { ...options, anchor_ids: [...new Set((options.anchor_ids as string[] | undefined) || [])].sort() }
  const text = JSON.stringify(canonical({ version: 1, product_ids: [...new Set(ids)].sort(), options: normalized }))
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

export function useRecommendationCache(value: unknown, forceRefresh?: boolean): boolean {
  return forceRefresh !== true && Array.isArray(value)
}