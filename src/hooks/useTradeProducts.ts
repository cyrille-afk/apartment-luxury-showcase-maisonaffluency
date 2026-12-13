/**
 * Shared hook that merges static curator picks with live database picks.
 * All trade product consumers should use this instead of calling
 * getAllTradeProducts() directly — this ensures new database-only
 * designers (e.g. Christopher Boots) appear everywhere.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { resolveCuratorPickDescription } from "@/lib/curatorPickDescription";
import {
  getAllTradeProducts,
  getAllBrands,
  getAllCategories,
  getSubcategories,
  type TradeProduct,
} from "@/lib/tradeProducts";
import {
  inferSubcategory,
  normalizeCategory,
} from "@/lib/productTaxonomy";
import { normalizeBrandToParent } from "@/lib/brandNormalization";
import { formatEditionLabel } from "@/lib/editionLabel";
import { isPublicTradeDiscoveryEligible } from "@/lib/publicTradeDiscovery";
import { isRenamedStaticDuplicate } from "@/lib/tradeStaticDuplicates";
import { useHiddenTradeProductIds, getTradeProductHideKey as getHideKey, isTradeProductMarkedHidden } from "@/hooks/useHiddenTradeProductIds";

type LiveTradeProduct = TradeProduct & {
  hasExplicitCategory: boolean;
  hasExplicitSubcategory: boolean;
};

const normalizeHiddenPart = (value: string | null | undefined) =>
  (value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

const brandVariants = (rawBrand: string) => {
  const raw = (rawBrand || "").trim();
  return Array.from(new Set([
    raw,
    raw.includes(" - ") ? raw.split(" - ")[0].trim() : raw,
    raw.includes(" - ") ? raw.split(" - ").slice(1).join(" - ").trim() : raw,
    normalizeBrandToParent(raw),
  ].filter(Boolean)));
};

/**
 * Keys (brand::title) of products an admin has hidden in the database.
 * Used to suppress the matching hardcoded static cards, which otherwise
 * re-introduce hidden products into the Trade Gallery and brand dropdown.
 */
async function fetchHiddenProductKeys(): Promise<{ keys: Set<string>; tradeKeys: Set<string> }> {
  const [{ data: picks }, { data: trade }] = await Promise.all([
    supabase
      .from("designer_curator_picks")
      .select("title, designers(name)")
      .or("is_hidden.eq.true,hidden_in_studio.eq.true"),
    supabase
      .from("trade_products")
      .select("product_name, brand_name")
      .eq("is_hidden", true),
  ]);
  const keys = new Set<string>();
  const tradeKeys = new Set<string>();
  for (const p of (picks ?? []) as Array<Record<string, any>>) {
    const d = Array.isArray(p.designers) ? p.designers[0] : p.designers;
    if (!d?.name || !p.title) continue;
    for (const b of brandVariants(d.name)) keys.add(`${normalizeHiddenPart(b)}::${normalizeHiddenPart(p.title)}`);
  }
  for (const t of (trade ?? []) as Array<Record<string, any>>) {
    if (!t.brand_name || !t.product_name) continue;
    for (const b of brandVariants(t.brand_name)) {
      keys.add(`${normalizeHiddenPart(b)}::${normalizeHiddenPart(t.product_name)}`);
      tradeKeys.add(`${normalizeHiddenPart(b)}::${normalizeHiddenPart(t.product_name)}`);
      keys.add(`brand::${normalizeHiddenPart(b)}`);
    }
  }
  return { keys, tradeKeys };
}

