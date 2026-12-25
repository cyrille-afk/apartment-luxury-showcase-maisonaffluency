import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { resolveCuratorPickDescription } from "@/lib/curatorPickDescription";
import { applyCuratorPickOrder, sortCuratorPicks } from "@/lib/curatorPickSort";
import { formatEditionLabel } from "@/lib/editionLabel";
import { sanitizeBiographyCitations } from "@/lib/sanitizeBiographyCitations";
import { queryKeys } from "@/lib/queryKeys";
import { attributedDesignerFilter, creditsDesigner } from "@/lib/designerCollaboration";
import { fetchPublicDesignerCredits } from "@/lib/publicDesignerCredits";

const HIDDEN_DESIGNER_SLUGS = new Set(["gabriel-hendifar"]);

/**
 * Grid/list column set for curator picks.
 *
 * Product grids never render the heavy detail payload (gallery_images,
 * gallery_captions, variant_image_map, materials_description, axis labels,
 * logistics/crating fields, embeddings). Those are lazily fetched per product
 * by `useCuratorPickDetail` when a card or detail page opens.
 */
const CURATOR_PICK_GRID_COLUMNS = [
  "id",
  "designer_id",
  "slug",
  "title",
  "subtitle",
  "description",
  "image_url",
  "hover_image_url",
  "category",
  "subcategory",
  "tags",
  "materials",
  "dimensions",
  "origin",
  "photo_credit",
  "edition",
  "edition_number",
  "edition_signing",
  "pdf_url",
  "pdf_urls",
  "pdf_filename",
  "lead_time",
  "is_upholstered",
  "price_prefix",
  "currency",
  "size_variants",
  "sort_order",
  "created_at",
].join(", ");

/** Same set plus trade pricing (absent from the public view by design). */
const CURATOR_PICK_GRID_COLUMNS_TRADE = `${CURATOR_PICK_GRID_COLUMNS}, trade_price_cents, price_per_sqm_cents`;

/** Loose row shape for the explicit grid column selects above. */
type PickRow = Record<string, any>;

/** Strip attribution suffixes ("by X", "for Y", "X Edition", etc.) so the
 *  same product surfaced under both a parent brand (MSE) and its child designer
 *  (Lazzarini & Pickering) collapses into a single pick. */
