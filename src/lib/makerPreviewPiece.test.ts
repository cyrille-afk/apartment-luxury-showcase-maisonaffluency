import { describe, expect, it } from "vitest";
import { initialSelection, photoForSelection, pieceFinishAxes, selectedDimensions, swatchForOption, unavailableOptions, variantChoice } from "./makerPreviewPiece";

const amboseli = {
  base_axis_label: "Structure Finish", top_axis_label: "Upholstery", dimensions: "W 79 cm × D 77 cm x H 67 cm",
  variants: [
    { label: "W 79 cm × D 77 cm x H 67 cm", base: "Ebonised Ash Wood + Polished & Protected Materic Cast Bronze - B8", top: "COM fabric" },
    { label: "", base: "Ebonised Ash Wood + Black Patinated & Waxed Materic Cast Bronze - B4", top: "COM fabric" },
  ],
};

describe("maker preview finish choices", () => {
  it("titles the selectors as the Trade piece page does", () => {
    const axes = pieceFinishAxes(amboseli);
    expect(axes.map(axis => axis.title)).toEqual(["Select Your Upholstery", "Select Your Structure Finish"]);
    expect(axes[1]!.options).toHaveLength(2);
  });
  it("pre-selects an axis with one value and leaves a real choice open", () => {
    expect(initialSelection(pieceFinishAxes(amboseli))).toEqual({ top: "COM fabric" });
  });
  it("keeps the piece's dimensions when the chosen finish has no size of its own", () => {
    const selection = { top: "COM fabric", base: amboseli.variants[1]!.base };
    expect(selectedDimensions(amboseli, selection)).toBe("W 79 cm × D 77 cm x H 67 cm");
  });
  it("treats an axis labelled Size as a size list", () => {
    const axes = pieceFinishAxes({ base_axis_label: "Size", top_axis_label: null, variants: [{ label: null, base: "Small", top: null }, { label: null, base: "Large", top: null }] });
    expect(axes).toEqual([{ key: "base", title: "Select Your Size", name: "Size", options: ["Small", "Large"] }]);
  });
  it("greys out combinations that are not recorded", () => {
    const variants = [{ label: null, base: "Oak", top: "Marble" }, { label: null, base: "Walnut", top: "Onyx" }];
    const axes = pieceFinishAxes({ base_axis_label: "Base", top_axis_label: "Top", variants });
    expect(unavailableOptions(axes.find(axis => axis.key === "top")!, variants, { base: "Oak" })).toEqual(["Onyx"]);
  });
  it("lists one stone finish selector with the actual finishes, mapped to their stone family", () => {
    const piece = {
      base_axis_label: null, top_axis_label: null,
      variants: [{ label: "W 80", base: "White Onyx", top: null }, { label: "W 80", base: "Grand Antique Marble", top: null }],
      swatches: [
        { name: "White Onyx Honed", image_url: null, category: "Stone", image_indices: [1] },
        { name: "Grand Antique Honed", image_url: null, category: "Stone", image_indices: [6] },
      ],
    };
    const axes = pieceFinishAxes(piece);
    expect(axes.map(axis => axis.title)).toEqual(["Select Your Stone Finish"]);
    expect(axes[0]!.options).toEqual(["White Onyx Honed", "Grand Antique Honed"]);
    expect(variantChoice(axes, { base: "Grand Antique Honed" })).toEqual({ base: "Grand Antique Marble" });
    expect(photoForSelection(piece, { base: "Grand Antique Honed" }, "base", 9, axes)).toBe(5);
  });
  it("finds the sample photo for an option despite accents and case", () => {
    const swatches = [{ name: "Noyer Brûlé", image_url: "a.jpg", category: "Wood", image_indices: [2] }];
    expect(swatchForOption(swatches, "noyer brule")?.image_url).toBe("a.jpg");
    expect(swatchForOption(swatches, "Oak")).toBeUndefined();
  });
});
