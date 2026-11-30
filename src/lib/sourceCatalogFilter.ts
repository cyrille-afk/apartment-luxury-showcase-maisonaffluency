import { inferSubcategory, normalizeCategory, normalizeSubcategory } from "@/lib/productTaxonomy";

export interface SourceCatalogProduct {
  id: string;
  product_name: string;
  brand_name: string;
  image_url: string | null;
  image_from_hotspot?: boolean;
  category: string;
  subcategory?: string | null;
}

export type SourcePrimaryCategory =
  | "All"
  | "Seating"
  | "Tables"
  | "Storage"
  | "Lighting"
  | "Rugs & Art";

export const SOURCE_PRIMARY_CATEGORIES: readonly SourcePrimaryCategory[] = [
  "All",
  "Seating",
  "Tables",
  "Storage",
  "Lighting",
  "Rugs & Art",
] as const;

export const SOURCE_SUBCATEGORIES: Record<Exclude<SourcePrimaryCategory, "All">, readonly string[]> = {
  Seating: ["Sofas", "Lounge Chairs", "Armchairs", "Dining Chairs", "Ottomans", "Daybeds & Benches"],
  Tables: ["Coffee Tables", "Side Tables", "Dining Tables", "Consoles", "Desks"],
  Storage: ["Sideboards", "Bookshelves", "Cabinets"],
  Lighting: ["Ceiling Lights", "Table Lights", "Wall Lights", "Floor Lights"],
  "Rugs & Art": ["Rugs", "Wall Art", "Objects & Décor"],
};

const fold = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const splitParts = (value?: string | null): string[] =>
  (value ?? "")
    .split(/\s*\/\s*/)
    .map((part) => part.trim())
    .filter(Boolean);

function mapCanonicalCategory(raw: string, subHint?: string): Exclude<SourcePrimaryCategory, "All"> | null {
  const folded = fold(raw);
  if (!folded) return null;
  if (folded === "dining" || folded === "tables & desks") return "Tables";
  if (folded === "wall decor" || folded === "wall art" || folded === "rugs" || folded === "decor" || folded === "decorative object" || folded === "decorative objects") {
    return "Rugs & Art";
  }
  if (folded === "bedroom") {
    const sub = fold(subHint ?? "");
    if (sub.includes("bedside") || sub.includes("nightstand")) return "Tables";
    return null;
  }
  const normalized = normalizeCategory(raw, subHint);
  if (normalized === "Seating") return "Seating";
  if (normalized === "Tables") return "Tables";
  if (normalized === "Storage") return "Storage";
  if (normalized === "Lighting") return "Lighting";
  if (normalized === "Rugs" || normalized === "Décor") return "Rugs & Art";
  return null;
}

function primaryFromCanonicalSub(sub: string): Exclude<SourcePrimaryCategory, "All"> | null {
  const normalizedCat = normalizeCategory(undefined, sub);
  if (!normalizedCat) return null;
  return mapCanonicalCategory(normalizedCat, sub);
}

export function getProductPrimaryCategories(
  product: Pick<SourceCatalogProduct, "product_name" | "category" | "subcategory">
): Exclude<SourcePrimaryCategory, "All">[] {
  const rawCats = splitParts(product.category);
  const rawSubs = splitParts(product.subcategory);
  const result = new Set<Exclude<SourcePrimaryCategory, "All">>();

  for (const rawCat of rawCats) {
    const folded = fold(rawCat);
    if (folded === "furniture" || folded === "other") continue;
    const mapped = mapCanonicalCategory(rawCat, rawSubs[0]);
    if (mapped) result.add(mapped);
  }

  if (result.size === 0) {
    for (const rawSub of rawSubs) {
      const normSub = normalizeSubcategory(rawSub) ?? rawSub;
      const fromSub = primaryFromCanonicalSub(normSub);
      if (fromSub) result.add(fromSub);
    }
  }

  if (result.size === 0) {
    const inferred = inferSubcategory(product.category?.trim() || undefined, product.subcategory?.trim() || undefined, product.product_name);
    const fromInferred = primaryFromCanonicalSub(inferred);
    if (fromInferred) result.add(fromInferred);
  }

  return [...result];
}

