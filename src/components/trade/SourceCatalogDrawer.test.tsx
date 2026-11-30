// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { SourceCatalogDrawer } from "./SourceCatalogDrawer";
import type { SourceCatalogProduct } from "@/lib/sourceCatalogFilter";

const PRODUCTS: SourceCatalogProduct[] = [
  { id: "p-sofa", product_name: "Azores Sofa", brand_name: "Alexander Lamont", image_url: null, category: "Seating", subcategory: "Sofas" },
  { id: "p-armchair", product_name: "OUM Armchair", brand_name: "Alexander Lamont", image_url: null, category: "Seating", subcategory: "Armchairs" },
  { id: "p-coffee", product_name: "Rift CTS", brand_name: "Kerstens", image_url: null, category: "Tables", subcategory: "Coffee Tables" },
  { id: "p-lamp", product_name: "Songe Pendant Light", brand_name: "Alexander Lamont", image_url: null, category: "Lighting", subcategory: "Ceiling Lights" },
  { id: "p-rug", product_name: "Fuga Scene 1", brand_name: "CC Tapis", image_url: null, category: "Rugs", subcategory: "Hand-Knotted Rugs" },
];

describe("SourceCatalogDrawer", () => {
  it("filters by primary category and dynamic subcategory pills and adds a product with one click", () => {
    const onAddProduct = vi.fn();
    render(
      <SourceCatalogDrawer
        open
        onOpenChange={vi.fn()}
        boardTitle="Essential · Cipriani sample"
        addToSubfolder={null}
        products={PRODUCTS}
        catalogLoaded
        catalogError={false}
        onRetryLoad={vi.fn()}
        addedIds={new Set(["p-rug"])}
        addingProduct={false}
        clientSafe={false}
        onAddProduct={onAddProduct}
      />,
    );

    // Primary pills show live counts and subcategory bar is hidden on All
    const primaryGroup = screen.getByRole("group", { name: "Primary categories" });
    expect(within(primaryGroup).getByRole("button", { name: /All\s*5/ })).toBeTruthy();
    expect(within(primaryGroup).getByRole("button", { name: /Seating\s*2/ })).toBeTruthy();
    expect(within(primaryGroup).getByRole("button", { name: /Tables\s*1/ })).toBeTruthy();
    expect(within(primaryGroup).getByRole("button", { name: /Lighting\s*1/ })).toBeTruthy();
    expect(within(primaryGroup).getByRole("button", { name: /Rugs & Art\s*1/ })).toBeTruthy();
    expect(screen.queryByRole("group", { name: /subcategories/i })).toBeNull();

    // Selecting Seating reveals compact Seating subcategory pills
    fireEvent.click(within(primaryGroup).getByRole("button", { name: /Seating\s*2/ }));
    const subGroup = screen.getByRole("group", { name: "Seating subcategories" });
    expect(within(subGroup).getByRole("button", { name: /Sofas\s*1/ })).toBeTruthy();
    expect(within(subGroup).getByRole("button", { name: /Armchairs\s*1/ })).toBeTruthy();
    expect(screen.queryByText("Rift CTS")).toBeNull();

    // Selecting Sofas narrows to Azores Sofa only, and clicking + Add fires onAddProduct
    fireEvent.click(within(subGroup).getByRole("button", { name: /Sofas\s*1/ }));
    expect(screen.getByText("Azores Sofa")).toBeTruthy();
    expect(screen.queryByText("OUM Armchair")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(onAddProduct).toHaveBeenCalledWith("p-sofa");
  });

  it("supports By Brand A–Z drill-down with brand-scoped category filter pills", () => {
    render(
      <SourceCatalogDrawer
        open
        onOpenChange={vi.fn()}
        boardTitle="Essential · Cipriani sample"
        addToSubfolder={null}
        products={PRODUCTS}
        catalogLoaded
        catalogError={false}
        onRetryLoad={vi.fn()}
        addedIds={new Set()}
        addingProduct={false}
        clientSafe={false}
        onAddProduct={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("tab", { name: "By Brand A–Z" }));
    fireEvent.click(screen.getByRole("button", { name: /Alexander Lamont/i }));

    // Brand drill-down shows category filter pills for that brand's items (Seating 2, Lighting 1)
    const brandCats = screen.getByRole("group", { name: "Alexander Lamont categories" });
    expect(within(brandCats).getByRole("button", { name: /All\s*3/ })).toBeTruthy();
    expect(within(brandCats).getByRole("button", { name: /Seating\s*2/ })).toBeTruthy();
    expect(within(brandCats).getByRole("button", { name: /Lighting\s*1/ })).toBeTruthy();

    // Filtering brand items to Lighting leaves only Songe Pendant Light
    fireEvent.click(within(brandCats).getByRole("button", { name: /Lighting\s*1/ }));
    expect(screen.getByText("Songe Pendant Light")).toBeTruthy();
    expect(screen.queryByText("Azores Sofa")).toBeNull();
  });
});