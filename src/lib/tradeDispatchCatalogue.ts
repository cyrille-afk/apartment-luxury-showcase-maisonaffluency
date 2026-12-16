export type DispatchCatalogueRow = {
  id: string;
  title: string;
  designer_id: string | null;
  image_url: string | null;
  designers: { name: string } | null;
};

export type DispatchCataloguePiece = {
  id: string;
  title: string;
  designerId: string;
  designer: string;
  imageUrl: string;
};

export type DispatchDesigner = {
  id: string;
  name: string;
  pieces: DispatchCataloguePiece[];
};

const byName = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" });

/** Keep the dispatch chooser oriented around makers, not memorised piece names. */
export function groupDispatchCatalogue(rows: DispatchCatalogueRow[]): DispatchDesigner[] {
  const designers = new Map<string, DispatchDesigner>();

  for (const row of rows) {
    const designer = row.designers?.name.trim() ?? "";
    if (!row.designer_id || !designer) continue;
    const current = designers.get(row.designer_id) ?? { id: row.designer_id, name: designer, pieces: [] };
    current.pieces.push({
      id: row.id,
      title: row.title.trim(),
      designerId: row.designer_id,
      designer,
      imageUrl: row.image_url ?? "",
    });
    designers.set(row.designer_id, current);
  }

  return [...designers.values()]
    .map((designer) => ({
      ...designer,
      pieces: designer.pieces.sort((a, b) => byName(a.title, b.title) || a.id.localeCompare(b.id)),
    }))
    .sort((a, b) => byName(a.name, b.name) || a.id.localeCompare(b.id));
}
