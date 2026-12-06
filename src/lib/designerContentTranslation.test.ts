import { describe, expect, it } from "vitest";
import {
  collectDesignerAndProductNames,
  chunkProtectedDesignerContent,
  designerContentSourceHash,
  protectDesignerContent,
  restoreDesignerContent,
  type DesignerContentSource,
} from "./designerContentTranslation";

const designer: DesignerContentSource = {
  id: "d1",
  slug: "victoria-magniant",
  name: "Victoria Magniant",
  biography: "Victoria Magniant designed the MA Chair. <a href=\"/designers/victoria-magniant\">Victoria Magniant</a>",
  philosophy: "Material before decoration.",
  notable_works: "MA Chair",
  specialty: "Furniture Design",
};

describe("designer Chinese content translation", () => {
  it("changes the cache key when any translatable source field changes", () => {
    expect(designerContentSourceHash(designer)).not.toBe(designerContentSourceHash({ ...designer, biography: "Edited" }));
    expect(designerContentSourceHash(designer)).toBe(designerContentSourceHash({ ...designer }));
  });

  it("restores designer names, product names, HTML and links exactly", () => {
    const names = collectDesignerAndProductNames([designer], ["MA Chair"]);
    const protectedContent = protectDesignerContent(designer.biography || "", names);
    expect(Object.keys(protectedContent.tokens)).toHaveLength(5);
    const chinese = protectedContent.text
      .replace(" designed the ", " 设计了 ")
      .replace(/\./, "。");
    const restored = restoreDesignerContent(chinese, protectedContent);
    expect(restored).toContain("Victoria Magniant 设计了 MA Chair");
    expect(restored).toContain('<a href="/designers/victoria-magniant">Victoria Magniant</a>');
  });

  it("rejects a translation that drops a protected name or URL", () => {
    const protectedContent = protectDesignerContent("Victoria Magniant designed MA Chair.", ["Victoria Magniant", "MA Chair"]);
    expect(() => restoreDesignerContent("一位设计师设计了这件椅子。", protectedContent)).toThrow("protected content");
  });

  it("preserves standalone media URLs and pipe metadata structure", () => {
    const url = "https://youtu.be/6o-b80DxkzE";
    const source = `${url} | Alex Proba, Multi-Disciplinary Designer | left`;
    const protectedContent = protectDesignerContent(source, ["Alex Proba"]);
    const restored = restoreDesignerContent(`${protectedContent.text.replace("Multi-Disciplinary Designer", "多学科设计师")}`, protectedContent);
    expect(restored).toContain(url);
    expect(restored).toContain("Alex Proba");
    expect(restored).toContain("| left");
  });

  it("preserves overlapping short names without protecting generated tokens", () => {
    const source = 'MA Chair by MA. <a href="/MA">MA Chair</a>';
    const protectedContent = protectDesignerContent(source, ["MA", "MA Chair"]);
    expect(Object.values(protectedContent.tokens)).toEqual(["MA Chair", "MA", '<a href="/MA">', "MA Chair", "</a>"]);
    expect(restoreDesignerContent(protectedContent.text, protectedContent)).toBe(source);
  });

  it("bounds long biographies without splitting exact-name protection tokens", () => {
    const source = `${"Long biography. ".repeat(400)}MA Chair`;
    const protectedContent = protectDesignerContent(source, ["MA Chair"]);
    const chunks = chunkProtectedDesignerContent(protectedContent.text);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 2000)).toBe(true);
    expect(restoreDesignerContent(chunks.join(""), protectedContent)).toBe(source);
    expect(chunks.filter((chunk) => chunk.includes("__MA_PROTECTED_0001__"))).toHaveLength(1);
  });
});
