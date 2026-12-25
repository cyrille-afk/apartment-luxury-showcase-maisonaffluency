import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { toOgImage } from "@/lib/ogImage";
import type { PageHeadInput } from "@/lib/pageHead";
import { productSeoText, seoDescription, seoTitle } from "@/lib/seoText";
import { formatDesignerDisplayName } from "@/lib/designerDisplayName";
import { productImagery, type CatalogueImagery } from "./publicCatalogueImagery";
import { productChineseSeo, productIndonesianSeo } from "./publicSeoLanguage";

/**
 * Public-only lookups for server-rendered link previews. Uses the publishable
 * key, so only rows anonymous visitors can already read are returned
 * (published journal articles, public curator picks — never trade prices).
 */
function publicClient() {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
  if (!url || !key) return null;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,199}$/;
const slugOf = (v: unknown) => {
  const s = String(v ?? "").trim().toLowerCase();
  if (!SLUG.test(s)) throw new Error("Invalid slug");
  return s;
};

const slugify = (s: string) =>
  String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** Share-sized 1200×630 JPEG: Cloudinary transform, or Storage image rendering (originals can exceed WhatsApp's ~300KB limit). */
function shareImage(src: string | null | undefined): string | null {
  if (!src || !/^https:\/\//.test(src)) return null;
  const m = src.match(/^(https:\/\/[^/]+\.supabase\.co)\/storage\/v1\/object\/public\/(.+?)(\?.*)?$/);
  if (m) return `${m[1]}/storage/v1/render/image/public/${m[2]}?width=1200&height=630&resize=cover&quality=75`;
  return toOgImage(src);
}

export const getJournalHead = createServerFn({ method: "GET" })
  .inputValidator((input: { slug: string }) => ({ slug: slugOf(input?.slug) }))
  .handler(async ({ data }): Promise<PageHeadInput | null> => {
    const supabase = publicClient();
    if (!supabase) return null;
    const { data: a } = await supabase
      .from("journal_articles")
      .select("slug, title, excerpt, cover_image_url")
      .eq("slug", data.slug)
      .eq("is_published", true)
      .maybeSingle();
    if (!a) return null;
    const title = seoTitle(a.title || "Journal");
    return {
      title,
      description: seoDescription(a.excerpt, "Design stories and curatorial insights from the Maison Affluency Journal."),
      path: `/journal/${a.slug}`,
      image: shareImage(a.cover_image_url),
      imageAlt: a.title || undefined,
      type: "article",
    };
  });

type Pick = { hover_image_url?: string | null; gallery_images?: string[] | null; materials_description?: string | null; category?: string | null; subcategory?: string | null; slug: string | null; title: string; subtitle: string | null; image_url: string | null; description: string | null; materials: string | null; designer_id: string | null };

export const getLegacyProductHead = createServerFn({ method: "GET" })
  .inputValidator((input: { id: string }) => {
    return { id: String(input?.id || "") };
  })
  .handler(async ({ data }): Promise<(PageHeadInput & { imagery: CatalogueImagery }) | null> => {
    // Unknown or non-UUID ids (e.g. a mistyped /product/<slug>) fall back to the generic head, never a 500.
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.id)) return null;
    const client = publicClient();
    if (!client) return null;
    // Resolve only through public projections; never expose private Trade fields.
    const { data: twin } = await client.from("trade_products_public_rrp").select("source_pick_id").eq("id", data.id).maybeSingle();
    const { data: row } = await client.from("designer_curator_picks_public" as never)
      .select("slug, title, subtitle, image_url, hover_image_url, gallery_images, description, materials, materials_description, category, subcategory, designer_id")
      .eq("id", twin?.source_pick_id || data.id).maybeSingle();
    const pick = row as unknown as Pick | null;
    if (!pick) return null;
    const { data: credits } = await client.rpc("public_catalog_designer_credits");
    const designer = (credits ?? []).find((credit) => credit.id === pick.designer_id);
    const text = productSeoText({ name: pick.title, maker: designer?.display_name || designer?.name, description: pick.description, materials: pick.materials });
    return { ...text, imagery: productImagery(pick, formatDesignerDisplayName(designer?.name)), path: `/product/${data.id}`, image: shareImage(pick.image_url), type: "product" };
  });

export const getProductHead = createServerFn({ method: "GET" })
  .inputValidator((input: { designerSlug?: string; productSlug: string; language?: "en" | "zh-CN" | "id" }) => ({
    designerSlug: input?.designerSlug ? slugOf(input.designerSlug) : undefined,
    productSlug: slugOf(input?.productSlug),
    language: (input.language === "zh-CN" || input.language === "id" ? input.language : "en") as "en" | "zh-CN" | "id",
  }))
  .handler(async ({ data }): Promise<(PageHeadInput & { imagery: CatalogueImagery }) | null> => {
    const supabase = publicClient();
    if (!supabase) return null;
    const fields = "slug, title, subtitle, image_url, hover_image_url, gallery_images, description, materials, materials_description, category, subcategory, designer_id";
    const view = "designer_curator_picks_public" as never;
    const { data: credits } = await supabase.rpc("public_catalog_designer_credits");
    const designerCredits = credits ?? [];
    let designer: { id: string; name: string; display_name: string | null } | null = null;
    if (data.designerSlug) {
      designer = designerCredits.find((credit) => credit.slug === data.designerSlug) ?? null;
    }
    let pick: Pick | null = null;
    if (designer) {
      const { data: list } = await supabase.from(view).select(fields).eq("designer_id", designer.id);
      const picks = (list ?? []) as unknown as Pick[];
      const ps = data.productSlug;
      pick =
        picks.find((p) => p.slug === ps) ||
        picks.find((p) => p.slug && slugify(p.slug) === ps) ||
        picks.find((p) => [slugify(p.title), slugify(p.title + (p.subtitle ? `-${p.subtitle}` : ""))].includes(ps)) ||
        null;
    }
    if (!pick) {
      const { data: row } = await supabase.from(view).select(fields).eq("slug", data.productSlug).limit(1).maybeSingle();
      pick = (row as unknown as Pick) ?? null;
    }
    if (!pick) return null;
    if (!designer && pick.designer_id) {
      designer = designerCredits.find((credit) => credit.id === pick.designer_id) ?? null;
    }
    const maker = formatDesignerDisplayName(designer?.name || designer?.display_name);
    const name = pick.title.replace(/\s+/g, " ").trim();
    const { title, description } = productSeoText({ name, maker, description: pick.description, materials: pick.materials });
    const path = data.designerSlug ? `/designers/${data.designerSlug}/${data.productSlug}` : `/products/${data.productSlug}`;
    const localized = data.language === "zh-CN" ? productChineseSeo(name, maker)
      : data.language === "id" ? productIndonesianSeo(name, maker) : { title, description };
    const prefix = data.language === "zh-CN" ? "/zh" : data.language === "id" ? "/id" : "";
    const imageMaker = designerCredits.find(credit => credit.id === pick?.designer_id);
    const imagery = productImagery(pick, formatDesignerDisplayName(imageMaker?.name || maker));
    return { ...localized, imagery, path: `${prefix}${path}`, image: shareImage(pick.image_url), imageAlt: title, type: "product" };
  });
