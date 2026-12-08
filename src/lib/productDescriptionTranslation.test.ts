import { describe, expect, it } from "vitest";
import { frenchProductDescription, localizedProductDescription, localizedProductMetaDescription, productDescriptionSourceHash } from "./productDescriptionTranslation";
import { protectDesignerContent, restoreDesignerContent } from "./designerContentTranslation";

const original = "Akar Dining Chair by District Eight. Available in 2 sizes, €1,200.";
const french = "Akar Dining Chair par District Eight. Disponible en 2 tailles, €1,200.";
const translation = { source_hash: productDescriptionSourceHash(original), description_fr: french, approved: true };
describe("French product descriptions", () => {
  it("uses approved French text without modifying the source", () => {
    expect(frenchProductDescription(original, "fr", translation)).toBe(french);
    expect(original).toBe("Akar Dining Chair by District Eight. Available in 2 sizes, €1,200.");
  });
  it("keeps English and Chinese source behavior unchanged", () => {
    expect(frenchProductDescription(original, "en", translation)).toBe(original);
    expect(frenchProductDescription(original, "zh-CN", translation)).toBe(original);
  });
  it("never displays unapproved, missing or outdated translations", () => {
    expect(frenchProductDescription(original, "fr", { ...translation, approved: false })).toBe(original);
    expect(frenchProductDescription(original, "fr")).toBe(original);
    expect(frenchProductDescription(`${original} Revised.`, "fr", translation)).toBe(`${original} Revised.`);
  });
  it("matches existing whitespace-normalized card descriptions", () => {
    expect(productDescriptionSourceHash("Akar\n\nDining Chair")).toBe(productDescriptionSourceHash("Akar Dining Chair"));
  });
  it("preserves names and prices and rejects removed name tokens", () => {
    const protectedText = protectDesignerContent(original, ["Akar Dining Chair", "District Eight"]);
    const output = protectedText.text.replace(" by ", " par ").replace("Available in", "Disponible en").replace("sizes", "tailles");
    expect(restoreDesignerContent(output, protectedText)).toBe(french);
    expect(() => restoreDesignerContent("Une chaise.", protectedText)).toThrow("protected content");
  });
});

describe("Indonesian product content", () => {
  const meta = "The Barbican Cabinet by Alexander Lamont is a profound expression of artisanal mastery, echoing the luminous decorative arts of the early twentieth century.";
  const metaId = "Barbican Cabinet karya Alexander Lamont menampilkan kemahiran perajin dan menggemakan seni dekoratif awal abad kedua puluh yang berkilau.";
  const description = "The Barbican Cabinet by Alexander Lamont is a profound expression of artisanal mastery.";
  const descriptionId = "Barbican Cabinet karya Alexander Lamont menampilkan kemahiran perajin.";
  const indonesian = {
    source_hash: productDescriptionSourceHash(description),
    description_id: descriptionId,
    source_meta_hash: productDescriptionSourceHash(meta),
    meta_description_id: metaId,
    approved: true,
  };

  it("uses the uploaded approved description and search summary without changing names", () => {
    expect(localizedProductDescription(description, "id", indonesian)).toBe(descriptionId);
    expect(localizedProductMetaDescription(meta, "id", indonesian)).toBe(metaId);
    expect(description).toContain("The Barbican Cabinet by Alexander Lamont");
  });

  it("keeps English, French and Chinese product behavior unchanged", () => {
    expect(localizedProductDescription(description, "en", indonesian)).toBe(description);
    expect(localizedProductDescription(description, "fr", indonesian)).toBe(description);
    expect(localizedProductDescription(description, "zh-CN", indonesian)).toBe(description);
    expect(localizedProductMetaDescription(meta, "en", indonesian)).toBe(meta);
    expect(localizedProductMetaDescription(meta, "fr", indonesian)).toBe(meta);
  });

  it("rejects unapproved or stale Indonesian descriptions and search summaries", () => {
    expect(localizedProductDescription(description, "id", { ...indonesian, approved: false })).toBe(description);
    expect(localizedProductDescription(`${description} Revised.`, "id", indonesian)).toBe(`${description} Revised.`);
    expect(localizedProductMetaDescription(meta, "id", { ...indonesian, approved: false })).toBe(meta);
    expect(localizedProductMetaDescription(`${meta} Revised.`, "id", indonesian)).toBe(`${meta} Revised.`);
  });
});
