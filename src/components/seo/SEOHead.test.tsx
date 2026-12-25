import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import SEOHead from "./SEOHead";
vi.mock("@/lib/environmentIndexingGuard", () => ({ isProductionHost: () => true }));
afterEach(() => { cleanup(); document.head.innerHTML = ""; });

describe("page metadata recovery", () => {
  it("marks every existing robots tag noindex after a failed read, and clears it on confirmed public success", () => {
    document.head.innerHTML = '<meta name="robots" content="index, follow"><meta name="robots" content="index, follow">';
    const view = render(<SEOHead failed />);
    expect([...document.head.querySelectorAll<HTMLMetaElement>('meta[name="robots"]')].map(x=>x.content)).toEqual(["noindex, follow","noindex, follow"]);
    view.rerender(<SEOHead failed={false} />);
    expect([...document.head.querySelectorAll<HTMLMetaElement>('meta[name="robots"]')].map(x=>x.content)).toEqual(["index, follow, max-image-preview:large","index, follow, max-image-preview:large"]);
  });
  it("keeps a restricted profile noindex after a successful retry", () => {
    document.head.innerHTML = '<meta name="robots" content="index, follow">';
    const view = render(<SEOHead failed restricted />);
    view.rerender(<SEOHead restricted />);
    expect(document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content).toBe("noindex, follow");
  });
  it("updates route-owned titles and descriptions without creating duplicates", () => {
    document.head.innerHTML = '<title>Hall Haus — Maison Affluency</title><meta name="description" content="Pending">';
    render(<SEOHead title="Hall Haus — Collectible Furniture & Lighting | Maison Affluency" description="Designer for Théorème Editions." restricted />);
    expect(document.title).toBe("Hall Haus — Collectible Furniture & Lighting | Maison Affluency");
    expect(document.head.querySelectorAll("title")).toHaveLength(1);
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
    expect(document.head.querySelector<HTMLMetaElement>('meta[name="description"]')?.content).toBe("Designer for Théorème Editions.");
  });
});
