import { useQuery } from "@tanstack/react-query";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { supabase } from "@/integrations/supabase/client";
import type { JournalArticle } from "@/lib/journal";
import { applyFrenchArticle, journalContentSourceHash } from "@/lib/journalContentTranslation";

export function useFrenchArticles<T extends JournalArticle>(articles: T[]): T[] {
  const { language } = usePublicLanguage();
  const revisions = articles.map(a => [a.id, journalContentSourceHash(a)]);
  const query = useQuery({
    queryKey: ["journal-content", language, revisions],
    enabled: (language === "fr" || language === "id") && articles.length > 0,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.from(language === "id" ? "journal_content_id" : "journal_content_fr").select("article_id, source_hash, title, excerpt, content").in("article_id", articles.map(a => a.id));
      if (error) throw error;
      return data;
    },
  });
  if (language !== "fr" && language !== "id") return articles;
  return articles.map(article => applyFrenchArticle(article, (() => { const t = query.data?.find(row => row.article_id === article.id); return t ? { source_hash: t.source_hash, title: t.title ?? "", excerpt: t.excerpt ?? "", content: t.content ?? "" } : undefined; })()));
}
