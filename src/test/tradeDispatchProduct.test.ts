import { describe, expect, it } from "vitest";
import { dispatchProductFields, type DispatchPickSource, type DispatchSwatchSource } from "@/lib/tradeDispatchProduct";

const g = (name: string) => `https://res.cloudinary.com/x/image/upload/v1/${name}.jpg`;
const gallery = [g("onyx-1"), g("onyx-2"), g("onyx-3"), g("muschel"), g("travertine"), g("antique-1"), g("antique-2"), g("antique-3"), g("kerstens_logo_word")];

const pick = (over: Partial<DispatchPickSource> = {}): DispatchPickSource => ({
  title: "Mono CLS Console",
  image_url: g("travertine"),
  gallery_images: gallery,
  dimensions: null,
  materials: null,
  lead_time: "16 weeks",
  edition: null,
  edition_number: "8 + 1 AP",
  edition_signing: null,
  description: "The Mono CLS console by Antwerp-based designer Andy Kerstens is a masterwork.",
  size_variants: [
    { label: "W 80 x D 42 x H 80 cm", base: "White Onyx" },
    { label: "W 120 x D 42 x H 80 cm", base: "White Onyx" },
    { label: "W 80 x D 42 x H 80 cm", base: "Brown Travertine" },
  ],
  ...over,
});

const swatch = (name: string, image_indices: number[] | null): DispatchSwatchSource => ({
  name, image_url: g(`swatch-${name.replace(/\W+/g, "-")}`), category: "Stone", image_indices,
});
const swatches = [
  swatch("White Onyx Honed", [1, 2, 3]),
  swatch("Brown Travertine Honed", [5]),
  swatch("Muschel Type S Sandblasted", [4]),
  swatch("Grand Antique Honed", [6, 7, 8]),
];
const notes = { form: "Flowing curves contrast with straight, angular legs", texture: "Carved natural stone retains its inherent texture and layers." };

describe("Trade Dispatch product details", () => {
  it("names the pictured finish in the hero caption", () => {
    expect(dispatchProductFields(pick(), notes, swatches, "Kerstens").heroCaption).toBe("Mono CLS Console in Brown Travertine Honed · Kerstens");
  });

  it("leaves the finish out when the hero photograph has no mapped finish", () => {
    expect(dispatchProductFields(pick({ image_url: g("unlisted") }), notes, swatches, "Kerstens").heroCaption).toBe("Mono CLS Console · Kerstens");
    expect(dispatchProductFields(pick(), notes, [], "Kerstens").heroCaption).toBe("Mono CLS Console · Kerstens");
  });

  it("writes the note from the piece's Form and Texture, falling back to its description only without notes", () => {
    const fields = dispatchProductFields(pick(), notes, swatches, "Kerstens");
    expect(fields.curatorialNote).toBe("Flowing curves contrast with straight, angular legs. Carved natural stone retains its inherent texture and layers.");
    expect(dispatchProductFields(pick(), { form: "", texture: null }, swatches, "Kerstens").curatorialNote).toContain("masterwork");
    expect(dispatchProductFields(pick(), null, swatches, "Kerstens").curatorialNote).toContain("masterwork");
  });

  it("picks three further views, one per other finish, without the hero or the brand mark", () => {
    const fields = dispatchProductFields(pick(), notes, swatches, "Kerstens");
    expect([fields.detailImage, fields.detailImage2, fields.detailImage3]).toEqual([g("onyx-1"), g("muschel"), g("antique-1")]);
    const two = dispatchProductFields(pick({ gallery_images: [g("travertine"), g("onyx-1"), g("kerstens_logo_word"), g("onyx-1")] }), notes, [], "Kerstens");
    expect([two.detailImage, two.detailImage2, two.detailImage3]).toEqual([g("onyx-1"), "", ""]);
  });

  it("composes the edition and uses recorded sizes when no dimensions are written", () => {
    const fields = dispatchProductFields(pick(), notes, swatches, "Kerstens");
    expect(fields.edition).toBe("Edition 8 + 1 AP");
    expect(fields.leadTime).toBe("16 weeks");
    expect(fields.dimensions).toBe("W 80 x D 42 x H 80 cm / W 120 x D 42 x H 80 cm");
    expect(dispatchProductFields(pick({ dimensions: "W 200 cm", size_variants: null }), notes, swatches, "Kerstens").dimensions).toBe("W 200 cm");
    expect(dispatchProductFields(pick({ size_variants: null }), notes, swatches, "Kerstens").dimensions).toBe("");
  });

  it("carries at most five finish samples, each with its photograph", () => {
    const many = [...swatches, swatch("Fifth", null), swatch("Sixth", null), { ...swatch("No photo", null), image_url: null }];
    const fields = dispatchProductFields(pick(), notes, many, "Kerstens");
    expect(fields.swatchName1).toBe("White Onyx Honed");
    expect(fields.swatchImage1).toBe(g("swatch-White-Onyx-Honed"));
    expect(fields.swatchName5).toBe("Fifth");
    expect(Object.values(fields)).not.toContain("Sixth");
    expect(dispatchProductFields(pick(), notes, [], "Kerstens").swatchName1).toBe("");
  });
});
