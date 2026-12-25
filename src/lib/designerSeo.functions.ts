import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { designerSeoDescription, designerSeoTitle, displayName } from "@/lib/designerSeo";
import { isChildBrandDesigner } from "@/lib/designerHierarchy";
import { getDesignerOpenGraph } from "@/lib/designerOpenGraph";
import { designerChineseSeo, designerIndonesianSeo } from "./publicSeoLanguage";

export type DesignerHeadData = ReturnType<typeof getDesignerOpenGraph> & { seoTitle: string };

/**
 * Public designer metadata for server-rendered link previews (WhatsApp,
 * LinkedIn and other crawlers that never run JavaScript). Uses the
 * publishable key, so only rows anonymous visitors may already read
 * (published, non-trade-only designers) are ever returned.
 */
export const getDesignerHead = createServerFn({ method: "GET" })
  .inputValidator((input: { slug: string; language?: "en" | "zh-CN" | "id" }) => {
    const slug = String(input?.slug ?? "").trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{0,159}$/.test(slug)) throw new Error("Invalid designer slug");
    const language: "en" | "zh-CN" | "id" = input.language === "zh-CN" || input.language === "id" ? input.language : "en";
    return { slug, language };
  })
  .handler(async ({ data }): Promise<DesignerHeadData | null> => {
    const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
    if (!url || !key) throw new Error("Designer metadata unavailable");
    const supabase = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data: designer, error } = await supabase
      .from("designers")
      .select("slug, name, founder, specialty, biography, hero_image_url, image_url, is_independent")
      .eq("slug", data.slug)
      .eq("trade_only", false)
      .eq("is_published", true)
      .abortSignal(AbortSignal.timeout(8000))
      .maybeSingle();
    if (error) throw new Error("Designer metadata unavailable");
    if (!designer) return null;

    const name = displayName(designer.name);
    const isChild = isChildBrandDesigner(designer);
    const description = designerSeoDescription({
      name,
      founder: designer.founder,
      specialty: designer.specialty,
      biography: designer.biography,
      isChildDesigner: isChild,
      slug: designer.slug,
    });
    const og = getDesignerOpenGraph({
      slug: designer.slug,
      name,
      description,
      heroImage: designer.hero_image_url || designer.image_url,
    });
    if (data.language === "zh-CN") {
      const localized = designerChineseSeo(name, designer.founder);
      return { ...og, title: localized.title, seoTitle: localized.title, description: localized.description,
        url: og.url.replace("/designers/", "/zh/designers/") };
    }
    if (data.language === "id") {
      const localized = designerIndonesianSeo(name, designer.founder);
      return { ...og, title: localized.title, seoTitle: localized.title, description: localized.description,
        url: og.url.replace("/designers/", "/id/designers/") };
    }
    return {
      ...og,
      seoTitle: designerSeoTitle(name, designer.founder, isChild, designer.slug, designer.specialty),
    };
  });
