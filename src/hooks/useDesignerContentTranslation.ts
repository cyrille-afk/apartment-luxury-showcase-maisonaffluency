import { sanitizeBiographyCitations } from "@/lib/sanitizeBiographyCitations";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import {
  designerContentSourceHash,
  originalDesignerContent,
  type ChineseDesignerContent,
  type DesignerContentSource,
} from "@/lib/designerContentTranslation";

export function useDesignerContentTranslation(designer: DesignerContentSource | null | undefined): {
  content: ChineseDesignerContent;
  isLoading: boolean;
  isTranslated: boolean;
} {
  const { language } = usePublicLanguage();
  const sourceHash = designer ? designerContentSourceHash(designer) : "";
  const query = useQuery({
    queryKey: ["designer-content-translation", language, designer?.id, sourceHash],
    enabled: (language === "zh-CN" || language === "fr" || language === "id") && Boolean(designer?.id),
    staleTime: Infinity,
    retry: 1,
    queryFn: async () => {
      if (!designer) return null;
      if (language === "fr") {
        const { data, error } = await supabase.from("designer_content_fr")
          .select("biography, philosophy, notable_works, specialty, source_hash")
          .eq("designer_id", designer.id).maybeSingle();
        if (error) throw error;
        return data;
      }
      const { data, error } = await supabase
        .from("designer_content_translations")
        .select("biography, philosophy, notable_works, specialty, source_hash")
        .eq("designer_id", designer.id)
        .eq("locale", language === "id" ? "id" : "zh-CN")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  return useMemo(() => {
    const original = designer ? originalDesignerContent(designer) : { biography: "", philosophy: "", notable_works: "", specialty: "" };
    if (language === "en" || !designer) return { content: original, isLoading: false, isTranslated: false };
    if (query.isPending) return { content: { biography: "", philosophy: "", notable_works: "", specialty: "" }, isLoading: true, isTranslated: false };
    const translated = query.data?.source_hash === sourceHash ? query.data : null;
    if (!translated) return { content: original, isLoading: false, isTranslated: false };
    return {
      content: {
        biography: language === "fr" || language === "id" ? sanitizeBiographyCitations(translated.biography ?? original.biography) : translated.biography ?? original.biography,
        philosophy: translated.philosophy ?? original.philosophy,
        notable_works: translated.notable_works ?? original.notable_works,
        specialty: translated.specialty ?? original.specialty,
      },
      isLoading: false,
      isTranslated: true,
    };
  }, [designer, language, query.data, query.isPending, sourceHash]);
}
