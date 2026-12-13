import { describe, expect, it } from "vitest";
import { isRenamedStaticDuplicate } from "./tradeStaticDuplicates";

const img = "https://res.cloudinary.com/x/image/upload/v1/linneo.png";
const live = [
  { brand_name: "Achille Salvagni Atelier", product_name: "Linneo Blu Console", image_url: img },
  { brand_name: "Achille Salvagni Atelier", product_name: "Garda", image_url: "https://res.cloudinary.com/x/image/upload/v2/garda-new.jpg" },
];

describe("isRenamedStaticDuplicate", () => {
  it("drops a hardcoded card the database renamed (same maker, same photo)", () => {
    expect(isRenamedStaticDuplicate(
      { brand_name: "Achille Salvagni Atelier", product_name: "Linneo Blu Consolle", image_url: `${img}?w=400` },
      live,
    )).toBe(true);
  });

  it("keeps a hardcoded card that still matches a live piece by name", () => {
    expect(isRenamedStaticDuplicate(
      { brand_name: "Achille Salvagni Atelier", product_name: "Garda", image_url: img },
      live,
    )).toBe(false);
  });

  it("drops a house's hardcoded card when the live piece is credited to its designer", () => {
    const sofa = "https://res.cloudinary.com/x/image/upload/v1/elisabeth.jpg";
    expect(isRenamedStaticDuplicate(
      { brand_name: "Marta Sala Éditions", product_name: "Elisabeth", image_url: sofa },
      [{ brand_name: "Lazzarini & Pickering", product_name: "Elisabeth D1 Sofa", image_url: sofa, reedition_by: "Marta Sala Éditions" }],
    )).toBe(true);
  });

  it("keeps a hardcoded card whose photo belongs to another maker or to no live piece", () => {
    expect(isRenamedStaticDuplicate({ brand_name: "Leo Sentou", product_name: "Chair", image_url: img }, live)).toBe(false);
    expect(isRenamedStaticDuplicate({ brand_name: "Achille Salvagni Atelier", product_name: "Thor", image_url: "https://x/thor.png" }, live)).toBe(false);
  });
});
