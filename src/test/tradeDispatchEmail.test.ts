import { describe, expect, it } from "vitest";
import {
  DISPATCH_FIELDS,
  DISPATCH_MAX_BYTES,
  dispatchBytes,
  dispatchImagePlan,
  dispatchLimit,
  dispatchLinks,
  dispatchProductUrl,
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

  it("keeps one supporting photo and never promotes the second image slot", () => {
    const content = {
      ...base(),
      detailImage: "https://res.cloudinary.com/x/image/upload/v1/detail.png",
      detailImage2: "https://res.cloudinary.com/x/image/upload/v1/repeated-hero.png",
    };
    expect(dispatchImagePlan(content)).toEqual({ hero: content.heroImage, detail: content.detailImage });
    expect(dispatchImagePlan({ ...content, detailImage: content.heroImage })).toEqual({ hero: content.heroImage, detail: "" });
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
