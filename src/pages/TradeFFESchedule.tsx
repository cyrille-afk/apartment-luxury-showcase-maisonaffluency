import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { Helmet } from "react-helmet-async";
import { DotCircleLoader, PageLoader } from "@/components/ui/dot-circle-loader";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Download, FileSpreadsheet, Loader2, Package, FolderKanban, X, Filter, Columns3, RotateCcw, Eye, Trash2, Plus, Check, Search, AlertTriangle } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useEffect, useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "@/lib/router-compat";
import { useProjectFilter } from "@/hooks/useProjectFilter";
import TradeBreadcrumb from "@/components/trade/TradeBreadcrumb";
import {
  downloadProcurementWorkbook,
  autoPoNumber,
  type ProcurementLine,
} from "@/lib/procurementExcel";
import { generateSpecPackageZip, downloadBlob, type SpecPackageProduct } from "@/lib/specPackage";
import { fillTradeProductImageFallbacks } from "@/lib/tradeProductImageFallback";
import { hydrateQuotePricesFromPicks } from "@/lib/hydrateQuotePricesFromPicks";
import { resolveQuoteLinePrice, cataloguePriceDifference } from "@/lib/quoteLinePrice";
import QuoteLineDrawer, { type QuoteLineDrawerItem } from "@/components/trade/QuoteLineDrawer";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface FFEItem {
  item_id: string;
  product_name: string;
  brand_name: string;
  image_url: string | null;
  category: string;
  dimensions: string | null;
  materials: string | null;
  quantity: number;
  unit_price_cents: number | null;
  price_source: "quote" | "catalogue" | null;
  price_differs_from_catalogue: boolean;
  catalogue_price_cents: number | null;
  rrp_price_cents: number | null;
  currency: string;
  sku: string | null;
  lead_time: string | null;
  quote_id: string;
  quote_ref: string;          // QU-XXXXXX
  quote_created_at: string | null;
  client_name: string | null;
  project_id: string | null;
  project_name: string | null;
  studio_id: string | null;
  studio_name: string | null;
  po_number: string | null;
  cost_code: string | null;
  lead_time_weeks_override: number | null;
  deposit_pct_override: number | null;
  spec_sheet_url: string | null;
  required_by_date: string | null;
  expected_ready_override: string | null;
  kanban_status: string | null;
  deposit_paid_at: string | null;
  shipping_weeks: number | null;
  estimated_delivery_at: string | null;
  actual_delivery_at: string | null;
}

const QUOTE_REF = (id: string) => `QU-${id.slice(0, 6).toUpperCase()}`;

// Shows the unit price with a badge marking whether it was saved on the
// quote line or fell back to the catalogue price.
function UnitPriceWithSource({
  cents,
  source,
  differsFromCatalogue = false,
  catalogueCents = null,
}: {
  cents: number;
  source: "quote" | "catalogue" | null;
  differsFromCatalogue?: boolean;
  catalogueCents?: number | null;
}) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const isQuote = source === "quote";
  return (
    <span className="flex min-w-0 max-w-full flex-col items-start gap-1 whitespace-normal">
      <span className="max-w-full break-all">€{(cents / 100).toFixed(0)}</span>
      <span
        className={
          "max-w-full break-all rounded px-1 py-0.5 text-[10px] font-medium uppercase tracking-wide " +
          (isQuote ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")
        }
        title={isQuote ? frenchCopy("Price saved on the quote line") : frenchCopy("Price taken from the catalogue")}
      >
        {isQuote ? frenchCopy("Quote") : frenchCopy("Catalogue")}
      </span>
      {differsFromCatalogue && catalogueCents != null && (() => {
        const { amountCents, pct } = cataloguePriceDifference(cents, catalogueCents);
        const sign = amountCents > 0 ? "+" : amountCents < 0 ? "−" : "";
        const absAmount = Math.abs(amountCents) / 100;
        const absPct = Math.abs(pct);
        const pctLabel = Number.isInteger(absPct) ? absPct.toFixed(0) : absPct.toFixed(1);
        const diffLabel = `${sign}€${absAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${sign}${pctLabel}%)`;
        return (
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                tabIndex={0}
                className="flex min-w-0 max-w-full cursor-help items-start gap-1 rounded bg-muted px-1 py-0.5 text-[10px] font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={frenchTemplate("Quote price difference: __MA_VALUE_0__", [diffLabel])}
              >
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="min-w-0 break-words [overflow-wrap:anywhere]"><FrenchText text={"Differs "} />{diffLabel}</span>
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs space-y-2 font-body text-xs">
              <p><FrenchText text={"A saved quote may reflect an earlier catalogue price or a price agreed or adjusted for that quote. The current catalogue may have changed since it was saved."} /></p>
              <p><FrenchText text={"Saved quote: €"} />{(cents / 100).toFixed(2)}<FrenchText text={". Current catalogue: €"} />{(catalogueCents / 100).toFixed(2)}<FrenchText text={". Difference: "} />{diffLabel}.</p>
              <p><FrenchText text={"The schedule keeps the saved quote price. This difference is not an extra charge."} /></p>
            </TooltipContent>
          </Tooltip>
        );
      })()}
    </span>
  );
}

type FFEColumnKey =
  | "image" | "po" | "cost_code" | "item" | "brand" | "project" | "client" | "studio"
  | "qty" | "unit_trade" | "total" | "lead" | "stage" | "expected" | "required" | "slack" | "quote";

