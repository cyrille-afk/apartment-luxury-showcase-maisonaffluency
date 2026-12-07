import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Navigate, Link } from "@/lib/router-compat";
import { ChevronLeft, Search, Loader2, Trash2, ExternalLink, Box, Filter, Upload, Layers } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { GlbVariantManager } from "@/components/trade/admin/GlbVariantManager";
import { GlbBulkUpload } from "@/components/trade/admin/GlbBulkUpload";
import { CatalogGlbUpload } from "@/components/trade/admin/CatalogGlbUpload";

interface ProductRow {
  id: string;
  product_name: string;
  brand_name: string | null;
  image_url: string | null;
  glb_url: string | null;
  updated_at?: string | null;
}

type SortKey = "updated_desc" | "updated_asc" | "name_asc" | "name_desc";
const PAGE_SIZE = 24;

const TradeAdminGlbModels: React.FC = () => {
  const frenchCopy = useFrenchCopy();
  const { isAdmin, loading } = useAuth();

  const [search, setSearch] = useState("");
  const [withGlb, setWithGlb] = useState<ProductRow[]>([]);
  const [results, setResults] = useState<ProductRow[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<ProductRow | null>(null);
  const [bulkMode, setBulkMode] = useState(false);
  const [catalogMode, setCatalogMode] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const startUpload = () => {
    window.scrollTo({ top: 0, behavior: "auto" });
    setSearch("");
    setSelected(null);
    setBulkMode(false);
    setCatalogMode(false);
    setTimeout(() => searchInputRef.current?.focus(), 350);
  };

  const startBulkUpload = () => {
    window.scrollTo({ top: 0, behavior: "auto" });
    setSelected(null);
    setCatalogMode(false);
    setBulkMode(true);
  };

  const startCatalogUpload = () => {
    window.scrollTo({ top: 0, behavior: "auto" });
    setSelected(null);
    setBulkMode(false);
    setCatalogMode(true);
  };

  // Manager section state
  const [managerSearch, setManagerSearch] = useState("");
  const [managerBrand, setManagerBrand] = useState<string>("");
  const [managerSort, setManagerSort] = useState<SortKey>("updated_desc");
  const [managerPage, setManagerPage] = useState(1);
  useEffect(() => { setManagerPage(1); }, [managerSearch, managerBrand, managerSort]);

  // Left panel browse mode: products that already have a model, or the full
  // active catalogue A–Z so any product can be picked for a first upload.
  const [browseMode, setBrowseMode] = useState<"with3d" | "all">("with3d");
  const [allProducts, setAllProducts] = useState<ProductRow[]>([]);
  const [allLoaded, setAllLoaded] = useState(false);

  useEffect(() => {
    if (browseMode !== "all" || allLoaded) return;
    (async () => {
      const { data } = await supabase
        .from("trade_products")
        .select("id, product_name, brand_name, image_url, glb_url, updated_at")
        .eq("is_active", true)
        .order("product_name", { ascending: true })
        .limit(2000);
      setAllProducts((data as ProductRow[]) || []);
      setAllLoaded(true);
    })();
  }, [browseMode, allLoaded]);

  // Load products that already have a GLB (used by both sidebar and manager)
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("trade_products")
        .select("id, product_name, brand_name, image_url, glb_url, updated_at")
        .not("glb_url", "is", null)
        .order("updated_at", { ascending: false })
        .limit(500);
      setWithGlb((data as ProductRow[]) || []);
    })();
  }, [reloadKey]);

  // Debounced search
  useEffect(() => {
    if (!search.trim()) {
      setResults([]);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      const term = search.trim();
      const { data } = await supabase
        .from("trade_products")
        .select("id, product_name, brand_name, image_url, glb_url")
        .or(`product_name.ilike.%${term}%,brand_name.ilike.%${term}%`)
        .eq("is_active", true)
        .order("product_name", { ascending: true })
        .limit(25);
      setResults((data as ProductRow[]) || []);
      setSearching(false);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  // Per-product variants are managed inline by <GlbVariantManager />; this page
  // only owns product selection + library browsing. Removing a product's 3D
  // presence from the library (below) clears every uploaded variant.


  const handleRemove = async (row: ProductRow) => {
    if (!confirm(`Remove ALL 3D models from "${row.product_name}"? This deletes every uploaded variant.`)) return;
    // Delete every variant row. The AFTER trigger will null out trade_products.glb_url.
    const { error } = await supabase
      .from("trade_product_glb_variants")
      .delete()
      .eq("product_id", row.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    // Belt-and-braces: also clear the legacy column for products that were never
    // migrated (e.g. glb_url written before the variants table existed).
    await supabase.from("trade_products").update({ glb_url: null }).eq("id", row.id);
    toast.success(frenchCopy("All 3D models removed"));
    if (selected?.id === row.id) setSelected({ ...row, glb_url: null });
    setReloadKey((k) => k + 1);
  };

  const list = useMemo(
    () => (search.trim() ? results : browseMode === "all" ? allProducts : withGlb),
    [search, results, withGlb, browseMode, allProducts]
  );

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-muted-foreground"><FrenchText text={"Loading…"} /></div>;
  }
  if (!isAdmin) return <Navigate to="/trade" replace />;

  return (
    <>
      <Helmet>
        <title>{frenchCopy("3D Models · Trade Admin")}</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <div className="min-h-screen bg-background">
        <div className="max-w-6xl mx-auto px-6 py-10">
          <Link
            to="/trade/admin"
            className="inline-flex items-center gap-1 font-body text-[11px] uppercase tracking-[0.12em] text-muted-foreground hover:text-foreground mb-6"
          >
            <ChevronLeft size={14} /> <FrenchText text={"Back to Trade Admin"} /> </Link>

          <div className="flex items-start justify-between gap-6 flex-wrap mb-2">
            <h1 className="font-display text-3xl flex items-center gap-3">
              <Box size={22} /> <FrenchText text={"3D Models"} /> </h1>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={startUpload}
                className="inline-flex items-center gap-2 bg-foreground text-background font-body text-[12px] uppercase tracking-[0.14em] px-5 py-3 rounded-md hover:opacity-90 transition-opacity"
              >
                <Upload size={15} /> <FrenchText text={"Upload a 3D model"} /> </button>
              <button
                onClick={startBulkUpload}
                className={`inline-flex items-center gap-2 font-body text-[12px] uppercase tracking-[0.14em] px-5 py-3 rounded-md transition-colors ${
                  bulkMode
                    ? "bg-foreground text-background"
                    : "border border-foreground text-foreground hover:bg-foreground hover:text-background"
                }`}
              >
                <Layers size={15} /> <FrenchText text={"Bulk upload"} /> </button>
              <button
                onClick={startCatalogUpload}
                className={`inline-flex items-center gap-2 font-body text-[12px] uppercase tracking-[0.14em] px-5 py-3 rounded-md transition-colors ${
                  catalogMode
                    ? "bg-foreground text-background"
                    : "border border-foreground text-foreground hover:bg-foreground hover:text-background"
                }`}
              >
                <Box size={15} /> <FrenchText text={"Catalog upload"} /> </button>
            </div>
          </div>
          <p className="font-body text-sm text-muted-foreground mb-10 max-w-2xl">
            {catalogMode
              ? frenchCopy("Create a spatial catalog item or replace its model. Raw GLBs are optimized in your browser before upload.")
              : frenchCopy("Attach a 3D model per size variant (e.g. 2-seater vs 3-seater, or W 180 vs W 220). Upload .glb, .gltf, .3ds, or an .obj bundle — the trade product page and concierge tearsheet drawer will pick the right model automatically based on the size the user selects.")}
          </p>

          {catalogMode && <CatalogGlbUpload />}
          <div className={catalogMode ? "hidden" : "grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-10"}>
            {/* LEFT: search + list */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="font-body text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                  {search.trim() ? frenchCopy("Search results") : browseMode === "all" ? frenchCopy("All products A–Z") : frenchCopy("Products with a 3D model")}
                </label>
                {!search.trim() && (
                  <div className="flex gap-1 font-body text-[10px] uppercase tracking-[0.12em]">
                    <button
                      onClick={() => setBrowseMode("with3d")}
                      className={`px-2 py-1 rounded ${browseMode === "with3d" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
                    > <FrenchText text={"With 3D"} /> </button>
                    <button
                      onClick={() => setBrowseMode("all")}
                      className={`px-2 py-1 rounded ${browseMode === "all" ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"}`}
                    > <FrenchText text={"All A–Z"} /> </button>
                  </div>
                )}
              </div>
              <div className="relative mb-3">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={frenchCopy("Search product or brand…")}
                  className="w-full pl-9 pr-3 py-2 border border-border rounded-md bg-background font-body text-sm focus:outline-hidden focus:border-foreground/40"
                />
              </div>

              <div className="border border-border rounded-md divide-y divide-border max-h-[60vh] overflow-y-auto">
                {searching && (
                  <div className="px-3 py-4 text-muted-foreground text-sm flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" /> <FrenchText text={"Searching…"} /> </div>
                )}
                {!searching && browseMode === "all" && !allLoaded && !search.trim() && (
                  <div className="px-3 py-4 text-muted-foreground text-sm flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin" /> <FrenchText text={"Loading catalogue…"} /> </div>
                )}
                {!searching && list.length === 0 && (browseMode !== "all" || allLoaded || search.trim()) && (
                  <div className="px-3 py-6 text-muted-foreground text-sm text-center">
                    {search.trim() ? frenchCopy("No products match.") : browseMode === "all" ? frenchCopy("No active products.") : frenchCopy("No products have a 3D model yet.")}
                  </div>
                )}
                {list.map((row) => (
                  <button
                    key={row.id}
                    onClick={() => { setSelected(row); setBulkMode(false); setCatalogMode(false); }}
                    className={`w-full text-left flex items-center gap-3 px-3 py-2.5 hover:bg-muted/40 transition-colors ${
                      selected?.id === row.id ? "bg-muted/60" : ""
                    }`}
                  >
                    {row.image_url ? (
                      <img src={row.image_url} alt="" className="w-10 h-10 object-cover rounded border border-border" />
                    ) : (
                      <div className="w-10 h-10 rounded border border-border bg-muted" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="font-body text-sm truncate">{row.product_name}</div>
                      <div className="font-body text-[11px] text-muted-foreground truncate">{row.brand_name || "—"}</div>
                    </div>
                    {row.glb_url && (
                      <span className="font-body text-[10px] uppercase tracking-[0.12em] text-emerald-600"><FrenchText text={"3D"} /></span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* RIGHT: upload + preview */}
            <div>
              {bulkMode ? (
                <GlbBulkUpload onChange={() => setReloadKey((k) => k + 1)} />
              ) : !selected ? (
                <div className="border border-dashed border-border rounded-md p-10 text-center text-muted-foreground font-body text-sm"> <FrenchText text={"Select a product on the left to upload or replace its 3D model — or use Bulk upload to add several products for one designer at once."} /> </div>
              ) : (
                <GlbVariantManager
                  key={selected.id}
                  productId={selected.id}
                  productName={selected.product_name}
                  posterImageUrl={selected.image_url}
                  onChange={() => setReloadKey((k) => k + 1)}
                />
              )}
            </div>
          </div>

          {/* ============ GLB LIBRARY MANAGER ============ */}
          <div className={catalogMode ? "hidden" : "mt-16 border-t border-border pt-10"}>
            <div className="flex items-baseline justify-between mb-6 flex-wrap gap-3">
              <div>
                <h2 className="font-display text-2xl flex items-center gap-2">
                  <Box size={18} /> <FrenchText text={"GLB library"} /> </h2>
                <p className="font-body text-xs text-muted-foreground mt-1">
                  {withGlb.length} <FrenchText text={"product"} />{withGlb.length === 1 ? "" : frenchCopy("s")} <FrenchText text={"with a 3D model. Click a card to load it above for replacement or removal."} /> </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 mb-5">
              <div className="relative flex-1 min-w-[220px]">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="text"
                  value={managerSearch}
                  onChange={(e) => setManagerSearch(e.target.value)}
                  placeholder={frenchCopy("Filter by product name…")}
                  className="w-full pl-9 pr-3 py-2 border border-border rounded-md bg-background font-body text-sm focus:outline-hidden focus:border-foreground/40"
                />
              </div>
              <div className="relative min-w-[220px]">
                <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                <select
                  value={managerBrand}
                  onChange={(e) => setManagerBrand(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-border rounded-md bg-background font-body text-sm focus:outline-hidden focus:border-foreground/40 appearance-none"
                >
                  <option value=""><FrenchText text={"All brands"} /></option>
                  {Array.from(new Set(withGlb.map((r) => r.brand_name).filter(Boolean) as string[]))
                    .sort((a, b) => a.localeCompare(b))
                    .map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                </select>
              </div>
              <div className="relative min-w-[200px]">
                <select
                  value={managerSort}
                  onChange={(e) => setManagerSort(e.target.value as SortKey)}
                  className="w-full pl-3 pr-3 py-2 border border-border rounded-md bg-background font-body text-sm focus:outline-hidden focus:border-foreground/40 appearance-none"
                  aria-label={frenchCopy("Sort GLB library")}
                >
                  <option value="updated_desc"><FrenchText text={"Newest uploads first"} /></option>
                  <option value="updated_asc"><FrenchText text={"Oldest uploads first"} /></option>
                  <option value="name_asc"><FrenchText text={"Name A → Z"} /></option>
                  <option value="name_desc"><FrenchText text={"Name Z → A"} /></option>
                </select>
              </div>
              {(managerSearch || managerBrand) && (
                <button
                  onClick={() => { setManagerSearch(""); setManagerBrand(""); setManagerPage(1); }}
                  className="font-body text-[11px] uppercase tracking-[0.12em] text-muted-foreground hover:text-foreground px-3"
                > <FrenchText text={"Clear"} /> </button>
              )}
            </div>

            {(() => {
              const filtered = withGlb.filter((r) => {
                if (managerBrand && r.brand_name !== managerBrand) return false;
                if (managerSearch.trim()) {
                  const t = managerSearch.trim().toLowerCase();
                  const hay = `${r.product_name} ${r.brand_name || ""}`.toLowerCase();
                  if (!hay.includes(t)) return false;
                }
                return true;
              });

              const sorted = [...filtered].sort((a, b) => {
                switch (managerSort) {
                  case "name_asc":
                    return a.product_name.localeCompare(b.product_name);
                  case "name_desc":
                    return b.product_name.localeCompare(a.product_name);
                  case "updated_asc":
                    return (a.updated_at || "").localeCompare(b.updated_at || "");
                  case "updated_desc":
                  default:
                    return (b.updated_at || "").localeCompare(a.updated_at || "");
                }
              });

              const total = sorted.length;
              const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
              const page = Math.min(managerPage, totalPages);
              const start = (page - 1) * PAGE_SIZE;
              const pageRows = sorted.slice(start, start + PAGE_SIZE);

              if (total === 0) {
                return (
                  <div className="border border-dashed border-border rounded-md p-10 text-center text-muted-foreground font-body text-sm">
                    {withGlb.length === 0 ? frenchCopy("No products have a 3D model yet.") : frenchCopy("No models match the current filters.")}
                  </div>
                );
              }

              return (
                <>
                  <div className="flex items-center justify-between mb-3 font-body text-[11px] text-muted-foreground">
                    <span> <FrenchText text={"Showing"} /> {start + 1}–{Math.min(start + PAGE_SIZE, total)} <FrenchText text={"of"} /> {total}
                    </span>
                    <span className="uppercase tracking-[0.12em]"><FrenchText text={"Page"} /> {page} / {totalPages}</span>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {pageRows.map((row) => (
                      <div key={row.id} className={`group border rounded-md overflow-hidden transition-colors ${selected?.id === row.id ? "border-foreground" : "border-border hover:border-foreground/40"}`}>
                        <button
                          onClick={() => {
                            setSelected(row);
                            setBulkMode(false);
                            setCatalogMode(false);
                            window.scrollTo({ top: 0, behavior: "auto" });
                          }}
                          className="block w-full text-left"
                        >
                          <div className="relative aspect-square bg-muted">
                            {row.image_url ? (
                              <img src={row.image_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-muted-foreground"><Box size={22} /></div>
                            )}
                            <span className="absolute top-2 left-2 font-body text-[9px] uppercase tracking-[0.14em] bg-emerald-600 text-white px-1.5 py-0.5 rounded"><FrenchText text={"3D"} /></span>
                          </div>
                          <div className="p-3">
                            <div className="font-body text-sm truncate">{row.product_name}</div>
                            <div className="font-body text-[11px] text-muted-foreground truncate">{row.brand_name || "—"}</div>
                            {row.updated_at && (
                              <div className="font-body text-[10px] text-muted-foreground/70 mt-0.5">
                                {new Date(row.updated_at).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
                              </div>
                            )}
                          </div>
                        </button>
                        <div className="flex items-center justify-between px-3 pb-3 -mt-1">
                          <a
                            href={row.glb_url!}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-body text-[10px] text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
                          >
                            <ExternalLink size={11} /> <FrenchText text={"GLB"} /> </a>
                          <button
                            onClick={() => handleRemove(row)}
                            className="inline-flex items-center gap-1 font-body text-[10px] text-destructive hover:underline underline-offset-2"
                          >
                            <Trash2 size={11} /> <FrenchText text={"Remove"} /> </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {totalPages > 1 && (
                    <div className="flex items-center justify-center gap-2 mt-6">
                      <button
                        onClick={() => setManagerPage(1)}
                        disabled={page === 1}
                        className="px-2.5 py-1 border border-border rounded font-body text-xs disabled:opacity-40 hover:bg-muted/40"
                      > <FrenchText text={"« First"} /> </button>
                      <button
                        onClick={() => setManagerPage((p) => Math.max(1, p - 1))}
                        disabled={page === 1}
                        className="px-2.5 py-1 border border-border rounded font-body text-xs disabled:opacity-40 hover:bg-muted/40"
                      > <FrenchText text={"‹ Prev"} /> </button>
                      <span className="font-body text-xs text-muted-foreground px-2">
                        {page} / {totalPages}
                      </span>
                      <button
                        onClick={() => setManagerPage((p) => Math.min(totalPages, p + 1))}
                        disabled={page === totalPages}
                        className="px-2.5 py-1 border border-border rounded font-body text-xs disabled:opacity-40 hover:bg-muted/40"
                      > <FrenchText text={"Next ›"} /> </button>
                      <button
                        onClick={() => setManagerPage(totalPages)}
                        disabled={page === totalPages}
                        className="px-2.5 py-1 border border-border rounded font-body text-xs disabled:opacity-40 hover:bg-muted/40"
                      > <FrenchText text={"Last »"} /> </button>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>

      </div>
    </>
  );
};

export default TradeAdminGlbModels;
