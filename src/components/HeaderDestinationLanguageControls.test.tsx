import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import HeaderDestinationLanguageControls from "./HeaderDestinationLanguageControls";
import { setDestination } from "@/lib/shippingDestination";
import type { PublicLanguage } from "@/lib/publicLanguage";

const mocks = vi.hoisted(() => ({
  language: "en" as PublicLanguage,
  setLanguage: vi.fn(),
}));

vi.mock("@/contexts/PublicLanguageContext", () => ({
  usePublicLanguage: () => ({ language: mocks.language, setLanguage: mocks.setLanguage }),
}));

vi.mock("@/contexts/CheckoutFormContext", () => ({
  useCheckoutForm: () => ({ setProjectCountry: vi.fn() }),
}));

vi.mock("@/lib/router-compat", () => ({
  useLocation: () => ({ pathname: "/" }),
  useNavigate: () => vi.fn(),
}));

const languageNames: Record<PublicLanguage, string> = {
  en: "English",
  "zh-CN": "Simplified Chinese",
  fr: "French",
  id: "Indonesian",
};

describe("HeaderDestinationLanguageControls", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.clearAllMocks();
    mocks.language = "en";
  });

  it.each(Object.keys(languageNames) as PublicLanguage[])(
    "keeps Singapore and SGD visible when the language is %s",
    async (language) => {
      mocks.language = language;
      setDestination("SG");
      render(<HeaderDestinationLanguageControls />);

      const destination = screen.getByRole("button", {
        name: "Change shipping destination. Currently shipping to Singapore",
      });
      await waitFor(() => expect(destination).toHaveTextContent("SG"));
      expect(screen.getByRole("button", {
        name: `Choose language. Current language ${languageNames[language]}`,
      })).toBeInTheDocument();

      fireEvent.pointerEnter(destination);
      expect(await screen.findByText("Currency")).toBeInTheDocument();
      expect(screen.getByText("SGD")).toBeInTheDocument();
    },
  );
});
