import { describe, expect, it } from "vitest";
import {
  countByPrimaryCategory,
  countBySubcategory,
  filterSourceCatalogProducts,
  getProductPrimaryCategories,
  getProductSubcategoriesForPrimary,
  searchSourceCatalogProducts,
  type SourceCatalogProduct,
} from "./sourceCatalogFilter";

const item = (
  id: string,
  product_name: string,
  category: string,
  subcategory: string | null = null,
  brand_name = "Atelier Test"
): SourceCatalogProduct => ({
  id,
  product_name,
  brand_name,
  image_url: null,
  category,
  subcategory,
});

describe("sourceCatalogFilter", () => {
  const catalog: SourceCatalogProduct[] = [
    item("sofa", "Azores Sofa", "Seating", "Sofas"),
    item("lounge", "H269 Lounge Chair", "Seating", "Armchairs"),
    item("armchair", "OUM Armchair", "Seating", "Armchairs"),
    item("typo-armchair", "Isis Armchair", "Seating", "Archairs"),
    item("dining-chair", "Akar Dining Chair", "Seating", "Chairs"),
    item("ottoman", "Arcadia Ottoman", "Seating", "Ottomans & Stools"),
    item("dual", "Griffe Stool / Side Table", "Seating / Tables", "Stools / Side Tables"),
    item("coffee", "Rift CTS", "Tables", "Coffee Tables"),
    item("console", "Yoma Console", "Tables", "Consoles"),
    item("dining-table", "Cosmo Dining Table", "Dining", "Dining Tables"),
    item("sideboard", "Afa Sideboard", "Storage", "Buffets, Cabinets And Sideboards"),
    item("cabinet", "Casque Bar Cabinet", "Storage", "Bar"),
    item("bookshelf", "Albero Bookcase", "Storage", "Bookcases"),
    item("pendant", "Songe Pendant Light", "Lighting", "Pendant Lights"),
    item("rug", "Fuga Scene 1", "Rugs", "Hand-Knotted Rugs"),
    item("wall-art", "Bronze Painting 204", "Décor", "Wall Décor"),
    item("mirror", "Helios Mirror", "Décor", "Mirrors"),
    item("vase", "Cadence Vase", "Décor", "Vases & Vessels"),
  ];

  it("computes accurate live counts per primary category including dual-purpose placements", () => {
    const counts = countByPrimaryCategory(catalog);
    expect(counts.All).toBe(catalog.length);
    expect(counts.Seating).toBe(7); // sofa, lounge, armchair, typo-armchair, dining-chair, ottoman, dual
    expect(counts.Tables).toBe(4); // dual, coffee, console, dining-table
    expect(counts.Storage).toBe(3); // sideboard, cabinet, bookshelf
    expect(counts.Lighting).toBe(1); // pendant
    expect(counts["Rugs & Art"]).toBe(4); // rug, wall-art, mirror, vase
  });

  it("places dual-purpose slash-separated items into both primary departments and matching subcategories", () => {
    const dual = catalog.find((p) => p.id === "dual")!;
    expect(getProductPrimaryCategories(dual)).toEqual(["Seating", "Tables"]);
    expect(getProductSubcategoriesForPrimary(dual, "Seating")).toEqual(["Ottomans"]);
    expect(getProductSubcategoriesForPrimary(dual, "Tables")).toEqual(["Side Tables"]);
  });

  it("maps Seating subcategories including Sofas, Lounge Chairs, Armchairs, Dining Chairs, and Ottomans", () => {
    const bySub = Object.fromEntries(countBySubcategory(catalog, "Seating").map((s) => [s.label, s.count]));
    expect(bySub["Sofas"]).toBe(1);
    expect(bySub["Lounge Chairs"]).toBe(1);
    expect(bySub["Armchairs"]).toBe(3); // lounge armchair, armchair, typo-armchair
    expect(bySub["Dining Chairs"]).toBe(1);
    expect(bySub["Ottomans"]).toBe(2); // ottoman, dual stool
    expect(filterSourceCatalogProducts(catalog, "Seating", "Lounge Chairs").map((p) => p.id)).toEqual(["lounge"]);
    expect(filterSourceCatalogProducts(catalog, "Seating", "Dining Chairs").map((p) => p.id)).toEqual(["dining-chair"]);
  });

  it("maps Tables, Storage, Lighting, and Rugs & Art subcategories accurately", () => {
    expect(filterSourceCatalogProducts(catalog, "Tables", "Coffee Tables").map((p) => p.id)).toEqual(["coffee"]);
    expect(filterSourceCatalogProducts(catalog, "Tables", "Consoles").map((p) => p.id)).toEqual(["console"]);
    expect(filterSourceCatalogProducts(catalog, "Tables", "Dining Tables").map((p) => p.id)).toEqual(["dining-table"]);
    expect(filterSourceCatalogProducts(catalog, "Storage", "Sideboards").map((p) => p.id)).toEqual(["sideboard"]);
    expect(filterSourceCatalogProducts(catalog, "Storage", "Bookshelves").map((p) => p.id)).toEqual(["bookshelf"]);
    expect(filterSourceCatalogProducts(catalog, "Storage", "Cabinets").map((p) => p.id)).toEqual(["cabinet"]);
    expect(filterSourceCatalogProducts(catalog, "Lighting", "Ceiling Lights").map((p) => p.id)).toEqual(["pendant"]);
    expect(filterSourceCatalogProducts(catalog, "Rugs & Art", "Rugs").map((p) => p.id)).toEqual(["rug"]);
    expect(filterSourceCatalogProducts(catalog, "Rugs & Art", "Wall Art").map((p) => p.id)).toEqual(["wall-art", "mirror"]);
    expect(filterSourceCatalogProducts(catalog, "Rugs & Art", "Objects & Décor").map((p) => p.id)).toEqual(["vase"]);
  });

  it("matches search across product name, brand, category, and subcategory", () => {
    expect(searchSourceCatalogProducts(catalog, "coffee").map((p) => p.id)).toEqual(["coffee"]);
    expect(searchSourceCatalogProducts(catalog, "songe").map((p) => p.id)).toEqual(["pendant"]);
  });
});