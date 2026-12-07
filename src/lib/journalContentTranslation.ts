import { designerContentSourceHash } from "./designerContentTranslation";
import type { JournalArticle } from "./journal";

export function journalContentSourceHash(article: Pick<JournalArticle, "id" | "slug" | "title" | "excerpt" | "content">): string {
  return designerContentSourceHash({ id: article.id, slug: article.slug, name: article.title, biography: article.content, philosophy: article.excerpt });
}

export function applyFrenchArticle<T extends JournalArticle>(article: T, translation: { source_hash: string; title: string; excerpt: string; content: string } | undefined): T {
  if (!translation || translation.source_hash !== journalContentSourceHash(article)) return article;
  return { ...article, title: translation.title, excerpt: translation.excerpt, content: translation.content };
}
