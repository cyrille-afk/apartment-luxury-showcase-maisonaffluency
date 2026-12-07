import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { downloadDocumentPdf } from "@/lib/appPdfDownload";
import { Helmet } from "react-helmet-async";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Link } from "@/lib/router-compat";
import { DotCircleLoader, PageLoader } from "@/components/ui/dot-circle-loader";
import TradeBreadcrumb from "@/components/trade/TradeBreadcrumb";
import { CalendarClock, ChevronRight, CalendarPlus, ImageOff, Download, FileSpreadsheet, FileText, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import QuoteLineDrawer, { type QuoteLineDrawerItem } from "@/components/trade/QuoteLineDrawer";
import { fillTradeProductImageFallbacks } from "@/lib/tradeProductImageFallback";

const STAGE_LABEL: Record<string, string> = {
  not_started: "Not started",
  deposit_pending: "Deposit pending",
  in_production: "In production",
  ready_to_ship: "Ready to ship",
  in_transit: "In transit",
  customs: "Customs",
  delivered: "Delivered",
};

function parseLeadWeeks(text: string | null): number | null {
  if (!text) return null;
  const range = text.match(/(\d+)\s*(?:-|–|—|to)\s*(\d+)/i);
  if (range) return parseInt(range[2], 10);
  const single = text.match(/\d+/);
  return single ? parseInt(single[0], 10) : null;
}

function expectedReady(tl: any, leadWeeks: number | null, quoteCreatedAt: string | null, override?: string | null): Date | null {
  // A schedule dragged on the Gantt timeline wins over every derived estimate.
  if (override) return new Date(override);
  if (tl?.actual_delivery_at) return new Date(tl.actual_delivery_at);
  if (tl?.estimated_delivery_at) return new Date(tl.estimated_delivery_at);
  const anchor = tl?.deposit_paid_at || quoteCreatedAt;
  if (!anchor || leadWeeks == null) return null;
  const d = new Date(anchor);
  d.setDate(d.getDate() + (leadWeeks + (tl?.shipping_weeks || 0)) * 7);
  return d;
}

function fmtDate(d: Date | null): string {
  if (!d || isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "2-digit" });
}

function slackBadge(slackDays: number | null) {
  if (slackDays == null) return <span className="text-muted-foreground text-xs">—</span>;
  if (slackDays < 0)
    return <span className="inline-flex items-center rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-[10px] font-medium tabular-nums">{slackDays}<FrenchText text={"d late"} /></span>;
  if (slackDays <= 14)
    return <span className="inline-flex items-center rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-medium tabular-nums">{slackDays}<FrenchText text={"d slack"} /></span>;
  return <span className="inline-flex items-center rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-medium tabular-nums">{slackDays}<FrenchText text={"d slack"} /></span>;
}

function statusDot(slackDays: number | null) {
  if (slackDays == null) return null;
  let label = "On Track";
  let detail = `${slackDays}d of slack`;
  let color = "bg-emerald-500";
  if (slackDays < 0) {
    label = "Late";
    detail = `${Math.abs(slackDays)}d past required date`;
    color = "bg-red-500";
  } else if (slackDays <= 14) {
    label = "Tight Timeline";
    detail = "Less than 2 weeks slack";
    color = "bg-amber-500";
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className={cn(
            "absolute -bottom-1 -right-1 z-10 h-3 w-3 rounded-full ring-2 ring-background cursor-help",
            color,
          )}
          aria-label={`Status: ${label}`}
        />
      </TooltipTrigger>
      <TooltipContent side="right" className="max-w-[16rem]">
        <p className="font-body text-xs font-medium">{label}</p>
        <p className="font-body text-[10px] text-muted-foreground">{detail}</p>
      </TooltipContent>
    </Tooltip>
  );
}

function statusLabelBadge(slackDays: number | null) {
  if (slackDays == null) return null;
  if (slackDays < 0)
    return <span className="inline-flex items-center rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-[10px] font-medium tabular-nums"><FrenchText text={"Late"} /></span>;
  if (slackDays <= 14)
    return <span className="inline-flex items-center rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-medium tabular-nums"><FrenchText text={"Tight Timeline"} /></span>;
  return <span className="inline-flex items-center rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-medium tabular-nums"><FrenchText text={"On Track"} /></span>;
}

