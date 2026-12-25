import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { PublicLanguageContext } from "@/contexts/PublicLanguageValue";
import { translatePublicText, type PublicLanguage } from "@/lib/publicLanguage";
import { usePublicImageAlt } from "./usePublicImageAlt";

function altsFor(language: PublicLanguage) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <PublicLanguageContext.Provider value={{ language, homePath: "/", setLanguage: () => undefined, t: (text) => translatePublicText(language, text) }}>
      {children}
    </PublicLanguageContext.Provider>
  );
  return renderHook(() => usePublicImageAlt(), { wrapper }).result.current;
}

describe("usePublicImageAlt", () => {
  it("describes pieces from their metadata in the page language", () => {
    const piece = { title: "Drop", designerName: "Achille Salvagni", materials: "Bronze", category: "Side Tables" };
    expect(altsFor("en").piece(piece)).toBe("Drop by Achille Salvagni — Bronze Side Tables, Maison Affluency Singapore");
    expect(altsFor("zh-CN").piece(piece)).toBe("Drop，Achille Salvagni 设计 — 青铜边几，Maison Affluency 新加坡");
    expect(altsFor("fr").piece(piece)).toBe("Drop par Achille Salvagni — Bronze Tables d’appoint, Maison Affluency Singapour");
  });
  it("keeps recorded metadata that has no reviewed translation and omits what is missing", () => {
    expect(altsFor("id").piece({ title: "Nautilus", designerName: "Atelier Février", materials: "Bronze and onyx", category: null }))
      .toBe("Nautilus oleh Atelier Février — Bronze and onyx, Maison Affluency Singapura");
    expect(altsFor("fr").piece({ title: "Nautilus" })).toBe("Nautilus, Maison Affluency Singapour");
  });
  it("localizes alternate views and designer portraits", () => {
    expect(altsFor("fr").view("Nautilus", 1)).toBe("Nautilus — vue 2");
    expect(altsFor("id").designer("Atelier Février")).toBe("Atelier Février — Desainer Furnitur & Lampu Koleksi di Maison Affluency");
  });
});