const stripAttribution = (title: string) =>
  title
    .replace(/\s+(?:by|for|x|×|with|edition\s+for|edition\s+by|edited\s+by)\s+.+$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const normalizePickKey = (pick: Pick<DesignerCuratorPick, "title" | "subtitle" | "image_url">) => {
  // Prefer image_url as the dedupe key — identical product images are the
  // strongest signal that two rows are the same piece attributed differently.
  const img = (pick.image_url || "").trim().toLowerCase();
  if (img) return `img:${img}`;
  return `t:${stripAttribution(pick.title || "")}|${(pick.subtitle || "").trim().toLowerCase()}`;
};

const dedupePicks = <T extends DesignerCuratorPick>(picks: T[]) => {
  const seen = new Set<string>();
  return picks.filter((pick) => {
    const key = normalizePickKey(pick);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export interface Designer {
  id: string;
  slug: string;
  name: string;
  founder: string | null;
  display_name: string | null;
  specialty: string;
  biography: string;
  notable_works: string;
  philosophy: string;
  image_url: string;
  hero_image_url: string | null;
  hero_photo_credit: string | null;
  logo_url: string | null;
  source: string;
  links: { type: string; url?: string }[];
  biography_images: string[];
  is_published: boolean;
  trade_only?: boolean;
  sort_order: number;
  new_in_order: number | null;
  collab_brands: string[] | null;
  era?: "pre_1950" | "mid_century" | "contemporary" | null;
  country?: string | null;
}

export interface DesignerCuratorPick {
  id: string;
  designer_id: string;
  image_url: string;
  hover_image_url: string | null;
  title: string;
  subtitle: string | null;
  category: string | null;
  subcategory: string | null;
  tags: string[] | null;
  materials: string | null;
  materials_description: string | null;
  dimensions: string | null;
  lead_time: string | null;
  origin: string | null;
  description: string | null;
  edition: string | null;
  edition_number?: string | null;
  edition_signing?: string | null;
  photo_credit: string | null;
  pdf_url: string | null;
  pdf_filename: string | null;
  pdf_urls: { label: string; url: string; filename?: string }[] | null;
  sort_order: number;
  trade_price_cents: number | null;
  currency: string;
  size_variants?: { label?: string; base?: string; top?: string; price_cents?: number }[] | null;
  variant_placeholder?: string | null;
  base_axis_label?: string | null;
  top_axis_label?: string | null;
  gallery_images?: string[] | null;
  variant_image_map?: Record<string, number> | null;
}

export function designerQueryOptions(
  slug: string | undefined,
  includeTradeOnly = false,
) {
  return queryOptions({
    queryKey: queryKeys.designer(slug, includeTradeOnly),
    queryFn: async () => {
      if (!slug) return null;
      if (HIDDEN_DESIGNER_SLUGS.has(slug)) return null;
      let q = supabase.from("designers").select("*").eq("slug", slug);
      if (!includeTradeOnly) q = q.eq("trade_only", false);
      const { data, error } = await q.abortSignal(AbortSignal.timeout(8000)).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        ...data,
        biography: sanitizeBiographyCitations(data.biography),
        links: (data.links as Designer["links"]) || [],
      } as Designer;
    },
    enabled: !!slug,
    retry: false,
  });
}

/** Fetch a single designer by slug. Trade-only designers are excluded unless
 *  `includeTradeOnly` is true (set this in Trade Program routes). */
export function useDesigner(
  slug: string | undefined,
  { includeTradeOnly = false }: { includeTradeOnly?: boolean } = {},
) {
  return useQuery(designerQueryOptions(slug, includeTradeOnly));
}

/** Fetch a single designer by exact name. Trade-only designers are excluded
 *  unless `includeTradeOnly` is true. */
export function useDesignerByName(
  name: string | undefined,
  { includeTradeOnly = false }: { includeTradeOnly?: boolean } = {},
) {
  return useQuery({
    queryKey: queryKeys.designerByName(name, includeTradeOnly),
    queryFn: async () => {
      if (!name) return null;
      if (name.trim().toLowerCase() === "gabriel hendifar") return null;
      let q = supabase.from("designers").select("*").eq("name", name);
      if (!includeTradeOnly) q = q.eq("trade_only", false);
      const { data, error } = await q.maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        ...data,
        biography: sanitizeBiographyCitations(data.biography),
        links: (data.links as Designer["links"]) || [],
      } as Designer;
    },
    enabled: !!name,
  });
}


/** Fetch curator picks for a designer */
export function designerPicksQueryOptions(designerId: string | undefined, publicOnly = false) {
  return queryOptions({
    queryKey: queryKeys.designerPicks(designerId, publicOnly),
    queryFn: async () => {
      if (!designerId) return [];
      if (publicOnly) {
        const { data, error } = await applyCuratorPickOrder(
          supabase
            .from("designer_curator_picks_public")
            .select(CURATOR_PICK_GRID_COLUMNS)
            .eq("designer_id", designerId)
            .returns<PickRow[]>()
        );
        if (error) throw error;
        return sortCuratorPicks(dedupePicks((data || []).map((d) => ({
          ...d,
          description: resolveCuratorPickDescription({ description: d.description }),
          edition: formatEditionLabel(d as any),
          trade_price_cents: null,
          pdf_urls: d.pdf_urls as DesignerCuratorPick["pdf_urls"],
          size_variants: (d as any).size_variants as DesignerCuratorPick["size_variants"],
        })) as unknown as DesignerCuratorPick[]));
      }
      const { data, error } = await supabase
        .from("designer_curator_picks")
        .select(CURATOR_PICK_GRID_COLUMNS_TRADE)
        .eq("designer_id", designerId)
        .eq("is_hidden", false)
        .order("sort_order", { ascending: true })
        .returns<PickRow[]>();
      if (error) throw error;
      return dedupePicks((data || []).map((d) => ({
        ...d,
        description: resolveCuratorPickDescription({ description: d.description }),
        edition: formatEditionLabel(d as any),
        pdf_urls: d.pdf_urls as DesignerCuratorPick["pdf_urls"],
        size_variants: (d as any).size_variants as DesignerCuratorPick["size_variants"],
      })) as unknown as DesignerCuratorPick[]);
    },
    enabled: !!designerId,
  });
}

/** Fetch curator picks for a designer */
export function useDesignerPicks(designerId: string | undefined, { publicOnly = false }: { publicOnly?: boolean } = {}) {
  return useQuery(designerPicksQueryOptions(designerId, publicOnly));
}

/** Pick with designer attribution */
export interface AttributedCuratorPick extends DesignerCuratorPick {
  designer_name: string;
  designer_slug: string;
}

/**
 * Fetch products owned by another atelier whose title, subtitle or collaboration label explicitly
 * credits this designer. This keeps designer and producer attribution separate:
 * the product remains in the producing atelier's catalogue while also appearing
 * in the credited designer's portfolio.
 */
export function useAttributedDesignerPicks(
  designer: Designer | null | undefined,
  { publicOnly = false }: { publicOnly?: boolean } = {},
) {
  return useQuery(attributedDesignerPicksQueryOptions(designer, publicOnly));
}

export function attributedDesignerPicksQueryOptions(
  designer: Designer | null | undefined,
  publicOnly = false,
) {
  return queryOptions({
    queryKey: ["designer-attributed-picks", designer?.id, designer?.name, publicOnly],
    enabled: !!designer?.id && !!designer?.name,
    queryFn: async () => {
      if (!designer) return [];
      const table = publicOnly ? "designer_curator_picks_public" : "designer_curator_picks";
      const columns = publicOnly ? CURATOR_PICK_GRID_COLUMNS : CURATOR_PICK_GRID_COLUMNS_TRADE;
      let query = supabase
        .from(table)
        .select(columns)
        .neq("designer_id", designer.id)
        .or(attributedDesignerFilter(designer.name));
      if (!publicOnly) query = query.eq("is_hidden", false);

      const { data, error } = await query.returns<PickRow[]>();
      if (error) throw error;
      let rows = (data || []).filter((row) => creditsDesigner(row, designer.name));
      if (rows.length === 0) return [];

      const ownerIds = [...new Set(rows.map((row) => row.designer_id).filter(Boolean))];
      const owners = publicOnly
        ? (await fetchPublicDesignerCredits()).filter((owner) => ownerIds.includes(owner.id))
        : await (async () => {
            const { data, error } = await supabase
              .from("designers")
              .select("id, name, slug, trade_only")
              .in("id", ownerIds);
            if (error) throw error;
            return data || [];
          })();
      const ownerMap = Object.fromEntries((owners || []).map((owner) => [owner.id, owner]));
      if (publicOnly) {
        rows = rows.filter((row) => !!ownerMap[row.designer_id as string]);
        if (rows.length === 0) return [];
      }

      return sortCuratorPicks(dedupePicks(rows.map((row) => ({
        ...row,
        description: resolveCuratorPickDescription({ description: row.description }),
        edition: formatEditionLabel(row as any),
        trade_price_cents: publicOnly ? null : row.trade_price_cents,
        pdf_urls: row.pdf_urls as DesignerCuratorPick["pdf_urls"],
        size_variants: row.size_variants as DesignerCuratorPick["size_variants"],
        designer_name: ownerMap[row.designer_id]?.name || "",
        designer_slug: ownerMap[row.designer_id]?.slug || "",
      })) as unknown as AttributedCuratorPick[]));
    },
  });
}

/** Fetch curator picks for a parent brand and its sub-designers, with attribution */
export function useGroupedDesignerPicks(designer: Designer | null | undefined, { publicOnly = false }: { publicOnly?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.designerGroupedPicks(designer?.id, designer?.name, publicOnly),
    queryFn: async () => {
      if (!designer) return [];
      const isParentBrand = !!designer.founder && [designer.name, designer.display_name].includes(designer.founder);
      if (!isParentBrand) return [];

      // Find sub-designers whose founder matches this parent designer's name or display_name
      const founderNames = [designer.name, designer.display_name].filter((n): n is string => !!n);
      const uniqueFounderNames = [...new Set(founderNames)];
      const subDesigners = publicOnly
        ? (await fetchPublicDesignerCredits()).filter(
            (d) => d.id !== designer.id && !!d.founder && uniqueFounderNames.includes(d.founder),
          )
        : await (async () => {
            const { data, error } = await supabase
              .from("designers")
              .select("id, name, slug, is_independent")
              .in("founder", uniqueFounderNames)
              .neq("id", designer.id);
            if (error) throw error;
            return data || [];
          })();

      const subOnly = (subDesigners || []).filter(
        (d) => d.id !== designer.id && d.is_independent !== true && !HIDDEN_DESIGNER_SLUGS.has(d.slug),
      );

      // Deduplicate: current parent + children
      const seen = new Set<string>();
      const allDesigners: { id: string; name: string; slug: string }[] = [];
      for (const d of [{ id: designer.id, name: designer.name, slug: designer.slug }, ...subOnly]) {
        if (!seen.has(d.id)) { seen.add(d.id); allDesigners.push(d); }
      }

      const designerIds = allDesigners.map((d) => d.id);
      const nameMap = Object.fromEntries(allDesigners.map((d) => [d.id, { name: d.name, slug: d.slug }]));

      if (publicOnly) {
        const { data, error } = await applyCuratorPickOrder(
          supabase
            .from("designer_curator_picks_public")
            .select(CURATOR_PICK_GRID_COLUMNS)
            .in("designer_id", designerIds)
            .returns<PickRow[]>()
        );
        if (error) throw error;
        return sortCuratorPicks(dedupePicks((data || []).map((d) => ({
          ...d,
          description: resolveCuratorPickDescription({ description: d.description }),
          edition: formatEditionLabel(d as any),
          trade_price_cents: null,
          pdf_urls: d.pdf_urls as DesignerCuratorPick["pdf_urls"],
          size_variants: (d as any).size_variants as DesignerCuratorPick["size_variants"],
          designer_name: nameMap[d.designer_id]?.name || designer.name,
          designer_slug: nameMap[d.designer_id]?.slug || designer.slug,
        })) as unknown as AttributedCuratorPick[]));
      }

      const { data, error } = await supabase
        .from("designer_curator_picks")
        .select(CURATOR_PICK_GRID_COLUMNS_TRADE)
        .in("designer_id", designerIds)
        .eq("is_hidden", false)
        .order("sort_order", { ascending: true })
        .returns<PickRow[]>();

      if (error) throw error;

      return dedupePicks((data || []).map((d) => ({
        ...d,
        description: resolveCuratorPickDescription({ description: d.description }),
        edition: formatEditionLabel(d as any),
        pdf_urls: d.pdf_urls as DesignerCuratorPick["pdf_urls"],
        size_variants: (d as any).size_variants as DesignerCuratorPick["size_variants"],
        designer_name: nameMap[d.designer_id]?.name || designer.name,
        designer_slug: nameMap[d.designer_id]?.slug || designer.slug,
      })) as unknown as AttributedCuratorPick[]);
    },
    enabled: !!designer,
  });
}

/** Fetch all designers (for directory). Trade-only designers excluded by default. */
export function useAllDesigners(
  { includeTradeOnly = false }: { includeTradeOnly?: boolean } = {},
) {
  return useQuery(allDesignersQueryOptions(includeTradeOnly));
}

export function allDesignersQueryOptions(includeTradeOnly = false) {
  return queryOptions({
    queryKey: queryKeys.designersAll(includeTradeOnly),
    queryFn: async () => {
      let q = supabase.from("designers").select("*").order("name", { ascending: true });
      if (!includeTradeOnly) q = q.eq("trade_only", false);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []).filter((d) => !HIDDEN_DESIGNER_SLUGS.has(d.slug)).map((d) => ({
        ...d,
        links: (d.links as Designer["links"]) || [],
      })) as Designer[];
    },
  });
}

