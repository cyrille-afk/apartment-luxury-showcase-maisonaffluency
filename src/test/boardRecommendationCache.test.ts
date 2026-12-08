import { describe, expect, it } from 'vitest'
import { recommendationCacheKey, useRecommendationCache } from '../../supabase/functions/board-recommendations/cache'

describe('recommendation set cache', () => {
  it('reuses the exact sorted product set independent of duplicate rows or order', async () => {
    expect(await recommendationCacheKey(['b', 'a', 'a'])).toBe(await recommendationCacheKey(['a', 'b']))
  })
  it('invalidates when items change', async () => {
    expect(await recommendationCacheKey(['a', 'b'])).not.toBe(await recommendationCacheKey(['a', 'c']))
  })
  it('isolates differing room, constraints, anchors and pool inputs', async () => {
    const base = await recommendationCacheKey(['a'])
    for (const options of [{ room_type: 'dining' }, { constraints: { category: 'Rugs' } }, { anchor_ids: ['a'] }, { include_pool: true }]) {
      expect(await recommendationCacheKey(['a'], options)).not.toBe(base)
    }
  })
  it('keeps cached empty results and only bypasses on explicit refresh', () => {
    expect(useRecommendationCache([])).toBe(true)
    expect(useRecommendationCache([{ product_id: 'a' }], false)).toBe(true)
    expect(useRecommendationCache([{ product_id: 'a' }], true)).toBe(false)
    expect(useRecommendationCache(null)).toBe(false)
  })
})