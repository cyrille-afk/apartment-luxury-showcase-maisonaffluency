import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import FavoritesHoverPreview from "./FavoritesHoverPreview";
import { PublicLanguageContext } from "@/contexts/PublicLanguageValue";
import { translatePublicText, type PublicLanguage } from "@/lib/publicLanguage";

const mocks = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock("@/lib/router-compat", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        in: async () => table === "designer_curator_picks_public"
          ? { data: [{ id: "drop", title: "Drop", subtitle: null, image_url: "drop.jpg", designer_id: "achille", materials: "Bronze", materials_description: null, category: "Tables", subcategory: "Side Tables" }] }
          : { data: [{ id: "achille", name: "Achille Salvagni" }] },
      }),
    }),
  },
}));

function renderPreview(language: PublicLanguage) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <PublicLanguageContext.Provider value={{ language, homePath: "/", setLanguage: () => undefined, t: (text) => translatePublicText(language, text) }}>
      {children}
    </PublicLanguageContext.Provider>
  );
  return render(<FavoritesHoverPreview favCount={1}><button>Favourites</button></FavoritesHoverPreview>, { wrapper });
}

describe("FavoritesHoverPreview image descriptions", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("public_favorites", JSON.stringify(["drop"]));
  });

  it.each([
    ["en", "Drop by Achille Salvagni — Bronze Side Tables, Maison Affluency Singapore"],
    ["zh-CN", "Drop，Achille Salvagni 设计 — 青铜边几，Maison Affluency 新加坡"],
    ["fr", "Drop par Achille Salvagni — Bronze Tables d’appoint, Maison Affluency Singapour"],
    ["id", "Drop oleh Achille Salvagni — Perunggu Meja Samping, Maison Affluency Singapura"],
  ] as const)("uses the %s page language and recorded metadata", async (language, expected) => {
    renderPreview(language);
    await userEvent.hover(screen.getByRole("button", { name: "Favourites" }));
    expect(await screen.findByRole("img", { name: expected })).toBeInTheDocument();
  });
});
