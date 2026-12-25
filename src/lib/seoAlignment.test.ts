import { describe, it, expect } from "vitest";
import { absoluteUrl } from "@/config/site";
import { buildPageHead, STATIC_PAGE_HEADS } from "./pageHead";
import { designerSeoDescription, designerSeoTitle } from "./designerSeo";
import { pageRobots, unavailablePageHead } from "./seoState";
import { localBusinessSeo } from "./localBusinessSeo";
import { publicPageLinks } from "./publicLocalizedRoutes";

describe("approved SEO alignment", () => {
  it("keeps the entire requested homepage title", () => {
    expect(buildPageHead(STATIC_PAGE_HEADS.home).meta[0]).toEqual({title: "Maison Affluency | Luxury Furniture & Collectible Design Singapore"});
  });
  it("gives legal pages their own matching initial and social metadata", () => {
    for (const input of [STATIC_PAGE_HEADS.privacy, STATIC_PAGE_HEADS.terms]) {
      const head = buildPageHead(input);
      expect(head.meta).toContainEqual({ title: input.title });
      expect(head.meta).toContainEqual({ name: "description", content: input.description });
      expect(head.meta).toContainEqual({ property: "og:description", content: input.description });
      expect(head.meta).toContainEqual({ property: "og:url", content: absoluteUrl(input.path) });
      expect(head.links.filter(link => link.rel === "canonical")).toEqual([{ rel: "canonical", href: absoluteUrl(input.path) }]);
    }
  });
  it("keeps the entire requested Trade Program title and description", () => {
    const head = buildPageHead(STATIC_PAGE_HEADS.tradeProgram);
    expect(head.meta[0]).toEqual({ title: "Affluency Trade Program | Luxury Interior Design & Procurement Singapore" });
    expect(head.meta[1]).toEqual({name: "description", content: "Join the Maison Affluency Trade Program for exclusive access to 300+ collectible furniture designers, 3D/AR spatial tools, and dedicated project procurement."});
  });
  it("preserves maker casing in the exact designer title", () => {
    expect(designerSeoTitle("oOumm")).toBe("oOumm — Collectible Furniture & Lighting | Maison Affluency");
  });
  it("uses the saved short biography without marketing padding", () => {
    expect(designerSeoDescription({name: "Hall Haus", biography: 'Designer for <a href="/designers/theoreme-editions">Théorème Editions</a>.'})).toBe("Designer for Théorème Editions.");
  });
  it("truncates a real biography at a word boundary within 155 characters", () => {
    const sentence = "Sculptural furniture and lighting designed by an independent atelier. ";
    const result = designerSeoDescription({name: "Atelier", biography: sentence.repeat(8)});
    expect(result.length).toBeLessThanOrEqual(155);
    expect(result.endsWith("…")).toBe(true);
    expect((sentence.repeat(8)).startsWith(result.slice(0,-1))).toBe(true);
    expect(result).not.toContain("Maison Affluency");
  });
  it("normalises canonical paths without queries, hashes or trailing slashes", () => {
    expect(absoluteUrl("/designers/ooumm/?utm_source=test#bio")).toBe("https://maisonaffluency.com/designers/ooumm");
    expect(absoluteUrl("/?campaign=x")).toBe("https://maisonaffluency.com/");
    expect(absoluteUrl("https://www.maisonaffluency.com/gallery/")).toBe("https://maisonaffluency.com/gallery");
  });
  it("provides one canonical with non-www language alternates", () => {
    const links = publicPageLinks("/zh/designers/ooumm");
    expect(links.filter(l=>l.rel==="canonical")).toEqual([{rel:"canonical",href:"https://maisonaffluency.com/zh/designers/ooumm"}]);
    expect(links.every(l=>l.href.startsWith("https://maisonaffluency.com/"))).toBe(true);
  });
  it("never indexes failed or restricted records, including after retry", () => {
    expect(pageRobots({failed:true})).toBe("noindex, follow");
    expect(pageRobots({restricted:true})).toBe("noindex, follow");
    expect(pageRobots({failed:false,restricted:true})).toBe("noindex, follow");
    expect(pageRobots({failed:false,restricted:false})).toBe("index, follow, max-image-preview:large");
    const missing = unavailablePageHead("hall-haus", "/designers/hall-haus");
    expect(missing.meta).toContainEqual({name:"robots", content:"noindex, follow"});
    expect(JSON.stringify(missing)).not.toContain("biography");
  });
  it("publishes the confirmed District 10 business identity", () => {
    expect(localBusinessSeo["@type"]).toEqual(["FurnitureStore","ArtGallery"]);
    expect(localBusinessSeo.address.streetAddress).toBe("1 Grange Garden");
    expect(localBusinessSeo.address.addressRegion).toBe("District 10");
    expect(localBusinessSeo.telephone).toBe("+65 9139 3850");
  });
});
