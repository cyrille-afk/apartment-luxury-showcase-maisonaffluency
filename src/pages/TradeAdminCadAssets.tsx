import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useMemo, useState } from "react";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import { Helmet } from "react-helmet-async";
import { Navigate, Link } from "@/lib/router-compat";
import { ChevronLeft, Plus, Trash2, Loader2, Search, Save, FileBox, Eye, Download, X, ExternalLink, Copy, Pencil } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import CloudUpload from "@/components/trade/CloudUpload";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

type Format = "dwg" | "dxf" | "3ds" | "skp" | "rfa" | "obj" | "fbx" | "step" | "iges";
const FORMATS: Format[] = ["dwg", "dxf", "3ds", "skp", "rfa", "obj", "fbx", "step", "iges"];

interface CadAsset {
  id: string;
  product_id: string;
  variant_label: string | null;
  file_url: string;
  file_format: string;
  file_size_bytes: number | null;
  version: string | null;
  is_active: boolean;
  created_at: string;
}

interface ProductLite {
  id: string;
  product_name: string;
  brand_name: string | null;
}

interface CadAssetWithProduct extends CadAsset {
  product?: ProductLite | null;
}

const TradeAdminCadAssets = () => {
  const frenchCopy = useFrenchCopy();
  const { isAdmin, loading } = useAuth();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [products, setProducts] = useState<ProductLite[]>([]);
  const [productId, setProductId] = useState<string | null>(null);
  const [assets, setAssets] = useState<CadAsset[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(false);
  const [allAssets, setAllAssets] = useState<CadAssetWithProduct[]>([]);
  const [loadingAll, setLoadingAll] = useState(true);
  const [globalFilter, setGlobalFilter] = useState("");
  const [variantFilter, setVariantFilter] = useState<string>("");
  const [versionFilter, setVersionFilter] = useState<string>("");
  const [previewAsset, setPreviewAsset] = useState<CadAssetWithProduct | null>(null);

  const loadAllAssets = async () => {
    setLoadingAll(true);
    const { data: rows } = await supabase
      .from("trade_product_cad_assets")
      .select("*")
      .order("created_at", { ascending: false });
    const list = (rows as CadAsset[]) || [];
    const ids = Array.from(new Set(list.map((a) => a.product_id)));
    let productMap = new Map<string, ProductLite>();
    if (ids.length > 0) {
      const { data: prods } = await supabase
        .from("trade_products")
        .select("id, product_name, brand_name")
        .in("id", ids);
      for (const p of (prods as ProductLite[]) || []) productMap.set(p.id, p);
    }
    setAllAssets(list.map((a) => ({ ...a, product: productMap.get(a.product_id) || null })));
    setLoadingAll(false);
  };

  useEffect(() => { loadAllAssets(); }, []);

  // Add-form state
  const [variantLabel, setVariantLabel] = useState("");
  const [version, setVersion] = useState("");
  const [format, setFormat] = useState<Format>("dwg");
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);
  const [pendingSize, setPendingSize] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // Search products
  useEffect(() => {
    let cancelled = false;
    const q = search.trim();
    if (q.length < 2) { setProducts([]); return; }
    (async () => {
      const { data } = await supabase
        .from("trade_products")
        .select("id, product_name, brand_name")
        .or(`product_name.ilike.%${q}%,brand_name.ilike.%${q}%`)
        .eq("is_active", true)
        .limit(25);
      if (!cancelled) setProducts((data as ProductLite[]) || []);
    })();
    return () => { cancelled = true; };
  }, [search]);

  const loadAssets = async (pid: string) => {
    setLoadingAssets(true);
    const { data } = await supabase
      .from("trade_product_cad_assets")
      .select("*")
      .eq("product_id", pid)
      .order("variant_label", { ascending: true, nullsFirst: true })
      .order("file_format", { ascending: true });
    setAssets((data as CadAsset[]) || []);
    setLoadingAssets(false);
  };

  useEffect(() => {
    if (productId) loadAssets(productId);
    else setAssets([]);
  }, [productId]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) || null,
    [products, productId]
  );

  const handleUploaded = (urls: string[]) => {
    if (urls[0]) {
      setPendingUrl(urls[0]);
      // Try to infer format from extension
      const ext = urls[0].split(".").pop()?.toLowerCase() as Format | undefined;
      if (ext && FORMATS.includes(ext)) setFormat(ext);
    }
  };

  const handleAdd = async () => {
    if (!productId || !pendingUrl) return;
    setSaving(true);
    const { error } = await supabase.from("trade_product_cad_assets").insert({
      product_id: productId,
      variant_label: variantLabel.trim() || null,
      file_url: pendingUrl,
      file_format: format,
      file_size_bytes: pendingSize,
      version: version.trim() || null,
      is_active: true,
    });
    setSaving(false);
    if (error) {
      toast({ title: frenchCopy("Failed to add asset"), description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: frenchCopy("CAD asset added") });
    setVariantLabel("");
    setVersion("");
    setPendingUrl(null);
    setPendingSize(null);
    loadAssets(productId);
    loadAllAssets();
  };

  const handleToggleActive = async (asset: CadAsset) => {
    const { error } = await supabase
      .from("trade_product_cad_assets")
      .update({ is_active: !asset.is_active })
      .eq("id", asset.id);
    if (error) {
      toast({ title: frenchCopy("Update failed"), description: error.message, variant: "destructive" });
      return;
    }
    if (productId) loadAssets(productId);
    loadAllAssets();
  };

  const handleEditUrl = async (asset: CadAsset) => {
    const next = window.prompt("New file URL:", asset.file_url);
    if (!next || next.trim() === "" || next.trim() === asset.file_url) return;
    const { error } = await supabase
      .from("trade_product_cad_assets")
      .update({ file_url: next.trim() })
      .eq("id", asset.id);
    if (error) {
      toast({ title: frenchCopy("Update failed"), description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: frenchCopy("File URL updated") });
    if (productId) loadAssets(productId);
    loadAllAssets();
  };

  const handleDelete = async (asset: CadAsset) => {
    if (!confirm("Delete this CAD asset? This cannot be undone.")) return;
    const { error } = await supabase
      .from("trade_product_cad_assets")
      .delete()
      .eq("id", asset.id);
    if (error) {
      toast({ title: frenchCopy("Delete failed"), description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: frenchCopy("Asset deleted") });
    if (productId) loadAssets(productId);
    loadAllAssets();
  };

  if (loading) return null;
  if (!isAdmin) return <Navigate to="/trade" replace />;

  // Group assets by variant_label
  const groups = new Map<string, CadAsset[]>();
  for (const a of assets) {
    const key = a.variant_label || "__default__";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(a);
  }

  return (
    <>
      <Helmet><title>{frenchCopy("CAD & 3D Assets — Admin — Maison Affluency")}</title></Helmet>
      <div className="max-w-5xl space-y-6">
        <Link to="/trade/admin" className="inline-flex items-center gap-1 font-body text-xs text-muted-foreground hover:text-foreground">
          <ChevronLeft className="h-3.5 w-3.5" /> <FrenchText text={"Back to Admin"} /> </Link>

        <header>
          <div className="flex items-center gap-2 mb-1">
            <FileBox className="h-5 w-5 text-primary" />
            <h1 className="font-display text-2xl text-foreground"><FrenchText text={"CAD & 3D Assets"} /></h1>
          </div>
          <p className="font-body text-xs text-muted-foreground"> <FrenchText text={"Upload .dwg, .rfa, .skp, .obj and other CAD/3D files per product, optionally per variant (size, finish, configuration). Trade users see active assets on the product spec sheet."} /> </p>
        </header>

        {/* All assets table */}
        <section className="border border-border rounded-md p-4 bg-card/40 space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h2 className="font-display text-sm text-foreground"><FrenchText text={"All uploaded assets ("} />{allAssets.length})</h2>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="text"
                  value={globalFilter}
                  onChange={(e) => setGlobalFilter(e.target.value)}
                  placeholder={frenchCopy("Filter by product, brand, variant, format…")}
                  className="w-72 max-w-full pl-8 pr-3 py-1.5 rounded-md border border-border bg-background font-body text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-hidden focus:border-foreground/30"
                />
              </div>
              <select
                value={variantFilter}
                onChange={(e) => setVariantFilter(e.target.value)}
                className="px-2 py-1.5 rounded-md border border-border bg-background font-body text-xs text-foreground focus:outline-hidden focus:border-foreground/30"
                aria-label={frenchCopy("Filter by variant")}
              >
                <option value=""><FrenchText text={"All variants"} /></option>
                {Array.from(new Set(allAssets.map((a) => a.variant_label || "")))
                  .sort()
                  .map((v) => (
                    <option key={v || "__default__"} value={v || "__default__"}>
                      {v || "Default"}
                    </option>
                  ))}
              </select>
              <select
                value={versionFilter}
                onChange={(e) => setVersionFilter(e.target.value)}
                className="px-2 py-1.5 rounded-md border border-border bg-background font-body text-xs text-foreground focus:outline-hidden focus:border-foreground/30"
                aria-label={frenchCopy("Filter by version")}
              >
                <option value=""><FrenchText text={"All versions"} /></option>
                {Array.from(new Set(allAssets.map((a) => a.version || "")))
                  .sort()
                  .map((v) => (
                    <option key={v || "__none__"} value={v || "__none__"}>
                      {v || "—"}
                    </option>
                  ))}
              </select>
            </div>
          </div>
          {loadingAll ? (
            <p className="font-body text-xs text-muted-foreground"><FrenchText text={"Loading…"} /></p>
          ) : allAssets.length === 0 ? (
            <p className="font-body text-xs text-muted-foreground"><FrenchText text={"No CAD/3D files have been uploaded yet."} /></p>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border/60">
              <table className="w-full text-left">
                <thead className="bg-muted/40">
                  <tr className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                    <th className="px-3 py-2 font-medium"><FrenchText text={"Product"} /></th>
                    <th className="px-3 py-2 font-medium"><FrenchText text={"Variant"} /></th>
                    <th className="px-3 py-2 font-medium"><FrenchText text={"Format"} /></th>
                    <th className="px-3 py-2 font-medium"><FrenchText text={"Version"} /></th>
                    <th className="px-3 py-2 font-medium"><FrenchText text={"File"} /></th>
                    <th className="px-3 py-2 font-medium text-center"><FrenchText text={"Active"} /></th>
                    <th className="px-3 py-2 font-medium text-right"><FrenchText text={"Actions"} /></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {allAssets
                    .filter((a) => {
                      if (variantFilter) {
                        const v = a.variant_label || "__default__";
                        if (v !== variantFilter) return false;
                      }
                      if (versionFilter) {
                        const v = a.version || "__none__";
                        if (v !== versionFilter) return false;
                      }
                      const q = globalFilter.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        (a.product?.product_name || "").toLowerCase().includes(q) ||
                        (a.product?.brand_name || "").toLowerCase().includes(q) ||
                        (a.variant_label || "").toLowerCase().includes(q) ||
                        a.file_format.toLowerCase().includes(q) ||
                        (a.version || "").toLowerCase().includes(q)
                      );
                    })
                    .map((a) => (
                      <tr key={a.id} className="font-body text-xs text-foreground bg-background hover:bg-muted/20">
                        <td className="px-3 py-2 min-w-[180px]">
                          <button
                            type="button"
                            onClick={() => setProductId(a.product_id)}
                            className="text-left hover:underline"
                            title={frenchCopy("Select this product")}
                          >
                            <div className="truncate max-w-[240px]">{a.product?.product_name || <span className="text-muted-foreground italic"><FrenchText text={"Unknown product"} /></span>}</div>
                            {a.product?.brand_name && (
                              <div className="text-[10px] text-muted-foreground truncate max-w-[240px]">{a.product.brand_name}</div>
                            )}
                          </button>
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">
                          {a.variant_label || <span className="italic"><FrenchText text={"Default"} /></span>}
                        </td>
                        <td className="px-3 py-2 uppercase tracking-wider">.{a.file_format}</td>
                        <td className="px-3 py-2 text-muted-foreground">{a.version || "—"}</td>
                        <td className="px-3 py-2 max-w-[200px]">
                          <a
                            href={a.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] text-muted-foreground hover:text-foreground truncate block"
                          >
                            {a.file_url.split("/").pop()}
                          </a>
                        </td>
                        <td className="px-3 py-2 text-center">
                          <label className="inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={a.is_active}
                              onChange={() => handleToggleActive(a)}
                              className="h-3.5 w-3.5 accent-primary"
                            />
                          </label>
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => a.is_active && setPreviewAsset(a)}
                            disabled={!a.is_active}
                            className="p-1.5 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-muted-foreground"
                            title={a.is_active ? frenchCopy("Preview") : frenchCopy("Preview unavailable — asset is inactive")}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(a)}
                            className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                            title={frenchCopy("Delete")}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Preview modal */}
        <Dialog open={!!previewAsset && !!previewAsset.is_active} onOpenChange={(open) => !open && setPreviewAsset(null)}>
          <DialogContent className="max-w-lg">
            {previewAsset && (
              <>
                <DialogHeader>
                  <DialogTitle className="font-display flex items-center gap-2">
                    <FileBox className="h-4 w-4 text-primary" />
                    {previewAsset.product?.product_name || "Unknown product"}
                  </DialogTitle>
                  <DialogDescription className="font-body text-xs">
                    {previewAsset.product?.brand_name}
                    {previewAsset.variant_label ? ` · ${previewAsset.variant_label}` : ""}
                  </DialogDescription>
                </DialogHeader>

                <dl className="grid grid-cols-2 gap-3 mt-2">
                  <div>
                    <dt className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground"><FrenchText text={"Format"} /></dt>
                    <dd className="font-body text-xs text-foreground uppercase tracking-wider">.{previewAsset.file_format}</dd>
                  </div>
                  <div>
                    <dt className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground"><FrenchText text={"Size"} /></dt>
                    <dd className="font-body text-xs text-foreground">
                      {previewAsset.file_size_bytes
                        ? previewAsset.file_size_bytes < 1024 * 1024
                          ? `${(previewAsset.file_size_bytes / 1024).toFixed(0)} KB`
                          : `${(previewAsset.file_size_bytes / (1024 * 1024)).toFixed(2)} MB`
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground"><FrenchText text={"Version"} /></dt>
                    <dd className="font-body text-xs text-foreground">{previewAsset.version || "—"}</dd>
                  </div>
                  <div>
                    <dt className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground"><FrenchText text={"Uploaded"} /></dt>
                    <dd className="font-body text-xs text-foreground">
                      {new Date(previewAsset.created_at).toLocaleDateString(undefined, {
                        year: "numeric", month: "short", day: "numeric",
                      })}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground"><FrenchText text={"Status"} /></dt>
                    <dd className="font-body text-xs text-foreground">
                      {previewAsset.is_active ? (
                        <span className="text-primary"><FrenchText text={"● Active"} /></span>
                      ) : (
                        <span className="text-muted-foreground"><FrenchText text={"○ Inactive"} /></span>
                      )}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground"><FrenchText text={"File link"} /></dt>
                    <dd className="font-body text-[11px] text-muted-foreground break-all flex items-start gap-2">
                      <span className="flex-1">{previewAsset.file_url}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(previewAsset.file_url);
                          toast({ title: "Link copied" });
                        }}
                        className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted/40 shrink-0"
                        title={frenchCopy("Copy link")}
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    </dd>
                  </div>
                </dl>

                <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-border mt-2">
                  <a
                    href={previewAsset.file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-primary-foreground font-body text-xs hover:bg-primary/90 transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> <FrenchText text={"Open"} /> </a>
                  <a
                    href={previewAsset.file_url}
                    download
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-background text-foreground font-body text-xs hover:border-foreground/30 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" /> <FrenchText text={"Download"} /> </a>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* Product picker */}
        <section className="border border-border rounded-md p-4 bg-card/40 space-y-3">
          <label className="block font-body text-xs uppercase tracking-[0.18em] text-muted-foreground"><FrenchText text={"Product"} /></label>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={frenchCopy("Search by product or brand…")}
              className="w-full pl-8 pr-3 py-2 rounded-md border border-border bg-background font-body text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-hidden focus:border-foreground/30"
            />
          </div>
          {products.length > 0 && (
            <ul className="max-h-56 overflow-auto rounded-md border border-border/60 divide-y divide-border/60">
              {products.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => { setProductId(p.id); setSearch(""); setProducts([]); }}
                    className="w-full text-left px-3 py-2 hover:bg-muted/40 flex items-center justify-between gap-2"
                  >
                    <span className="font-body text-xs text-foreground truncate">{p.product_name}</span>
                    <span className="font-body text-[10px] text-muted-foreground shrink-0">{p.brand_name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {selectedProduct && (
            <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-md bg-primary/5 border border-primary/20">
              <div className="min-w-0">
                <p className="font-display text-sm text-foreground truncate">{selectedProduct.product_name}</p>
                <p className="font-body text-[10px] text-muted-foreground truncate">{selectedProduct.brand_name}</p>
              </div>
              <button
                type="button"
                onClick={() => setProductId(null)}
                className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground hover:text-foreground"
              > <FrenchText text={"Change"} /> </button>
            </div>
          )}
        </section>

        {productId && (
          <>
            {/* Add new asset */}
            <section className="border border-border rounded-md p-4 bg-card/40 space-y-3">
              <h2 className="font-display text-sm text-foreground flex items-center gap-2">
                <Plus className="h-3.5 w-3.5 text-primary" /> <FrenchText text={"Add CAD / 3D File"} /> </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-1"><FrenchText text={"Variant label (optional)"} /></label>
                  <input
                    type="text"
                    value={variantLabel}
                    onChange={(e) => setVariantLabel(e.target.value)}
                    placeholder={frenchCopy("e.g. 200 cm — Walnut")}
                    className="w-full px-3 py-2 rounded-md border border-border bg-background font-body text-xs text-foreground"
                  />
                </div>
                <div>
                  <label className="block font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-1"><FrenchText text={"Format"} /></label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as Format)}
                    className="w-full px-3 py-2 rounded-md border border-border bg-background font-body text-xs text-foreground"
                  >
                    {FORMATS.map((f) => (
                      <option key={f} value={f}>.{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-1"><FrenchText text={"Version (optional)"} /></label>
                  <input
                    type="text"
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    placeholder={frenchCopy("e.g. v2024.1")}
                    className="w-full px-3 py-2 rounded-md border border-border bg-background font-body text-xs text-foreground"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <CloudUpload
                  folder="cad-assets"
                  accept=".dwg,.dxf,.3ds,.skp,.rfa,.obj,.fbx,.step,.stp,.iges,.igs,application/octet-stream"
                  maxSizeMB={100}
                  label={pendingUrl ? "Replace file" : "Upload CAD/3D file"}
                  onUpload={handleUploaded}
                />
                {pendingUrl && (
                  <span className="font-body text-[10px] text-muted-foreground truncate max-w-[280px]"> <FrenchText text={"Ready:"} /> {pendingUrl.split("/").pop()}
                  </span>
                )}
                <button
                  type="button"
                  disabled={!pendingUrl || saving}
                  onClick={handleAdd}
                  className="ml-auto inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground font-body text-xs disabled:opacity-50 disabled:pointer-events-none hover:bg-primary/90 transition-colors"
                >
                  {saving ? <DotCircleLoader size="sm" className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />} <FrenchText text={"Save asset"} /> </button>
              </div>
            </section>

            {/* Existing assets */}
            <section className="border border-border rounded-md p-4 bg-card/40">
              <h2 className="font-display text-sm text-foreground mb-3"><FrenchText text={"Existing assets ("} />{assets.length})</h2>
              {loadingAssets ? (
                <p className="font-body text-xs text-muted-foreground"><FrenchText text={"Loading…"} /></p>
              ) : assets.length === 0 ? (
                <p className="font-body text-xs text-muted-foreground"><FrenchText text={"No CAD/3D files yet."} /></p>
              ) : (
                <div className="space-y-4">
                  {Array.from(groups.entries()).map(([variant, list]) => (
                    <div key={variant}>
                      <p className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-1.5">
                        {variant === "__default__" ? frenchCopy("Default (all variants)") : variant}
                      </p>
                      <ul className="divide-y divide-border/60 rounded-md border border-border/60 overflow-hidden">
                        {list.map((a) => (
                          <li key={a.id} data-testid={`cad-asset-row-${a.id}`} className="flex items-center gap-3 px-3 py-2 bg-background">
                            <span className="font-body text-xs text-foreground uppercase tracking-wider w-14 shrink-0">.{a.file_format}</span>
                            {a.version && (
                              <span className="font-body text-[10px] text-muted-foreground shrink-0">{a.version}</span>
                            )}
                            <a
                              href={a.file_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-testid={`file-url-link-${a.id}`}
                              className="font-body text-[11px] text-muted-foreground truncate hover:text-foreground min-w-0 flex-1"
                            >
                              {a.file_url.split("/").pop()}
                            </a>
                            <label className="flex items-center gap-1.5 shrink-0 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={a.is_active}
                                onChange={() => handleToggleActive(a)}
                                data-testid={`active-toggle-${a.id}`}
                                className="h-3 w-3 accent-primary"
                              />
                              <span className="font-body text-[10px] text-muted-foreground"><FrenchText text={"Active"} /></span>
                            </label>
                            <button
                              type="button"
                              onClick={() => handleEditUrl(a)}
                              data-testid={`edit-url-${a.id}`}
                              className="p-1.5 rounded-md text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors shrink-0"
                              title={frenchCopy("Edit file URL")}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(a)}
                              className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
                              title={frenchCopy("Delete")}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </>
  );
};

export default TradeAdminCadAssets;
