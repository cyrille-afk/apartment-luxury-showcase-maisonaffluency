import { describe, expect, it } from "vitest";
import { designerChineseSeo, productChineseSeo, publicLanguageMetadata } from "./publicSeoLanguage";

describe("public metadata language and exact names", () => {
  it("keeps English and Simplified Chinese language identifiers distinct", () => {
    expect(publicLanguageMetadata("en")).toEqual({ language: "en", locale: "en_SG" });
    expect(publicLanguageMetadata("zh-CN")).toEqual({ language: "zh-CN", locale: "zh_CN" });
  });
  it("retains exact designer and collaborating house names", () => {
    const metadata = designerChineseSeo("Adrien Messié", "CC-Tapis");
    expect(metadata.title.includes("Adrien Messié")).toBe(true);
    expect(metadata.description.includes("Adrien Messié")).toBe(true);
    expect(metadata.description.includes("CC-Tapis")).toBe(true);
  });
  it("retains exact product and maker names", () => {
    const metadata = productChineseSeo("MA Chair", "Victoria Magniant");
    for (const value of Object.values(metadata)) {
      expect(value.includes("MA Chair")).toBe(true);
      expect(value.includes("Victoria Magniant")).toBe(true);
    }
  });
});