const FFE_COLUMNS: { key: FFEColumnKey; label: string; locked?: boolean; width: string }[] = [
  { key: "image", label: "Image", locked: true, width: "w-[4%]" },
  { key: "po", label: "PO #", width: "w-[6%]" },
  { key: "cost_code", label: "Cost Code", width: "w-[5%]" },
  { key: "item", label: "Item", locked: true, width: "w-[11%]" },
  { key: "brand", label: "Brand", width: "w-[7%]" },
  { key: "project", label: "Project", width: "w-[7%]" },
  { key: "client", label: "Client", width: "w-[6%]" },
  { key: "studio", label: "Studio", width: "w-[5%]" },
  { key: "qty", label: "Qty", width: "w-[3%]" },
  { key: "unit_trade", label: "Unit Trade", width: "w-[6%]" },
  { key: "total", label: "Total", width: "w-[6%]" },
  { key: "lead", label: "Lead", width: "w-[4%]" },
  { key: "stage", label: "Stage", width: "w-[6%]" },
  { key: "expected", label: "Expected ready", width: "w-[7%]" },
  { key: "required", label: "Required by", width: "w-[8%]" },
  { key: "slack", label: "Slack", width: "w-[5%]" },
  { key: "quote", label: "Quote", locked: true, width: "w-[4%]" },
];

const FFE_COLS_STORAGE_KEY = "ffe-schedule-hidden-columns-v1";
const FFE_PRESETS_STORAGE_KEY = "ffe-schedule-view-presets-v1";

const OPTIONAL_KEYS = FFE_COLUMNS.filter((c) => !c.locked).map((c) => c.key);

interface ViewPreset {
  name: string;
  hidden: FFEColumnKey[];
}

const DEFAULT_VIEW_PRESETS: ViewPreset[] = [
  { name: "Standard View", hidden: [] },
  {
    name: "Financial View",
    // Hide logistics detail; keep price, cost code, totals, and stage/status.
    hidden: ["po", "lead", "expected", "required", "slack"],
  },
  {
    name: "Logistics View",
    // Hide price/cost data; keep quantities, dates, tracking refs, and status.
    hidden: ["cost_code", "unit_trade", "total"],
  },
];

function sanitizeHidden(hidden: unknown): FFEColumnKey[] {
  if (!Array.isArray(hidden)) return [];
  const valid = new Set(OPTIONAL_KEYS);
  return hidden.filter((k): k is FFEColumnKey => typeof k === "string" && valid.has(k as FFEColumnKey));
}

function loadViewPresets(): ViewPreset[] {
  try {
    const raw = localStorage.getItem(FFE_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p): p is ViewPreset => !!p && typeof p.name === "string" && p.name.trim().length > 0)
      .map((p) => ({ name: p.name.trim().slice(0, 60), hidden: sanitizeHidden(p.hidden) }));
  } catch {
    return [];
  }
}

function loadHiddenColumns(): FFEColumnKey[] {
  try {
    const raw = localStorage.getItem(FFE_COLS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = new Set(FFE_COLUMNS.map((c) => c.key));
    return parsed.filter((k): k is FFEColumnKey => valid.has(k) && !FFE_COLUMNS.find((c) => c.key === k)?.locked);
  } catch {
    return [];
  }
}

const STAGE_LABEL: Record<string, string> = {
  not_started: "Not started",
  deposit_pending: "Deposit pending",
  in_production: "In production",
  ready_to_ship: "Ready to ship",
  in_transit: "In transit",
  customs: "Customs",
  delivered: "Delivered",
};

function expectedReadyDate(it: FFEItem, leadWeeks: number | null): Date | null {
  // A schedule dragged on the Gantt timeline wins over every derived estimate.
  if (it.expected_ready_override) return new Date(it.expected_ready_override);
  if (it.actual_delivery_at) return new Date(it.actual_delivery_at);
  if (it.estimated_delivery_at) return new Date(it.estimated_delivery_at);
  const anchor = it.deposit_paid_at || it.quote_created_at;
  if (!anchor || leadWeeks == null) return null;
  const d = new Date(anchor);
  const totalWeeks = leadWeeks + (it.shipping_weeks || 0);
  d.setDate(d.getDate() + totalWeeks * 7);
  return d;
}

function fmtDate(d: Date | null): string {
  if (!d || isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "2-digit" });
}

function slackBadge(slackDays: number | null) {
  if (slackDays == null) return <span className="text-muted-foreground">—</span>;
  if (slackDays < 0)
    return <span className="inline-flex items-center rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-[10px] font-medium tabular-nums">{slackDays}<FrenchText text={"d late"} /></span>;
  if (slackDays <= 14)
    return <span className="inline-flex items-center rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-medium tabular-nums">{slackDays}<FrenchText text={"d slack"} /></span>;
  return <span className="inline-flex items-center rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-medium tabular-nums">{slackDays}<FrenchText text={"d slack"} /></span>;
}

// Best-effort numeric weeks parsed from a free-text lead time. Returns the upper bound
// of a range (e.g. "12-14 weeks" → 14, "18 to 20 weeks" → 20). Supports -, –, —, "to".
function parseLeadWeeks(text: string | null): number | null {
  if (!text) return null;
  const range = text.match(/(\d+)\s*(?:-|–|—|to)\s*(\d+)/i);
  if (range) return parseInt(range[2], 10);
  const single = text.match(/\d+/);
  return single ? parseInt(single[0], 10) : null;
}

