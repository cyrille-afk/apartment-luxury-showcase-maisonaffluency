import { describe, expect, it } from "vitest";
import { frenchProductDescription, productDescriptionSourceHash } from "./productDescriptionTranslation";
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