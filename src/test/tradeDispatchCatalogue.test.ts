import { describe, expect, it } from "vitest";
import { groupDispatchCatalogue, type DispatchCatalogueRow } from "@/lib/tradeDispatchCatalogue";

const row = (id: string, title: string, designerId: string, designer: string, imageUrl = ""): DispatchCatalogueRow => ({
  id,
  title,
  designer_id: designerId,
  image_url: imageUrl,
  designers: { name: designer },
});

describe("Trade Dispatch catalogue browser", () => {
  it("lists designers A–Z and each designer's pieces A–Z with their photos", () => {
    const result = groupDispatchCatalogue([
      row("k2", "Mono CLS Console", "kerstens", "Kerstens", "https://images.test/mono.jpg"),
      row("a1", "Cosmedin", "achille", "Achille Salvagni Atelier", "https://images.test/cosmedin.jpg"),
      row("k1", "A Bench", "kerstens", "Kerstens", "https://images.test/bench.jpg"),
    ]);

    expect(result.map((designer) => designer.name)).toEqual(["Achille Salvagni Atelier", "Kerstens"]);
    expect(result[1]?.pieces.map((piece) => piece.title)).toEqual(["A Bench", "Mono CLS Console"]);
    expect(result[1]?.pieces[1]?.imageUrl).toBe("https://images.test/mono.jpg");
  });

  it("keeps each piece under its own designer and omits unattributed rows", () => {
    const result = groupDispatchCatalogue([
      row("a1", "Cosmedin", "achille", "Achille Salvagni Atelier"),
      row("k1", "Mono CLS Console", "kerstens", "Kerstens"),
      { id: "unknown", title: "Unattributed", designer_id: null, image_url: null, designers: null },
    ]);

    expect(result).toHaveLength(2);
    expect(result[0]?.pieces).toHaveLength(1);
    expect(result[0]?.pieces[0]?.designer).toBe("Achille Salvagni Atelier");
    expect(result.some((designer) => designer.pieces.some((piece) => piece.id === "unknown"))).toBe(false);
  });
});