function formatMoney(cents: number | null, currency: string): string {
  if (cents == null) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(cents / 100);
}

interface Line {
  item_id: string;
  product_name: string;
  brand_name: string;
  image_url: string | null;
  quantity: number;
  quote_id: string;
  quote_ref: string;
  project_id: string | null;
  project_name: string | null;
  client_name: string | null;
  required_by_date: string | null;
  stage: string | null;
  expected: Date | null;
  slack: number | null;
  po_number: string | null;
  cost_code: string | null;
  lead_time: string | null;
  lead_time_weeks_override: number | null;
  dimensions: string | null;
  materials: string | null;
  sku: string | null;
  price_cents: number | null;
  currency: string;
  po_status: string | null;
  po_approved_by_name: string | null;
  po_approved_at: string | null;
}

export default function TradeDeliveryTracker() {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { user } = useAuth();
  const [selectedLine, setSelectedLine] = useState<Line | null>(null);
  const [previewLine, setPreviewLine] = useState<Line | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "late" | "tight" | "ontrack">("all");
  const [searchTerm, setSearchTerm] = useState("");

  const { data: lines = [], isLoading } = useQuery({
    queryKey: ["delivery-tracker", user?.id],
    queryFn: async (): Promise<Line[]> => {
      const { data: quotes } = await supabase
        .from("trade_quotes")
        .select("id, client_name, status, project_id, created_at, currency")
        .eq("user_id", user!.id)
        .in("status", ["confirmed", "submitted", "responded", "priced", "deposit_paid", "paid"]);
      if (!quotes?.length) return [];
      const quoteIds = quotes.map((q) => q.id);

      const [{ data: qItems }, { data: timelines }] = await Promise.all([
        supabase
          .from("trade_quote_items")
          .select("id, product_id, quantity, quote_id, po_number, cost_code, lead_time_weeks_override, required_by_date, expected_ready_override, unit_price_cents, po_status, po_approved_by_name, po_approved_at")
          .in("quote_id", quoteIds),
        supabase
          .from("order_timeline" as any)
          .select("quote_id, kanban_status, deposit_paid_at, shipping_weeks, estimated_delivery_at, actual_delivery_at")
          .in("quote_id", quoteIds),
      ]);

      if (!qItems?.length) return [];

      const productIds = [...new Set(qItems.map((i) => i.product_id))];
      const { data: productsRaw } = await supabase
        .from("trade_products")
        .select("id, product_name, brand_name, image_url, lead_time, dimensions, materials, sku")
        .in("id", productIds);
      const products = await fillTradeProductImageFallbacks((productsRaw || []) as any[]);

      const projectIds = [...new Set(quotes.map((q: any) => q.project_id).filter(Boolean))] as string[];
      const { data: projects } = projectIds.length
        ? await supabase.from("projects" as any).select("id, name").in("id", projectIds)
        : { data: [] as any[] };

      const productMap = Object.fromEntries((products || []).map((p) => [p.id, p]));
      const quoteMap = Object.fromEntries(quotes.map((q) => [q.id, q]));
      const projectMap = Object.fromEntries(((projects as any[]) || []).map((p: any) => [p.id, p.name]));
      const timelineMap = Object.fromEntries(((timelines as any[]) || []).map((t: any) => [t.quote_id, t]));

      return qItems.map((it: any) => {
        const p: any = productMap[it.product_id];
        const q: any = quoteMap[it.quote_id];
        const tl = timelineMap[it.quote_id];
        const lead = it.lead_time_weeks_override ?? parseLeadWeeks(p?.lead_time || null);
        const expected = expectedReady(tl, lead, q?.created_at || null, it.expected_ready_override);
        const requiredBy = it.required_by_date ? new Date(it.required_by_date) : null;
        const slack = expected && requiredBy
          ? Math.round((requiredBy.getTime() - expected.getTime()) / 86400000)
          : null;
        return {
          item_id: it.id,
          product_name: p?.product_name || "Unknown",
          brand_name: p?.brand_name || "",
          image_url: p?.image_url || null,
          quantity: it.quantity,
          quote_id: it.quote_id,
          quote_ref: `QU-${it.quote_id.slice(0, 6).toUpperCase()}`,
          project_id: q?.project_id || null,
          project_name: q?.project_id ? projectMap[q.project_id] || null : null,
          client_name: q?.client_name || null,
          required_by_date: it.required_by_date || null,
          stage: tl?.kanban_status || null,
          expected,
          slack,
          po_number: it.po_number ?? null,
          cost_code: it.cost_code ?? null,
          lead_time: p?.lead_time || null,
          lead_time_weeks_override: it.lead_time_weeks_override ?? null,
          dimensions: p?.dimensions || null,
          materials: p?.materials || null,
          sku: p?.sku || null,
          price_cents: it.unit_price_cents ?? null,
          currency: q?.currency || "EUR",
          po_status: it.po_status ?? "pending",
          po_approved_by_name: it.po_approved_by_name ?? null,
          po_approved_at: it.po_approved_at ?? null,
        };
      });
    },
    enabled: !!user,
  });

  const groups = useMemo(() => {
    const m = new Map<string, { id: string | null; name: string; lines: Line[] }>();
    for (const l of lines) {
      const key = l.project_id || "__none__";
      const name = l.project_name || "Unassigned";
      if (!m.has(key)) m.set(key, { id: l.project_id, name, lines: [] });
      m.get(key)!.lines.push(l);
    }
    return Array.from(m.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [lines]);

  const statusCounts = useMemo(() => {
    return {
      all: lines.length,
      late: lines.filter((l) => l.slack != null && l.slack < 0).length,
      tight: lines.filter((l) => l.slack != null && l.slack >= 0 && l.slack <= 14).length,
      ontrack: lines.filter((l) => l.slack != null && l.slack > 14).length,
    };
  }, [lines]);

  const filteredGroups = useMemo(() => {
    return groups
      .map((g) => ({
        ...g,
        lines: g.lines.filter((l) => {
          if (statusFilter === "all") return true;
          if (l.slack == null) return false;
          if (statusFilter === "late") return l.slack < 0;
          if (statusFilter === "tight") return l.slack >= 0 && l.slack <= 14;
          return l.slack > 14;
        }),
      }))
      .filter((g) => g.lines.length > 0);
  }, [groups, statusFilter]);

  const visibleGroups = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return filteredGroups;
    return filteredGroups
      .map((g) => ({
        ...g,
        lines: g.lines.filter((l) => {
          const haystack = [
            l.product_name,
            l.brand_name,
            l.client_name,
            g.name,
            l.quote_ref,
            STAGE_LABEL[l.stage || ""] || l.stage || "",
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          return haystack.includes(term);
        }),
      }))
      .filter((g) => g.lines.length > 0);
  }, [filteredGroups, searchTerm]);

  const filterTabs: { key: "all" | "late" | "tight" | "ontrack"; label: string }[] = [
    { key: "all", label: "All Items" },
    { key: "late", label: "Late" },
    { key: "tight", label: "Tight Timeline" },
    { key: "ontrack", label: "On Track" },
  ];

  function filterButtonClasses(key: typeof statusFilter) {
    const active = statusFilter === key;
    const base = "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-body text-xs transition-colors";
    if (key === "all") {
      return cn(base, active ? "border-foreground bg-foreground text-background" : "border-border bg-background text-muted-foreground hover:text-foreground");
    }
    if (key === "late") {
      return cn(base, active ? "border-red-200 bg-red-50 text-red-800" : "border-border bg-background text-muted-foreground hover:text-red-700");
    }
    if (key === "tight") {
      return cn(base, active ? "border-amber-200 bg-amber-50 text-amber-800" : "border-border bg-background text-muted-foreground hover:text-amber-700");
    }
    return cn(base, active ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-border bg-background text-muted-foreground hover:text-emerald-700");
  }

  function statusText(slack: number | null): string {
    if (slack == null) return "—";
    if (slack < 0) return "Late";
    if (slack <= 14) return "Tight Timeline";
    return "On Track";
  }

  const exportRows = useMemo(
    () =>
      visibleGroups.flatMap((g) =>
        g.lines
          .slice()
          .sort((a, b) => (a.required_by_date || "9999-12-31").localeCompare(b.required_by_date || "9999-12-31"))
          .map((l) => ({
            project: g.name,
            item: l.product_name,
            brand: l.brand_name,
            qty: l.quantity,
            client: l.client_name || "—",
            stage: STAGE_LABEL[l.stage || ""] || l.stage || "—",
            expected: fmtDate(l.expected),
            requiredBy: l.required_by_date ? fmtDate(new Date(l.required_by_date)) : "—",
            status: statusText(l.slack),
            slack: l.slack,
            quote: l.quote_ref,
          })),
      ),
    [visibleGroups],
  );

  const visibleTotals = useMemo(() => {
    const items = visibleGroups.flatMap((g) => g.lines);
    const byCurrency: Record<string, number> = {};
    for (const l of items) {
      if (l.price_cents != null && l.quantity > 0) {
        byCurrency[l.currency] = (byCurrency[l.currency] || 0) + l.price_cents * l.quantity;
      }
    }
    const lateItems = items.filter((l) => l.slack != null && l.slack < 0);
    const avgDaysOverdue = lateItems.length
      ? Math.round(lateItems.reduce((sum, l) => sum + Math.abs(l.slack!), 0) / lateItems.length)
      : 0;
    return { totalItems: items.length, byCurrency, avgDaysOverdue };
  }, [visibleGroups]);

  const activeFilterLabel = filterTabs.find((t) => t.key === statusFilter)?.label || "All Items";

  function handleExportCsv() {
    const headers = ["Project", "Item Name", "Brand", "Quantity", "Client", "Stage", "Expected Ready", "Required By", "Status", "Quote ID"];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [
      headers.map(esc).join(","),
      ...exportRows.map((r) =>
        [r.project, r.item, r.brand, r.qty, r.client, r.stage, r.expected, r.requiredBy, r.status, r.quote].map(esc).join(","),
      ),
    ].join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `delivery-tracker-${statusFilter}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function handleExportPdf() {
    const colorFor = (s: string) => (s === "Late" ? "#b91c1c" : s === "Tight Timeline" ? "#b45309" : s === "On Track" ? "#047857" : "#6b7280");
    const escHtml = (v: unknown) =>
      String(v ?? "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));
    const rowsHtml = exportRows
      .map(
        (r) => `<tr>
          <td>${escHtml(r.project)}</td><td>${escHtml(r.item)}</td><td>${escHtml(r.brand)}</td>
          <td class="num">${escHtml(r.qty)}</td><td>${escHtml(r.client)}</td><td>${escHtml(r.stage)}</td>
          <td class="num">${escHtml(r.expected)}</td><td class="num">${escHtml(r.requiredBy)}</td>
          <td style="color:${colorFor(r.status)};font-weight:600">${escHtml(r.status)}</td><td class="num">${escHtml(r.quote)}</td>
        </tr>`,
      )
      .join("");
    const generatedOn = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    const logoUrl = `${window.location.origin}/logo.png`;
    const totalValueLabel = Object.keys(visibleTotals.byCurrency).length > 1 ? "Total Value" : "Total Value";
    const summaryHtml = `<div class="summary-row"><span class="summary-label">Total Items</span><span class="summary-value">${visibleTotals.totalItems}</span></div>` +
      Object.entries(visibleTotals.byCurrency)
        .map(([currency, cents]) => `<div class="summary-row"><span class="summary-label">${escHtml(totalValueLabel)}</span><span class="summary-value">${escHtml(formatMoney(cents, currency))}</span></div>`)
        .join("");
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Delivery Tracker</title>
      <style>
        @page { size: A4 landscape; margin: 14mm; }
        body { font-family: Georgia, 'Times New Roman', serif; color: #1c1c1c; }
        header.report-header { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; padding-bottom: 12px; margin-bottom: 18px; border-bottom: 1px solid #d4d4d4; }
        .brand img { height: 40px; display: block; }
        .brand .brand-name { font-size: 15px; letter-spacing: .28em; text-transform: uppercase; }
        .generated { font-family: Helvetica, Arial, sans-serif; text-align: right; }
        .generated .date-stamp { font-size: 10px; letter-spacing: .12em; text-transform: uppercase; color: #6b7280; }
        .generated .summary { margin-top: 8px; color: #6b7280; font-size: 10px; }
        .generated .summary-row { display: flex; justify-content: flex-end; gap: 10px; margin-bottom: 2px; }
        .generated .summary-label { color: #9ca3af; font-weight: 500; text-transform: uppercase; letter-spacing: .04em; }
        .generated .summary-value { color: #374151; font-weight: 600; }
        h1 { font-size: 18px; margin: 0 0 4px; }
        p.meta { font-size: 11px; color: #6b7280; margin: 0 0 16px; letter-spacing: .06em; text-transform: uppercase; }
        table { width: 100%; border-collapse: collapse; font-family: Helvetica, Arial, sans-serif; font-size: 10px; }
        th { text-align: left; text-transform: uppercase; letter-spacing: .08em; font-size: 8px; color: #6b7280; border-bottom: 1px solid #d4d4d4; padding: 6px 6px; }
        td { padding: 6px 6px; border-bottom: 1px solid #eee; vertical-align: top; }
        td.num { white-space: nowrap; font-variant-numeric: tabular-nums; }
        tr { break-inside: avoid; }
      </style></head><body>
      <header class="report-header">
        <div class="brand">
          <img src="${logoUrl}" alt="Maison Affluency" onerror="this.style.display='none';this.nextElementSibling.style.display='block';" />
          <span class="brand-name" style="display:none">Maison Affluency</span>
        </div>
        <div class="generated">
          <div class="date-stamp">Report Generated: ${escHtml(generatedOn)}</div>
          <div class="summary">${summaryHtml || ""}</div>
        </div>
      </header>
      <h1>Delivery Tracker</h1>
      <p class="meta">${escHtml(activeFilterLabel)} · ${exportRows.length} line${exportRows.length === 1 ? "" : "s"}</p>
      <table><thead><tr>
        <th>Project</th><th>Item</th><th>Brand</th><th>Qty</th><th>Client</th><th>Stage</th>
        <th>Expected ready</th><th>Required by</th><th>Status</th><th>Quote</th>
      </tr></thead><tbody>${rowsHtml}</tbody></table>
      </body></html>`;
    void downloadDocumentPdf({ html, filename: "Delivery Tracker.pdf", landscape: true });
  }

  return (
    <>
      <Helmet><title>Delivery Tracker — Trade Portal</title></Helmet>
      <div className="w-full min-w-0 max-w-[1800px] space-y-6">
        <TradeBreadcrumb current="Delivery tracker" />
        <div>
          <h1 className="font-display text-2xl text-foreground"><FrenchText text={"Delivery Tracker"} /></h1>
          <p className="font-body text-sm text-muted-foreground mt-1">
            <FrenchText text={"Each line's order stage, expected ready date and slack against the deadline you set on the FF&E Schedule. Red = late, amber = ≤2 weeks of slack, green = comfortable."} /></p>
        </div>

        {isLoading ? (
          <PageLoader />
        ) : groups.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-border rounded-lg">
            <CalendarClock className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
            <p className="font-body text-sm text-muted-foreground"><FrenchText text={"No confirmed lines yet."} /></p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {filterTabs.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={filterButtonClasses(tab.key)}
                  >
                    <span>{<FrenchText text={tab.label} />}</span>
                    <span className={cn("inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0 font-body text-[10px] tabular-nums", statusFilter === tab.key ? "bg-white/30" : "bg-muted text-muted-foreground")}>
                      {statusCounts[tab.key]}
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex flex-1 flex-wrap items-center justify-start lg:justify-end gap-3">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={frenchCopy("Search items, brands, clients...")}
                    className="h-8 w-[260px] rounded-full border-border bg-background pl-8 pr-3 font-body text-xs placeholder:text-muted-foreground/70"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <div className="rounded-lg border border-border bg-background px-3 py-2 min-w-[90px] transition-colors">
                    <p className="font-body text-[10px] uppercase tracking-wider text-muted-foreground"><FrenchText text={"Total Items"} /></p>
                    <p className="font-display text-sm font-semibold text-foreground mt-0.5">{visibleTotals.totalItems}</p>
                  </div>
                  {Object.entries(visibleTotals.byCurrency).length === 0 ? (
                    <div className={cn(
                      "rounded-lg border px-3 py-2 min-w-[110px] transition-colors",
                      statusFilter === "late" ? "bg-red-50/80 border-red-200" : "bg-background border-border"
                    )}>
                      <p className={cn(
                        "font-body text-[10px] uppercase tracking-wider transition-colors",
                        statusFilter === "late" ? "text-red-400" : "text-muted-foreground"
                      )}><FrenchText text={"Filtered Value"} /></p>
                      <p className={cn(
                        "font-display text-sm font-semibold mt-0.5 transition-colors",
                        statusFilter === "late" ? "text-red-600" : "text-foreground"
                      )}>—</p>
                    </div>
                  ) : (
                    Object.entries(visibleTotals.byCurrency).map(([currency, cents]) => (
                      <div key={currency} className={cn(
                        "rounded-lg border px-3 py-2 min-w-[110px] transition-colors",
                        statusFilter === "late" ? "bg-red-50/80 border-red-200" : "bg-background border-border"
                      )}>
                        <p className={cn(
                          "font-body text-[10px] uppercase tracking-wider transition-colors",
                          statusFilter === "late" ? "text-red-400" : "text-muted-foreground"
                        )}><FrenchText text={"Filtered Value"} /></p>
                        <p className={cn(
                          "font-display text-sm font-semibold mt-0.5 transition-colors",
                          statusFilter === "late" ? "text-red-600" : "text-foreground"
                        )}>{formatMoney(cents, currency)}</p>
                      </div>
                    ))
                  )}
                  {statusFilter === "late" && visibleTotals.avgDaysOverdue > 0 && (
                    <div className="rounded-lg border bg-red-50/80 border-red-200 px-3 py-2 min-w-[90px] transition-colors">
                      <p className="font-body text-[10px] uppercase tracking-wider text-red-400"><FrenchText text={"Avg. Delay"} /></p>
                      <p className="font-display text-sm font-semibold text-red-600 mt-0.5">{visibleTotals.avgDaysOverdue} <FrenchText text={" Days"} /></p>
                    </div>
                  )}
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 rounded-full px-3 font-body text-xs" disabled={exportRows.length === 0}>
                      <Download className="h-3.5 w-3.5" />
                      <FrenchText text={"Export"} /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onSelect={() => handleExportCsv()} className="font-body text-xs">
                      <FileSpreadsheet className="mr-2 h-3.5 w-3.5" />
                      <FrenchText text={"Export to CSV"} /></DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => handleExportPdf()} className="font-body text-xs">
                      <FileText className="mr-2 h-3.5 w-3.5" />
                      <FrenchText text={"Export to PDF"} /></DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>


            {visibleGroups.length === 0 ? (
              <div className="text-center py-16 border border-dashed border-border rounded-lg">
                <CalendarClock className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
                <p className="font-body text-sm text-muted-foreground"><FrenchText text={"No items match the selected filters."} /></p>
              </div>
            ) : (
              <div className="space-y-8">
                {visibleGroups.map((g) => {
                  const worst = g.lines.reduce<number | null>((acc, l) => {
                    if (l.slack == null) return acc;
                    return acc == null || l.slack < acc ? l.slack : acc;
                  }, null);
              const lateCount = g.lines.filter((l) => l.slack != null && l.slack < 0).length;
              const tightCount = g.lines.filter((l) => l.slack != null && l.slack >= 0 && l.slack <= 14).length;
              return (
                <section key={g.id || g.name} className="space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      {g.id ? (
                        <Link to={`/trade/projects/${g.id}`} className="font-display text-base text-foreground underline underline-offset-2 inline-flex items-center gap-1">
                          {g.name} <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      ) : (
                        <span className="font-display text-base text-foreground">{g.name}</span>
                      )}
                      <span className="font-body text-[11px] text-muted-foreground">· {g.lines.length} <FrenchText text={" line"} />{g.lines.length === 1 ? "" : "s"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {lateCount > 0 && <span className="inline-flex items-center rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-[10px] font-medium">{lateCount} <FrenchText text={" late"} /></span>}
                      {tightCount > 0 && <span className="inline-flex items-center rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-medium">{tightCount} <FrenchText text={" tight"} /></span>}
                      {worst != null && slackBadge(worst)}
                    </div>
                  </div>
                  <div className="min-w-0 overflow-hidden border border-border rounded-lg">
                    <table className="w-full table-fixed text-left">
                      <colgroup>
                        <col className="w-[4%]" /><col className="w-[17%]" /><col className="w-[12%]" /><col className="w-[5%]" />
                        <col className="w-[12%]" /><col className="w-[12%]" /><col className="w-[11%]" />
                        <col className="w-[11%]" /><col className="w-[8%]" /><col className="w-[8%]" />
                      </colgroup>
                      <thead>
                        <tr className="border-b border-border bg-muted/30">
                          {["", "Item", "Brand", "Qty", "Client", "Stage", "Expected ready", "Required by", "Slack", "Quote"].map((h, index) => (
                            <th key={`${h}-${index}`} className="px-2.5 py-2 font-body text-[10px] uppercase tracking-wider text-muted-foreground first:pl-2 last:pr-4">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {g.lines
                          .slice()
                          .sort((a, b) => {
                            const ar = a.required_by_date || "9999-12-31";
                            const br = b.required_by_date || "9999-12-31";
                            return ar.localeCompare(br);
                          })
                          .map((l) => (
                             <tr
                               key={l.item_id}
                               className={`border-b border-border/50 transition-colors ${
                                 l.slack != null && l.slack < 0
                                   ? "bg-red-50/60 hover:bg-red-100/70"
                                   : "hover:bg-muted/20"
                               }`}
                             >
                              <td className="w-12 px-2 py-2">
                                <div className="relative flex h-10 w-10 items-center justify-center">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewLine(l)}
                                    className="group relative flex h-10 w-10 cursor-pointer items-center justify-center overflow-hidden rounded border border-border/50 bg-muted/20 transition-opacity hover:opacity-90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                    aria-label={frenchTemplate("Preview __MA_VALUE_0__", [l.product_name])}
                                  >
                                    {l.image_url ? (
                                      <img
                                        src={l.image_url}
                                        alt={l.product_name}
                                        loading="lazy"
                                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-110"
                                      />
                                    ) : (
                                      <ImageOff className="h-4 w-4 text-muted-foreground/60" />
                                    )}
                                  </button>
                                  {statusDot(l.slack)}
                                </div>
                              </td>
                              <td className="px-2.5 py-2 font-body text-sm text-foreground break-words">{l.product_name}</td>
                              <td className="px-2.5 py-2 font-body text-xs text-muted-foreground break-words">{l.brand_name}</td>
                              <td className="px-2.5 py-2 font-body text-sm text-foreground tabular-nums">{l.quantity}</td>
                              <td className="px-2.5 py-2 font-body text-xs text-muted-foreground break-words">{l.client_name || "—"}</td>
                              <td className="px-2.5 py-2 font-body text-xs text-muted-foreground">{STAGE_LABEL[l.stage || ""] || (l.stage || "—")}</td>
                              <td className="px-2.5 py-2 font-body text-xs text-muted-foreground tabular-nums">{fmtDate(l.expected)}</td>
                              <td className="px-2.5 py-2 font-body text-xs text-muted-foreground tabular-nums">{l.required_by_date ? fmtDate(new Date(l.required_by_date)) : <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-[10px]" onClick={() => setSelectedLine(l)}><CalendarPlus className="h-3 w-3 mr-1" /><FrenchText text={"Set on FF&E"} /></Button>}</td>
                              <td className="px-2.5 py-2 font-body text-xs">{slackBadge(l.slack)}</td>
                              <td className="px-2.5 py-2 pr-4 font-body text-xs">
                                <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-[10px] tabular-nums" onClick={() => setSelectedLine(l)}>
                                  {l.quote_ref}
                                </Button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    )}
  </div>

      <Dialog open={!!previewLine} onOpenChange={(open) => !open && setPreviewLine(null)}>
        <DialogContent className="max-w-2xl gap-0 overflow-hidden p-0 sm:rounded-lg">
          <div className="relative flex aspect-[4/3] w-full items-center justify-center bg-muted">
            {previewLine?.image_url ? (
              <img
                src={previewLine.image_url}
                alt={previewLine.product_name}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <ImageOff className="h-12 w-12" />
                <span className="font-body text-xs uppercase tracking-wider"><FrenchText text={"No image"} /></span>
              </div>
            )}
          </div>
          <DialogHeader className="p-5 text-left">
            <DialogTitle className="font-display text-base">{previewLine?.product_name}</DialogTitle>
            <DialogDescription className="font-body text-xs uppercase tracking-wider">{previewLine?.brand_name}</DialogDescription>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="font-body text-sm font-medium text-foreground">
                {formatMoney(previewLine?.price_cents ?? null, previewLine?.currency || "EUR")}
              </span>
              {statusLabelBadge(previewLine?.slack ?? null)}
            </div>
          </DialogHeader>
        </DialogContent>
      </Dialog>

      <QuoteLineDrawer item={selectedLine as QuoteLineDrawerItem | null} onOpenChange={(open) => !open && setSelectedLine(null)} />
    </>
  );
}
