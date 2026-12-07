import { useQuery } from "@tanstack/react-query";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { localizedProductDescription, productDescriptionSourceHash, type ProductDescriptionTranslation } from "@/lib/productDescriptionTranslation";

/** RLS checks catalogue visibility; identical prose shares a language/account/revision-keyed read. */
export function useFrenchProductDescription(description: string | null | undefined) {
  const { language } = usePublicLanguage();
  const { user } = useAuth();
  const hash = description ? productDescriptionSourceHash(description) : "";
  const query = useQuery({
    queryKey: ["product-description", language, user?.id ?? "public", hash],
    enabled: (language === "fr" || language === "zh-CN") && Boolean(description?.trim()),
    staleTime: 300_000,
    queryFn: async (): Promise<ProductDescriptionTranslation | null> => {
      if (language === "fr") {
        const { data, error } = await supabase.from("product_description_content_fr")
          .select("source_hash,description_fr,approved").eq("source_hash", hash)
          .eq("approved", true).limit(1).maybeSingle();
        if (error) throw error;
        return data;
      }
      const { data, error } = await supabase.from("product_description_content_zh")
        .select("source_hash,description_zh,approved").eq("source_hash", hash)
        .eq("approved", true).limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  return localizedProductDescription(description, language, query.data);
}
