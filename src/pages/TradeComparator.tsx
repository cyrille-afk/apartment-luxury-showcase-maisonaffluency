import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { buildComparisonPdf, comparisonImage, COMPARISON_COVER_LAYOUTS, comparisonCoverLayout } from "@/lib/comparisonPdf";
import { comparatorSwatchesQueryOptions } from "@/hooks/useComparatorSwatches";
import { comparatorSwatches } from "@/lib/comparatorSwatches";
import { downloadBlob } from "@/lib/furnishingSchedulePdf";
import { supabase } from "@/integrations/supabase/client";
import { useEffect, useRef, useState } from "react";
import { Search, X, Heart, Check, ChevronDown, Bookmark, Link2, FileDown, Trash2, FolderOpen, FilePenLine, Eye, Tags } from "lucide-react";
import { PdfViewerDialog } from "@/components/trade/PdfViewerDialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useTradePriceMode } from "@/components/trade/TradePriceToggle";
import { useTradeProducts } from "@/hooks/useTradeProducts";
import { useTradeProductPricing } from "@/hooks/useTradeProductPricing";
import type { TradeProduct } from "@/lib/tradeProducts";
import { comparatorDesignerGroups, comparatorPrices, comparatorDetails, fetchComparatorDetails, resolvePublicUrlsByPickIds } from "@/lib/comparatorCatalogue";
import { useAuth } from "@/hooks/useAuth";
import { ProjectPicker } from "@/components/trade/ProjectPicker";
import { useTradeDisplayCurrency } from "@/hooks/useTradeDisplayCurrency";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { COMPARATOR_CURRENCIES, comparatorCurrency, convertComparatorCents, formatMoney, type ComparatorCurrency, type ComparatorRates } from "@/lib/comparatorCurrency";
import { useSearchParams } from "@/lib/router-compat";
import { useComparatorDraft } from "@/hooks/useComparatorDraft";
import { ProductComparisonTable } from "@/components/trade/ProductComparisonTable";
import DesignerNoteToolbar from "@/components/trade/DesignerNoteToolbar";
import { ComparatorSelectionDrawer } from "@/components/trade/ComparatorSelectionDrawer";
import { filterComparatorDraftByLetter, searchComparatorDraft, restoreSavedComparison, type ComparisonCoverEdits } from "@/lib/comparatorDraft";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ComparatorExportDialog } from "@/components/trade/ComparatorExportDialog";
import { comparatorExportFields, comparatorExportValues, defaultComparatorExportOptions, type ComparatorExportOptions } from "@/lib/comparatorExport";

// Server-synced rates only (refreshed by the currency sync job); no bundled fallback.
function useComparatorRates() {
  return useQuery({
    queryKey: ["comparator-fx-rates"],
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from("currency_rates").select("base_currency,target_currency,rate,last_updated_at");
      if (error) throw error;
      const rates: ComparatorRates = {}; let updated = 0;
      for (const row of data ?? []) {
        const rate = Number(row.rate);
        if (!(rate > 0)) continue;
        rates[`${row.base_currency}_${row.target_currency}`] = rate;
        updated = Math.max(updated, Date.parse(row.last_updated_at) || 0);
      }
      return { rates, updatedAt: updated || null };
    },
  });
}

function ComparisonPrice({ product, net, currency }: { product: TradeProduct | null; net: boolean; currency: ComparatorCurrency }) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { discountPct } = useTradePriceMode();
  const { data, isLoading, isError } = useTradeProductPricing(product?.id);
  const fx = useComparatorRates();
  if (!product) return <>—</>;
  if (isLoading) return <><FrenchText text={"Loading…"} /></>;
  if (isError) return <><FrenchText text={"Pricing unavailable"} /></>;
  if (!data) return <><FrenchText text={"Price upon Request"} /></>;
  const prices = comparatorPrices(data, discountPct);
  const cents = net ? prices.trade : prices.retail;
  if (cents === null) return <><FrenchText text={"Price upon Request"} /></>;
  const prefix = data.price_prefix ? `${data.price_prefix} ` : "";
  const source = data.currency || "EUR";
  const original = `${prefix}${formatMoney(cents, source)}`;
  if (source === currency) return <span className="font-semibold">{original}</span>;
  const converted = fx.data ? convertComparatorCents(cents, source, currency, fx.data.rates) : null;
  if (converted === null) return <span className="flex flex-col gap-0.5"><span className="font-semibold">{original}</span><span className="text-xs font-normal text-muted-foreground">{fx.isLoading ? frenchCopy("Converting…") : frenchTemplate("__MA_VALUE_0__ conversion unavailable", [currency])}</span></span>;
  return <span className="flex flex-col gap-0.5"><span className="font-semibold">{prefix}{formatMoney(converted, currency)}</span><span className="text-xs font-normal text-muted-foreground"><FrenchText text={"Original: "} />{original}</span></span>;
}

