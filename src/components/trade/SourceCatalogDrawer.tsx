import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { HotspotImageBadge } from "@/components/trade/HotspotImageBadge";
import {
  SOURCE_PRIMARY_CATEGORIES,
  countByPrimaryCategory,
  countBySubcategory,
  filterSourceCatalogProducts,
  searchSourceCatalogProducts,
  type SourceCatalogProduct,
  type SourcePrimaryCategory,
} from "@/lib/sourceCatalogFilter";

interface SourceCatalogDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  boardTitle: string;
  addToSubfolder: string | null;
  products: SourceCatalogProduct[];
  catalogLoaded: boolean;
  catalogError: boolean;
  onRetryLoad: () => void;
  addedIds: Set<string>;
  addingProduct: boolean;
  clientSafe: boolean;
  onAddProduct: (productId: string) => void;
}

const PAGE_SIZE = 60;

export function SourceCatalogDrawer({
  open, onOpenChange, boardTitle, addToSubfolder, products, catalogLoaded,
  catalogError, onRetryLoad, addedIds, addingProduct, clientSafe, onAddProduct,
}: SourceCatalogDrawerProps) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const [search, setSearch] = useState("");
  const [browseMode, setBrowseMode] = useState<"category" | "brand">("category");
  const [primaryCategory, setPrimaryCategory] = useState<SourcePrimaryCategory>("All");
  const [subcategory, setSubcategory] = useState<string | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [brandCategory, setBrandCategory] = useState<SourcePrimaryCategory>("All");
  const [letterFilter, setLetterFilter] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    if (!open) return;
    setSearch("");
    setBrowseMode("category");
    setPrimaryCategory("All");
    setSubcategory(null);
    setSelectedBrand(null);
    setBrandCategory("All");
    setLetterFilter(null);
    setVisibleLimit(PAGE_SIZE);
  }, [open]);

  useEffect(() => { setVisibleLimit(PAGE_SIZE); }, [primaryCategory, subcategory, browseMode, selectedBrand, brandCategory]);
  useEffect(() => { setBrandCategory("All"); }, [selectedBrand]);

  const primaryCounts = useMemo(() => countByPrimaryCategory(products), [products]);
  const subcategoryPills = useMemo(() => {
    if (primaryCategory === "All") return [];
    return countBySubcategory(products, primaryCategory).filter((entry) => entry.count > 0);
  }, [products, primaryCategory]);

  const categoryProducts = useMemo(
    () => filterSourceCatalogProducts(products, primaryCategory, subcategory),
    [products, primaryCategory, subcategory],
  );

  const groupedProducts = useMemo(() => {
    const map = new Map<string, SourceCatalogProduct[]>();
    for (const p of products) {
      const key = p.brand_name || "";
      const bucket = map.get(key);
      if (bucket) bucket.push(p); else map.set(key, [p]);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [products]);

  const designerDirectory = useMemo(() =>
    groupedProducts.map(([brand, prods]) => ({
      brand, count: prods.length, image: prods.find((p) => p.image_url)?.image_url ?? null,
    })), [groupedProducts]);

  const availableLetters = useMemo(() =>
    new Set(designerDirectory.map((d) => (d.brand || "#").charAt(0).toUpperCase())), [designerDirectory]);

  const visibleDesigners = useMemo(() =>
    letterFilter ? designerDirectory.filter((d) => (d.brand || "#").charAt(0).toUpperCase() === letterFilter) : designerDirectory,
  [designerDirectory, letterFilter]);

  const selectedBrandAllProducts = useMemo(
    () => (selectedBrand ? (groupedProducts.find(([b]) => b === selectedBrand)?.[1] ?? []) : []),
    [groupedProducts, selectedBrand],
  );

  const brandCategoryCounts = useMemo(() => countByPrimaryCategory(selectedBrandAllProducts), [selectedBrandAllProducts]);
  const brandCategoryPills = useMemo(
    () => SOURCE_PRIMARY_CATEGORIES.filter((cat) => cat === "All" || brandCategoryCounts[cat] > 0),
    [brandCategoryCounts],
  );
  const selectedBrandProducts = useMemo(
    () => filterSourceCatalogProducts(selectedBrandAllProducts, brandCategory),
    [selectedBrandAllProducts, brandCategory],
  );

  const searchResults = useMemo(() => searchSourceCatalogProducts(products, search), [products, search]);

  const pillClass = (active: boolean, compact = false) =>
    `inline-flex items-center gap-1.5 rounded-full border font-body transition-colors shrink-0 ${
      compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs"
    } ${
      active
        ? "bg-foreground text-background border-foreground"
        : "bg-background text-foreground/80 border-border hover:border-foreground/40 hover:text-foreground"
    }`;

  const renderProductCard = (p: SourceCatalogProduct, showBrand: boolean) => {
    const isAdded = addedIds.has(p.id);
    const subtitle = p.subcategory?.trim() || p.category?.trim() || "";
    return (
      <div key={p.id} className="group flex flex-col rounded-md border border-border/60 overflow-hidden bg-card">
        <div className="aspect-[4/3] bg-muted overflow-hidden relative">
          {p.image_url ? <img src={p.image_url} alt={p.product_name} loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300" /> : null}
          {p.image_from_hotspot && <HotspotImageBadge className="top-1 left-1 px-1 py-0 text-[8px]" />}
        </div>
        <div className="p-2.5 flex flex-col gap-2 flex-1">
          <div className="min-w-0 flex-1">
            <p className="font-body text-xs font-medium text-foreground truncate">{p.product_name}</p>
            {showBrand && (
              <>
                <p data-trade-sensitive={!clientSafe ? "" : undefined} className="font-body text-[11px] text-muted-foreground truncate">
                  {clientSafe ? frenchCopy("Curated Collection") : p.brand_name}{subtitle ? ` · ${subtitle}` : ""}
                </p>
                {!clientSafe && <p data-client-placeholder aria-hidden="true" className="h-3 w-20 bg-muted/60 animate-pulse" />}
              </>
            )}
            {!showBrand && subtitle && <p className="font-body text-[11px] text-muted-foreground truncate">{subtitle}</p>}
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={addingProduct || isAdded || clientSafe}
            onClick={() => onAddProduct(p.id)}
            className={`w-full h-7 text-[11px] gap-1 ${isAdded ? "bg-muted text-muted-foreground border-border/60 disabled:opacity-80" : ""}`}
          >
            {isAdded ? <><Check className="h-3 w-3" /><FrenchText text={"Added"} /></> : <><Plus className="h-3 w-3" /><FrenchText text={"Add"} /></>}
          </Button>
        </div>
      </div>
    );
  };

  const switchPrimary = (cat: SourcePrimaryCategory) => { setPrimaryCategory(cat); setSubcategory(null); };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl h-dvh flex flex-col [&_button]:cursor-pointer">
        <SheetHeader>
          <SheetTitle className="font-display pr-10">
            <FrenchText text={"Source Catalog · "} />{boardTitle}
            {addToSubfolder && <span className="text-sm font-body text-muted-foreground font-normal ml-2">→ {addToSubfolder}</span>}
          </SheetTitle>
        </SheetHeader>

        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={frenchCopy("Search products…")} className="mb-2.5" />

        <div role="tablist" aria-label={frenchCopy("Browse catalog mode")} className="grid grid-cols-2 rounded-md bg-muted/70 p-1 mb-3 shrink-0">
          {(["category", "brand"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={browseMode === mode}
              onClick={() => { setBrowseMode(mode); if (mode === "category") setSelectedBrand(null); }}
              className={`rounded-sm py-1.5 font-body text-xs font-medium transition-all ${
                browseMode === mode ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {mode === "category" ? frenchCopy("By Category") : frenchCopy("By Brand A–Z")}
            </button>
          ))}
        </div>

        {catalogError && (
          <div role="alert" className="flex items-center gap-2 text-sm text-destructive mb-2">
            <FrenchText text={"Catalogue couldn’t load."} /><Button variant="outline" size="sm" onClick={onRetryLoad}><FrenchText text={"Retry"} /></Button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto min-h-0 pr-0.5">
          {search.trim() ? (
            <div className="space-y-1.5">
              {searchResults.slice(0, visibleLimit).map((p) => {
                const isAdded = addedIds.has(p.id);
                return (
                  <div key={p.id} className="w-full flex items-center gap-3 p-2 rounded-md border border-border/50 hover:border-foreground/25 transition-colors">
                    <div className="w-12 h-12 rounded bg-muted shrink-0 overflow-hidden relative">
                      {p.image_url ? <img src={p.image_url} alt={p.product_name} loading="lazy" className="w-full h-full object-cover" /> : null}
                      {p.image_from_hotspot && <HotspotImageBadge className="top-0 left-0 px-1 py-0 text-[8px]" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-body text-sm text-foreground truncate">{p.product_name}</p>
                      <p data-trade-sensitive={!clientSafe ? "" : undefined} className="font-body text-xs text-muted-foreground truncate">
                        {clientSafe ? frenchCopy("Curated Collection") : p.brand_name}{p.subcategory || p.category ? ` · ${p.subcategory || p.category}` : ""}
                      </p>
                      {!clientSafe && <p data-client-placeholder aria-hidden="true" className="h-3 w-24 bg-muted/60 animate-pulse" />}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={addingProduct || isAdded || clientSafe}
                      onClick={() => onAddProduct(p.id)}
                      className={`h-7 px-2.5 text-[11px] gap-1 shrink-0 ${isAdded ? "bg-muted text-muted-foreground border-border/60 disabled:opacity-80" : ""}`}
                    >
                      {isAdded ? <><Check className="h-3 w-3" /><FrenchText text={"Added"} /></> : <><Plus className="h-3 w-3" /><FrenchText text={"Add"} /></>}
                    </Button>
                  </div>
                );
              })}
              {searchResults.length === 0 && <p className="text-center text-muted-foreground text-sm py-8"><FrenchText text={"No matching pieces found"} /></p>}
            </div>
          ) : browseMode === "category" ? (
            <div>
              <div className="sticky top-0 bg-background z-10 pb-3 mb-3 border-b border-border/50">
                <div role="group" aria-label={frenchCopy("Primary categories")} className="flex flex-wrap gap-1.5">
                  {SOURCE_PRIMARY_CATEGORIES.map((cat) => (
                    <button key={cat} type="button" aria-pressed={primaryCategory === cat} onClick={() => switchPrimary(cat)} className={pillClass(primaryCategory === cat)}>
                      <span>{cat}</span>
                      <span className="tabular-nums opacity-70 text-[10px]">{primaryCounts[cat]}</span>
                    </button>
                  ))}
                </div>
                {primaryCategory !== "All" && subcategoryPills.length > 0 && (
                  <div role="group" aria-label={frenchTemplate("__MA_VALUE_0__ subcategories", [primaryCategory])} className="flex flex-wrap gap-1.5 pt-2.5 mt-2.5 border-t border-border/40">
                    <button type="button" aria-pressed={subcategory === null} onClick={() => setSubcategory(null)} className={pillClass(subcategory === null, true)}>
                      <span><FrenchText text={"All "} />{primaryCategory}</span>
                      <span className="tabular-nums opacity-70 text-[10px]">{primaryCounts[primaryCategory]}</span>
                    </button>
                    {subcategoryPills.map((entry) => (
                      <button key={entry.label} type="button" aria-pressed={subcategory === entry.label} onClick={() => setSubcategory(subcategory === entry.label ? null : entry.label)} className={pillClass(subcategory === entry.label, true)}>
                        <span>{entry.label}</span>
                        <span className="tabular-nums opacity-70 text-[10px]">{entry.count}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {categoryProducts.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {categoryProducts.slice(0, visibleLimit).map((p) => renderProductCard(p, true))}
                  </div>
                  {categoryProducts.length > visibleLimit && (
                    <div className="pt-4 pb-2 flex justify-center">
                      <Button type="button" variant="outline" size="sm" onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}>
                        <FrenchText text={"Show more ("} />{categoryProducts.length - visibleLimit} <FrenchText text={" remaining)"} /></Button>
                    </div>
                  )}
                </>
              ) : catalogLoaded ? (
                <p className="text-center text-muted-foreground text-sm py-8"><FrenchText text={"No pieces in this category"} /></p>
              ) : null}
            </div>
          ) : selectedBrand ? (
            <div>
              <button type="button" onClick={() => setSelectedBrand(null)} className="flex items-center gap-1.5 mb-2 font-body text-xs uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground transition-colors">
                <ArrowLeft className="h-3.5 w-3.5" /> <FrenchText text={" All Designers & Makers"} /></button>
              <p className="font-display text-lg text-foreground mb-2.5">{selectedBrand}</p>
              {brandCategoryPills.length > 1 && (
                <div role="group" aria-label={frenchTemplate("__MA_VALUE_0__ categories", [selectedBrand])} className="flex flex-wrap gap-1.5 pb-3 mb-3 border-b border-border/50 sticky top-0 bg-background z-10">
                  {brandCategoryPills.map((cat) => (
                    <button key={cat} type="button" aria-pressed={brandCategory === cat} onClick={() => setBrandCategory(cat)} className={pillClass(brandCategory === cat, true)}>
                      <span>{cat}</span>
                      <span className="tabular-nums opacity-70 text-[10px]">{brandCategoryCounts[cat]}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selectedBrandProducts.map((p) => renderProductCard(p, false))}
              </div>
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap gap-x-1.5 gap-y-1 mb-4 sticky top-0 bg-background z-10 py-1">
                {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((letter) => {
                  const enabled = availableLetters.has(letter);
                  const active = letterFilter === letter;
                  return (
                    <button
                      key={letter}
                      type="button"
                      disabled={!enabled}
                      onClick={() => setLetterFilter(active ? null : letter)}
                      className={`font-body text-[11px] w-5 h-5 rounded transition-colors ${
                        active ? "bg-foreground text-background" : enabled ? "text-foreground hover:bg-muted" : "text-muted-foreground/30 cursor-default"
                      }`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {visibleDesigners.map((d) => (
                  <button key={d.brand || "unknown"} type="button" onClick={() => setSelectedBrand(d.brand)} className="flex items-center gap-3 p-2 rounded-md border border-border/60 hover:border-foreground/30 transition-colors text-left">
                    <div className="w-10 h-10 rounded bg-muted shrink-0 overflow-hidden">
                      {d.image ? <img src={d.image} alt="" loading="lazy" className="w-full h-full object-cover" /> : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-body text-xs uppercase tracking-[0.12em] text-foreground truncate">{d.brand || frenchCopy("Unknown designer")}</p>
                      <p className="font-body text-[10px] text-muted-foreground">{d.count} {d.count === 1 ? frenchCopy("piece") : frenchCopy("pieces")}</p>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  </button>
                ))}
              </div>
              {visibleDesigners.length === 0 && <p className="text-center text-muted-foreground text-sm py-8"><FrenchText text={"No designers under this letter"} /></p>}
            </div>
          )}
          {!catalogLoaded && products.length === 0 && <p className="text-center text-muted-foreground text-sm py-8"><FrenchText text={"Loading catalog…"} /></p>}
        </div>
      </SheetContent>
    </Sheet>
  );
}