function leadOverride(value: number | null): number | null {
  return value != null && value >= 0 ? value : null;
}

function TruncatedCellText({ value, className = "" }: { value: string | null | undefined; className?: string }) {
  const displayValue = value || "—";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={`block min-w-0 truncate ${className}`} tabIndex={0}>{displayValue}</span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-sm break-words font-body text-xs">
        {displayValue}
      </TooltipContent>
    </Tooltip>
  );
}

export default function TradeFFESchedule() {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { user } = useAuth();
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);
  const { projectFilter, clearProjectFilter } = useProjectFilter();
  const [projectName, setProjectName] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<FFEItem | null>(null);
  const [hiddenColumns, setHiddenColumns] = useState<FFEColumnKey[]>(() => loadHiddenColumns());

  const [customPresets, setCustomPresets] = useState<ViewPreset[]>(() => loadViewPresets());
  const [presetName, setPresetName] = useState("");
  const [isCompact, setIsCompact] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const applyColumns = (next: FFEColumnKey[]) => {
    setHiddenColumns(next);
    try {
      if (next.length) localStorage.setItem(FFE_COLS_STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(FFE_COLS_STORAGE_KEY);
    } catch { /* ignore */ }
  };

  const toggleColumn = (key: FFEColumnKey, visible: boolean) => {
    setHiddenColumns((prev) => {
      const next = visible ? prev.filter((k) => k !== key) : [...prev, key];
      try { localStorage.setItem(FFE_COLS_STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  const resetColumns = () => {
    setHiddenColumns([]);
    try { localStorage.removeItem(FFE_COLS_STORAGE_KEY); } catch { /* ignore */ }
  };

  const applyPreset = (preset: ViewPreset) => {
    applyColumns(sanitizeHidden(preset.hidden));
    toast({ title: `View applied: ${preset.name}` });
  };

  const saveCurrentAsPreset = () => {
    const name = presetName.trim().slice(0, 60);
    if (!name) return;
    setCustomPresets((prev) => {
      const next = [...prev.filter((p) => p.name !== name), { name, hidden: hiddenColumns }];
      try { localStorage.setItem(FFE_PRESETS_STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
    setPresetName("");
    toast({ title: `Preset saved: ${name}` });
  };

  const deletePreset = (name: string) => {
    setCustomPresets((prev) => {
      const next = prev.filter((p) => p.name !== name);
      try { localStorage.setItem(FFE_PRESETS_STORAGE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };


  const visibleColumns = useMemo(
    () => FFE_COLUMNS.filter((c) => c.locked || !hiddenColumns.includes(c.key)),
    [hiddenColumns]
  );
  const isColVisible = (key: FFEColumnKey) => visibleColumns.some((c) => c.key === key);

  const activePreset = useMemo(() => {
    const sortedCurrent = [...hiddenColumns].sort().join(",");
    const allPresets = [...DEFAULT_VIEW_PRESETS, ...customPresets];
    return allPresets.find((p) => [...p.hidden].sort().join(",") === sortedCurrent) || null;
  }, [hiddenColumns, customPresets]);

  const tableDensity = useMemo(() => {
    if (!isCompact) {
      return {
        th: "px-1.5 py-3 xl:px-2",
        td: "px-1.5 py-3 xl:px-2",
        tdImg: "px-1.5 py-2 xl:px-2",
        body: "text-[11px]",
        product: "text-xs",
        qty: "text-xs",
        img: "h-10 w-10",
        quoteBtn: "h-7 px-1.5 text-[9px]",
        foot: "px-4 py-3 text-sm",
      };
    }
    return {
      th: "px-1 py-1.5",
      td: "px-1 py-1",
      tdImg: "px-1 py-1",
      body: "text-[10px]",
      product: "text-[11px]",
      qty: "text-[11px]",
      img: "h-7 w-7",
      quoteBtn: "h-6 px-1 text-[9px]",
      foot: "px-2 py-1.5 text-xs",
    };
  }, [isCompact]);

  const [filterProjectId, setFilterProjectId] = useState<string>("");
  const [filterStudioId, setFilterStudioId] = useState<string>("");
  const [filterClient, setFilterClient] = useState<string>("");

  useEffect(() => {
    if (!projectFilter) { setProjectName(null); return; }
    (async () => {
      const { data } = await supabase
        .from("projects" as any)
        .select("name")
        .eq("id", projectFilter)
        .maybeSingle();
      setProjectName((data as any)?.name || null);
    })();
  }, [projectFilter]);

  useEffect(() => {
    if (projectFilter) setFilterProjectId(projectFilter);
  }, [projectFilter]);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["ffe-schedule", user?.id, projectFilter],
    queryFn: async () => {
      let qq = supabase
        .from("trade_quotes")
        .select("id, client_name, status, project_id, studio_id, created_at")
        .eq("user_id", user!.id)
        .in("status", ["confirmed", "submitted", "responded", "priced", "deposit_paid", "paid"]);
      if (projectFilter) qq = qq.eq("project_id", projectFilter);
      const { data: quotes } = await qq;

      if (!quotes?.length) return [];

      const quoteIds = quotes.map((q) => q.id);
      const { data: qItems } = await supabase
        .from("trade_quote_items")
        .select(
          "id, product_id, quantity, unit_price_cents, quote_id, po_number, cost_code, lead_time_weeks_override, deposit_pct_override, required_by_date, expected_ready_override"
        )
        .in("quote_id", quoteIds);

      if (!qItems?.length) return [];

      const productIds = [...new Set(qItems.map((i) => i.product_id))];
      const { data: productsRaw } = await supabase
        .from("trade_products")
        .select(
          "id, product_name, brand_name, category, dimensions, materials, sku, lead_time, currency, rrp_price_cents, trade_price_cents, source_pick_id, spec_sheet_url, image_url"
        )
        .in("id", productIds);
      const productsPriced = (await hydrateQuotePricesFromPicks(
        ((productsRaw || []) as any[]).map((p) => ({ p })),
        "p",
      )).map((x: any) => x.p);
      const products = await fillTradeProductImageFallbacks(productsPriced);

      const projectIds = [...new Set(quotes.map((q: any) => q.project_id).filter(Boolean))] as string[];
      const studioIds = [...new Set(quotes.map((q: any) => q.studio_id).filter(Boolean))] as string[];
      const [{ data: projects }, { data: studios }, { data: timelines }] = await Promise.all([
        projectIds.length
          ? supabase.from("projects" as any).select("id, name").in("id", projectIds)
          : Promise.resolve({ data: [] as any[] }),
        studioIds.length
          ? supabase.from("studios" as any).select("id, name").in("id", studioIds)
          : Promise.resolve({ data: [] as any[] }),
        supabase
          .from("order_timeline" as any)
          .select("quote_id, kanban_status, deposit_paid_at, shipping_weeks, estimated_delivery_at, actual_delivery_at")
          .in("quote_id", quoteIds),
      ]);
      const projectMap = Object.fromEntries(((projects as any[]) || []).map((p: any) => [p.id, p.name]));
      const studioMap = Object.fromEntries(((studios as any[]) || []).map((s: any) => [s.id, s.name]));
      const timelineMap = Object.fromEntries(((timelines as any[]) || []).map((t: any) => [t.quote_id, t]));

      const productMap = Object.fromEntries((products || []).map((p) => [p.id, p]));
      const quoteMap = Object.fromEntries(quotes.map((q) => [q.id, q]));

      return qItems.map((item: any) => {
        const p = productMap[item.product_id];
        const q: any = quoteMap[item.quote_id];
        const tl: any = timelineMap[item.quote_id] || {};
        return {
          item_id: item.id,
          product_name: p?.product_name || "Unknown",
          brand_name: p?.brand_name || "",
          image_url: (p as any)?.image_url || null,
          category: p?.category || "",
          dimensions: p?.dimensions || null,
          materials: p?.materials || null,
          quantity: item.quantity,
          // Saved line price wins; otherwise fall back to the catalogue price.
          ...resolveQuoteLinePrice(item.unit_price_cents, p as any),
          rrp_price_cents: p?.rrp_price_cents ?? null,
          currency: p?.currency || "EUR",
          sku: p?.sku || null,
          lead_time: p?.lead_time || null,
          quote_id: item.quote_id,
          quote_ref: QUOTE_REF(item.quote_id),
          quote_created_at: q?.created_at || null,
          client_name: q?.client_name || null,
          project_id: q?.project_id || null,
          project_name: q?.project_id ? (projectMap[q.project_id] || null) : null,
          studio_id: q?.studio_id || null,
          studio_name: q?.studio_id ? (studioMap[q.studio_id] || null) : null,
          po_number: item.po_number ?? null,
          cost_code: item.cost_code ?? null,
          lead_time_weeks_override: item.lead_time_weeks_override ?? null,
          deposit_pct_override: item.deposit_pct_override ?? null,
          spec_sheet_url: p?.spec_sheet_url ?? null,
          required_by_date: item.required_by_date ?? null,
          expected_ready_override: item.expected_ready_override ?? null,
          kanban_status: tl.kanban_status ?? null,
          deposit_paid_at: tl.deposit_paid_at ?? null,
          shipping_weeks: tl.shipping_weeks ?? null,
          estimated_delivery_at: tl.estimated_delivery_at ?? null,
          actual_delivery_at: tl.actual_delivery_at ?? null,
        } as FFEItem;
      });
    },
    enabled: !!user,
  });

  const qc = useQueryClient();
  const saveRequiredBy = async (itemId: string, date: string) => {
    const { error } = await supabase
      .from("trade_quote_items")
      .update({ required_by_date: date || null })
      .eq("id", itemId);
    if (error) {
      toast({ title: frenchCopy("Could not save"), description: error.message, variant: "destructive" });
      return;
    }
    qc.invalidateQueries({ queryKey: ["ffe-schedule"] });
    qc.invalidateQueries({ queryKey: ["delivery-tracker"] });
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (filterProjectId && item.project_id !== filterProjectId) return false;
      if (filterStudioId && item.studio_id !== filterStudioId) return false;
      if (filterClient && item.client_name !== filterClient) return false;
      return true;
    });
  }, [items, filterProjectId, filterStudioId, filterClient]);

  const displayedItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return filteredItems;
    return filteredItems.filter((item) => {
      const haystack = [
        item.product_name,
        item.brand_name,
        item.category,
        item.sku,
        item.project_name,
        item.client_name,
        item.studio_name,
        item.po_number,
        item.cost_code,
        item.quote_ref,
        item.dimensions,
        item.materials,
        STAGE_LABEL[item.kanban_status || ""] || item.kanban_status,
      ].map((v) => (v || "").toLowerCase());
      return haystack.some((s) => s.includes(q));
    });
  }, [filteredItems, searchQuery]);

  const projectOptions = useMemo(() => {
    const map = new Map<string, string>();
    items.forEach((i) => { if (i.project_id && i.project_name) map.set(i.project_id, i.project_name); });
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [items]);

  const studioOptions = useMemo(() => {
    const map = new Map<string, string>();
    items.forEach((i) => { if (i.studio_id && i.studio_name) map.set(i.studio_id, i.studio_name); });
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [items]);

  const clientOptions = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => { if (i.client_name) set.add(i.client_name); });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const hasActiveFilters = filterProjectId || filterStudioId || filterClient;
  const clearFilters = () => {
    setFilterProjectId("");
    setFilterStudioId("");
    setFilterClient("");
    if (projectFilter) clearProjectFilter();
  };

  const handleExport = async () => {
    if (!displayedItems.length) return;
    setExporting(true);
    try {
      // Group by quote so PO auto-numbering is stable per quote
      const seqByQuote: Record<string, number> = {};
      const lines: ProcurementLine[] = displayedItems.map((item) => {
        seqByQuote[item.quote_id] = (seqByQuote[item.quote_id] || 0) + 1;
        const seq = seqByQuote[item.quote_id];
        const lead =
          leadOverride(item.lead_time_weeks_override) ?? parseLeadWeeks(item.lead_time);
        return {
          po_number: item.po_number || autoPoNumber(item.quote_ref, seq),
          cost_code: item.cost_code || "",
          room: item.client_name || "",
          item_code: item.sku || "",
          designer: item.brand_name,
          product_name: item.product_name,
          finish_or_com: [item.dimensions, item.materials].filter(Boolean).join(" · "),
          quantity: item.quantity,
          unit_rrp_cents: item.rrp_price_cents,
          unit_trade_cents: item.unit_price_cents,
          currency: item.currency,
          lead_time_weeks: lead,
          deposit_pct: item.deposit_pct_override ?? 0.6,
          status: "Confirmed",
          supplier: item.brand_name,
          notes: item.category || "",
          price_source: item.price_source,
        };
      });

      const today = new Date().toISOString().slice(0, 10);
      await downloadProcurementWorkbook({
        meta: {
          project_name: "FF&E Schedule",
          client_name: filteredItems.find((i) => i.client_name)?.client_name || "—",
          designer_studio: "—",
          address: "—",
          revision: "Rev 1",
          quote_refs: [...new Set(displayedItems.map((i) => i.quote_ref))],
        },
        lines,
        fileName: `ffe-schedule-${today}.xlsx`,
      });
      toast({ title: frenchCopy("Excel export ready"), description: frenchCopy("Procurement workbook downloaded.") });
    } catch (err: any) {
      toast({
        title: frenchCopy("Export failed"),
        description: err?.message || "Unable to generate workbook.",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  const [packaging, setPackaging] = useState(false);
  const handleSpecPackage = async () => {
    if (!displayedItems.length) return;
    setPackaging(true);
    try {
      // Deduplicate by product_name+brand for cleaner ZIP
      const seen = new Set<string>();
      const products: SpecPackageProduct[] = [];
      for (const it of displayedItems) {
        const key = `${it.brand_name}|${it.product_name}`;
        if (seen.has(key)) continue;
        seen.add(key);
        products.push({
          product_name: it.product_name,
          brand_name: it.brand_name,
          category: it.category,
          sku: it.sku,
          dimensions: it.dimensions,
          materials: it.materials,
          lead_time: it.lead_time,
          pdf_url: it.spec_sheet_url,
        });
      }
      const projectName = displayedItems.find((i) => i.client_name)?.client_name || "Project";
      const { blob, filename, missingPdfs } = await generateSpecPackageZip(products, {
        projectName,
        studioName: "Maison Affluency",
      });
      downloadBlob(blob, filename);
      toast({
        title: frenchCopy("Spec package ready"),
        description: missingPdfs.length
          ? `Downloaded with ${products.length} cover sheets. ${missingPdfs.length} attached PDFs were unreachable.`
          : `Downloaded with ${products.length} structured cover sheets.`,
      });
    } catch (err: any) {
      toast({ title: frenchCopy("Spec package failed"), description: err?.message || "Unable to build ZIP.", variant: "destructive" });
    } finally {
      setPackaging(false);
    }
  };

  const totalValue = displayedItems.reduce((sum, i) => sum + (i.unit_price_cents || 0) * i.quantity, 0);

  return (
    <>
      <Helmet><title>FF&E Schedule — Trade Portal</title></Helmet>
      <div className="w-full min-w-0 max-w-full space-y-6 2xl:max-w-[1800px]">
        <TradeBreadcrumb current="FF&E schedule" currentProjectTab="ffe" />
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl text-foreground"><FrenchText text={"FF&E Schedule"} /></h1>
            <p className="font-body text-sm text-muted-foreground mt-1">
              <FrenchText text={"Procurement-grade FF&E generated from your confirmed quotes — Excel export with PO numbers, lead times, deposit schedule and cost codes."} /></p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={handleSpecPackage} disabled={!displayedItems.length || packaging} variant="outline" size="sm">
              {packaging ? <DotCircleLoader size="sm" className="mr-2" /> : <Package className="h-4 w-4 mr-2" />}
              <FrenchText text={"Spec Package (.zip)"} /></Button>
            <Button onClick={handleExport} disabled={!displayedItems.length || exporting} variant="outline" size="sm">
              {exporting ? <DotCircleLoader size="sm" className="mr-2" /> : <Download className="h-4 w-4 mr-2" />}
              <FrenchText text={"Export Excel (.xlsx)"} /></Button>
          </div>
        </div>

        {projectFilter && (
          <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/20 px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <FolderKanban className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <span className="font-body text-xs text-muted-foreground truncate">
                <FrenchText text={"Showing FF&E for project:"} />{" "}
                <Link to={`/trade/projects/${projectFilter}`} className="text-foreground underline underline-offset-2">
                  {projectName || frenchCopy("loading…")}
                </Link>
              </span>
            </div>
            <button
              onClick={clearProjectFilter}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-background hover:bg-muted/40 px-2 py-0.5 font-body text-[11px] text-muted-foreground"
            >
              <FrenchText text={"Clear "} /><X className="h-3 w-3" />
            </button>
          </div>
        )}

        {isLoading ? (
          <PageLoader />
        ) : items.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-border rounded-lg">
            <FileSpreadsheet className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
            <p className="font-body text-sm text-muted-foreground"><FrenchText text={"No items yet. Submit a quote to generate your FF&E schedule."} /></p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-muted/20 px-3 py-2">
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Filter className="h-3.5 w-3.5" />
                <span className="font-body text-[11px] uppercase tracking-wider"><FrenchText text={"Filter by"} /></span>
              </div>
              <select
                value={filterProjectId}
                onChange={(e) => setFilterProjectId(e.target.value)}
                className="rounded border border-border bg-background px-2 py-1 font-body text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
              >
                <option value=""><FrenchText text={"All Projects"} /></option>
                {projectOptions.map(([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
              </select>
              <select
                value={filterStudioId}
                onChange={(e) => setFilterStudioId(e.target.value)}
                className="rounded border border-border bg-background px-2 py-1 font-body text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
              >
                <option value=""><FrenchText text={"All Studios"} /></option>
                {studioOptions.map(([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
              </select>
              <select
                value={filterClient}
                onChange={(e) => setFilterClient(e.target.value)}
                className="rounded border border-border bg-background px-2 py-1 font-body text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
              >
                <option value=""><FrenchText text={"All Clients"} /></option>
                {clientOptions.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-background hover:bg-muted/40 px-2 py-0.5 font-body text-[11px] text-muted-foreground"
                >
                  <FrenchText text={"Clear "} /><X className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-[220px] flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={frenchCopy("Search items, brands, projects, POs…")}
                  className="h-8 w-full rounded-md border border-border bg-background pl-8 pr-3 font-body text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-hidden focus:ring-1 focus:ring-ring"
                />
              </div>
              <div className="ml-auto flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5">
                  <Switch id="compact-view" checked={isCompact} onCheckedChange={setIsCompact} className="scale-90" />
                  <label htmlFor="compact-view" className="cursor-pointer font-body text-xs text-foreground">
                    <FrenchText text={"Compact View"} /></label>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="h-8 gap-1.5 font-body text-[11px]">
                      <Eye className="h-3.5 w-3.5" />
                      <FrenchText text={"View Presets"} />{activePreset && (
                        <span className="ml-0.5 inline-flex h-1.5 w-1.5 rounded-full bg-primary transition-all duration-200" aria-hidden="true" />
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64">
                    <DropdownMenuLabel className="font-body text-[10px] uppercase tracking-wider text-muted-foreground">
                      <FrenchText text={"Preset layouts"} /></DropdownMenuLabel>
                    {DEFAULT_VIEW_PRESETS.map((preset) => {
                      const isActive = activePreset?.name === preset.name;
                      return (
                        <DropdownMenuItem
                          key={preset.name}
                          onClick={() => applyPreset(preset)}
                          className={`flex items-center gap-2 font-body text-xs transition-all duration-200 ${isActive ? "font-semibold bg-accent/40" : ""}`}
                        >
                          {isActive ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-primary transition-all duration-200" />
                          ) : (
                            <span className="inline-flex h-3.5 w-3.5 shrink-0 transition-all duration-200" aria-hidden="true" />
                          )}
                          {preset.name}
                        </DropdownMenuItem>
                      );
                    })}
                    {customPresets.length > 0 && <DropdownMenuSeparator />}
                    {customPresets.map((preset) => {
                      const isActive = activePreset?.name === preset.name;
                      return (
                        <DropdownMenuItem
                          key={preset.name}
                          onClick={() => applyPreset(preset)}
                          className={`group flex items-center gap-2 font-body text-xs transition-all duration-200 ${isActive ? "font-semibold bg-accent/40" : ""}`}
                        >
                          {isActive ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-primary transition-all duration-200" />
                          ) : (
                            <span className="inline-flex h-3.5 w-3.5 shrink-0 transition-all duration-200" aria-hidden="true" />
                          )}
                          <span className="min-w-0 flex-1 truncate">{preset.name}</span>
                          <button
                            type="button"
                            aria-label={frenchTemplate("Delete preset __MA_VALUE_0__", [preset.name])}
                            className="ml-2 rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                            onClick={(e) => {
                              e.stopPropagation();
                              deletePreset(preset.name);
                            }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </DropdownMenuItem>
                      );
                    })}
                    <DropdownMenuSeparator />
                    <div className="p-1.5" onKeyDown={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1.5">
                        <input
                          value={presetName}
                          onChange={(e) => setPresetName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              saveCurrentAsPreset();
                            }
                          }}
                          placeholder={frenchCopy("Preset name…")}
                          maxLength={60}
                          className="h-7 min-w-0 flex-1 rounded border border-border bg-background px-2 font-body text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={!presetName.trim()}
                          onClick={saveCurrentAsPreset}
                          className="h-7 gap-1 px-2 font-body text-[11px]"
                        >
                          <Plus className="h-3 w-3" />
                          <FrenchText text={"Save"} /></Button>
                      </div>
                      <p className="mt-1 px-0.5 font-body text-[9px] uppercase tracking-wider text-muted-foreground/70">
                        <FrenchText text={"+ Save current layout as preset"} /></p>
                    </div>
                  </DropdownMenuContent>
                </DropdownMenu>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="h-8 gap-1.5 font-body text-[11px]">
                      <Columns3 className="h-3.5 w-3.5" />
                      <FrenchText text={"Columns"} /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 max-h-80 overflow-y-auto">
                    <DropdownMenuLabel className="font-body text-[10px] uppercase tracking-wider text-muted-foreground">
                      <FrenchText text={"Toggle columns"} /></DropdownMenuLabel>
                    <DropdownMenuItem
                      onClick={resetColumns}
                      className="font-body text-xs text-muted-foreground focus:text-accent-foreground"
                    >
                      <RotateCcw className="mr-2 h-3.5 w-3.5" />
                      <FrenchText text={"Reset to default"} /></DropdownMenuItem>
                    <DropdownMenuSeparator />
                    {FFE_COLUMNS.map((col) => (
                      <DropdownMenuCheckboxItem
                        key={col.key}
                        checked={!hiddenColumns.includes(col.key)}
                        disabled={col.locked}
                        onCheckedChange={(checked) => toggleColumn(col.key, checked === true)}
                        onSelect={(e) => e.preventDefault()}
                        className="font-body text-xs"
                      >
                        {col.label}
                        {col.locked && <span className="ml-auto text-[9px] uppercase tracking-wider text-muted-foreground/60"><FrenchText text={"Locked"} /></span>}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {displayedItems.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-border rounded-lg">
                <p className="font-body text-sm text-muted-foreground"><FrenchText text={"No items match your filters or search."} /></p>
              </div>
            ) : (
                <>
                  <div className="max-w-full min-w-0 overflow-x-auto overscroll-x-contain border border-border rounded-lg">
                    <table className={`w-full min-w-[1280px] table-fixed text-left ${tableDensity.body} 2xl:min-w-0`}>
                      <colgroup>
                        {visibleColumns.map((c) => <col key={c.key} className={c.width} />)}
                      </colgroup>
                      <thead>
                        <tr className="border-b border-border bg-muted/30">
                          {visibleColumns.map((c) => (
                            <th
                              key={c.key}
                              className={`${c.key === "image" ? "sticky left-0 z-20 border-r border-border/70 bg-muted text-center" : ""} ${c.key === "quote" ? "sticky right-0 z-20 border-l border-border/70 bg-muted text-center" : ""} ${tableDensity.th} font-body text-[9px] uppercase tracking-wider text-muted-foreground`}
                            >
                              {c.key === "image" ? "" : c.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {displayedItems.map((item, i) => {
                          const lead = leadOverride(item.lead_time_weeks_override) ?? parseLeadWeeks(item.lead_time);
                          const expected = expectedReadyDate(item, lead);
                          const requiredBy = item.required_by_date ? new Date(item.required_by_date) : null;
                          const slackDays = expected && requiredBy
                            ? Math.round((requiredBy.getTime() - expected.getTime()) / 86400000)
                            : null;
                          return (
                            <tr key={i} className="group border-b border-border/50 transition-colors hover:bg-muted/20">
                              <td className={`sticky left-0 z-10 border-r border-border/60 bg-background ${tableDensity.tdImg} transition-colors group-hover:bg-muted`}>
                                <div className="flex items-center justify-center">
                                  {item.image_url ? (
                                    <img
                                      src={item.image_url}
                                      alt={item.product_name}
                                      loading="lazy"
                                      className={`${tableDensity.img} object-cover rounded border border-border/50 bg-muted/20`}
                                    />
                                  ) : (
                                    <div className={`${tableDensity.img} rounded border border-dashed border-border/50 bg-muted/10`} aria-hidden />
                                  )}
                                </div>
                              </td>
                              {isColVisible("po") && <td className={`${tableDensity.td} font-body ${tableDensity.body} text-muted-foreground tabular-nums`}><TruncatedCellText value={item.po_number || "auto"} className={item.po_number ? "" : "italic text-muted-foreground/60"} /></td>}
                              {isColVisible("cost_code") && <td className={`${tableDensity.td} font-body ${tableDensity.body} text-muted-foreground`}><TruncatedCellText value={item.cost_code} /></td>}
                              <td className={`${tableDensity.td} font-body ${tableDensity.product} text-foreground`}><TruncatedCellText value={item.product_name} /></td>
                              {isColVisible("brand") && <td className={`${tableDensity.td} font-body ${tableDensity.body} text-muted-foreground`}><TruncatedCellText value={item.brand_name} /></td>}
                              {isColVisible("project") && <td className={`${tableDensity.td} font-body ${tableDensity.body} text-muted-foreground`}>
                                {item.project_id ? (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Link to={`/trade/projects/${item.project_id}`} className="block min-w-0 truncate text-foreground underline underline-offset-2">
                                        {item.project_name || "—"}
                                      </Link>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="max-w-sm break-words font-body text-xs">{item.project_name || "—"}</TooltipContent>
                                  </Tooltip>
                                ) : "—"}
                              </td>}
                              {isColVisible("client") && <td className={`${tableDensity.td} font-body ${tableDensity.body} text-muted-foreground`}><TruncatedCellText value={item.client_name} /></td>}
                              {isColVisible("studio") && <td className={`${tableDensity.td} font-body ${tableDensity.body} text-muted-foreground`}><TruncatedCellText value={item.studio_name} /></td>}
                              {isColVisible("qty") && <td className={`${tableDensity.td} text-center font-body ${tableDensity.qty} text-foreground`}>{item.quantity}</td>}
                              {isColVisible("unit_trade") && <td className={`overflow-hidden ${tableDensity.td} font-body ${tableDensity.body} text-foreground tabular-nums`}>{item.unit_price_cents ? <UnitPriceWithSource cents={item.unit_price_cents} source={item.price_source} differsFromCatalogue={item.price_differs_from_catalogue} catalogueCents={item.catalogue_price_cents} /> : frenchCopy("TBD")}</td>}
                              {isColVisible("total") && <td className={`whitespace-nowrap ${tableDensity.td} font-body ${tableDensity.body} font-medium text-foreground tabular-nums`}>{item.unit_price_cents ? `€${((item.unit_price_cents * item.quantity) / 100).toFixed(0)}` : frenchCopy("TBD")}</td>}
                              {isColVisible("lead") && <td className={`whitespace-nowrap ${tableDensity.td} font-body ${tableDensity.body} text-muted-foreground`}>{lead === 0 ? <span className="text-emerald-700 font-medium"><FrenchText text={"In stock"} /></span> : lead != null ? frenchTemplate("__MA_VALUE_0__ wks", [lead]) : "—"}</td>}
                              {isColVisible("stage") && <td className={`${tableDensity.td} font-body ${tableDensity.body} text-muted-foreground`}><TruncatedCellText value={STAGE_LABEL[item.kanban_status || ""] || item.kanban_status} /></td>}
                              {isColVisible("expected") && <td className={`whitespace-nowrap ${tableDensity.td} font-body ${tableDensity.body} text-muted-foreground tabular-nums`}>{fmtDate(expected)}</td>}
                              {isColVisible("required") && <td className={`${tableDensity.td} font-body ${tableDensity.body}`}>
                                <input
                                  type="date"
                                  defaultValue={item.required_by_date || ""}
                                  onBlur={(e) => {
                                    const v = e.target.value;
                                    if ((v || null) !== (item.required_by_date || null)) saveRequiredBy(item.item_id, v);
                                  }}
                                  className="w-full min-w-0 rounded border border-border bg-background px-1 py-0.5 font-body text-[10px] text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
                                />
                              </td>}
                              {isColVisible("slack") && <td className={`${tableDensity.td} text-center font-body ${tableDensity.body}`}>{slackBadge(slackDays)}</td>}
                              <td className={`sticky right-0 z-10 border-l border-border/60 bg-background ${tableDensity.td} text-center font-body ${tableDensity.body} transition-colors group-hover:bg-muted`}>
                                <Button type="button" variant="ghost" size="sm" className={`${tableDensity.quoteBtn} max-w-full tabular-nums`} onClick={() => setSelectedItem(item)} title={frenchTemplate("Open __MA_VALUE_0__", [item.quote_ref])}>
                                  {item.quote_ref}
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        {(() => {
                          const totalIdx = visibleColumns.findIndex((c) => c.key === "total");
                          if (totalIdx < 0) {
                            return (
                              <tr className="bg-muted/30">
                                <td colSpan={visibleColumns.length} className={`sticky right-0 border-l border-border/60 bg-muted ${tableDensity.foot} font-body text-foreground font-medium text-right`}>
                                  <FrenchText text={"Total "} /><span className="font-display font-semibold">{totalValue > 0 ? `€${(totalValue / 100).toFixed(2)}` : "—"}</span>
                                </td>
                              </tr>
                            );
                          }
                          return (
                            <tr className="bg-muted/30">
                              <td colSpan={totalIdx} className={`${tableDensity.foot} font-body text-foreground font-medium text-right`}><FrenchText text={"Total"} /></td>
                              <td className={`${tableDensity.foot} font-display text-foreground font-semibold`}>
                                {totalValue > 0 ? `€${(totalValue / 100).toFixed(2)}` : "—"}
                              </td>
                              <td colSpan={visibleColumns.length - totalIdx - 1} className="sticky right-0 border-l border-border/60 bg-muted" />
                            </tr>
                          );
                        })()}
                      </tfoot>
                    </table>
                  </div>
            <p className="font-body text-[11px] text-muted-foreground/70">
              <FrenchText text={"PO numbers and cost codes can be edited per line on each quote. Empty PO numbers are auto-generated as "} /><code><FrenchText text={"QU-XXXXXX-NNN"} /></code> <FrenchText text={" at export time."} /></p>
              </>
            )}
          </>
        )}
      </div>
      <QuoteLineDrawer
        item={selectedItem ? ({ ...selectedItem, stage: selectedItem.kanban_status } as QuoteLineDrawerItem) : null}
        onOpenChange={(open) => !open && setSelectedItem(null)}
      />
    </>
  );
}
