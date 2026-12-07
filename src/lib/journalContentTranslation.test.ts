import { describe, it, expect } from "vitest";
import { applyFrenchArticle, journalContentSourceHash } from "./journalContentTranslation";
import type { JournalArticle } from "./journal";
import { protectDesignerContent, restoreDesignerContent } from "./designerContentTranslation";

const article: JournalArticle = { id: "one", slug: "akar", title: "Akar Dining Chair by Alain Gilles", excerpt: "A collectible chair.", content: "Alain Gilles designed Akar Dining Chair.\n\n![Akar Dining Chair](https://example.com/chair.jpg)", category: "collection_story", author: "Cyrille Delval", cover_image_url: null, gallery_images: [], pdf_url: null, tags: [], is_published: true, is_featured: false, published_at: null, read_time_minutes: 2, created_at: "", updated_at: "" };

describe("French editorial isolation", () => {
  it("preserves designer and product names and media destinations exactly", () => {
    const input = protectDesignerContent(article.content, ["Alain Gilles", "Akar Dining Chair"]);
    const result = restoreDesignerContent(input.text.replace(" designed ", " a conçu "), input);
    expect(result).toContain("Alain Gilles a conçu Akar Dining Chair.");
    expect(result).toContain("![Akar Dining Chair](https://example.com/chair.jpg)");
  });
  it("does not use an outdated French translation after an article edit", () => {
    const translation = { source_hash: journalContentSourceHash(article), title: "Le design", excerpt: "Une chaise de collection.", content: "Texte français." };
    expect(applyFrenchArticle({ ...article, content: "Edited original" }, translation).content).toBe("Edited original");
    expect(applyFrenchArticle(article, translation).content).toBe("Texte français.");
  });
  it("leaves names, URLs, publication and original data unchanged when projecting French", () => {
    const translated = applyFrenchArticle(article, { source_hash: journalContentSourceHash(article), title: "Akar Dining Chair par Alain Gilles", excerpt: "Une chaise.", content: "Alain Gilles a conçu Akar Dining Chair." });
    expect(translated.author).toBe("Cyrille Delval");
    expect(translated.slug).toBe("akar");
    expect(translated.is_published).toBe(true);
    expect(article.content).toContain("designed");
  });
});