async function fetchLiveProducts(): Promise<{ products: LiveTradeProduct[]; hiddenKeys: Set<string> }> {
  const [{ data, error }, { data: tradeRows, error: tradeError }, hidden] = await Promise.all([
    supabase
      .from("designer_curator_picks")
      .select(`
        id,
        sort_order,
        created_at,
        title,
        slug,
        subtitle,
        image_url,
        hover_image_url,
        materials,
        materials_description,
        dimensions,
        size_variants,
        lead_time,
        origin,
        description,
        edition,
        edition_number,
        edition_signing,
        pdf_url,
        pdf_urls,
        category,
        subcategory,
        tags,
        trade_price_cents,
        currency,
        price_prefix,
        designers(name, founder, slug, is_published, trade_only)
      `)
      .eq("is_hidden", false)
      .eq("hidden_in_studio", false)
      .order("sort_order", { ascending: true }),
    supabase
      .from("trade_products")
      .select("id, product_name, brand_name, image_url, gallery_images, materials, dimensions, lead_time, origin, description, category, subcategory")
      .eq("is_active", true)
      .eq("is_hidden", false),
    fetchHiddenProductKeys(),
  ]);

  if (error) throw error;
  if (tradeError) throw tradeError;
  const hiddenKeys = hidden.keys;

  const normalizeKeyPart = (value: string | null | undefined) =>
    (value || "").trim().toLowerCase();
  const tradeByKey = new Map<string, Record<string, any>>();
  for (const row of (tradeRows ?? []) as Array<Record<string, any>>) {
    const productName = normalizeKeyPart(row.product_name);
    const rawBrand = (row.brand_name || "").trim();
    const brands = Array.from(new Set([
      rawBrand,
      rawBrand.includes(" - ") ? rawBrand.split(" - ")[0].trim() : rawBrand,
      normalizeBrandToParent(rawBrand),
    ].filter(Boolean)));
    for (const brand of brands) {
      tradeByKey.set(`${normalizeKeyPart(brand)}::${productName}`, row);
    }
  }

  const products = ((data ?? []) as Array<Record<string, any>>).flatMap((pick) => {
    const designer = Array.isArray(pick.designers)
      ? pick.designers[0]
      : pick.designers;
    const childName = designer?.name?.trim();
    if (!childName || !pick.title) return [];
    const founderName = (designer as any)?.founder?.trim();
    const brandName = normalizeBrandToParent(childName);
    const tradeProduct = tradeByKey.get(`${brandName.trim().toLowerCase()}::${pick.title.trim().toLowerCase()}`)
      || tradeByKey.get(`${childName.trim().toLowerCase()}::${pick.title.trim().toLowerCase()}`)
      || null;
    const reeditionBy = founderName && founderName.toLowerCase() !== childName.toLowerCase() && founderName.toLowerCase() !== brandName.toLowerCase() ? founderName : undefined;

    const hasExplicitCategory = Boolean(pick.category?.trim?.() || tradeProduct?.category?.trim?.());
    const hasExplicitSubcategory = Boolean(pick.subcategory?.trim?.() || tradeProduct?.subcategory?.trim?.());
    const rawCategory = pick.category?.trim() || tradeProduct?.category?.trim?.() || pick.tags?.[0] || undefined;
    const rawSubcategory = pick.subcategory?.trim() || tradeProduct?.subcategory?.trim?.() || pick.tags?.[1] || undefined;
    const inferenceText = [pick.title, pick.subtitle].filter(Boolean).join(" ");
    const resolvedSubcategory = inferSubcategory(rawCategory, rawSubcategory, inferenceText);
    const resolvedCategory = normalizeCategory(rawCategory, resolvedSubcategory) || rawCategory || "Uncategorized";

    return [
      {
        id: pick.id,
        sort_order: pick.sort_order,
        created_at: pick.created_at,
        trade_product_id: tradeProduct?.id ?? null,
        hidden_in_trade: isPublicTradeDiscoveryEligible(designer, hidden.tradeKeys.has(`${normalizeHiddenPart(childName)}::${normalizeHiddenPart(pick.title)}`)),
        public_product_slug: pick.slug ?? undefined,
        brand_name: brandName,
        product_name: pick.title,
        subtitle: pick.subtitle ?? undefined,
        category: resolvedCategory,
        subcategory: resolvedSubcategory,
        tags: pick.tags || [],
        materials: pick.materials ?? tradeProduct?.materials ?? undefined,
        materials_description: pick.materials_description ?? undefined,
        dimensions: pick.dimensions ?? tradeProduct?.dimensions ?? undefined,
        size_variants: Array.isArray(pick.size_variants) ? pick.size_variants : undefined,
        lead_time: pick.lead_time ?? tradeProduct?.lead_time ?? undefined,
        origin: pick.origin ?? tradeProduct?.origin ?? undefined,
        description: resolveCuratorPickDescription({ description: pick.description }) ?? tradeProduct?.description ?? undefined,
        image_url: pick.image_url || tradeProduct?.image_url || null,
        hover_image_url: pick.hover_image_url ?? undefined,
        edition: formatEditionLabel({
          edition: pick.edition,
          edition_number: pick.edition_number,
          edition_signing: pick.edition_signing,
        }) ?? undefined,
        pdf_url: pick.pdf_url ?? undefined,
        pdf_urls: pick.pdf_urls ?? undefined,
        price_prefix: pick.price_prefix ?? undefined,
        reedition_by: reeditionBy,
        hasExplicitCategory,
        hasExplicitSubcategory,
      } satisfies LiveTradeProduct,
    ];
  });
  // A brand counts as fully hidden only when it has no visible trade_products left;
  // drop the brand marker otherwise so static cards of partly-hidden brands stay.
  for (const row of (tradeRows ?? []) as Array<Record<string, any>>) {
    for (const b of brandVariants(row.brand_name || "")) hiddenKeys.delete(`brand::${normalizeHiddenPart(b)}`);
  }
  return { products, hiddenKeys };
}

