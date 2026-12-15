import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Hero from "./Hero";

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock("@/lib/router-compat", () => ({ useNavigate: () => navigate }));
vi.mock("@/contexts/PublicLanguageContext", () => ({ usePublicLanguage: () => ({ language: "en", t: (text: string) => text }) }));
vi.mock("@/lib/iosChrome", () => ({ setDarkIosChrome: vi.fn(), clearDarkIosChrome: vi.fn() }));
vi.mock("@/lib/cloudinary", () => ({ cloudinaryUrl: (id: string) => `/${id}.jpg` }));
vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));

beforeEach(() => {
  navigate.mockClear();
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("hero slideshow visitor controls", () => {
  const goToSlide = (slide: number) => {
    fireEvent.click(screen.getByRole("button", { name: `Go to slide ${slide}` }));
    act(() => vi.advanceTimersByTime(700));
  };
  const usePhoneViewport = () => {
    vi.stubGlobal("matchMedia", vi.fn((query: string) => ({
      matches: query === "(max-width: 767px)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })));
  };
  const swipe = (startX: number, endX: number, startY = 300, endY = 305) => {
    const carousel = screen.getByRole("region", { name: "Editorial highlights" });
    fireEvent.touchStart(carousel, { touches: [{ identifier: 1, clientX: startX, clientY: startY }] });
    fireEvent.touchEnd(carousel, { changedTouches: [{ identifier: 1, clientX: endX, clientY: endY }] });
  };

  it.each([
    [1, "Discover Our Gallery", "/gallery"],
    [2, "Browse Curated Alternatives", "/search?room=living-room&view=grid"],
    [4, "Masters and Contemporary Talents", "/designers"],
    [5, "Search by Category", "/products-category/seating/armchairs"],
  ])("slide %s opens its requested destination", (slide, label, href) => {
    render(<Hero />);
    goToSlide(Number(slide));
    fireEvent.click(screen.getByRole("button", { name: String(label) }));
    expect(navigate).toHaveBeenCalledWith(href);
  });
  it("keeps Slide 5's Armchairs destination clickable throughout the crossfade to Slide 1", () => {
    render(<Hero />);
    goToSlide(5);
    fireEvent.click(screen.getByRole("button", { name: "Next slide" }));

    expect(screen.getByTestId("hero-copy-1")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByTestId("hero-copy-5")).toHaveAttribute("aria-hidden", "false");
    fireEvent.click(screen.getByRole("button", { name: "Search by Category" }));
    expect(navigate).toHaveBeenCalledWith("/products-category/seating/armchairs");

    act(() => vi.advanceTimersByTime(700));
    expect(screen.getByTestId("hero-copy-1")).toHaveAttribute("aria-hidden", "false");
    expect(screen.getByTestId("hero-copy-5")).toHaveAttribute("aria-hidden", "true");
  });
  it("Shop By Rooms opens room choices without navigating to Gallery", () => {
    const rooms = vi.fn();
    window.addEventListener("open-by-rooms", rooms);
    render(<Hero />);
    goToSlide(3);
    fireEvent.click(screen.getByRole("button", { name: "Shop By Rooms" }));
    expect(rooms).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
    window.removeEventListener("open-by-rooms", rooms);
  });
  it("advances automatically but manual pagination stops further advances", () => {
    render(<Hero />);
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.getByRole("button", { name: "Go to slide 2" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Next slide" }));
    act(() => vi.advanceTimersByTime(24000));
    expect(screen.getByRole("button", { name: "Go to slide 3" })).toHaveAttribute("aria-pressed", "true");
  });
  it("swipes left to the next slide on phones and stops automatic rotation", () => {
    usePhoneViewport();
    render(<Hero />);
    swipe(300, 180);
    expect(screen.getByRole("button", { name: "Go to slide 2" })).toHaveAttribute("aria-pressed", "true");
    act(() => vi.advanceTimersByTime(24000));
    expect(screen.getByRole("button", { name: "Go to slide 2" })).toHaveAttribute("aria-pressed", "true");
  });
  it("swipes right to the previous slide with wraparound", () => {
    usePhoneViewport();
    render(<Hero />);
    swipe(120, 260);
    expect(screen.getByRole("button", { name: "Go to slide 5" })).toHaveAttribute("aria-pressed", "true");
  });
  it("ignores vertical phone gestures", () => {
    usePhoneViewport();
    render(<Hero />);
    swipe(200, 210, 200, 350);
    expect(screen.getByRole("button", { name: "Go to slide 1" })).toHaveAttribute("aria-pressed", "true");
  });
  it("does not autostart for reduced motion and allows manual navigation", () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    render(<Hero />);
    act(() => vi.advanceTimersByTime(24000));
    expect(screen.getByRole("button", { name: "Go to slide 1" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Previous slide" }));
    expect(screen.getByRole("button", { name: "Go to slide 5" })).toHaveAttribute("aria-pressed", "true");
  });
});
