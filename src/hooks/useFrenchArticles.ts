import { useQuery } from "@tanstack/react-query";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { supabase } from "@/integrations/supabase/client";
import type { JournalArticle } from "@/lib/journal";
import { applyFrenchArticle, journalContentSourceHash } from "@/lib/journalContentTranslation";

export function useFrenchArticles<T extends JournalArticle>(articles: T[]): T[] {
  const { language } = usePublicLanguage();
  const revisions = articles.map(a => [a.id, journalContentSourceHash(a)]);
  const query = useQuery({
    queryKey: ["journal-content-fr", revisions],
    enabled: language === "fr" && articles.length > 0,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.from("journal_content_fr").select("article_id, source_hash, title, excerpt, content").in("article_id", articles.map(a => a.id));
      if (error) throw error;
      return data;
    },
  });
  if (language !== "fr") return articles;
  return articles.map(article => applyFrenchArticle(article, query.data?.find(t => t.article_id === article.id)));
}