function matchSeatingSubcategories(rawSubs: string[], title: string): Set<string> {
  const matches = new Set<string>();
  const isLoungeTitle = /\b(lounge|club\s*chair|easy\s*chair|chaise\s*longue|relax)\b/i.test(title);
  const isDiningTitle = /\bdining\s*chair\b/i.test(title);

  for (const raw of rawSubs) {
    const f = fold(raw);
    const norm = normalizeSubcategory(raw) ?? raw;
    if (norm === "Sofas" || f.includes("sofa") || f.includes("sectional") || f.includes("canape")) matches.add("Sofas");
    if (f.includes("lounge") || f.includes("club chair")) matches.add("Lounge Chairs");
    if (norm === "Armchairs" || f === "archairs" || f.includes("armchair") || f.includes("fauteuil")) {
      matches.add(isLoungeTitle ? "Lounge Chairs" : "Armchairs");
      if (isLoungeTitle) matches.add("Armchairs");
    }
    if (norm === "Chairs" || f.includes("dining chair") || f === "chair" || f === "chairs") {
      if (isLoungeTitle && !isDiningTitle) matches.add("Lounge Chairs");
      else matches.add("Dining Chairs");
    }
    if (norm === "Ottomans & Stools" || norm === "Bar Stools" || f.includes("ottoman") || f.includes("stool") || f.includes("pouf")) {
      matches.add("Ottomans");
    }
    if (norm === "Daybeds & Benches" || f.includes("daybed") || f.includes("bench") || f.includes("banquette")) {
      matches.add("Daybeds & Benches");
    }
  }

  if (matches.size === 0) {
    if (/\b(sofa|canap[ée]|settee|sectional|loveseat)\b/i.test(title)) matches.add("Sofas");
    else if (isLoungeTitle) matches.add("Lounge Chairs");
    else if (/\b(armchair|fauteuil)\b/i.test(title)) matches.add("Armchairs");
    else if (/\b(ottoman|stool|pouf|footstool)\b/i.test(title)) matches.add("Ottomans");
    else if (/\b(daybed|bench|banquette|transat)\b/i.test(title)) matches.add("Daybeds & Benches");
    else if (/\b(chair|chaise)\b/i.test(title)) matches.add("Dining Chairs");
  }
  return matches;
}

function matchTablesSubcategories(rawSubs: string[], title: string): Set<string> {
  const matches = new Set<string>();
  for (const raw of rawSubs) {
    const f = fold(raw);
    const norm = normalizeSubcategory(raw) ?? raw;
    if (norm === "Coffee Tables" || f.includes("coffee")) matches.add("Coffee Tables");
    if (norm === "Side Tables" || norm === "Bedside Tables" || f.includes("side table") || f.includes("bedside") || f.includes("nightstand") || f.includes("nesting")) {
      matches.add("Side Tables");
    }
    if (norm === "Dining Tables" || f.includes("dining")) matches.add("Dining Tables");
    if (norm === "Consoles" || f.includes("console")) matches.add("Consoles");
    if (norm === "Desks" || f.includes("desk")) matches.add("Desks");
  }
  if (matches.size === 0) {
    const inferred = inferSubcategory("Tables", undefined, title);
    if (inferred === "Coffee Tables") matches.add("Coffee Tables");
    else if (inferred === "Dining Tables") matches.add("Dining Tables");
    else if (inferred === "Consoles") matches.add("Consoles");
    else if (inferred === "Desks") matches.add("Desks");
    else matches.add("Side Tables");
  }
  return matches;
}

function matchStorageSubcategories(rawSubs: string[], title: string): Set<string> {
  const matches = new Set<string>();
  const isBookshelfTitle = /\b(bookcase|bookshelf|bookshelves|shelv|etager|[ée]tag[èe]re|biblioth[èe]que)\b/i.test(title);
  const isSideboardTitle = /\b(sideboard|side\s*board|credenza|buffet)\b/i.test(title);
  const isCabinetTitle = /\b(cabinet|bar|armoire|vitrine|chest|commode|cupboard|wardrobe|nightstand|bedside)\b/i.test(title);

  for (const raw of rawSubs) {
    const f = fold(raw);
    const norm = normalizeSubcategory(raw) ?? raw;
    if (norm === "Bookcases" || f.includes("bookcase") || f.includes("bookshelf") || f.includes("shelv")) {
      matches.add("Bookshelves");
    } else if (f === "sideboard" || f === "sideboards" || f === "buffet" || f === "buffets" || f === "credenza" || f === "credenzas") {
      matches.add("Sideboards");
    } else if (f === "cabinet" || f === "cabinets" || norm === "Bars" || f === "bar" || f.includes("bedside")) {
      matches.add("Cabinets");
    } else if (norm === "Buffets, Cabinets And Sideboards" || f.includes("cabinet") || f.includes("sideboard")) {
      if (isSideboardTitle) matches.add("Sideboards");
      if (isCabinetTitle) matches.add("Cabinets");
      if (!isSideboardTitle && !isCabinetTitle) matches.add("Sideboards");
    }
  }

  if (matches.size === 0) {
    if (isBookshelfTitle) matches.add("Bookshelves");
    else if (isSideboardTitle) matches.add("Sideboards");
    else if (isCabinetTitle) matches.add("Cabinets");
    else matches.add("Cabinets");
  }
  return matches;
}

