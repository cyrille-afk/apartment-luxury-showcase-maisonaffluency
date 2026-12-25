import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import CatalogueInitialContent from "./CatalogueInitialContent";
import { PublicLanguageContext } from "@/contexts/PublicLanguageValue";
import { translatePublicText } from "@/lib/publicLanguage";
import { productImagery } from "@/lib/publicCatalogueImagery";
const imagery = productImagery({ title: "Nautilus", image_url: "https://res.cloudinary.com/demo/image/upload/nautilus.jpg" }, "Alexander Lamont");
describe("server-readable catalogue gallery", () => {
  it.each(["en", "zh-CN", "id", "fr"] as const)("renders %s images and metadata without running effects", language => {
    const html = renderToStaticMarkup(<PublicLanguageContext.Provider value={{ language, homePath: "/", setLanguage: () => undefined, t: s => translatePublicText(language, s) }}><CatalogueInitialContent imagery={imagery}><div>Interactive layout</div></CatalogueInitialContent></PublicLanguageContext.Provider>);
    expect(html).toContain('data-testid="initial-catalogue-gallery"');
    expect(html).toContain('type="application/ld+json"');
    expect(html).toContain('"@type":"ImageObject"');
    expect(html).toContain('loading="eager"');
    expect(html).toContain('fetchPriority="high"');
    expect(html).toContain('width="1200"');
    expect(html).toContain('srcSet=');
    expect(html).not.toContain('Interactive layout');
    expect(html).toContain(language === "zh-CN" ? "新加坡" : language === "id" ? "Singapura" : language === "fr" ? "Singapour" : "Singapore");
  });
  it("does not emit imagery or metadata without public loader data", () => {
    const html = renderToStaticMarkup(<CatalogueInitialContent imagery={null}><div>Existing restricted-page handling</div></CatalogueInitialContent>);
    expect(html).not.toContain('ImageObject');
    expect(html).not.toContain('initial-catalogue-gallery');
  });
  it("escapes catalogue text in JSON-LD so it cannot terminate the script", () => {
    const dangerous = productImagery({ title: "</script><script>alert(1)</script>", image_url: imagery.images[0]!.src }, "Maker");
    const html = renderToStaticMarkup(<CatalogueInitialContent imagery={dangerous}><div /></CatalogueInitialContent>);
    expect(html).not.toContain('</script><script>alert(1)');
    expect(html).toContain('\\u003c/script>');
  });
});
