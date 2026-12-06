import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { sanitizeBiographyCitations } from "./sanitizeBiographyCitations";

/** Anonymous, published-only data, shared with the existing profile query cache. */
export const getChineseDesignerPage = createServerFn({ method: "GET" })
  .inputValidator((input: { slug: string }) => {
    if (!/^[a-z0-9][a-z0-9-]{0,159}$/.test(input.slug)) throw new Error("Invalid designer slug");
    return input;
  })
  .handler(async ({ data }) => {
    const client = createClient<Database>(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data: row, error } = await client.from("designers")
      .select("id, slug, name, founder, display_name, specialty, biography, notable_works, philosophy, image_url, hero_image_url, hero_photo_credit, logo_url, source, links, biography_images, is_published, trade_only, sort_order, new_in_order, collab_brands, era, country")
      .eq("slug", data.slug).eq("is_published", true).eq("trade_only", false).maybeSingle();
    if (error) throw error;
    if (!row || row.slug === "gabriel-hendifar") return null;
    const { data: translation, error: translationError } = await client.from("designer_content_translations")
      .select("biography, philosophy, notable_works, specialty, source_hash")
      .eq("designer_id", row.id).eq("locale", "zh-CN").maybeSingle();
    if (translationError) throw translationError;
    return { designer: { ...row, biography: sanitizeBiographyCitations(row.biography) }, translation };
  });