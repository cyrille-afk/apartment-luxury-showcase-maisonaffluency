import { describe, expect, it } from "vitest";
import { resolvePublicLanguage, translatePublicControlText, translatePublicDimensionText, translatePublicPrice, translatePublicText } from "./publicLanguage";
import { localizedPublicHref } from "./publicLocalizedRoutes";
import { publicLanguageMetadata } from "./publicSeoLanguage";

describe("French public language preference", () => {
  it("keeps English as default without a saved preference", () => {
    expect(resolvePublicLanguage("en", null)).toBe("en");
    expect(resolvePublicLanguage(null, "unsupported")).toBe("en");
  });
  it("restores a saved French choice on English public addresses", () => {
    expect(resolvePublicLanguage("en", "fr")).toBe("fr");
    expect(resolvePublicLanguage(null, "fr")).toBe("fr");
    expect(resolvePublicLanguage("zh-CN", "fr")).toBe("zh-CN");
  });
  it("preserves product names, designer names and finish values", () => {
    expect(translatePublicText("fr", "Akar Dining Chair")).toBe("Akar Dining Chair");
    expect(translatePublicText("fr", "Pierre Augustin Rose")).toBe("Pierre Augustin Rose");
    expect(translatePublicControlText("fr", "Tundra Leather")).toBe("Tundra Leather");
  });
  it("preserves amounts and currencies when localizing prices", () => {
    expect(translatePublicPrice("fr", "From S$3,450.00")).toBe("À partir de S$3,450.00");
    expect(translatePublicPrice("fr", "€1,200.00 / each")).toBe("€1,200.00 / pièce");
  });
  it("preserves numeric measurements and item counts", () => {
    expect(translatePublicDimensionText("fr", "W 172 x D 48 x H 81 cm")).toBe("L 172 × P 48 × H 81 cm");
    expect(translatePublicDimensionText("fr", "4 Doors")).toBe("4 portes");
  });
  it("leaves public product identities and private routes unchanged", () => {
    expect(localizedPublicHref("/zh/designers/robicara/sira-credenza?finish=oak#details", "fr")).toBe("/designers/robicara/sira-credenza?finish=oak#details");
    expect(localizedPublicHref("/trade/projects", "fr")).toBe("/trade/projects");
    expect(publicLanguageMetadata("fr")).toEqual({ language: "fr", locale: "fr_FR" });
  });
});