function matchLightingSubcategories(rawSubs: string[], title: string): Set<string> {
  const matches = new Set<string>();
  for (const raw of rawSubs) {
    const norm = normalizeSubcategory(raw) ?? raw;
    if (norm === "Ceiling Lights" || /pendant|suspension|chandelier|ceiling/i.test(raw)) matches.add("Ceiling Lights");
    if (norm === "Table Lights" || /table\s*l|desk\s*l|portable/i.test(raw)) matches.add("Table Lights");
    if (norm === "Wall Lights" || /wall|sconce|applique/i.test(raw)) matches.add("Wall Lights");
    if (norm === "Floor Lights" || /floor/i.test(raw)) matches.add("Floor Lights");
  }
  if (matches.size === 0) {
    const inferred = inferSubcategory("Lighting", undefined, title);
    if (SOURCE_SUBCATEGORIES.Lighting.includes(inferred)) matches.add(inferred);
  }
  return matches;
}

function matchRugsAndArtSubcategories(product: Pick<SourceCatalogProduct, "product_name" | "category" | "subcategory">, rawSubs: string[]): Set<string> {
  const matches = new Set<string>();
  const catFold = fold(product.category ?? "");
  const title = product.product_name ?? "";
  const subFold = fold(product.subcategory ?? "");

  if (catFold.includes("rug") || subFold.includes("rug") || /\b(rug|carpet|tapis|kilim)\b/i.test(title)) {
    matches.add("Rugs");
  }

  const isWallArtSub = rawSubs.some((s) => {
    const f = fold(s);
    return f.includes("wall") || f === "mirrors" || f === "mirror" || f.includes("art") || f.includes("painting") || f.includes("tapestry");
  });
  const isWallArtTitle = /\b(painting|artwork|wall\s*art|wall\s*decor|wall\s*sculpture|wall\s*mirror|mirror|drawing|print|relief|tapestry|fresco|panel|canvas|photograph|etching|lithograph)\b/i.test(title);

  if (catFold.includes("wall") || isWallArtSub || isWallArtTitle) {
    matches.add("Wall Art");
  }

  if (matches.size === 0) {
    matches.add("Objects & Décor");
  }
  return matches;
}

export function getProductSubcategoriesForPrimary(
  product: Pick<SourceCatalogProduct, "product_name" | "category" | "subcategory">,
  primary: Exclude<SourcePrimaryCategory, "All">
): string[] {
  if (!getProductPrimaryCategories(product).includes(primary)) return [];
  const rawSubs = splitParts(product.subcategory);
  const title = product.product_name ?? "";

  switch (primary) {
    case "Seating":
      return [...matchSeatingSubcategories(rawSubs, title)];
    case "Tables":
      return [...matchTablesSubcategories(rawSubs, title)];
    case "Storage":
      return [...matchStorageSubcategories(rawSubs, title)];
    case "Lighting":
      return [...matchLightingSubcategories(rawSubs, title)];
    case "Rugs & Art":
      return [...matchRugsAndArtSubcategories(product, rawSubs)];
  }
}

export function countByPrimaryCategory(products: SourceCatalogProduct[]): Record<SourcePrimaryCategory, number> {
  const counts: Record<SourcePrimaryCategory, number> = {
    All: products.length,
    Seating: 0,
    Tables: 0,
    Storage: 0,
    Lighting: 0,
    "Rugs & Art": 0,
  };
  for (const product of products) {
    for (const primary of getProductPrimaryCategories(product)) {
      counts[primary] += 1;
    }
  }
  return counts;
}

export function countBySubcategory(
  products: SourceCatalogProduct[],
  primary: Exclude<SourcePrimaryCategory, "All">
): Array<{ label: string; count: number }> {
  const labels = SOURCE_SUBCATEGORIES[primary];
  const map = new Map<string, number>(labels.map((label) => [label, 0]));
  for (const product of products) {
    for (const sub of getProductSubcategoriesForPrimary(product, primary)) {
      if (map.has(sub)) map.set(sub, (map.get(sub) ?? 0) + 1);
    }
  }
  return labels.map((label) => ({ label, count: map.get(label) ?? 0 }));
}

export function filterSourceCatalogProducts<T extends SourceCatalogProduct>(
  products: T[],
  primary: SourcePrimaryCategory,
  subcategory: string | null = null
): T[] {
  if (primary === "All") return products;
  if (!subcategory) {
    return products.filter((p) => getProductPrimaryCategories(p).includes(primary));
  }
  return products.filter((p) => getProductSubcategoriesForPrimary(p, primary).includes(subcategory));
}

export function searchSourceCatalogProducts<T extends SourceCatalogProduct>(products: T[], query: string): T[] {
  const q = fold(query);
  if (!q) return [];
  return products.filter((p) =>
    fold(`${p.product_name ?? ""} ${p.brand_name ?? ""} ${p.category ?? ""} ${p.subcategory ?? ""}`).includes(q)
  );
}