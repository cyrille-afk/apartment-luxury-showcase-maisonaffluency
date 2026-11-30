import { expect, it } from "vitest";
import { rotateResidenceAlternatives } from "./residenceAlternativeRotation";

const original: { id: string; subcategory: string | null } = { id: "original", subcategory: "Coffee Tables" };
const pool: Array<{ id: string; subcategory: string | null }> = Array.from({ length: 8 }, (_, index) => ({ id: `coffee-${index}`, subcategory: "Coffee Tables" }));

it("returns five unique exact-subcategory alternatives, never the original or another table type", () => {
  const picks = rotateResidenceAlternatives([...pool, pool[0] ?? original, original, { id: "side", subcategory: "Side Tables" }, { id: "unknown", subcategory: null }], original, 1, 0.25);
  expect(picks).toHaveLength(5);
  expect(new Set(picks.map(piece => piece.id)).size).toBe(5);
  expect(picks.every(piece => piece.subcategory === "Coffee Tables" && piece.id.startsWith("coffee-"))).toBe(true);
});

it("changes both the order and selection on every activation while exhausting the pool", () => {
  const first = rotateResidenceAlternatives(pool, original, 1, 0.25);
  const second = rotateResidenceAlternatives(pool, original, 2, 0.25);
  expect(second.map(piece => piece.id)).not.toEqual(first.map(piece => piece.id));
  expect(second.some(piece => !first.some(prior => prior.id === piece.id))).toBe(true);
  const discovered = new Set(Array.from({ length: 8 }, (_, index) => rotateResidenceAlternatives(pool, original, index + 1, 0.25)).flat().map(piece => piece.id));
  expect(discovered.size).toBe(8);
});

it("keeps a browse selection stable until another activation and rotates small pools without inventing pieces", () => {
  expect(rotateResidenceAlternatives(pool, original, 2, 0.5)).toEqual(rotateResidenceAlternatives(pool, original, 2, 0.5));
  const four = pool.slice(0, 4);
  expect(rotateResidenceAlternatives(four, original, 1, 0.5)).toHaveLength(4);
  expect(rotateResidenceAlternatives(four, original, 2, 0.5)).not.toEqual(rotateResidenceAlternatives(four, original, 1, 0.5));
  expect(rotateResidenceAlternatives(pool, { ...original, subcategory: null }, 1, 0.5)).toEqual([]);
});