export default function TradeComparator() {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { user } = useAuth();
  const [displayPref, setDisplayPref] = useTradeDisplayCurrency();
  const displayCurrency = comparatorCurrency(displayPref);
  const fxRates = useComparatorRates();
  const { liveProducts, isLoading: catalogueLoading } = useTradeProducts();
  const [params, setParams] = useSearchParams();
  const requestedShortlist = params.get("shortlist");
  const { draft, setDraft, ready: draftReady, hasStoredDraft } = useComparatorDraft(user?.id, requestedShortlist);
  const { search, compareList, letter, source, shortlistName } = draft;
  const openDesigners = new Set(draft.openDesigners);
  const setSearch = (search: string) => { setSelectionExpanded(true); setDraft(d => searchComparatorDraft(d, search)); };
  const setLetter = (letter: string) => { setSelectionExpanded(true); setDraft(d => filterComparatorDraftByLetter(d, letter)); };
  const setSource = (source: "catalogue" | "favorites") => { setSelectionExpanded(true); setDraft(d => ({ ...d, source, search: "", letter: "" })); };
  const setShortlistName = (shortlistName: string) => setDraft(d => ({ ...d, shortlistName }));
  const setCompareList = (update: TradeProduct[] | ((list: TradeProduct[]) => TradeProduct[])) => setDraft(d => ({ ...d, compareList: typeof update === "function" ? update(d.compareList) : update }));
  const setOpenDesigners = (update: (value: Set<string>) => Set<string>) => setDraft(d => ({ ...d, openDesigners: [...update(new Set(d.openDesigners))] }));
  const projectId = params.get("project");
  const [selectionExpanded, setSelectionExpanded] = useState<boolean | null>(null);
  const selectionOpen = selectionExpanded ?? compareList.length === 0;
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportOptions, setExportOptions] = useState(defaultComparatorExportOptions);
  const [exportError, setExportError] = useState<string | null>(null);
  const [coverOpen, setCoverOpen] = useState(false);
  const [coverLoading, setCoverLoading] = useState(false);
  const [coverForm, setCoverForm] = useState<ComparisonCoverEdits>({});
  const coverScope = projectId || "unassigned";
  const [visiblePieces, setVisiblePieces] = useState<TradeProduct[] | null>(null);
  const actionsRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const header = document.querySelector<HTMLElement>(".trade-editorial-header");
    const breadcrumbs = document.querySelector<HTMLElement>("[data-trade-breadcrumb-bar]");
    const updateOffset = () => {
      const headerHeight = header?.getBoundingClientRect().height ?? 0;
      const breadcrumbHeight = window.innerWidth >= 768 ? breadcrumbs?.getBoundingClientRect().height ?? 0 : 0;
      actionsRef.current?.style.setProperty("--comparison-actions-top", `${headerHeight + breadcrumbHeight}px`);
    };
    const observer = new ResizeObserver(updateOffset);
    if (header) observer.observe(header);
    if (breadcrumbs) observer.observe(breadcrumbs);
    updateOffset();
    window.addEventListener("resize", updateOffset);
    return () => { observer.disconnect(); window.removeEventListener("resize", updateOffset); };
  }, []);
  const { data: details } = useQuery({ queryKey: ["comparator-details", user?.id], enabled: !!user, queryFn: fetchComparatorDetails });
  const catalogue = liveProducts.map(p => ({ ...p, ...details?.get(p.id) }));
  const { showTradePrice, discountLabel, tierLabel } = useTradePriceMode();

  const { data: favorites = [], isLoading: favoritesLoading } = useQuery({
    queryKey: ["comparator-favorites", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase.from("trade_favorites").select("product_id, trade_products(id, source_pick_id, product_name, brand_name, category, materials, dimensions, width_mm, depth_mm, height_mm, size_variants, image_url, lead_time)").eq("user_id", user.id);
      if (error) throw error;
      return data || [];
    },
  });
  const favoriteProducts = favorites.flatMap(f => {
    const row = f.trade_products;
    if (!row) return [];
    const existing = catalogue.find(p => p.id === row.source_pick_id || p.trade_product_id === f.product_id || p.id === f.product_id);
    return [existing ?? { id: row.source_pick_id || row.id, trade_product_id: row.id, product_name: row.product_name, brand_name: row.brand_name, category: row.category || "Uncategorized", tags: [], image_url: row.image_url, lead_time: row.lead_time, ...comparatorDetails(row) }];
  });
  const groups = comparatorDesignerGroups(source === "favorites" ? favoriteProducts : catalogue, search, letter);
  const isLoading = catalogueLoading || (source === "favorites" && favoritesLoading);

  const addToCompare = (p: TradeProduct) => {
    if (compareList.length >= 4) return;
    if (compareList.find((c) => c.id === p.id)) return;
    setSelectionExpanded(true);
    setCompareList((prev) => [...prev, p]);
  };

  const removeFromCompare = (id: string) => {
    setCompareList((prev) => prev.filter((p) => p.id !== id));
  };

  const clearAllCompare = () => setDraft(d => ({ ...d, compareList: [], pieceNotes: {} }));

  const queryClient = useQueryClient();
  const { discountPct } = useTradePriceMode();
  const [savedOpen, setSavedOpen] = useState(false);
  const [savedSearch, setSavedSearch] = useState("");
  const [pendingRestore, setPendingRestore] = useState<string | null>(null);
  const { data: allComparisons = [], isPending: savedLoading, isError: savedError, refetch: refetchAllComparisons } = useQuery({
    queryKey: ["comparator-saved-library", user?.id], enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("comparator_shortlists").select("id, name, items, project_id, created_at, projects(name)").eq("user_id", user?.id || "").is("room_slug", null).order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });
  const { data: shortlists = [], refetch: refetchShortlists } = useQuery({
    queryKey: ["comparator-shortlists", user?.id, projectId],
    enabled: !!user,
    queryFn: async () => {
      let query = supabase.from("comparator_shortlists").select("id, name, items, share_token, created_at, project_id").eq("user_id", user?.id || "").order("created_at", { ascending: false });
      if (projectId) query = query.eq("project_id", projectId);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });
  const saveShortlist = async () => {
    if (!user || compareList.length === 0 || saving || !projectId) return;
    setSaving(true);
    try {
    // Public-safe snapshot only: no prices are stored, so shared links can never leak trade figures.
    const publicUrls = await resolvePublicUrlsByPickIds(compareList.map((p) => p.id));
    const items = compareList.map((p) => ({ id: p.id, product_name: p.product_name, brand_name: p.brand_name, category: p.category, dimensions: p.dimensions, materials: p.materials, lead_time: p.lead_time ?? null, designer_notes: draft.pieceNotes[p.id]?.trim() || null, image_url: p.image_url, public_url: publicUrls.get(p.id) ?? null }));
    const { error } = await supabase.from("comparator_shortlists").insert({ user_id: user.id, project_id: projectId, name: shortlistName.trim() || "Shortlist", items });
    if (error) { toast.error(frenchCopy("Could not save shortlist")); return; }
    setShortlistName(""); toast.success(frenchCopy("Shortlist saved")); refetchShortlists(); refetchAllComparisons();
    } catch { toast.error(frenchCopy("Could not save shortlist")); } finally { setSaving(false); }
  };
  const openShortlist = (saved: { id: string; project_id: string | null }) => {
    const next = new URLSearchParams(params);
    next.set("shortlist", saved.id);
    if (saved.project_id) next.set("project", saved.project_id); else next.delete("project");
    setPendingRestore(saved.id);
    setParams(next);
    setSavedOpen(false);
  };
  const shareShortlist = async (token: string) => {
    await navigator.clipboard.writeText(`https://www.maisonaffluency.com/shortlist/${token}`);
    toast.success(frenchCopy("Client link copied — shows pieces without prices"));
  };
  const [openedShortlist, setOpenedShortlist] = useState<string | null>(null);
  useEffect(() => {
    if (!draftReady || (hasStoredDraft && pendingRestore !== requestedShortlist)) return;
    if (!requestedShortlist || (requestedShortlist === openedShortlist && pendingRestore !== requestedShortlist) || !details || catalogueLoading) return;
    const saved = allComparisons.find(s => s.id === requestedShortlist) || shortlists.find(s => s.id === requestedShortlist);
    if (!saved || !Array.isArray(saved.items)) return;
    setDraft(() => restoreSavedComparison(saved.items, saved.name, [...catalogue, ...favoriteProducts]));
    setOpenedShortlist(requestedShortlist);
    setPendingRestore(null);
  }, [draftReady, hasStoredDraft, pendingRestore, requestedShortlist, openedShortlist, allComparisons, shortlists, details, catalogueLoading, catalogue, favoriteProducts]);
  const deleteShortlist = async (id: string) => {
    await supabase.from("comparator_shortlists").delete().eq("id", id);
    refetchShortlists();
    refetchAllComparisons();
  };
  const readCoverDetails = async (): Promise<ComparisonCoverEdits> => {
    let project = null;
    if (projectId) {
      const { data, error } = await supabase.from("projects").select("name, client_name, location, location_city, location_neighborhood, style").eq("id", projectId).single();
      if (error) throw new Error("Project details unavailable");
      project = data;
    }
    return {
      projectName: project?.name || "", comparisonName: shortlistName,
      clientName: project?.client_name || "",
      location: project?.location?.trim() || [project?.location_neighborhood, project?.location_city].filter(Boolean).join(", "),
      style: project?.style || "",
    };
  };
  const editCover = async () => {
    setCoverLoading(true);
    try {
      setCoverForm({ ...await readCoverDetails(), ...draft.coverEdits[coverScope] });
      setCoverOpen(true);
    } catch { toast.error(frenchCopy("The project's details could not be loaded. Please try again.")); }
    finally { setCoverLoading(false); }
  };
  const buildPdfBlob = async (coverOverride?: ComparisonCoverEdits, options: ComparatorExportOptions = exportOptions): Promise<Blob> => {
    // Only the pieces currently visible after facet filtering are exported;
    // when no filter is active this is the full comparison list.
    const exportList = visiblePieces ?? compareList;
    const coverDetails: ComparisonCoverEdits = coverOverride ?? { ...await readCoverDetails(), ...draft.coverEdits[coverScope] };
    const missingPricing = exportList.filter(p => !queryClient.getQueryData(["trade-product-pricing", p.id]));
    if (missingPricing.length) {
      const { data, error } = await supabase.functions.invoke("trade-catalog-pricing", { body: { pickIds: missingPricing.map(p => p.id) } });
      if (error) throw error;
      const rows = data?.products ?? [];
      for (const product of missingPricing) {
        const row = rows.find((r: { id: string; source_pick_id?: string }) => r.source_pick_id === product.id || r.id === product.id || r.id === product.trade_product_id);
        if (row) queryClient.setQueryData(["trade-product-pricing", product.id], row);
      }
    }
    const fmt = (c: number | null, cur = "EUR") => c == null ? "Price upon Request" : new Intl.NumberFormat("en-IE", { style: "currency", currency: cur, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(c / 100);
    const linkedSwatches = await queryClient.fetchQuery(comparatorSwatchesQueryOptions(exportList.map(p => p.id)));
    const imageCache = new Map<string, ReturnType<typeof comparisonImage>>();
    const textureImage = (url: string) => {
      let pending = imageCache.get(url);
      if (!pending) { pending = comparisonImage(url, true); imageCache.set(url, pending); }
      return pending;
    };
    const fx = fxRates.data ?? (await fxRates.refetch()).data ?? null;
    let converted = false;
    const showOriginalPrices = (coverDetails.originalPrices ?? "true") !== "false";
    const priceText = (c: number | null, cur: string, prefix: string) => {
      if (c == null) return "Price upon Request";
      const original = `${prefix}${fmt(c, cur)}`;
      if (cur === displayCurrency) return original;
      const value = fx ? convertComparatorCents(c, cur, displayCurrency, fx.rates) : null;
      if (value === null) return `${original}\n${displayCurrency} conversion unavailable`;
      converted = true;
      return showOriginalPrices ? `${prefix}${formatMoney(value, displayCurrency)}\nOriginal: ${original}` : `${prefix}${formatMoney(value, displayCurrency)}`;
    };
    const pieces = await Promise.all(exportList.map(async (p) => {
      const pricing = queryClient.getQueryData<any>(["trade-product-pricing", p.id]);
      const prices = pricing ? comparatorPrices(pricing, discountPct) : { retail: null, trade: null };
      const cur = pricing?.currency || "EUR";
      const prefix = pricing?.price_prefix ? `${pricing.price_prefix} ` : "";
      const swatches = options.materials ? await Promise.all(comparatorSwatches(p.materials, linkedSwatches.get(p.id) ?? []).map(async s => ({ name: s.name, color: s.color, image: s.imageUrl ? await textureImage(s.imageUrl) : null }))) : [];
      const values = comparatorExportValues({ brand_name: p.brand_name, category: p.category, dimensions: p.dimensions ?? "", materials: p.materials ?? "", lead_time: p.lead_time ?? "", designer_notes: draft.pieceNotes[p.id]?.trim() || "", rrp_price_cents: options.retail ? priceText(prices.retail, cur, prefix) : "", trade_price_cents: options.mode === "internal" && options.trade && showTradePrice ? priceText(prices.trade, cur, prefix) : "" }, options, showTradePrice);
      return { name: p.product_name, swatches, image: p.image_url ? await comparisonImage(p.image_url) : null, values };
    }));
    const fxNote = `Prices shown in ${displayCurrency}${converted ? ` using Maison Affluency's synced FX rates${fx?.updatedAt ? `, last updated ${new Intl.DateTimeFormat("en-GB", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(fx.updatedAt)}` : ""}${showOriginalPrices ? "; original supplier prices shown beneath" : ""}` : ""}.`;
    return buildComparisonPdf(pieces, comparatorExportFields(options, showTradePrice), options.mode === "internal" ? "Internal Working Document" : "Client Presentation", { ...coverDetails, designerNotes: options.mode === "internal" ? coverDetails.designerNotes : "", fxNote: options.retail || (options.mode === "internal" && options.trade && showTradePrice) ? fxNote : "" });
  };
  const [previewOpen, setPreviewOpen] = useState(false);
  const exportPdf = async () => {
    if (exporting) return;
    setExportError(null);
    setExporting(true);
    try {
      downloadBlob(await buildPdfBlob(), "product-comparison.pdf");
      setExportOpen(false);
    } catch (error) { console.error("Comparison PDF generation failed", error instanceof Error ? error.message : "Document preparation failed"); setExportError("The PDF could not be prepared with all pictures. Please try again."); } finally { setExporting(false); }
  };

  useEffect(() => {
    if (!details || !draftReady) return;
    setCompareList(list => list.map(p => ({ ...p, ...details.get(p.id) })));
  }, [details, draftReady]);

  const comparisonSlots = Array.from({ length: 4 }, (_, index) => compareList[index] ?? null);

  const FIELDS = [
    { key: "brand_name", label: "Brand" },
    { key: "category", label: "Category" },
    { key: "dimensions", label: "Dimensions" },
    { key: "materials", label: "Materials" },
    { key: "lead_time", label: "Lead Time" },
    { key: "designer_notes", label: "Designer Notes" },
    { key: "rrp_price_cents", label: "RRP" },
    ...(showTradePrice
      ? [{ key: "trade_price_cents", label: `Trade Price · ${tierLabel} −${discountLabel}` }]
      : []),
  ];

  return (
    <>
      <div className="mx-auto w-full max-w-6xl space-y-3 [@media(min-width:1440px)]:max-w-[min(90vw,1800px)]">



        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-2xl text-foreground"><FrenchText text={"Product Comparator"} /></h1>
        </div>
        <Dialog open={savedOpen} onOpenChange={setSavedOpen}>
          <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto">
            <DialogHeader><DialogTitle className="font-display font-normal"><FrenchText text={"Saved comparisons"} /></DialogTitle><DialogDescription className="sr-only"><FrenchText text={"Choose a saved product comparison"} /></DialogDescription></DialogHeader>
          {shortlists.length > 0 && <ul className="flex flex-wrap gap-2" aria-label={frenchCopy("Saved shortlists")}>
            {shortlists.map((s: any) => (
              <li key={s.id} className="flex items-center gap-1 border border-border px-2 py-1">
                <Button variant="ghost" size="sm" className="h-7 px-2 font-body text-xs" onClick={() => openShortlist(s)}>{s.name} ({(s.items || []).length})</Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={frenchTemplate("Copy client link for __MA_VALUE_0__", [s.name])} onClick={() => shareShortlist(s.share_token)}><Link2 className="h-3.5 w-3.5" /></Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={frenchTemplate("Delete __MA_VALUE_0__", [s.name])} onClick={() => deleteShortlist(s.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
              </li>))}
          </ul>}
            <Input value={savedSearch} onChange={event => setSavedSearch(event.target.value)} placeholder={frenchCopy("Search comparisons or projects…")} aria-label={frenchCopy("Search saved comparisons")} />
            {savedLoading ? <p role="status" className="py-6 text-sm text-muted-foreground"><FrenchText text={"Loading comparisons…"} /></p> : savedError ? <div role="alert"><p className="text-sm text-destructive"><FrenchText text={"Saved comparisons could not be loaded."} /></p><Button variant="outline" size="sm" className="mt-3" onClick={() => refetchAllComparisons()}><FrenchText text={"Try again"} /></Button></div> : <ul className="divide-y divide-border">
              {allComparisons.filter(saved => `${saved.name} ${saved.projects?.name || ""}`.toLowerCase().includes(savedSearch.toLowerCase())).map(saved => <li key={saved.id} className="flex items-center justify-between gap-4 py-4">
                <div className="min-w-0"><p className="break-words font-display text-base">{saved.name}</p><p className="mt-1 text-xs text-muted-foreground">{saved.projects?.name || frenchCopy("No project")} · {Array.isArray(saved.items) ? saved.items.length : 0} <FrenchText text={" pieces"} /></p></div>
                <Button variant="outline" size="sm" onClick={() => openShortlist(saved)} aria-label={frenchTemplate("Restore __MA_VALUE_0__", [saved.name])}><FolderOpen className="mr-2 h-3.5 w-3.5" /><FrenchText text={"Restore"} /></Button>
              </li>)}
              {!allComparisons.some(saved => `${saved.name} ${saved.projects?.name || ""}`.toLowerCase().includes(savedSearch.toLowerCase())) && <li className="py-6 text-sm text-muted-foreground">{allComparisons.length ? frenchCopy("No matching comparisons.") : frenchCopy("No saved comparisons yet.")}</li>}
            </ul>}
          </DialogContent>
        </Dialog>

        <Dialog open={coverOpen} onOpenChange={setCoverOpen}>
          <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto">
            <DialogHeader><DialogTitle className="font-display font-normal"><FrenchText text={"PDF cover details"} /></DialogTitle><DialogDescription className="sr-only"><FrenchText text={"Project and client details for the comparison cover"} /></DialogDescription></DialogHeader>
            <form className="space-y-4" onSubmit={event => {
              event.preventDefault();
              setDraft(d => ({ ...d, coverEdits: { ...d.coverEdits, [coverScope]: { ...coverForm } } }));
              setCoverOpen(false); toast.success(frenchCopy("Cover details saved"));
            }}>
              <fieldset className="space-y-2">
                <legend className="text-xs font-medium text-muted-foreground"><FrenchText text={"Cover layout"} /></legend>
                <div className="grid gap-2 sm:grid-cols-3">
                  {COMPARISON_COVER_LAYOUTS.map(option => {
                    const active = comparisonCoverLayout(coverForm.layout) === option.id;
                    return <button key={option.id} type="button" aria-pressed={active} onClick={() => setCoverForm(form => ({ ...form, layout: option.id }))}
                      className={`rounded-sm border p-3 text-left transition-colors ${active ? "border-primary bg-muted" : "border-border hover:bg-muted/50"}`}>
                      <span className="block text-sm font-medium text-foreground">{<FrenchText text={option.label} />}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">{option.description}</span>
                    </button>;
                  })}
                </div>
              </fieldset>
              <div className="flex items-start gap-2 border-t border-border pt-4">
                <Checkbox id="cover-originalPrices" className="mt-0.5" checked={coverForm.originalPrices !== "false"} onCheckedChange={checked => setCoverForm(form => ({ ...form, originalPrices: checked ? "true" : "false" }))} />
                <div className="space-y-0.5">
                  <Label htmlFor="cover-originalPrices" className="text-xs font-medium text-muted-foreground"><FrenchText text={"Show original supplier prices in the PDF"} /></Label>
                  <p className="text-xs text-muted-foreground"><FrenchText text={"When off, price rows show only the converted price."} /></p>
                  <Button type="button" variant="outline" size="sm" className="mt-2" disabled={compareList.length === 0 || (visiblePieces !== null && visiblePieces.length === 0)} onClick={() => setPreviewOpen(true)}><Eye className="mr-2 h-3.5 w-3.5" /><FrenchText text={"Preview PDF"} /></Button>
                </div>
              </div>
              {([
                ["projectName", "Project name"], ["comparisonName", "Comparison title"],
                ["clientName", "Client name"], ["location", "Apartment / location"], ["style", "Style / apartment details"],
              ] as const).map(([key, label]) => <div key={key} className="space-y-1.5">
                <Label htmlFor={`cover-${key}`} className="text-xs font-medium text-muted-foreground">{label}</Label>
                <Input id={`cover-${key}`} maxLength={500} value={coverForm[key] || ""} onChange={event => setCoverForm(form => ({ ...form, [key]: event.target.value }))} />
              </div>)}
              <div className="space-y-1.5">
                <Label htmlFor="cover-designerNotes" className="text-xs font-medium text-muted-foreground"><FrenchText text={"Designer notes"} /></Label>
                <DesignerNoteToolbar targetId="cover-designerNotes" maxLength={2000} value={coverForm.designerNotes || ""} onChange={value => setCoverForm(form => ({ ...form, designerNotes: value }))} />
                <Textarea id="cover-designerNotes" maxLength={2000} rows={4} value={coverForm.designerNotes || ""} onChange={event => setCoverForm(form => ({ ...form, designerNotes: event.target.value }))} placeholder={frenchCopy("Notes for the cover, e.g. intent for the scheme")} />
              </div>
              <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-4">
                <Button type="button" variant="ghost" disabled={coverLoading} onClick={async () => {
                  setCoverLoading(true);
                  try { const fresh = await readCoverDetails(); setCoverForm(form => ({ ...fresh, layout: form.layout, designerNotes: form.designerNotes, originalPrices: form.originalPrices })); }
                  catch { toast.error(frenchCopy("The project's details could not be loaded. Please try again.")); }
                  finally { setCoverLoading(false); }
                }}><FrenchText text={"Use project details"} /></Button>
                <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setCoverOpen(false)}><FrenchText text={"Cancel"} /></Button><Button type="submit" disabled={!draftReady || coverLoading}><FrenchText text={"Save cover details"} /></Button></div>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        <ComparatorExportDialog open={exportOpen} onOpenChange={setExportOpen} options={exportOptions} onChange={setExportOptions} tradeAllowed={showTradePrice} generating={exporting} error={exportError} onGenerate={() => void exportPdf()} />

        <PdfViewerDialog open={previewOpen} onOpenChange={setPreviewOpen} title={frenchCopy("Comparison PDF preview")}
          description={`Prices in ${displayCurrency}. Uses the cover details on screen, including unsaved changes.`}
          build={() => buildPdfBlob(coverForm)} buildKey={JSON.stringify([coverForm, exportOptions, displayCurrency, (visiblePieces ?? compareList).map(p => p.id)])} fileName="product-comparison.pdf"
          controls={<div className="flex items-center gap-2 border-y border-border py-2">
            <Checkbox id="preview-originalPrices" checked={coverForm.originalPrices !== "false"} onCheckedChange={checked => setCoverForm(form => ({ ...form, originalPrices: checked ? "true" : "false" }))} />
            <Label htmlFor="preview-originalPrices" className="text-xs font-medium text-muted-foreground"><FrenchText text={"Show original supplier prices beneath converted prices"} /></Label>
          </div>} />

        <ProductComparisonTable renderControls={(filters, categorise) => <>
          <section ref={actionsRef} aria-label={frenchCopy("Comparison controls")} className="sticky top-[var(--comparison-actions-top,4rem)] z-20 bg-background [&_button]:font-body [&_button]:text-xs [&_button]:font-medium">
            <div aria-label={frenchCopy("Comparison actions")} className="flex flex-wrap items-center gap-2 py-1.5 lg:flex-nowrap">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <Input value={shortlistName} onChange={e => setShortlistName(e.target.value)} placeholder={frenchCopy("Shortlist name")} aria-label={frenchCopy("Shortlist name")} className="h-9 min-w-0 flex-1 rounded-none border-0 bg-transparent px-0 font-body text-sm shadow-none sm:max-w-56 focus-visible:ring-1" />
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-2">
                <Label htmlFor="comparator-currency" className="sr-only"><FrenchText text={"Display Currency"} /></Label>
                <Select value={displayCurrency} onValueChange={value => setDisplayPref(comparatorCurrency(value))}>
                  <SelectTrigger id="comparator-currency" aria-label={frenchCopy("Display Currency")} className="h-9 w-24 font-body text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{COMPARATOR_CURRENCIES.map(c => <SelectItem key={c} value={c} className="font-body text-xs">{c}</SelectItem>)}</SelectContent>
                </Select>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button size="sm" variant="outline"><FrenchText text={"Tools"} /><ChevronDown className="h-3.5 w-3.5" /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 font-body">
                    <DropdownMenuItem disabled={!draftReady || exporting || coverLoading} onSelect={() => void editCover()}><FilePenLine className="mr-2 h-3.5 w-3.5" /><FrenchText text={"Edit PDF cover"} /></DropdownMenuItem>
                    <DropdownMenuItem disabled={compareList.length === 0 || !projectId || saving} onSelect={() => void saveShortlist()}><Bookmark className="mr-2 h-3.5 w-3.5" />{saving ? frenchCopy("Saving…") : frenchCopy("Save shortlist to project")}</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => { setSavedOpen(true); refetchAllComparisons(); }}><FolderOpen className="mr-2 h-3.5 w-3.5" /><FrenchText text={"Saved comparisons"} /></DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button size="sm" variant="default" onClick={() => { setExportOptions(defaultComparatorExportOptions()); setExportError(null); setExportOpen(true); }} disabled={compareList.length === 0 || exporting || (visiblePieces !== null && visiblePieces.length === 0)}><FileDown className="h-3.5 w-3.5" />{exporting ? frenchCopy("Preparing PDF…") : visiblePieces && visiblePieces.length !== compareList.length ? frenchTemplate("Export visible (__MA_VALUE_0__)", [visiblePieces.length]) : frenchCopy("Export comparison PDF")}</Button>
              </div>
            </div>
            <div aria-label={frenchCopy("Comparison filter strip")} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-y border-border bg-muted/50 px-3 py-3">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                {filters}
                <ProjectPicker value={projectId} onChange={value => { const next = new URLSearchParams(params); if (value) next.set("project", value); else next.delete("project"); setParams(next); }} />
                {categorise && <Button variant="ghost" size="sm" onClick={categorise} className="h-8 gap-1.5 px-2"><Tags className="h-3.5 w-3.5" /><FrenchText text={"Categorise finishes"} /></Button>}
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-3 sm:gap-4">
                <span className="font-body text-xs text-muted-foreground" aria-live="polite">{compareList.length}<FrenchText text={"/4 Pieces Selected"} /></span>
                {compareList.length > 0 && <Button variant="link" size="sm" className="h-7 px-0" onClick={clearAllCompare}><FrenchText text={"Clear all"} /></Button>}
                <Button variant={selectionOpen ? "default" : "link"} size="sm" className={selectionOpen ? "h-9 gap-1.5 px-4" : "h-9 px-0"} aria-expanded={selectionOpen} aria-controls="comparator-selection-drawer" onClick={() => setSelectionExpanded(!selectionOpen)}>{selectionOpen && <Check className="h-3.5 w-3.5" />}{selectionOpen ? frenchCopy("Done") : frenchCopy("Modify Selection")}</Button>
              </div>
            </div>
          </section>
          <ComparatorSelectionDrawer count={compareList.length} open={selectionOpen}>
          <div aria-label={frenchCopy("Alphabetical filters")} className="flex min-w-0 flex-col gap-3 border-b border-border/50 pb-4 xl:flex-row xl:items-center xl:gap-5">
            <div className="flex shrink-0 gap-2" role="group" aria-label={frenchCopy("Product source")}>
              <Button variant={source === "catalogue" ? "default" : "outline"} size="sm" aria-pressed={source === "catalogue"} onClick={() => setSource("catalogue")}><FrenchText text={"Designers A–Z"} /></Button>
              <Button variant={source === "favorites" ? "default" : "outline"} size="sm" aria-pressed={source === "favorites"} onClick={() => setSource("favorites")}><Heart className="mr-2 h-3 w-3" /><FrenchText text={"Favourites"} /></Button>
            </div>
            <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto pb-1 motion-safe:scroll-smooth" aria-label={frenchCopy("Designer alphabet")}>
              {["", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map(initial => (
                <Button key={initial} variant={letter === initial ? "default" : "ghost"} size="sm" aria-pressed={letter === initial} onClick={() => setLetter(initial)} className="h-8 min-w-8 shrink-0 px-2">{initial || frenchCopy("All")}</Button>
              ))}
            </nav>
          </div>

          <div aria-label={frenchCopy("Search and selected pieces")} className="flex min-w-0 flex-col gap-4 py-4 lg:flex-row lg:items-center">
            <div className="relative w-full shrink-0 lg:w-64 xl:w-72">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={frenchCopy("Search designers or pieces…")} aria-label={frenchCopy("Search designers or pieces")} className="pl-10 font-body text-sm" />
            </div>

            <div role="list" aria-label={frenchCopy("Selected pieces")} className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-2 motion-safe:scroll-smooth">
              {comparisonSlots.map((product, index) => (
                <div
                  key={product?.id ?? `empty-${index}`}
                  role="listitem"
                  className="flex h-12 w-52 shrink-0 items-center gap-2 rounded-sm border border-border bg-muted/20 px-2.5 xl:w-56"
                >
                  {product ? (
                    <>
                      {product.image_url ? (
                        <img src={product.image_url} alt="" className="h-7 w-7 shrink-0 object-cover" />
                      ) : (
                        <span className="h-7 w-7 shrink-0 bg-muted" aria-hidden />
                      )}
                      <span title={product.product_name} className="min-w-0 flex-1 truncate font-body text-xs text-foreground">{product.product_name}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeFromCompare(product.id)}
                        className="h-8 w-8 shrink-0"
                        aria-label={frenchTemplate("Remove __MA_VALUE_0__", [product.product_name])}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  ) : (
                    <span className="font-body text-[10px] uppercase tracking-wider text-muted-foreground"><FrenchText text={"Product "} />{index + 1}</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div role="region" aria-label={frenchCopy("Designer catalogue")} className="max-h-80 min-h-44 overflow-y-auto">
            {isLoading ? <div className="flex h-44 items-center justify-center"><DotCircleLoader size="sm" /></div> : groups.length === 0 ? (
              <p className="py-10 text-center font-body text-sm text-muted-foreground">{source === "favorites" ? frenchCopy("No matching favourites") : frenchCopy("No matching designers or pieces")}</p>
            ) : groups.map(({ designer, pieces }) => {
              const expanded = source === "favorites" || !!search.trim() || openDesigners.has(designer);
              return <div key={designer} className="border-b border-border">
                <Button variant="ghost" aria-expanded={expanded} onClick={() => setOpenDesigners(prev => { const next = new Set(prev); if (next.has(designer)) next.delete(designer); else next.add(designer); return next; })} className="h-12 w-full justify-between rounded-none px-2">
                  <span className="font-body text-sm">{designer} <span className="ml-2 text-xs text-muted-foreground">{pieces.length} <FrenchText text={" curator picks"} /></span></span>
                  <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
                </Button>
                {expanded && <div className="grid grid-cols-1 gap-3 pb-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {pieces.map(p => {
                    const onList = compareList.some(c => c.id === p.id);
                    return <Button key={p.id} variant="outline" onClick={() => addToCompare(p)} disabled={onList || compareList.length >= 4} aria-label={frenchTemplate("Compare __MA_VALUE_0__", [p.product_name])} className={`h-20 min-w-0 justify-start gap-3 p-3 text-left ${onList ? "border-primary bg-primary/5" : ""}`}>
                      <span className="h-12 w-12 shrink-0 overflow-hidden bg-muted">{p.image_url && <img src={p.image_url} alt="" className="h-full w-full object-contain" loading="lazy" />}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-body text-xs font-normal">{p.product_name}</span><span className="block truncate font-body text-[10px] font-normal text-muted-foreground">{p.subtitle || p.brand_name}</span></span>
                    </Button>;
                  })}
                </div>}
              </div>;
            })}
          </div>
        </ComparatorSelectionDrawer>
        </>} products={comparisonSlots} fields={FIELDS} onRemove={removeFromCompare} onVisibleProductsChange={setVisiblePieces} renderNote={product => <div><DesignerNoteToolbar targetId={`piece-note-${product.id}`} maxLength={1000} value={draft.pieceNotes[product.id] ?? ""} onChange={value => setDraft(d => ({ ...d, pieceNotes: { ...d.pieceNotes, [product.id]: value } }))} /><Textarea id={`piece-note-${product.id}`} aria-label={frenchTemplate("Designer notes for __MA_VALUE_0__", [product.product_name])} maxLength={1000} rows={3} placeholder={frenchCopy("Add notes…")} value={draft.pieceNotes[product.id] ?? ""} onChange={e => { const value = e.target.value; setDraft(d => ({ ...d, pieceNotes: { ...d.pieceNotes, [product.id]: value } })); }} className="min-h-20 resize-y border-border/70 bg-background/60 font-body text-sm" /></div>} renderPrice={(product, net) => <ComparisonPrice product={product} net={net} currency={displayCurrency} />} />
        {compareList.length > 0 && <p className="mt-3 font-body text-[10px] tracking-wide text-muted-foreground">
          <FrenchText text={"Prices converted to "} />{displayCurrency} <FrenchText text={" with Maison Affluency's synced FX rates"} />{fxRates.data?.updatedAt ? frenchTemplate(" · last updated __MA_VALUE_0__", [new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(fxRates.data.updatedAt)]) : ""}<FrenchText text={". Original supplier prices shown beneath."} /></p>}
      </div>
    </>
  );
}
