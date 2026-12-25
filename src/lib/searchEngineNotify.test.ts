import { describe, expect, it } from "vitest";
import { buildSubmission, designerUrl, isInsertOrUpdate, journalUrl, pickUrl, recordIds, sourceForTable } from "./searchEngineNotify";

const id = "11111111-2222-3333-4444-555555555555";

describe("search engine notifications", () => {
  it("submits only published, non Trade Only designers", () => {
    expect(designerUrl({ slug: "felix-agostini", is_published: true, trade_only: false })).toBe("https://maisonaffluency.com/designers/felix-agostini");
    expect(designerUrl({ slug: "hall-haus", is_published: true, trade_only: true })).toBeNull();
    expect(designerUrl({ slug: "draft", is_published: false, trade_only: false })).toBeNull();
  });
  it("submits journal articles only once published with a date", () => {
    expect(journalUrl({ slug: "a-story", is_published: true, published_at: "2026-01-01" })).toBe("https://maisonaffluency.com/journal/a-story");
    expect(journalUrl({ slug: "a-story", is_published: false, published_at: "2026-01-01" })).toBeNull();
    expect(journalUrl({ slug: "a-story", is_published: true, published_at: null })).toBeNull();
  });
  it("submits pieces only with a public maker credit and never when hidden", () => {
    expect(pickUrl({ slug: "drop", is_hidden: false }, "achille-salvagni")).toBe("https://maisonaffluency.com/designers/achille-salvagni/drop");
    expect(pickUrl({ slug: "drop", is_hidden: false }, undefined)).toBeNull();
    expect(pickUrl({ slug: "drop", is_hidden: true }, "achille-salvagni")).toBeNull();
    expect(pickUrl({ slug: "a/b" }, "achille-salvagni")).toBeNull();
  });
  it("handles only insert and update events on the three content tables", () => {
    expect(isInsertOrUpdate("INSERT")).toBe(true);
    expect(isInsertOrUpdate("UPDATE")).toBe(true);
    expect(isInsertOrUpdate("DELETE")).toBe(false);
    expect(sourceForTable("designers")).toBe("designers");
    expect(sourceForTable("designer_curator_picks_public")).toBe("picks");
    expect(sourceForTable("journal_articles")).toBe("journal");
    expect(sourceForTable("profiles")).toBeNull();
  });
  it("reads single and batched record ids and drops invalid ones", () => {
    expect(recordIds({ record: { id } })).toEqual([id]);
    expect(recordIds({ records: [{ id }, { id }, { id: "x" }, null] })).toEqual([id]);
    expect(recordIds({})).toEqual([]);
  });
  it("builds the IndexNow payload with host, key location, home and sitemap", () => {
    const key = "0123456789abcdef0123456789abcdef";
    expect(buildSubmission(key, ["https://maisonaffluency.com/journal/a"])).toEqual({
      host: "maisonaffluency.com",
      key,
      keyLocation: `https://maisonaffluency.com/${key}.txt`,
      urlList: ["https://maisonaffluency.com/journal/a", "https://maisonaffluency.com", "https://maisonaffluency.com/sitemap.xml"],
    });
  });
});
