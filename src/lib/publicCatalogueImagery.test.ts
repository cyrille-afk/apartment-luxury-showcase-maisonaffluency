import { describe, expect, it } from "vitest";
import { catalogueImageAlt, catalogueImageObjects, isCataloguePhoto, productImagery } from "./publicCatalogueImagery";
import { translatePublicText } from "./publicLanguage";
const pick = { title: "Nautilus", materials: "Bronze", category: "Lighting", gallery_images: ["https://example.com/second.jpg", "https://example.com/first.jpg", "https://example.com/logo.png"], image_url: "https://example.com/not-in-gallery.jpg" };
describe("public initial catalogue images", () => {
  it("preserves the recorded gallery, including its final logo", () => {
    expect(productImagery(pick, "Alexander Lamont").images.map(i => i.src)).toEqual(pick.gallery_images);
  });
  it("falls back to unique lead and hover images when a gallery is absent", () => {
    expect(productImagery({ title: "Piece", image_url: pick.image_url, hover_image_url: pick.image_url }, "Maker").images).toHaveLength(1);
  });
  it.each(["en", "zh-CN", "id", "fr"] as const)("keeps %s alt text and ImageObject captions identical", language => {
    const imagery = productImagery(pick, "Alexander Lamont");
    const translate = (s: string) => translatePublicText(language, s);
    const objects = catalogueImageObjects(imagery, language, translate);
    expect(objects.map(i => i.caption)).toEqual(imagery.images.map(i => catalogueImageAlt(i, language, translate)));
    expect(objects[1]?.caption).toContain(language === "zh-CN" ? "视图 2" : language === "id" ? "tampilan 2" : language === "fr" ? "vue 2" : "view 2");
    expect(objects[0]?.creator.name).toBe("Alexander Lamont");
    expect(objects[0]?.copyrightHolder.name).toBe("Maison Affluency");
  });
  it("keeps recorded material metadata when a translation is missing", () => {
    const image = productImagery(pick, "Maker").images[0]!;
    expect(catalogueImageAlt(image, "id", () => "")).toContain("Bronze Lighting");
  });
  it("rejects video, document and insecure URLs as photos", () => {
    for (const src of ["javascript:alert(1)", "http://example.com/a.jpg", "https://example.com/a.pdf", "https://example.com/a.mp4", "https://youtu.be/clip"]) expect(isCataloguePhoto(src)).toBe(false);
  });
});
