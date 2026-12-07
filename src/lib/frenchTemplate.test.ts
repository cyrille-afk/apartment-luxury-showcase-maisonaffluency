import { describe, expect, it } from "vitest";
import { interpolateFrenchTemplate } from "./frenchTemplate";

describe("opaque French workspace values", () => {
  it("keeps product and designer names and displayed amounts exactly", () => {
    expect(interpolateFrenchTemplate("__MA_VALUE_0__ par __MA_VALUE_1__ · __MA_VALUE_2__", ["Akar Dining Chair", "Alain Gilles", "S$1,821.04"])).toBe("Akar Dining Chair par Alain Gilles · S$1,821.04");
  });
  it("permits French word order without modifying the original values", () => {
    const values = ["Yoma CLW Console", 2];
    expect(interpolateFrenchTemplate("__MA_VALUE_1__ pièces : __MA_VALUE_0__", values)).toBe("2 pièces : Yoma CLW Console");
    expect(values).toEqual(["Yoma CLW Console", 2]);
  });
  it("does not interpret interpolation-looking text inside a supplied value", () => {
    expect(interpolateFrenchTemplate("Projet : __MA_VALUE_0__", ["__MA_VALUE_1__"])).toBe("Projet : __MA_VALUE_1__");
  });
});