const keyOf = (p: TradeProduct) =>
  `${p.brand_name.trim().toLowerCase()}::${p.product_name.trim().toLowerCase()}`;
const hiddenKeyOf = (p: TradeProduct) =>
  `${normalizeHiddenPart(p.brand_name)}::${normalizeHiddenPart(p.product_name)}`;

/**
 * Returns merged static + live trade products, brands, and helpers.
 * The query is cached globally so multiple components share the same fetch.
 */
export function useTradeProducts() {
  const staticProducts = useMemo(() => getAllTradeProducts(), []);
  const { ids: hiddenIds } = useHiddenTradeProductIds();

  const { data: liveData, isLoading: liveLoading, isFetching: liveFetching } = useQuery({
    queryKey: ["trade-live-products"],
    queryFn: fetchLiveProducts,
    staleTime: 60_000,
  });
  const liveProducts = useMemo(() => liveData?.products ?? [], [liveData]);
  const dbHiddenKeys = liveData?.hiddenKeys;


  const mergedProducts = useMemo(() => {
    const merged = new Map<string, TradeProduct>();
    for (const p of staticProducts) {
      // Static (hardcoded) cards must respect products hidden in the database.
      if (dbHiddenKeys?.has(hiddenKeyOf(p))) continue;
      if (dbHiddenKeys?.has(`brand::${normalizeHiddenPart(p.brand_name)}`)) continue;
      // A hardcoded card the database has since renamed would show the piece twice.
      if (isRenamedStaticDuplicate(p, liveProducts)) continue;
      merged.set(keyOf(p), p);
    }
    for (const p of liveProducts) {
      // Live curator picks must also respect trade_products hidden in the DB.
      if (dbHiddenKeys?.has(hiddenKeyOf(p))) continue;
      if (dbHiddenKeys?.has(`brand::${normalizeHiddenPart(p.brand_name)}`)) continue;
      const key = keyOf(p);
      const existing = merged.get(key);
      const { hasExplicitCategory, hasExplicitSubcategory, ...liveProduct } = p;

      if (!existing) {
        merged.set(key, liveProduct);
        continue;
      }

      merged.set(key, {
        ...existing,
        ...liveProduct,
        category: hasExplicitCategory || hasExplicitSubcategory ? liveProduct.category : existing.category,
        subcategory: hasExplicitSubcategory ? liveProduct.subcategory : existing.subcategory,
      });
    }

    // Propagate descriptions from live products to unmatched products via fuzzy name matching
    // e.g. "Corteza Console" (curator) → "Corteza Console Table" (trade_products)
    const descriptionsByBrand = new Map<string, { name: string; description: string }[]>();
    for (const p of liveProducts) {
      if (!p.description) continue;
      const brand = p.brand_name.trim().toLowerCase();
      if (!descriptionsByBrand.has(brand)) descriptionsByBrand.set(brand, []);
      descriptionsByBrand.get(brand)!.push({ name: p.product_name.trim().toLowerCase(), description: p.description });
    }

    if (descriptionsByBrand.size > 0) {
      for (const [, product] of merged) {
        if (product.description) continue;
        const brand = product.brand_name.trim().toLowerCase();
        const candidates = descriptionsByBrand.get(brand);
        if (!candidates) continue;
        const pName = product.product_name.trim().toLowerCase();
        // Match if the candidate name tokens are a subset of the product name tokens (min 2 tokens),
        // or if a short/static display name is the leading token of the fuller live product name.
        // e.g. "Casque" (static gallery card) → "Casque Bar Cabinet" (live curator pick)
        for (const c of candidates) {
          const cTokens = c.name.split(/\s+/).filter(t => t.length > 2);
          const pTokens = pName.split(/\s+/).filter(t => t.length > 2);
          const isShortDisplayNameMatch =
            pTokens.length === 1 &&
            pTokens[0].length >= 5 &&
            cTokens[0] === pTokens[0];
          if (cTokens.length < 2 && !isShortDisplayNameMatch) continue;
          const allPresent = cTokens.every(t => pName.includes(t));
          if (allPresent || isShortDisplayNameMatch) {
            product.description = c.description;
            break;
          }
        }
      }
    }

    // Parent/child dedup: when a child designer's piece also exists as a card
    // under its parent house (reedition_by carries the founder/house name),
    // keep only the studio card so category searches surface the studio once.
    for (const [key, product] of merged) {
      const parent = normalizeBrandToParent(product.reedition_by).trim().toLowerCase();
      if (!parent) continue;
      const parentKey = `${parent}::${product.product_name.trim().toLowerCase()}`;
      if (parentKey !== key && merged.has(parentKey)) merged.delete(key);
    }

    return Array.from(merged.values());
  }, [staticProducts, liveProducts, dbHiddenKeys]);

  // Apply dev-only hidden-key filter (used by the duplicate banner so devs
  // can suppress unwanted near-duplicate cards from the live grid).
  const allProducts = useMemo(
    () =>
      hiddenIds.size === 0
        ? mergedProducts
        : mergedProducts.filter((p) => !isTradeProductMarkedHidden(p, hiddenIds)),
    [mergedProducts, hiddenIds]
  );

  const brands = useMemo(() => getAllBrands(allProducts), [allProducts]);
  const categories = useMemo(() => getAllCategories(allProducts), [allProducts]);

  // Dev-only: detect likely duplicate cards (exact key matches collapse via Map,
  // but near-duplicates like "Pars" vs "Pars Cocktail Table" can survive merge).
  // Computed against the *unfiltered* merged set so hidden items remain visible
  // in the banner and can be unhidden.
  const duplicateGroups = useMemo<DuplicateGroup[]>(() => {
    if (!import.meta.env.DEV) return [];
    const byBrand = new Map<string, TradeProduct[]>();
    for (const p of mergedProducts) {
      const b = p.brand_name.trim().toLowerCase();
      if (!byBrand.has(b)) byBrand.set(b, []);
      byBrand.get(b)!.push(p);
    }
    const groups: DuplicateGroup[] = [];
    for (const [, items] of byBrand) {
      const seen = new Set<number>();
      for (let i = 0; i < items.length; i++) {
        if (seen.has(i)) continue;
        const group = [items[i]];
        const aTokens = items[i].product_name.toLowerCase().split(/\s+/).filter(t => t.length > 2);
        for (let j = i + 1; j < items.length; j++) {
          if (seen.has(j)) continue;
          const bName = items[j].product_name.toLowerCase();
          const bTokens = bName.split(/\s+/).filter(t => t.length > 2);
          const shorter = aTokens.length <= bTokens.length ? aTokens : bTokens;
          const longerName = aTokens.length <= bTokens.length ? bName : items[i].product_name.toLowerCase();
          if (shorter.length === 0) continue;
          const allPresent = shorter.every(t => longerName.includes(t));
          if (allPresent) {
            group.push(items[j]);
            seen.add(j);
          }
        }
        if (group.length > 1) {
          seen.add(i);
          groups.push({
            brand: items[i].brand_name,
            items: group.map(g => ({ id: g.id, hide_key: getHideKey(g), product_name: g.product_name, image_url: g.image_url })),
          });
        }
      }
    }
    return groups;
  }, [mergedProducts]);

  const visibleLiveProducts = useMemo(
    () => liveProducts.filter((p) =>
      !dbHiddenKeys?.has(hiddenKeyOf(p)) &&
      !dbHiddenKeys?.has(`brand::${normalizeHiddenPart(p.brand_name)}`) &&
      !isTradeProductMarkedHidden(p, hiddenIds)
    ),
    [liveProducts, dbHiddenKeys, hiddenIds],
  );

  // Separate discovery rows never enter quote/project/visualiser catalogue consumers.
  const publicTradeHiddenProducts = useMemo(() => liveProducts.filter(p =>
    p.hidden_in_trade && !isTradeProductMarkedHidden(p, hiddenIds)
  ), [liveProducts, hiddenIds]);

  return { allProducts, publicTradeHiddenProducts, liveProducts: visibleLiveProducts, brands, categories, getSubcategories, duplicateGroups, isLoading: liveLoading, isFetching: liveFetching };
}

export interface DuplicateGroup {
  brand: string;
  items: { id: string; hide_key: string; product_name: string; image_url: string | null }[];
}
