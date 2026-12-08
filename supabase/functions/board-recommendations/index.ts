import { createClient } from 'npm:@supabase/supabase-js@2'

import { rankCatalogCandidates, selectCandidateShortlist, summarizeBoardIntent, selectPairingReferences, isOverheadLighting } from './relevance.ts'
import { groupCatalogueProducts, productIdentity } from './productIdentity.ts'
import { isValidatedRecommendation } from './catalogueValidation.ts'
import { applyHardConstraints, type HardConstraints } from '../_shared/hardConstraints.ts'
import { logAiUsage } from '../_shared/aiUsage.ts'
import { modelFor, tokenBudget } from '../_shared/aiModels.ts'
import { recommendationCacheKey, useRecommendationCache } from './cache.ts'
import { normalizeReasonLanguage, translateReasons } from './reasonLanguage.ts'

const RECOMMENDATIONS_MODEL = modelFor('balanced')
const REASON_TRANSLATION_MODEL = modelFor('cheap')
const RECOMMENDATIONS_MAX_TOKENS = tokenBudget('extract')

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY')!
    const supabase = createClient(supabaseUrl, serviceRoleKey)

    const body = await req.json()
    const { board_id, product_ids, anchor_ids, room_type, source, constraints: explicitConstraints, include_pool, force_refresh, language: requestedLanguage } = body as {
      language?: string; board_id?: string; product_ids?: string[]; anchor_ids?: string[]; room_type?: string; source?: string; constraints?: HardConstraints; include_pool?: boolean; force_refresh?: boolean
    }

    // Require an authenticated caller for every code path. The previous
    // anonymous `product_ids` path let anyone on the internet trigger paid
    // Lovable AI inference and read service-role catalog data.
    let user: { id: string } | null = null
    const authHeader = req.headers.get('Authorization')
    if (authHeader) {
      const token = authHeader.replace(/^Bearer\s+/i, '')
      const anonClient = createClient(supabaseUrl, anonKey)
      const { data: claimsData } = await anonClient.auth.getClaims(token)
      const claims = claimsData?.claims as { sub?: string } | undefined
      if (claims?.sub) user = { id: claims.sub }
    }

    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    let boardTitle = 'Mood Board'
    let boardProductIds: string[] = []
    let cacheKey: string | null = null

    if (board_id) {
      const { data: board } = await supabase
        .from('client_boards')
        .select('id, title, user_id')
        .eq('id', board_id)
        .single()

      if (!board || board.user_id !== user.id) {
        return new Response(JSON.stringify({ error: 'Board not found' }), {
          status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      boardTitle = board.title
      cacheKey = board_id

      const { data: boardItems } = await supabase
        .from('client_board_items')
        .select('product_id')
        .eq('board_id', board_id)

      if (!boardItems || boardItems.length === 0) {
        return new Response(JSON.stringify({ recommendations: [], reason: 'Board has no items' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      boardProductIds = boardItems.map((i: any) => i.product_id)
    } else if (product_ids && Array.isArray(product_ids) && product_ids.length > 0) {
      boardProductIds = [...new Set(product_ids)]
      boardTitle = source === 'mood_board' ? 'Your Mood Board' : 'Selection'
    } else {
      return new Response(JSON.stringify({ error: 'board_id or product_ids required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    boardProductIds = [...new Set(boardProductIds)].sort()
    const reasonLanguage = normalizeReasonLanguage(requestedLanguage)
    const englishReasons = new Map<string, string>()
    const setCacheKey = await recommendationCacheKey(boardProductIds, {
      board_id: board_id || null, boardTitle, anchor_ids: anchor_ids || [],
      room_type: room_type || null, source: source || null,
      constraints: explicitConstraints || {}, include_pool: include_pool === true,
      ...(reasonLanguage === 'en' ? {} : { language: reasonLanguage }),
    })
    const { data: cachedSet, error: cacheReadError } = await supabase
      .from('board_recommendation_cache').select('recommendations')
      .eq('user_id', user.id).eq('cache_key', setCacheKey).maybeSingle()
    if (cacheReadError) throw cacheReadError
    const cacheHit = useRecommendationCache(cachedSet?.recommendations, force_refresh)

    // Full-pool readback uses bounded ID batches, avoiding oversized request URLs.
    const readIds = async (ids: string[], query: (batch: string[]) => any): Promise<any[]> => {
      const rows: any[] = []
      for (let offset = 0; offset < ids.length; offset += 100) {
        const { data, error } = await query(ids.slice(offset, offset + 100))
        if (error) throw error
        rows.push(...(data || []))
      }
      return rows
    }

    // Resolve every selected item using bounded ID batches.
    const tradeProducts = await readIds(boardProductIds, batch => supabase
      .from('trade_products')
      .select('id, product_name, brand_name, category, subcategory, materials, materials_description, description, dimensions, source_pick_id')
      .in('id', batch))

    const foundTradeIds = new Set((tradeProducts || []).map((p: any) => p.id))
    const missingIds = boardProductIds.filter(id => !foundTradeIds.has(id))

    let curatorProducts: any[] = []
    if (missingIds.length > 0) {
      curatorProducts = await readIds(missingIds, batch => supabase
        .from('designer_curator_picks')
        .select('id, title, subtitle, category, subcategory, materials, materials_description, description, dimensions, designer_id')
        .in('id', batch))
    }

    const curatorDesignerIds = [...new Set(curatorProducts.map((p: any) => p.designer_id))]
    let curatorDesignerMap = new Map<string, string>()
    if (curatorDesignerIds.length > 0) {
      const { data: designers } = await supabase.from('designers').select('id, name').in('id', curatorDesignerIds)
      curatorDesignerMap = new Map((designers || []).map((d: any) => [d.id, d.name]))
    }

    // Build board context with detailed info
    const boardItems = [
      ...(tradeProducts || []).map((p: any) => ({
        pinnedAnchor: Array.isArray(anchor_ids) && anchor_ids.includes(p.id),
        name: p.product_name, brand: p.brand_name,
        category: p.category, subcategory: p.subcategory || '', materials: p.materials || p.materials_description || 'not specified',
        description: p.description || '',
        dimensions: p.dimensions || '',
      })),
      ...curatorProducts.map((p: any) => ({
        pinnedAnchor: Array.isArray(anchor_ids) && anchor_ids.includes(p.id),
        name: p.title, brand: curatorDesignerMap.get(p.designer_id) || 'Unknown',
        category: p.category || '', subcategory: p.subcategory || '', materials: p.materials || p.materials_description || 'not specified',
        description: p.description || '', dimensions: p.dimensions || '',
      })),
    ]

    const boardContext = boardItems.map((p, i) =>
      `[B${i}] "${p.name}" by ${p.brand} — Category: ${p.category}, Subcategory: ${p.subcategory}, Materials: ${p.materials}${p.dimensions ? ', Dimensions: ' + p.dimensions : ''}, Editorial: ${p.description.slice(0, 600)}`
    ).join('\n')

    if (!boardContext.trim()) {
      return new Response(JSON.stringify({ recommendations: [], reason: 'No product details found' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    console.log('Board items:', JSON.stringify(boardItems))

    // Build catalog from both sources, excluding board items
    const boardTitles = new Set(boardItems.map(p => p.name?.toLowerCase()))

    // Hard-constraint pre-filter: explicit constraints (from caller) or
    // material/color tokens auto-derived from the board. The AI never sees
    // candidates that violate a listed color / material / category.
    // Board traits guide soft ranking; only explicit requests are hard filters.
    const hardConstraints: HardConstraints = explicitConstraints || {}
    console.log('Hard constraints applied:', JSON.stringify(hardConstraints))

    const readAll = async (query: any): Promise<any[]> => {
      const rows: any[] = []
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await query.range(offset, offset + 499)
        if (error) throw error
        rows.push(...(data || []))
        if (!data || data.length < 500) return rows
      }
    }
    let curatorQuery = supabase
      .from('designer_curator_picks')
      .select('id, title, subtitle, image_url, is_hidden, category, subcategory, materials, materials_description, description, dimensions, tags, designer_id')
      .eq('is_hidden', false)
      .not('image_url', 'is', null)
      .order('id')
    curatorQuery = applyHardConstraints(curatorQuery as any, hardConstraints, {
      text: ['title', 'subtitle', 'materials', 'category', 'subcategory'],
      category: 'category',
    })
    const catalog = await readAll(curatorQuery)

    const allDesignerIds = [...new Set((catalog || []).map((p: any) => p.designer_id))]
    const { data: allDesigners } = await supabase.from('designers').select('id, name').in('id', allDesignerIds)
    const designerMap = new Map((allDesigners || []).map((d: any) => [d.id, d.name]))
    const canonicalPickIds = new Set<string>(catalog.map((p: any) => p.id))
    const validCanonicalPickIds = new Set<string>(catalog.filter((p: any) =>
      isValidatedRecommendation({ ...p, source: 'curator', brand: designerMap.get(p.designer_id) }, canonicalPickIds)
    ).map((p: any) => p.id))

    let tradeQuery = supabase
      .from('trade_products')
      .select('id, product_name, brand_name, image_url, is_hidden, is_active, category, subcategory, materials, materials_description, description, dimensions, source_pick_id')
      .eq('is_active', true)
      .not('source_pick_id', 'is', null)
      .not('image_url', 'is', null)
      .eq('is_hidden', false)
      .order('id')
    tradeQuery = applyHardConstraints(tradeQuery as any, hardConstraints, {
      text: ['product_name', 'materials', 'category', 'subcategory'],
      brand: 'brand_name',
      category: 'category',
    })
    const tradeCatalog = await readAll(tradeQuery)

    const boardIdentities = new Set([
      ...(tradeProducts || []).map((p: any) => productIdentity({ ...p, source: 'trade' })),
      ...curatorProducts.map((p: any) => productIdentity({ ...p, source: 'curator' })),
    ])
    const availableCatalog = groupCatalogueProducts([
      ...(catalog || [])
        .filter((p: any) => validCanonicalPickIds.has(p.id))
        .filter((p: any) => !boardTitles.has(p.title?.toLowerCase()) && !boardProductIds.includes(p.id))
        .map((p: any) => ({
          id: p.id, title: p.title, category: p.category || '', materials: p.materials || p.materials_description || '',
          description: p.description || '', dimensions: p.dimensions || '',
          subcategory: p.subcategory || '', tags: p.tags || [], brand: designerMap.get(p.designer_id) || '', source: 'curator' as const,
        })),
      ...(tradeCatalog || [])
        .filter((p: any) => isValidatedRecommendation({ ...p, source: 'trade', title: p.product_name, brand: p.brand_name }, validCanonicalPickIds))
        .filter((p: any) => !boardTitles.has(p.product_name?.toLowerCase()) && !boardProductIds.includes(p.id))
        .map((p: any) => ({
          id: p.id, source_pick_id: p.source_pick_id, title: p.product_name, category: p.category || '', materials: p.materials || p.materials_description || '',
          description: p.description || '',
          subcategory: p.subcategory || '', dimensions: p.dimensions || '', tags: [] as string[], brand: p.brand_name || '', source: 'trade' as const,
        })),
    ], boardIdentities)

    if (availableCatalog.length === 0) {
      return new Response(JSON.stringify({
        recommendations: [],
        applied_constraints: hardConstraints,
        reason: 'No catalog items match the current hard constraints',
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const boardIntent = summarizeBoardIntent(
      boardItems.map((item, index) => ({
        id: `board-${index}`,
        pinnedAnchor: item.pinnedAnchor,
        title: item.name,
        brand: item.brand,
        category: item.category,
        subcategory: item.subcategory,
        materials: item.materials,
        description: item.description,
        dimensions: item.dimensions,
      }))
    )

    const primaryAnchors = selectPairingReferences(boardItems.map((item, index) => ({
      id: `board-${index}`, title: item.name, brand: item.brand,
      pinnedAnchor: item.pinnedAnchor,
      category: item.category, subcategory: item.subcategory, materials: item.materials,
    })))
    const primaryAnchorIndices = new Set(primaryAnchors.map(item => Number(item.id.replace('board-', ''))))

    const rankedCatalog = rankCatalogCandidates(
      boardItems.map((item, index) => ({
        id: `board-${index}`,
        pinnedAnchor: item.pinnedAnchor,
        title: item.name,
        brand: item.brand,
        category: item.category,
        subcategory: item.subcategory,
        materials: item.materials,
        description: item.description,
        dimensions: item.dimensions,
      })),
      availableCatalog,
    )

    const shortlist = selectCandidateShortlist(rankedCatalog, 60)

    // Shuffle the entire shortlist so the AI sees candidates in a different order each refresh.
    // Pre-scores are still visible in the prompt, but positional bias drives variety.
    for (let i = shortlist.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shortlist[i], shortlist[j]] = [shortlist[j], shortlist[i]]
    }
    // Take only 30 random candidates so the AI must pick from a different subset each time
    const trimmed = [...selectCandidateShortlist(rankedCatalog, 8), ...shortlist]
      .filter((item, index, rows) => rows.findIndex(other => other.id === item.id) === index).slice(0, 30)

    if (trimmed.length === 0) {
      return new Response(JSON.stringify({ recommendations: [] }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const catalogList = trimmed.map((p, i) =>
      `${i}: "${p.title}" by ${p.brand} | Role: ${p.role} | Category: ${p.category || 'n/a'} | Materials: ${p.materials || 'n/a'} | Editorial: ${p.description?.slice(0, 400) || 'n/a'} | Fit: ${p.fitNote} | Pre-score: ${Math.round(p.score)}`
    ).join('\n')

    // Extract key materials and categories from board for the prompt
    const boardMaterials = boardItems.map(p => p.materials).filter(m => m !== 'not specified').join(', ')
    const boardCategories = boardItems.map(p => p.category).filter(Boolean).join(', ')

    const systemPrompt = `You are a senior interior design consultant for an elite trade clientele, curating items for a cohesive room scheme. You are selecting from a shortlist that has already been relevance-ranked for same-room pairing.

## How to select (in priority order):

1. FURNITURE ANCHORS FIRST — Use sofas, armchairs, lounge chairs and dining tables before lighting. When furniture is present, never make a lighting fixture the primary anchor. Choose only from the reference indices provided below. On an overhead-lighting-only board, the fixture is an architectural reference, NOT floor furniture: prioritize dining tables, dining chairs, sideboards and consoles beneath/in the room below it.
2. DIRECT PAIRING — Choose items that directly pair with a specific board item in the same room. A dining table needs dining chairs, pendant lighting, a sideboard, a rug. A chair needs a side table, floor lamp, rug, or sofa context.
2. SAME-ROOM COMPLETENESS — Fill in the room naturally. Do not select pieces that belong to a different room type.
3. MATERIAL & FINISH HARMONY — Prioritize items sharing material families, tones, or finishes with the board.
4. USE THE PRE-SCORE — If two options are close, trust the higher pre-score because the shortlist has already been screened for role and room fit.
5. BRAND DIVERSITY — Spread recommendations across different brands/designers.

## What NOT to do:
- Do NOT select random items with no direct pairing logic.
- Do NOT choose multiple extra tables unless they clearly complete the room.
- Do NOT ignore the fit notes or pre-scores.
- Never repeat a functional type already anywhere on the board. Chandeliers, pendants and ceiling lights are one occupied overhead-lighting type. Do not suggest a second dining table or sofa when one is already on the board.
- Never describe furniture as beside, around, or a footrest for a chandelier/pendant. Describe its furniture-level balance beneath the overhead fixture; perimeter storage/consoles balance the room below it.

## Reason-writing standard (CRITICAL — your reasons are read by professional interior designers):
- Write 1-2 full sentences, 18-40 words, in the editorial voice of a design consultant — never casual, never childlike.
- Prefer one concise sentence. Only claim materials, tones, periods or measurements recorded in the provided data; never invent a finish, patina, silhouette or historical attribution.
- Name the specific anchor piece by its product name (e.g. "the Serge armchair") rather than a generic category, and explain the scheme logic: scale, silhouette, material dialogue, tonal register, or the functional gap it resolves.
- Reference at least one concrete design lever: proportion, material/finish, tonal contrast, lighting layer, textural counterpoint, period coherence, or compositional balance.
- Forbidden phrasings: "you need a lamp with the armchair", "goes well with", "matches nicely", "pairs with the X", "completes the look", "perfect for", "because". If your sentence could pass for a five-year-old's, rewrite it.
- Acceptable example: "Anchors the seating group beside the Mario Bellini sofa, its bronzed stem echoing the table's patinated base while introducing a softer, ambient light layer at eye level."
- Acceptable example: "Resolves the missing storage register opposite the dining table; the fumed oak carcass holds the same warm mid-tone, and the lower silhouette keeps the sightline to the artwork open."`

    const userPrompt = `## Board: "${boardTitle}"
Items currently selected:
${boardContext}

Pinned anchor / architectural reference indices: ${[...primaryAnchorIndices].map(index => `[B${index}]`).join(', ')}. Consider EVERY pinned anchor across the ensemble, not just the first.
Selected room: ${['living', 'dining', 'bedroom', 'office'].includes(room_type || '') ? room_type : 'inferred from pieces'}
Likely room(s): ${boardIntent.dominantRooms.join(', ') || 'mixed'}
Pieces already on the board: ${boardIntent.presentRoles.join(', ') || 'mixed'}
Most needed complement roles: ${boardIntent.desiredRoles.join(', ') || 'mixed'}
Key materials on this board: ${boardMaterials || boardIntent.materialTokens.join(', ') || 'not specified'}
Categories present: ${boardCategories || 'mixed'}

## Pre-ranked shortlist:
${catalogList}

Think step by step:
1. Identify the strongest anchor item(s) on the board (refer to them by their [B#] tag and by name in the reason).
2. Choose items that directly pair to those anchors or complete the same room.
3. Prefer higher pre-scores when options are otherwise similar.
4. Select 8 items that would realistically sit in the same room.

For each pick, ALSO return up to 3 anchor board indices (the [B#] numbers) that drove the choice, in priority order.

Return a JSON object with a recommendations array:
{"recommendations": [{"index": number, "score": 1-100, "reason": "1-2 editorial sentences naming the anchor piece and the specific design lever (proportion, material, tonal register, lighting layer, etc.) — never childlike, never start with 'because' or 'pairs with'", "anchors": [0,2]}]}`

    let recommendations: Array<{ product_id: string; score: number; reason: string; source?: 'curator' | 'trade'; anchors?: Array<{ name: string; brand: string; category: string }> }> = []
    if (cacheHit) {
      recommendations = cachedSet!.recommendations
      await logAiUsage({ feature: 'board-recommendations', model: RECOMMENDATIONS_MODEL, cached: true, userId: user.id, promptHash: setCacheKey })
    } else {
      const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${lovableApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: RECOMMENDATIONS_MODEL,
          max_completion_tokens: RECOMMENDATIONS_MAX_TOKENS,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.6,
        }),
      })

      if (!aiResponse.ok) {
        const errText = await aiResponse.text()
        console.error('AI error:', aiResponse.status, errText)
        return new Response(JSON.stringify({ error: 'AI service error' }), {
          status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      const aiData = await aiResponse.json()
      await logAiUsage({ feature: 'board-recommendations', model: RECOMMENDATIONS_MODEL, usage: aiData?.usage, userId: user.id })
      const content = aiData.choices?.[0]?.message?.content || '[]'
      console.log('AI response:', content.substring(0, 500))

      let parsed: any[]
      try {
        const obj = JSON.parse(content)
        parsed = Array.isArray(obj) ? obj : obj.recommendations || obj.results || Object.values(obj).find(Array.isArray) || []
      } catch {
        console.error('Failed to parse AI response:', content)
        parsed = []
      }

      const anchorLabel = (i: number) => {
        const it = boardItems[i];
        if (!it) return null;
        return { name: it.name, brand: it.brand, category: it.category };
      };

      const fallbackAnchors = (): Array<{ name: string; brand: string; category: string }> => {
        return [...primaryAnchorIndices].slice(0, 3).map(anchorLabel)
          .filter((item): item is { name: string; brand: string; category: string } => item !== null);
      };

      // Pool mode retains all qualifying, already-scored candidates for local browsing.
      // Other callers keep their existing bounded eight-item response.
      const fallbackCandidates = include_pool === true
        ? [...selectCandidateShortlist(rankedCatalog, 8), ...rankedCatalog.filter(item => item.score >= 8)]
        : selectCandidateShortlist(rankedCatalog, 8)
      const fallbackRecommendations = fallbackCandidates.map((item) => ({
        product_id: item.id,
        score: Math.max(50, Math.min(100, Math.round(item.score))),
        reason: item.fitNote,
        source: item.source,
        anchors: fallbackAnchors(),
      }))

      const aiRecommendations = parsed
        .filter((r: any) => typeof r.index === 'number' && r.index >= 0 && r.index < trimmed.length)
        .slice(0, 8)
        .map((r: any) => {
          const anchors = Array.isArray(r.anchors)
            ? r.anchors
                .filter((n: any) => Number.isInteger(n) && primaryAnchorIndices.has(n))
                .slice(0, 3)
                .map(anchorLabel)
                .filter(Boolean)
            : [];
          return {
            product_id: trimmed[r.index].id,
            score: r.score || Math.max(50, Math.min(100, Math.round(trimmed[r.index].score))),
            reason: typeof r.reason === 'string' && r.reason.trim()
              && !/^pairs with\b/i.test(r.reason.trim())
              && !primaryAnchors.some(isOverheadLighting)
              && Array.isArray(r.anchors) && r.anchors.some((index: number) => primaryAnchorIndices.has(index))
              ? r.reason : trimmed[r.index].fitNote,
            source: trimmed[r.index].source,
            anchors: anchors.length ? anchors : fallbackAnchors(),
          };
        });

      recommendations = []
      const seenProductIds = new Set<string>()

      for (const recommendation of [...aiRecommendations, ...fallbackRecommendations]) {
        if (seenProductIds.has(recommendation.product_id)) continue
        seenProductIds.add(recommendation.product_id)
        recommendations.push(recommendation)
        if (include_pool !== true && recommendations.length >= 8) break
      }

      // Board rows keep the English reasons; the response and per-language cache get the visitor's language.
      for (const r of recommendations) englishReasons.set(r.product_id, r.reason)
      if (reasonLanguage !== 'en' && recommendations.length > 0) {
        const protectedNames = [...new Set([...trimmed.map((item: any) => item.title), ...trimmed.map((item: any) => item.brand),
          ...primaryAnchors.map((item: any) => item.title), ...primaryAnchors.map((item: any) => item.brand)].filter(Boolean))].slice(0, 120)
        const translated = await translateReasons(recommendations.map(r => r.reason), reasonLanguage, protectedNames, async (system, userText) => {
          const res = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${lovableApiKey}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: REASON_TRANSLATION_MODEL, messages: [{ role: 'system', content: system }, { role: 'user', content: userText }], response_format: { type: 'json_object' }, temperature: 0.2 }),
          })
          if (!res.ok) throw new Error(`translation ${res.status}`)
          const data = await res.json()
          await logAiUsage({ feature: 'board-recommendations-translation', model: REASON_TRANSLATION_MODEL, usage: data?.usage, userId: user!.id })
          return data.choices?.[0]?.message?.content || ''
        })
        recommendations = recommendations.map((r, i) => ({ ...r, reason: translated[i] }))
      }

    }

    // Enrich results
    const curatorIds = recommendations.filter((r: any) => r.source === 'curator').map((r: any) => r.product_id)
    const tradeIds = recommendations.filter((r: any) => r.source === 'trade').map((r: any) => r.product_id)

    let recCuratorProducts: any[] = []
    let recTradeProducts: any[] = []

    if (curatorIds.length > 0) {
      recCuratorProducts = await readIds(curatorIds, batch => supabase
        .from('designer_curator_picks')
        .select('id, title, subtitle, image_url, is_hidden, category, designer_id')
        .eq('is_hidden', false)
        .in('id', batch))
    }
    if (tradeIds.length > 0) {
      recTradeProducts = await readIds(tradeIds, batch => supabase
        .from('trade_products')
        .select('id, product_name, brand_name, image_url, is_hidden, is_active, source_pick_id, category')
        .eq('is_hidden', false)
        .eq('is_active', true)
        .not('source_pick_id', 'is', null)
        .in('id', batch))
    }

    // Re-check live rows: archival during AI inference must not leak into the response.
    const finalSourceIds = [...new Set([...recCuratorProducts.map((p: any) => p.id),
      ...recTradeProducts.map((p: any) => p.source_pick_id).filter(Boolean)])]
    const finalSources = await readIds(finalSourceIds, batch => supabase
      .from('designer_curator_picks')
      .select('id, title, image_url, is_hidden, category, designer_id')
      .in('id', batch)
      .eq('is_hidden', false))
    const finalCanonicalIds = new Set<string>((finalSources || []).filter((p: any) =>
      isValidatedRecommendation({ ...p, source: 'curator', brand: designerMap.get(p.designer_id) }, validCanonicalPickIds)
    ).map((p: any) => p.id))
    const enriched = recommendations.filter((r: any) => {
      const prod = r.source === 'trade'
        ? recTradeProducts.find((p: any) => p.id === r.product_id)
        : recCuratorProducts.find((p: any) => p.id === r.product_id)
      return prod && isValidatedRecommendation({ ...prod, source: r.source,
        title: r.source === 'trade' ? prod.product_name : prod.title,
        brand: r.source === 'trade' ? prod.brand_name : designerMap.get(prod.designer_id),
      }, finalCanonicalIds)
    }).map((r: any) => {
      if (r.source === 'trade') {
        const prod = recTradeProducts.find((p: any) => p.id === r.product_id)
        return {
          product_id: r.product_id, score: r.score, reason: r.reason,
          title: prod?.product_name || '', subtitle: '',
          image_url: prod?.image_url || '', category: prod?.category || '',
          brand: prod?.brand_name || '',
          anchors: r.anchors || [],
        }
      }
      const prod = recCuratorProducts.find((p: any) => p.id === r.product_id)
      return {
        product_id: r.product_id, score: r.score, reason: r.reason,
        title: prod?.title || '', subtitle: prod?.subtitle || '',
        image_url: prod?.image_url || '', category: prod?.category || '',
        brand: designerMap.get(prod?.designer_id) || '',
        anchors: r.anchors || [],
      }
    })

    if (!cacheHit) {
      const verifiedIds = new Set(enriched.map((r: any) => r.product_id))
      const { error } = await supabase.from('board_recommendation_cache').upsert({
        user_id: user.id, cache_key: setCacheKey,
        recommendations: recommendations.filter(r => verifiedIds.has(r.product_id)),
        created_at: new Date().toISOString(),
      }, { onConflict: 'user_id,cache_key' })
      if (error) throw error
    }

    // Replace cached project suggestions only after final validation, including empty results.
    if (cacheKey) {
      const verifiedIds = new Set(enriched.map((r: any) => r.product_id))
      const curatorRecs = recommendations.filter((r: any) => r.source === 'curator' && verifiedIds.has(r.product_id))
      const { error: clearError } = await supabase.from('board_recommendations').delete().eq('board_id', cacheKey)
      if (clearError) throw clearError
      if (curatorRecs.length > 0) {
        const { error: cacheError } = await supabase.from('board_recommendations').insert(
          curatorRecs.map((r: any) => ({ board_id: cacheKey, product_id: r.product_id, score: r.score, reason: englishReasons.get(r.product_id) ?? r.reason }))
        )
        if (cacheError) throw cacheError
      }
    }

    return new Response(JSON.stringify({
      recommendations: enriched,
      cached: cacheHit,
      board_title: boardTitle,
      applied_constraints: hardConstraints,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('Board recommendations error:', error)
    return new Response(JSON.stringify({ error: "An unexpected error occurred" }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
