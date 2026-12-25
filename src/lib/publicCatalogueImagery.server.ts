import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { isParentBrandDesigner } from "./designerHierarchy";
import { attributedDesignerFilter, creditsDesigner } from "./designerCollaboration";
import { formatDesignerDisplayName } from "./designerDisplayName";
import { isCataloguePhoto, type CatalogueImage, type CatalogueImagery } from "./publicCatalogueImagery";

type Designer = { id: string; name: string; display_name: string | null; founder: string | null; slug: string; biography: string; hero_image_url: string | null; image_url: string; wide_hero_image_url: string | null; biography_images: string[] | null };
const columns = "id, designer_id, title, subtitle, edition, image_url, hover_image_url, materials, category, subcategory";

/** Called only after the caller confirms a published, non-Trade-Only profile. */
export async function designerInitialImagery(client: SupabaseClient<Database>, designer: Designer): Promise<CatalogueImagery> {
  const { data: credits, error: creditError } = await client.rpc("public_catalog_designer_credits");
  if (creditError) throw new Error("Designer imagery unavailable");
  const owners = credits ?? [];
  const parent = isParentBrandDesigner(designer);
  const arnold = designer.slug === "arnold-madsen";
  const dagmar = owners.find(d => d.slug === "dagmar-london");
  const ids = arnold && dagmar ? [dagmar.id] : [designer.id, ...(parent ? owners.filter(d => d.founder && [designer.name, designer.display_name].includes(d.founder) && d.is_independent !== true && d.slug !== "gabriel-hendifar").map(d => d.id) : [])];
  const images: CatalogueImage[] = [];
  const name = formatDesignerDisplayName(designer.name);
  for (const src of [designer.wide_hero_image_url, designer.hero_image_url, designer.image_url]) {
    if (isCataloguePhoto(src) && !images.some(image => image.src === src)) images.push({ src, title: name, designerName: name, portrait: true });
  }
  for (const entry of [...(designer.biography_images ?? []), ...designer.biography.split(/\n\n+/)]) {
    const src = entry.split(/\s*\|\s*/)[0]?.trim();
    if (isCataloguePhoto(src) && !/\s/.test(src) && !images.some(image => image.src === src)) images.push({ src, title: name, designerName: name, portrait: true });
  }
  const seen = new Set<string>();
  // Scope each paged read to this profile/family, never the entire catalogue.
  for (const attributed of parent || arnold ? [false] : [false, true]) {
    for (let offset = 0; ; ) {
      let query = client.from("designer_curator_picks_public").select(columns);
      query = attributed ? query.neq("designer_id", designer.id).or(attributedDesignerFilter(designer.name)) : query.in("designer_id", ids);
      const { data: rows, error } = await query.order("sort_order").order("id").range(offset, offset + 99).abortSignal(AbortSignal.timeout(8000));
      if (error) throw new Error("Designer imagery unavailable");
      if (!rows?.length) break;
      offset += rows.length;
      for (const row of rows) {
        if ((arnold && !/^clam (chair|stool)(?:,|\s|$)/i.test(row.title ?? "")) || !row.id || seen.has(row.id) || (attributed && !creditsDesigner(row, designer.name))) continue;
        const owner = owners.find(d => d.id === row.designer_id);
        if (!owner) continue;
        seen.add(row.id);
        const maker = formatDesignerDisplayName(owner.name);
        for (const [view, src] of [row.image_url, row.hover_image_url].entries()) {
          if (isCataloguePhoto(src)) images.push({ src, title: row.title ?? "", designerName: maker, materials: row.materials, category: row.subcategory || row.category, view });
        }
      }
    }
  }
  return { name, images };
}
