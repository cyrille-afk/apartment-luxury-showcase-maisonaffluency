import { describe, expect, it } from "vitest";
import { designerImageAlt, pieceGalleryImageAlt, pieceImageAlt } from "./imageAlt";
import { optimizedCloudinaryUrl, optimizedImageSources } from "./optimizedImage";
import { translatePublicText } from "./publicLanguage";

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
  it("localizes Chinese descriptions and uses reviewed metadata translations", () => {
    const translate = (text: string) => translatePublicText("zh-CN", text);
    const alt = pieceImageAlt({ title: "Drop", designerName: "Achille Salvagni", materials: "Bronze", category: "Side Tables" }, "zh-CN", translate);
    expect(alt).toBe("Drop，Achille Salvagni 设计 — 青铜边几，Maison Affluency 新加坡");
    expect(pieceGalleryImageAlt(alt, 1, "zh-CN")).toBe(`${alt} — 视图 2`);
    expect(designerImageAlt("Achille Salvagni", "zh-CN")).toBe("Achille Salvagni — Maison Affluency 收藏级家具与灯具设计师");
  });
  it("localizes French descriptions without changing piece or designer names", () => {
    const translate = (text: string) => translatePublicText("fr", text);
    const alt = pieceImageAlt({ title: "Cenote", designerName: "Studio X", materials: "Leather", category: "Vases & Vessels" }, "fr", translate);
    expect(alt).toBe("Cenote par Studio X — Cuir Vases & récipients, Maison Affluency Singapour");
    expect(pieceGalleryImageAlt(alt, 2, "fr")).toBe(`${alt} — vue 3`);
    expect(designerImageAlt("Studio X", "fr")).toBe("Studio X — Designer de mobilier et de luminaires de collection chez Maison Affluency");
  });
  it("localizes Indonesian descriptions and preserves untranslated metadata as the fallback", () => {
    const translate = (text: string) => translatePublicText("id", text);
    expect(pieceImageAlt({ title: "Nautilus", designerName: "Atelier Février", materials: "Hand-Knotted", category: "Hand-Knotted Rugs" }, "id", translate))
      .toBe("Nautilus oleh Atelier Février — Hand-Knotted Karpet Rajut Tangan, Maison Affluency Singapura");
    expect(pieceImageAlt({ title: "Nautilus", designerName: "Atelier Février", materials: "Honed Roman Travertine", category: "Side Tables" }, "id", translate))
      .toBe("Nautilus oleh Atelier Février — Honed Roman Travertine Meja Samping, Maison Affluency Singapura");
    expect(pieceGalleryImageAlt("Nautilus", 1, "id")).toBe("Nautilus — tampilan 2");
    expect(designerImageAlt("Atelier Février", "id")).toBe("Atelier Février — Desainer Furnitur & Lampu Koleksi di Maison Affluency");
  });
  it("keeps recorded metadata when a translator returns nothing useful", () => {
    expect(pieceImageAlt({ title: "Drop", materials: "Bronze", category: "Side Tables" }, "fr", () => " "))
      .toBe("Drop — Bronze Side Tables, Maison Affluency Singapour");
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
