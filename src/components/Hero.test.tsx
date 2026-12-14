import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Hero from "./Hero";

vi.mock("@/lib/router-compat", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/contexts/PublicLanguageContext", () => ({ usePublicLanguage: () => ({ language: "en", t: (text: string) => text }) }));
vi.mock("@/lib/iosChrome", () => ({ setDarkIosChrome: vi.fn(), clearDarkIosChrome: vi.fn() }));
vi.mock("@/lib/cloudinary", () => ({ cloudinaryUrl: (id: string) => `/${id}.jpg` }));
vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("hero slideshow visitor controls", () => {
  it("advances automatically but manual pagination stops further advances", () => {
    render(<Hero />);
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.getByRole("button", { name: "Go to slide 2" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Next slide" }));
    act(() => vi.advanceTimersByTime(24000));
    expect(screen.getByRole("button", { name: "Go to slide 3" })).toHaveAttribute("aria-pressed", "true");
  });
  it("does not autostart for reduced motion and allows manual navigation", () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    render(<Hero />);
    act(() => vi.advanceTimersByTime(24000));
    expect(screen.getByRole("button", { name: "Go to slide 1" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Previous slide" }));
    expect(screen.getByRole("button", { name: "Go to slide 4" })).toHaveAttribute("aria-pressed", "true");
  });
});
