/** Explicit part-labelled materials are specifications, not alternative finishes. */
export function fixedMaterialRows(materials: string | null | undefined): string[] | null {
  const rows = (materials ?? "").split("\n").map(row => row.trim()).filter(Boolean);
  return rows.length > 0 && rows.every(row => /^[^:]+:\s*\S/.test(row)) ? rows : null;
}