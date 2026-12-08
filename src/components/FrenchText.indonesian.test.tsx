import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EnglishOnly, PublicLanguageContext } from "@/contexts/PublicLanguageValue";
import { translatePublicText } from "@/lib/publicLanguage";
import { FrenchText, useFrenchTemplate } from "./FrenchText";

function TemplateProbe() {
  const template = useFrenchTemplate();
  return <>{template("All __MA_VALUE_0__", ["Desainer"])}</>;
}

function renderIndonesian(child: React.ReactNode) {
  return render(
    <PublicLanguageContext.Provider value={{ language: "id", homePath: "/", setLanguage: () => {}, t: (source) => translatePublicText("id", source) }}>
      {child}
    </PublicLanguageContext.Provider>,
  );
}

describe("Indonesian shared navigation copy", () => {
  it("uses uploaded translations through the existing static-copy component", () => {
    renderIndonesian(<FrenchText text=" Application" />);
    expect(screen.getByText("Pengajuan")).toBeInTheDocument();
  });

  it("translates uploaded dynamic templates without changing supplied values", () => {
    renderIndonesian(<TemplateProbe />);
    expect(screen.getByText("Semua Desainer")).toBeInTheDocument();
  });

  it("keeps Admin-only shared sections in English", () => {
    renderIndonesian(<EnglishOnly><FrenchText text="Admin Dashboard" /></EnglishOnly>);
    expect(screen.getByText("Admin Dashboard")).toBeInTheDocument();
    expect(screen.queryByText("Dasbor Admin")).not.toBeInTheDocument();
  });
});
