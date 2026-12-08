import { useQuery } from "@tanstack/react-query";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  localizedProductDescription,
  localizedProductMetaDescription,
  productDescriptionSourceHash,
  type ProductDescriptionTranslation,
} from "@/lib/productDescriptionTranslation";

type ProductContentLookup = {
  productId: string;
  sourceTable: "designer_curator_picks" | "trade_products";
};

/** RLS checks catalogue visibility; identical prose shares a language/account/revision-keyed read. */
export function useLocalizedProductContent(
  description: string | null | undefined,
  metaDescription?: string | null,
  lookup?: ProductContentLookup,
) {
  const { language } = usePublicLanguage();
  const { user } = useAuth();
  const hash = description ? productDescriptionSourceHash(description) : "";
  const metaHash = metaDescription ? productDescriptionSourceHash(metaDescription) : "";
  const query = useQuery({
    queryKey: [
      "product-description",
      language,
      user?.id ?? "public",
      hash,
      metaHash,
      lookup?.sourceTable ?? "",
      lookup?.productId ?? "",
    ],
    enabled: ((language === "fr" || language === "zh-CN") && Boolean(description?.trim())) ||
      (language === "id" && (Boolean(description?.trim()) || Boolean(lookup && metaDescription?.trim()))),
    staleTime: 300_000,
    queryFn: async (): Promise<ProductDescriptionTranslation | null> => {
      if (language === "fr") {
        const { data, error } = await supabase.from("product_description_content_fr")
          .select("source_hash,description_fr,approved").eq("source_hash", hash)
          .eq("approved", true).limit(1).maybeSingle();
        if (error) throw error;
        return data;
      }
      if (language === "zh-CN") {
        const { data, error } = await supabase.from("product_description_content_zh")
          .select("source_hash,description_zh,approved").eq("source_hash", hash)
          .eq("approved", true).limit(1).maybeSingle();
        if (error) throw error;
        return data;
      }
      const base = supabase.from("product_description_content_id")
        .select("source_hash,description_id,source_meta_hash,meta_description_id,approved")
        .eq("approved", true);
      const { data, error } = lookup
        ? await base.eq("source_table", lookup.sourceTable).eq("product_id", lookup.productId).limit(1).maybeSingle()
        : await base.eq("source_hash", hash).limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  return {
    description: localizedProductDescription(description, language, query.data),
    metaDescription: localizedProductMetaDescription(metaDescription, language, query.data),
  };
}

export function useFrenchProductDescription(description: string | null | undefined) {
  return useLocalizedProductContent(description).description;
}
