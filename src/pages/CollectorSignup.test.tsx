import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import CollectorSignup from "./CollectorSignup";

vi.mock("react-helmet-async", () => ({
  Helmet: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/lib/router-compat", () => ({
  Link: ({ to, children, ...rest }: { to: string; children?: React.ReactNode; [k: string]: unknown }) => (
    <a href={to} {...rest}>{children}</a>
  ),
  useNavigate: () => vi.fn(),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock("@/contexts/PublicLanguageContext", () => ({
  usePublicLanguage: () => ({ t: (s: string) => s, language: "en", setLanguage: vi.fn() }),
}));

vi.mock("@/components/Navigation", () => ({
  default: () => <nav data-testid="site-navigation">Main Menu</nav>,
}));

vi.mock("@/components/Footer", () => ({
  default: () => <footer data-testid="site-footer">Footer</footer>,
}));

describe("CollectorSignup navigation", () => {
  it("renders the site header, back-to-gallery link, and footer so visitors can return to the main menu", () => {
    render(<CollectorSignup />);

    expect(screen.getByTestId("site-navigation")).toBeInTheDocument();
    expect(screen.getByTestId("site-footer")).toBeInTheDocument();
    const backLink = screen.getByRole("link", { name: /back to gallery/i });
    expect(backLink).toHaveAttribute("href", "/");
  });
});