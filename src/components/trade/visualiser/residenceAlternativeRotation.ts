/** Rotate a seeded shuffle of the exact subcategory without changing catalogue data. */
export function rotateResidenceAlternatives<T extends { id: string; subcategory: string | null }>(
  alternatives: T[], original: T, revision: number, seed: number,
): T[] {
  const subcategory = original.subcategory?.trim().toLowerCase();
  if (!subcategory) return [];
  const pool = [...new Map(alternatives.filter(piece => piece.id !== original.id && piece.subcategory?.trim().toLowerCase() === subcategory).map(piece => [piece.id, piece])).values()];
  let state = Math.floor(seed * 0x100000000) >>> 0;
  for (let index = pool.length - 1; index > 0; index--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const otherIndex = Math.floor((state / 0x100000000) * (index + 1));
    const current = pool[index], other = pool[otherIndex];
    if (current && other) { pool[index] = other; pool[otherIndex] = current; }
  }
  if (!pool.length) return [];
  const offset = Math.max(0, revision - 1) % pool.length;
  return [...pool.slice(offset), ...pool.slice(0, offset)].slice(0, 5);
}