/**
 * Slim variant of {@link useAllDesigners} for the A–Z directory list.
 *
 * `select("*")` ships every biography/philosophy field (~375 KB uncompressed for
 * the full catalog) which stalls the designers landing page on mobile. The
 * directory only needs identity + card imagery, which is ~40 KB.
 */
export type DesignerLite = {
  id: string;
  slug: string;
  name: string;
  founder: string | null;
  is_published: boolean;
  trade_only: boolean;
  hero_image_url: string | null;
  image_url: string | null;
};

export function useAllDesignersLite() {
  return useQuery({
    queryKey: queryKeys.designersAllLite(),
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("designers")
        .select(
          "id, slug, name, founder, is_published, trade_only, hero_image_url, image_url"
        )
        .eq("trade_only", false)
        .order("name", { ascending: true });
      if (error) throw error;
      return ((data || []) as DesignerLite[]).filter(
        (d) => !HIDDEN_DESIGNER_SLUGS.has(d.slug)
      );
    },
  });
}



/** Fetch designers marked as "New In", ordered by new_in_order */
export function useNewInDesigners() {
  return useQuery({
    queryKey: queryKeys.designersNewIn(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("designers")
        .select("*")
        .not("new_in_order", "is", null)
        .order("new_in_order", { ascending: true });
      if (error) throw error;
      return (data || []).filter((d) => !HIDDEN_DESIGNER_SLUGS.has(d.slug)).map((d) => ({
        ...d,
        links: (d.links as Designer["links"]) || [],
      })) as Designer[];
    },
  });
}

/** Fetch related designers (same source or specialty keywords) */
export function useRelatedDesigners(
  currentSlug: string | undefined,
  source: string | undefined,
  count = 3
) {
  return useQuery({
    queryKey: queryKeys.designersRelated(currentSlug, source),
    queryFn: async () => {
      if (!currentSlug) return [];
      const { data, error } = await supabase
        .from("designers")
        .select("id, slug, name, specialty, image_url, source")
        .neq("slug", currentSlug)
        .limit(20);
      if (error) throw error;
      if (!data) return [];

      // Score by source match, then random
      const scored = data.filter((d) => !HIDDEN_DESIGNER_SLUGS.has(d.slug)).map((d) => ({
        ...d,
        score: d.source === source ? 2 : 0,
      }));
      scored.sort((a, b) => b.score - a.score || Math.random() - 0.5);
      return scored.slice(0, count) as (Designer & { score: number })[];
    },
    enabled: !!currentSlug,
  });
}
