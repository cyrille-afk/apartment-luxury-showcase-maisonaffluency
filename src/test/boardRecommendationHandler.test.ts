// @vitest-environment node
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as relevance from '../../supabase/functions/board-recommendations/relevance';
import * as identity from '../../supabase/functions/board-recommendations/productIdentity';
import { isValidatedRecommendation } from '../../supabase/functions/board-recommendations/catalogueValidation';
import { recommendationCacheKey, useRecommendationCache } from '../../supabase/functions/board-recommendations/cache';

describe('recommendation handler cache behavior', () => {
  let handler: (request: Request) => Promise<Response>;
  let cache: Map<string, unknown>;
  let ai: ReturnType<typeof vi.fn>;
  let hidden: boolean;
  const anchor = { id: 'sofa', title: 'Saved Sofa', category: 'Seating', subcategory: 'Sofas', materials: 'oak', designer_id: 'maker', image_url: 'https://example.test/sofa.jpg', is_hidden: false };
  const candidate = { id: 'lamp', title: 'Catalogue Lamp', category: 'Lighting', subcategory: 'Floor Lamps', materials: 'oak', designer_id: 'maker', image_url: 'https://example.test/lamp.jpg', is_hidden: false };

  beforeEach(() => {
    cache = new Map(); hidden = false;
    ai = vi.fn(async () => Response.json({ choices: [{ message: { content: '{"recommendations":[{"index":0,"score":80,"reason":"Balances the Saved Sofa with an oak lighting layer.","anchors":[0]}]}' } }], usage: { prompt_tokens: 100, completion_tokens: 30 } }));
    const createClient = () => ({
      auth: { getClaims: async (token: string) => ({ data: { claims: { sub: token } } }) },
      from(table: string) {
        let ids: string[] | null = null;
        const filters: Record<string, unknown> = {};
        const query = {
          select() { return query; }, eq(key: string, value: unknown) { filters[key] = value; return query; },
          in(_key: string, values: string[]) { ids = values; return query; }, not() { return query; }, order() { return query; },
          range() { return query; }, maybeSingle() { return query; },
          upsert(row: { user_id: string; cache_key: string; recommendations: unknown }) { cache.set(row.user_id + row.cache_key, row.recommendations); return Promise.resolve({ error: null }); },
          then(resolve: (value: unknown) => unknown) {
            if (table === 'board_recommendation_cache') { const value = cache.get(String(filters.user_id) + String(filters.cache_key)); return Promise.resolve(resolve({ data: value === undefined ? null : { recommendations: value }, error: null })); }
            let rows: Record<string, unknown>[] = table === 'designers' ? [{ id: 'maker', name: 'Published Maker' }] : table === 'designer_curator_picks' ? [anchor, { ...candidate, is_hidden: hidden }] : [];
            if (ids) rows = rows.filter(row => ids!.includes(String(row.id)));
            rows = rows.filter(row => Object.entries(filters).every(([key, value]) => row[key] === value));
            return Promise.resolve(resolve({ data: rows, error: null }));
          },
        };
        return query;
      },
    });
    const source = readFileSync('supabase/functions/board-recommendations/index.ts', 'utf8').replace(/^import .*\n/gm, '');
    const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
    const dependencies = { createClient, ...relevance, ...identity, isValidatedRecommendation, applyHardConstraints: (q: unknown) => q,
      logAiUsage: vi.fn(async () => {}), modelFor: () => 'existing-model', tokenBudget: () => 768, recommendationCacheKey, useRecommendationCache,
      Deno: { env: { get: () => 'test' }, serve: (fn: typeof handler) => { handler = fn; } }, fetch: ai,
      console: { log() {}, error() {} },
    };
    new Function(...Object.keys(dependencies), compiled)(...Object.values(dependencies));
  });
  const request = (ids: string[], refresh = false, user = 'owner') => new Request('https://example.test', { method: 'POST', headers: { Authorization: `Bearer ${user}` }, body: JSON.stringify({ product_ids: ids, source: 'mood_board', force_refresh: refresh }) });

  it('calls AI once, then reuses the same set on later loads and item reordering', async () => {
    const first = await (await handler(request(['sofa']))).json();
    expect(first.recommendations).toHaveLength(1);
    expect(first.cached).toBe(false);
    const second = await (await handler(request(['sofa', 'sofa']))).json();
    expect(second.cached).toBe(true);
    expect(second.recommendations).toEqual(first.recommendations);
    expect(ai).toHaveBeenCalledTimes(1);
  });
  it('regenerates only on explicit refresh or changed products', async () => {
    await handler(request(['sofa'])); await handler(request(['sofa'], true));
    expect(ai).toHaveBeenCalledTimes(2);
    await handler(request(['sofa', 'changed']));
    expect(ai).toHaveBeenCalledTimes(3);
  });
  it('never shares cache entries across accounts', async () => {
    await handler(request(['sofa'])); await handler(request(['sofa'], false, 'other'));
    expect(ai).toHaveBeenCalledTimes(2);
  });
  it('revalidates hidden catalogue rows even on a cache hit', async () => {
    await handler(request(['sofa'])); hidden = true;
    const result = await (await handler(request(['sofa']))).json();
    expect(result.recommendations).toEqual([]);
    expect(ai).toHaveBeenCalledTimes(1);
  });
  it('rejects signed-out requests before reading cache or calling AI', async () => {
    const result = await handler(new Request('https://example.test', { method: 'POST', body: JSON.stringify({ product_ids: ['sofa'] }) }));
    expect(result.status).toBe(401); expect(ai).not.toHaveBeenCalled();
  });
});