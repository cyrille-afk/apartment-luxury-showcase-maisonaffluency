import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState, useEffect, useMemo, lazy, Suspense } from "react";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import { Helmet } from "react-helmet-async";
import { Link, useSearchParams } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { trackDownload } from "@/lib/trackDownload";
import { FileDown, Search, FolderOpen, FileText, BookOpen, FileSpreadsheet, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { brandInitial, ALPHABET } from "@/lib/resourceLetters";
import { isPrivateFileUrl, signPriceListUrl } from "@/lib/priceListStorage";
import SectionHero from "@/components/trade/SectionHero";
import BrandCarousel from "@/components/trade/BrandCarousel";
import { DocumentCardSkeleton } from "@/components/trade/skeletons";
import { useToolsBreadcrumbExtras } from "@/components/trade/ToolsBreadcrumb";
import { Button } from "@/components/ui/button";


const PdfThumbnail = lazy(() => import("@/components/trade/PdfThumbnail"));

interface TradeDocument {
  id: string;
  title: string;
  brand_name: string;
  document_type: string;
  file_url: string;
  storage_path?: string | null;
  file_size_bytes: number | null;
  cover_image_url: string | null;
  created_at: string;
}

const typeLabels: Record<string, string> = {
  tearsheet: "Tearsheet",
  catalogue: "Catalogue",
  pricelist: "Price List",
  specification: "Specification",
};

const formatFileSize = (bytes: number | null) => {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const TradeDocuments = () => {
  const frenchCopy = useFrenchCopy();
  const [documents, setDocuments] = useState<TradeDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [letter, setLetter] = useState<string | null>(null);
  const [viewOnly, setViewOnly] = useState<TradeDocument | null>(null);
  const [viewOnlySrc, setViewOnlySrc] = useState<string | null>(null);
  const [viewOnlyError, setViewOnlyError] = useState<string | null>(null);

  useEffect(() => {
    setViewOnlySrc(null); setViewOnlyError(null);
    if (!viewOnly) return;
    let objectUrl: string | null = null; let cancelled = false;
    (async () => {
      try {
        if (!viewOnly.storage_path) throw new Error("This price list is restricted to administrators.");
        const signed = await signPriceListUrl(viewOnly.storage_path);
        const blob = await (await fetch(signed)).blob();
        objectUrl = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
        if (!cancelled) setViewOnlySrc(objectUrl);
      } catch (e: any) { if (!cancelled) setViewOnlyError(e?.message || "Could not open this price list."); }
    })();
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [viewOnly]);
  const [searchParams, setSearchParams] = useSearchParams();
  const initialBrand = searchParams.get("brand") || "all";
  const [selectedBrand, setSelectedBrand] = useState(initialBrand);
  const [selectedType, setSelectedType] = useState("all");
  const [atelierNames, setAtelierNames] = useState<Set<string>>(new Set());
  const [mobileCarouselMode, setMobileCarouselMode] = useState<"ateliers" | "designers">("ateliers");

  useEffect(() => {
    let cancelled = false;
    const fetchData = async () => {
      setLoading(true);
      setLoadError(false);
      try {
      const [docsRes, designersRes] = await Promise.all([
        supabase
          .from("trade_documents")
          .select("*")
          .order("brand_name", { ascending: true })
          .order("sort_order", { ascending: true })
          .order("created_at", { ascending: true }),
        supabase
          .from("designers")
          .select("name, founder")
          .eq("is_published", true),
      ]);
      if (docsRes.error) throw docsRes.error;
      if (cancelled) return;
      setDocuments((docsRes.data as TradeDocument[]) || []);
      // Build atelier set from designers table:
      // 1. Any founder value (brands that have designers under them)
      // 2. Any name where founder === name (self-referencing atelier cards)
      const ateliers = new Set<string>();
      for (const d of designersRes.data || []) {
        if (d.founder) ateliers.add(d.founder);
      }
      // Also detect atelier-like brand names not yet in the designers table
      const atelierKeywords = ["editions", "collection", "atelier", "studio"];
      const docBrands = new Set((docsRes.data as TradeDocument[])?.map((doc) => doc.brand_name) || []);
      for (const brandName of docBrands) {
        if (!ateliers.has(brandName)) {
          const lower = brandName.toLowerCase();
          if (atelierKeywords.some((kw) => lower.includes(kw))) {
            ateliers.add(brandName);
          }
        }
      }
      setAtelierNames(ateliers);
      } catch {
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void fetchData();
    return () => { cancelled = true; };
  }, [retry]);

  useEffect(() => {
    setSelectedBrand(searchParams.get("brand") || "all");
  }, [searchParams]);

  const types = useMemo(() => [...new Set(documents.map((d) => d.document_type))].sort(), [documents]);

  // Build carousel entries split by atelier vs designer
  const { atelierEntries, designerEntries } = useMemo(() => {
    const map = new Map<string, { imageUrl: string | null; docCount: number }>();
    for (const doc of documents) {
      const existing = map.get(doc.brand_name);
      if (!existing) {
        map.set(doc.brand_name, { imageUrl: doc.cover_image_url, docCount: 1 });
      } else {
        existing.docCount++;
        if (!existing.imageUrl && doc.cover_image_url) {
          existing.imageUrl = doc.cover_image_url;
        }
      }
    }
    const ateliers: { name: string; docCount: number; pdfUrl?: string | null; isAtelier?: boolean }[] = [];
    const designers: { name: string; docCount: number; pdfUrl?: string | null }[] = [];
    for (const [name, info] of map) {
      if (atelierNames.has(name)) {
        ateliers.push({ name, ...info, isAtelier: true });
      } else {
        designers.push({ name, ...info });
      }
    }
    ateliers.sort((a, b) => a.name.localeCompare(b.name));
    designers.sort((a, b) => a.name.localeCompare(b.name));
    return { atelierEntries: ateliers, designerEntries: designers };
  }, [documents, atelierNames]);

  const filtered = useMemo(() => {
    return documents.filter((d) => {
      const matchesSearch = !search || d.title.toLowerCase().includes(search.toLowerCase()) || d.brand_name.toLowerCase().includes(search.toLowerCase());
      const matchesBrand = selectedBrand === "all" || d.brand_name === selectedBrand;
      const matchesType = selectedType === "all" || d.document_type === selectedType;
      const matchesLetter = !letter || brandInitial(d.brand_name) === letter;
      return matchesSearch && matchesBrand && matchesType && matchesLetter;
    });
  }, [documents, search, selectedBrand, selectedType, letter]);
  const lettersWithDocs = useMemo(() => new Set(documents.map((d) => brandInitial(d.brand_name))), [documents]);

  // Group by brand
  const grouped = useMemo(() => {
    const map = new Map<string, TradeDocument[]>();
    for (const doc of filtered) {
      const list = map.get(doc.brand_name) || [];
      list.push(doc);
      map.set(doc.brand_name, list);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  const handleCarouselSelect = (b: string) => {
    setSelectedBrand(b);
    const nextParams = new URLSearchParams(searchParams);
    if (b === "all") nextParams.delete("brand");
    else nextParams.set("brand", b);
    setSearchParams(nextParams, { replace: true });
  };

  const returnToResources = () => {
    setSelectedBrand("all");
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("brand");
    setSearchParams(nextParams, { replace: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Dynamic folder segment appended to the global Tools breadcrumb.
  useToolsBreadcrumbExtras(selectedBrand === "all" ? [] : [{ label: selectedBrand }]);

  const inputClass =
    "px-3 py-2 bg-background border border-border rounded-md font-body text-sm text-foreground focus:outline-hidden focus:ring-1 focus:ring-primary/30 transition-colors";


  return (
    <>
      <Helmet><title>Resources — Trade Portal — Maison Affluency</title></Helmet>
    <div className="mx-auto w-full max-w-5xl space-y-6 [@media(min-width:1440px)]:max-w-[min(90vw,1800px)]">


      <SectionHero
        section="documents"
        title={frenchCopy("Resources")}
        subtitle="Access Catalogues, Price lists and Spec Sheets when available, organised by Ateliers and Designers."
      />

      {/* Carousels */}
      {(atelierEntries.length > 0 || designerEntries.length > 0) && (
        <>
          {/* Desktop: two stacked carousels */}
          <div className="hidden sm:block space-y-4">
            {atelierEntries.length > 0 && (
              <BrandCarousel
                brands={atelierEntries}
                selectedBrand={selectedBrand}
                onSelect={handleCarouselSelect}
                label={
                  <p className="font-body text-[10px] text-muted-foreground uppercase tracking-[0.15em] mb-2">
                    <FrenchText text={"Ateliers · "} />{atelierEntries.length} <FrenchText text={" brands"} /></p>
                }
              />
            )}
            {designerEntries.length > 0 && (
              <BrandCarousel
                brands={designerEntries}
                selectedBrand={selectedBrand}
                onSelect={handleCarouselSelect}
                label={
                  <p className="font-body text-[10px] text-muted-foreground uppercase tracking-[0.15em] mb-2">
                    <FrenchText text={"Designers · "} />{designerEntries.length}
                  </p>
                }
              />
            )}
          </div>

          {/* Mobile: toggle between carousels */}
          <div className="sm:hidden space-y-3">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setMobileCarouselMode("ateliers")}
                className={cn(
                  "px-3 py-1.5 rounded-full font-body text-[10px] uppercase tracking-[0.12em] transition-all border",
                  mobileCarouselMode === "ateliers"
                    ? "bg-foreground text-background border-foreground"
                    : "bg-transparent text-muted-foreground border-border hover:border-foreground/40"
                )}
              >
                <FrenchText text={"Ateliers · "} />{atelierEntries.length}
              </button>
              <button
                onClick={() => setMobileCarouselMode("designers")}
                className={cn(
                  "px-3 py-1.5 rounded-full font-body text-[10px] uppercase tracking-[0.12em] transition-all border",
                  mobileCarouselMode === "designers"
                    ? "bg-foreground text-background border-foreground"
                    : "bg-transparent text-muted-foreground border-border hover:border-foreground/40"
                )}
              >
                <FrenchText text={"Designers · "} />{designerEntries.length}
              </button>
            </div>
            <BrandCarousel
              brands={mobileCarouselMode === "ateliers" ? atelierEntries : designerEntries}
              selectedBrand={selectedBrand}
              onSelect={handleCarouselSelect}
            />
          </div>
        </>
      )}

      {/* Filters: search + type only */}
      <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 sm:gap-3 mb-6">
        <div className="relative flex-1 min-w-0 sm:min-w-[200px] sm:max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            placeholder={frenchCopy("Search resources…")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${inputClass} pl-9 w-full text-[16px] sm:text-sm`}
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <select value={selectedType} onChange={(e) => setSelectedType(e.target.value)} className={`${inputClass} text-[16px] sm:text-sm`}>
          <option value="all"><FrenchText text={"All Types"} /></option>
          {types.map((t) => <option key={t} value={t}>{typeLabels[t] || t}</option>)}
        </select>
      </div>

      {/* A–Z: jump to makers by first letter */}
      <div role="group" aria-label={frenchCopy("Filter by first letter")} className="mb-6 -mt-3 flex flex-wrap gap-1">
        <button type="button" onClick={() => setLetter(null)} aria-pressed={!letter}
          className={cn("h-7 min-w-7 rounded border px-2 font-body text-[10px] uppercase tracking-wider transition-colors", !letter ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:text-foreground")}><FrenchText text={"All"} /></button>
        {ALPHABET.map((l) => {
          const has = lettersWithDocs.has(l);
          return (
            <button key={l} type="button" disabled={!has} onClick={() => setLetter(letter === l ? null : l)} aria-pressed={letter === l}
              className={cn("h-7 w-7 rounded border font-body text-[11px] transition-colors", letter === l ? "border-foreground bg-foreground text-background" : has ? "border-border text-foreground hover:bg-muted" : "border-transparent text-muted-foreground/40 cursor-not-allowed")}>{l}</button>
          );
        })}
      </div>

      {/* Content */}
      {downloadError && <p role="alert" className="font-body text-sm text-destructive">{downloadError}</p>}
      {loadError ? (
        <div role="alert" className="py-10 text-center">
          <p className="mb-3 font-body text-sm text-muted-foreground"><FrenchText text={"Resources could not load. Please try again."} /></p>
          <Button variant="outline" onClick={() => setRetry(value => value + 1)}><FrenchText text={"Try again"} /></Button>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 md:grid-cols-[repeat(auto-fill,minmax(320px,1fr))]">
          {Array.from({ length: 8 }).map((_, i) => <DocumentCardSkeleton key={i} />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-dashed border-border rounded-lg p-16 text-center">
          <FolderOpen className="h-8 w-8 text-muted-foreground/40 mx-auto mb-3" />
          <p className="font-body text-sm text-muted-foreground">
            {documents.length === 0
              ? frenchCopy("No documents have been uploaded yet. Documents will appear here once an admin adds them.")
              : frenchCopy("No documents match your search criteria.")}
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {grouped.map(([brand, docs]) => (
            <div key={brand}>
              <h2 className="font-display text-base text-foreground mb-3 flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-muted-foreground" />
                {brand}
                <span className="font-body text-[10px] text-muted-foreground uppercase tracking-wider ml-1">
                  {docs.length} {docs.length === 1 ? frenchCopy("file") : frenchCopy("files")}
                </span>
              </h2>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 md:grid-cols-[repeat(auto-fill,minmax(320px,1fr))]">
                {docs.map((doc) => {
                  const isPdf = !isPrivateFileUrl(doc.file_url) && doc.file_url.toLowerCase().endsWith(".pdf");
                  return (
                    <Button variant="ghost"
                      key={doc.id}
                      disabled={downloading !== null}
                      onClick={async (e) => {
                        e.preventDefault();
                        // Price lists are admin-only and view-only: never downloaded.
                        if (doc.document_type === "pricelist") { setViewOnly(doc); return; }
                        setDownloading(doc.id);
                        setDownloadError(null);
                        try {
                          const res = await fetch(doc.file_url, { signal: AbortSignal.timeout(120000) });
                          if (!res.ok) throw new Error("Document unavailable");
                          const blob = await res.blob();
                          if (!blob.size) throw new Error("Empty document");
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          a.href = url;
                          const ext = doc.file_url.split(".").pop()?.split("?")[0] || "pdf";
                          a.download = `${doc.brand_name} — ${doc.title}.${ext}`;
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          window.setTimeout(() => URL.revokeObjectURL(url), 60000);
                          trackDownload(doc.id);
                        } catch {
                          setDownloadError(`${doc.title} could not download. Please try again.`);
                        } finally {
                          setDownloading(null);
                        }
                      }}
                      className="group block h-auto whitespace-normal p-0 text-left border border-border rounded-lg overflow-hidden hover:border-foreground/20 hover:shadow-sm transition-all cursor-pointer"
                    >
                      {/* Cover thumbnail */}
                      <div className="aspect-[3/4] bg-muted/20 relative overflow-hidden">
                        {doc.cover_image_url ? (
                          <img src={doc.cover_image_url} alt={doc.title} className="w-full h-full object-cover" />
                        ) : isPdf ? (
                          <Suspense
                            fallback={
                              <div className="w-full h-full flex items-center justify-center">
                                <DotCircleLoader size="sm" />
                              </div>
                            }
                          >
                            <PdfThumbnail url={doc.file_url} alt={doc.title} className="w-full h-full" />
                          </Suspense>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <FileText className="h-10 w-10 text-muted-foreground/20" />
                          </div>
                        )}
                        {/* Download overlay */}
                        <div className="absolute inset-0 bg-foreground/0 group-hover:bg-foreground/10 transition-colors flex items-center justify-center">
                          <div className="opacity-0 group-hover:opacity-100 transition-opacity p-3 rounded-full bg-[hsl(var(--pdf-red))] text-white shadow-lg">
                            <FileDown className="h-5 w-5" />
                          </div>
                        </div>
                      </div>
                      {/* Info */}
                      <div className="p-3">
                        <p className="font-body text-sm text-foreground truncate leading-tight">{doc.title}</p>
                        {downloading === doc.id && <p role="status" className="mt-1 font-body text-xs text-muted-foreground"><FrenchText text={"Downloading…"} /></p>}
                        <p className="font-body text-[10px] text-muted-foreground mt-0.5">
                          {typeLabels[doc.document_type] || doc.document_type}
                          {doc.file_size_bytes ? ` · ${formatFileSize(doc.file_size_bytes)}` : ""}
                        </p>
                      </div>
                    </Button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
      <Dialog open={!!viewOnly} onOpenChange={(o) => !o && setViewOnly(null)}>
        <DialogContent className="max-w-5xl" onContextMenu={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="font-display">{viewOnly?.brand_name} — {viewOnly?.title}</DialogTitle>
            <DialogDescription><FrenchText text={"Restricted price list · view only, admins only. Downloading and printing are disabled here."} /></DialogDescription>
          </DialogHeader>
          {viewOnly && viewOnlySrc && (
            <iframe title={viewOnly.title} src={`${viewOnlySrc}#toolbar=0&navpanes=0`} className="h-[75vh] w-full rounded border border-border" />
          )}
          {viewOnly && !viewOnlySrc && (
            <div className="flex h-[75vh] w-full items-center justify-center rounded border border-border">
              {viewOnlyError ? <p className="font-body text-sm text-muted-foreground">{viewOnlyError}</p> : <DotCircleLoader size="sm" />}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default TradeDocuments;
