import { describe, expect, it } from "vitest";
import {
  DISPATCH_FIELDS,
  DISPATCH_MAX_BYTES,
  dispatchBytes,
  dispatchImagePlan,
  dispatchLimit,
  dispatchLinks,
  dispatchProductUrl,
  dispatchSwatches,
  emailHeroImage,
  emailPortraitImage,
  emptyDispatch,
  normalizeDispatch,
  renderTradeDispatch,
} from "@/lib/tradeDispatchEmail";

const base = () => ({
  ...emptyDispatch(),
  subject: "Cosmedin by Achille Salvagni",
  productTitle: "Cosmedin",
  designerName: "Achille Salvagni Atelier",
  heroImage: "https://res.cloudinary.com/x/image/upload/v1/hero.png",
  curatorialNote: "A side table in cast bronze.",
  productUrl: dispatchProductUrl("achille-salvagni-atelier", "cosmedin"),
});
const links = dispatchLinks("a".repeat(64));

describe("Weekly Trade Dispatch email", () => {
  it("stays under 65 KB even with every field at its maximum length", () => {
    const full = base();
    for (const field of DISPATCH_FIELDS) {
      if (!full[field]) full[field] = "w".repeat(dispatchLimit(field));
      else full[field] = full[field].padEnd(dispatchLimit(field), "w");
    }
    expect(dispatchBytes(renderTradeDispatch(full, links))).toBeLessThan(DISPATCH_MAX_BYTES);
  });

  it("carries the recipient's own unsubscribe and preferences links and the trade product link", () => {
    const html = renderTradeDispatch(normalizeDispatch(base()).content, links);
    expect(html).toContain(`dispatch-preferences?token=${"a".repeat(64)}&amp;action=unsubscribe`);
    expect(html).toContain("Manage Trade Preferences");
    expect(html).toContain("https://www.maisonaffluency.com/trade/products/achille-salvagni-atelier/cosmedin?");
    expect(html).toContain("VIEW TEARSHEET &amp; TRADE PRICING");
  });

  it("shows up to three further photographs in one strip and never repeats the hero", () => {
    const shot = (name: string) => `https://res.cloudinary.com/x/image/upload/v1/${name}.png`;
    const content = { ...base(), detailImage: shot("onyx"), detailImage2: base().heroImage, detailImage3: shot("room") };
    expect(dispatchImagePlan(content)).toEqual({ hero: content.heroImage, gallery: [shot("onyx"), shot("room")] });
    const html = renderTradeDispatch(normalizeDispatch({ ...content, detailImage2: shot("detail") }).content, links);
    expect(html.match(/c_pad,w_340,h_340,b_auto/g)).toHaveLength(3);
    expect(html).toContain('<td width="10" style="width:10px;');
    expect(renderTradeDispatch(normalizeDispatch(base()).content, links)).not.toContain('class="gallery"');
  });

  it("shows edition, lead time and dimensions in one bar and finishes as 56px named swatches", () => {
    const content = {
      ...base(),
      edition: "Edition 8 + 1 AP",
      leadTime: "16 weeks",
      dimensions: "W 80 x D 42 x H 80 cm",
      materials: "Natural stone",
      swatchName1: "White Onyx Honed",
      swatchImage1: "https://res.cloudinary.com/x/image/upload/v1/onyx.jpg",
      swatchName2: "Grand Antique Honed",
      swatchImage2: "https://res.cloudinary.com/x/image/upload/v1/antique.jpg",
      swatchName3: "Name without a photograph",
    };
    const html = renderTradeDispatch(normalizeDispatch(content).content, links);
    const bar = html.slice(html.indexOf('class="meta"'), html.indexOf("</table>", html.indexOf('class="meta"')));
    expect(bar.indexOf(">Edition<")).toBeLessThan(bar.indexOf(">Lead time<"));
    expect(bar.indexOf(">Lead time<")).toBeLessThan(bar.indexOf(">Dimensions<"));
    expect(bar).toContain("Edition 8 + 1 AP");
    expect(html.match(/width="56" height="56"/g)).toHaveLength(2);
    expect(html).toContain("c_fill,w_112,h_112,q_auto,f_jpg/v1/onyx.jpg");
    expect(html).toContain("Grand Antique Honed</div>");
    expect(html).not.toContain("Name without a photograph");
    expect(html).not.toContain("Natural stone");
    expect(dispatchSwatches(normalizeDispatch(content).content)).toHaveLength(2);
  });

  it("falls back to the written materials when a piece has no finish samples, and omits empty specifications", () => {
    const html = renderTradeDispatch(normalizeDispatch({ ...base(), materials: "Cast bronze", leadTime: "12 weeks" }).content, links);
    expect(html).toContain("Cast bronze");
    expect(html).not.toContain(">Edition<");
    expect(html).not.toContain(">Dimensions<");
    expect(renderTradeDispatch(normalizeDispatch(base()).content, links)).not.toContain('class="meta"');
  });

  it("refuses an insecure finish sample address", () => {
    expect(normalizeDispatch({ ...base(), swatchName1: "Onyx", swatchImage1: "http://insecure/x.jpg" }).errors.join()).toContain("swatchImage1");
  });

  it("uses a shorter uncropped hero and preserves the original portrait ratio", () => {
    const hero = "https://res.cloudinary.com/x/image/upload/v1/hero.png";
    const portrait = "https://res.cloudinary.com/x/image/upload/w_800,q_auto,c_fill,g_face,f_auto/designer";
    expect(emailHeroImage(hero)).toBe("https://res.cloudinary.com/x/image/upload/c_pad,w_1200,h_720,b_rgb:D6CDC8,q_auto,f_jpg/v1/hero.png");
    expect(emailPortraitImage(portrait, 360)).toBe("https://res.cloudinary.com/x/image/upload/c_pad,w_360,h_488,b_auto,q_auto,f_jpg/designer");
    const html = renderTradeDispatch(normalizeDispatch({ ...base(), heroImage: hero, designerPortrait: portrait }).content, links);
    expect(html).toContain('class="hero-image"');
    expect(html).toContain('width="600" height="360"');
    expect(html).toContain(".hero-image{height:220px!important;}");
    expect(html).not.toContain("height:120px;object-fit:cover");
  });

  it("gives iPhone mail an uncropped portrait canvas with matching intrinsic dimensions", () => {
    const portrait = "https://res.cloudinary.com/x/image/upload/w_800,c_fill,g_face/designer";
    const html = renderTradeDispatch(normalizeDispatch({ ...base(), designerPortrait: portrait }).content, links);
    expect(emailPortraitImage(portrait, 360)).toContain("c_pad,w_360,h_488");
    expect(emailPortraitImage(portrait, 360)).not.toContain("c_fill");
    expect(emailPortraitImage(portrait, 360)).not.toContain("g_face");
    expect(html).toContain('class="designer-portrait"');
    expect(html).toContain('width="144" height="195"');
    expect(html).toContain(".designer-portrait{width:144px!important;height:auto!important;}");
  });

  it("wraps a long product title instead of clipping it", () => {
    const title = "An Exceptionally Long Collectible Console Title That Must Wrap";
    const html = renderTradeDispatch(normalizeDispatch({ ...base(), productTitle: title }).content, links);
    expect(html).toContain("overflow-wrap:break-word");
    expect(html).toContain(title);
  });

  it("escapes typed copy so it cannot inject markup", () => {
    const html = renderTradeDispatch(normalizeDispatch({ ...base(), curatorialNote: '<script>x</script> "quoted"' }).content, links);
    expect(html).not.toContain("<script>x");
    expect(html).toContain("&lt;script&gt;");
  });

  it("refuses links off the site, insecure images and missing required copy", () => {
    expect(normalizeDispatch({ ...base(), productUrl: "https://evil.example/x" }).errors.join()).toContain("productUrl");
    expect(normalizeDispatch({ ...base(), heroImage: "http://insecure/x.jpg" }).errors.join()).toContain("heroImage");
    expect(normalizeDispatch({ ...base(), curatorialNote: " " }).errors).toContain("Curatorial note is required");
    expect(normalizeDispatch(base()).errors).toEqual([]);
  });
});
