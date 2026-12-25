import { describe, expect, it } from "vitest";
import { designerImageAlt, pieceGalleryImageAlt, pieceImageAlt } from "./imageAlt";
import { optimizedCloudinaryUrl, optimizedImageSources } from "./optimizedImage";

const C = "https://res.cloudinary.com/dif1oamtj/image/upload";

describe("curatorial image descriptions", () => {
  it("describes a piece with its designer, materials and place", () => {
    expect(pieceImageAlt({ title: "Sculptural Travertine Coffee Table", designerName: "Hall Haus", materials: "Honed Roman Travertine", category: "Coffee Tables" }))
      .toBe("Sculptural Travertine Coffee Table by Hall Haus — Honed Roman Travertine, Maison Affluency Singapore");
  });
  it("adds the category when the title does not already say it", () => {
    expect(pieceImageAlt({ title: "Drop", designerName: "Achille Salvagni", materials: "Bronze and onyx", category: "Side Tables" }))
      .toBe("Drop by Achille Salvagni — Bronze and onyx Side Tables, Maison Affluency Singapore");
  });
  it("never invents missing materials and never repeats the designer", () => {
    expect(pieceImageAlt({ title: "Cenote", designerName: "Studio X", materials: null, category: "Vases & Vessels" }))
      .toBe("Cenote by Studio X — Vases & Vessels, Maison Affluency Singapore");
    expect(pieceImageAlt({ title: "The Other Rug for CC-Tapis", designerName: "cc-tapis" }))
      .toBe("The Other Rug for CC-Tapis, Maison Affluency Singapore");
    expect(pieceGalleryImageAlt("A", 0)).toBe("A");
    expect(pieceGalleryImageAlt("A", 2)).toBe("A — view 3");
  });
  it("describes designer portraits and banners", () => {
    expect(designerImageAlt("Felix Agostini")).toBe("Felix Agostini — Collectible Furniture & Lighting Designer at Maison Affluency");
  });
});

describe("Cloudinary delivery", () => {
  it("adds automatic format and good quality when absent", () => {
    expect(optimizedCloudinaryUrl(`${C}/v123/folder/piece.jpg`)).toBe(`${C}/f_auto,q_auto:good/v123/folder/piece.jpg`);
  });
  it("keeps format and quality an address already chose", () => {
    expect(optimizedCloudinaryUrl(`${C}/c_pad,w_1200,h_1200,f_auto,q_auto/v123/piece.jpg`, 800))
      .toBe(`${C}/c_pad,w_1200,h_1200,f_auto,q_auto/c_limit,w_800/v123/piece.jpg`);
  });
  it("offers 480, 800, 1200 and 1600 wide candidates", () => {
    const sources = optimizedImageSources(`${C}/v123/piece.jpg`, { sizes: "50vw" });
    expect(sources.srcSet?.split(", ").map((entry) => entry.split(" ")[1])).toEqual(["480w", "800w", "1200w", "1600w"]);
    expect(sources.src).toBe(`${C}/c_limit,w_1200,f_auto,q_auto:good/v123/piece.jpg`);
    expect(sources.sizes).toBe("50vw");
  });
  it("leaves other hosts untouched", () => {
    expect(optimizedImageSources("https://example.com/a.jpg")).toEqual({ src: "https://example.com/a.jpg" });
  });
});
