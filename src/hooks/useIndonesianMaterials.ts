import { useQuery } from "@tanstack/react-query";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { supabase } from "@/integrations/supabase/client";
import { productDescriptionSourceHash } from "@/lib/productDescriptionTranslation";

/** Approved Indonesian materials text, used only while it still matches the live English source. */
export function useIndonesianMaterials(productId: string | undefined, source: string | null | undefined): string | null | undefined {
  const { language } = usePublicLanguage();
  const text = source?.trim();
  const hash = text ? productDescriptionSourceHash(text) : "";
  const { data } = useQuery({
    queryKey: ["product-materials-id", productId ?? "", hash],
    enabled: language === "id" && Boolean(productId && text),
    staleTime: 300_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("product_materials_content_id")
        .select("materials_description_id").eq("approved", true)
        .eq("product_id", productId!).eq("source_hash", hash).limit(1).maybeSingle();
      if (error) throw error;
      return data?.materials_description_id ?? null;
    },
  });
  return language === "id" && data ? data : source;
}
