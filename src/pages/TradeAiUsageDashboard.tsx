import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { Helmet } from "react-helmet-async";
import { Navigate } from "@/lib/router-compat";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { BarChart3, Coins, AlertTriangle, Activity, Download, Database, Loader2 } from "lucide-react";
import { jsPDF } from "jspdf";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";
import { format, subDays } from "date-fns";

interface DailyRow {
  day: string;
  feature: string;
  requests: number;
  tokens: number;
  cost_usd: number;
}
interface FeatureRow {
  feature: string;
  requests: number;
  prompt_tokens: number;
  completion_tokens: number;
  tokens: number;
  cost_usd: number;
  avg_tokens: number;
  errors: number;
  last_call: string;
}
interface TierRow {
  tier: string;
  requests: number;
  prompt_tokens: number;
  completion_tokens: number;
  tokens: number;
  cost_usd: number;
  avg_tokens: number;
  avg_latency_ms: number | null;
  errors: number;
}
interface DailyTierRow {
  day: string;
  tier: string;
  requests: number;
  tokens: number;
  cost_usd: number;
}
interface Totals {
  requests: number;
  tokens: number;
  cost_usd: number;
  errors: number;
}

interface TierFeatureDayRow {
  day: string;
  tier: string;
  feature: string;
  requests: number;
  prompt_tokens: number;
  completion_tokens: number;
  tokens: number;
  cost_usd: number;
  errors: number;
  unpriced_events: number;
  models: string | null;
}
interface PricingRow {
  model: string;
  input_usd_per_mtok: number | null;
  output_usd_per_mtok: number | null;
  flat_per_call_usd: number | null;
  currency: string;
  source: string;
  source_url: string | null;
  effective_from: string;
  updated_at: string;
}
interface PricingMeta {
  priced_events: number;
  unpriced_events: number;
  unpriced_models: string[];
  cached_events: number;
}

const TIER_ORDER = ["Flash", "Frontier", "Classifier", "Image", "Untagged"];
const TIER_COLORS: Record<string, string> = {
  Flash: "#7c9885",
  Frontier: "#c9a84c",
  Classifier: "hsl(var(--muted-foreground))",
  Image: "#4a6741",
  Untagged: "#8b6f5e",
};


const PRESETS = [
  { label: "Last 7 days", days: 7 },
  { label: "Last 30 days", days: 30 },
  { label: "Last 90 days", days: 90 },
];

const FEATURE_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--accent))",
  "hsl(var(--secondary))",
  "hsl(var(--muted-foreground))",
  "#7c9885",
  "#c9a84c",
  "#8b6f5e",
  "#4a6741",
];

const PDF_FEATURE_COLORS: Array<[number, number, number]> = [
  [49, 74, 67],
  [117, 139, 126],
  [188, 160, 92],
  [92, 99, 96],
  [124, 152, 133],
  [201, 168, 76],
  [139, 111, 94],
  [74, 103, 65],
];

function fmtUSD(n: number) {
  return n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 2 });
}
function fmtNum(n: number) {
  return (n || 0).toLocaleString();
}

function exportFilename(date = new Date()) {
  return `AI Usage Dashboard - ${format(date, "yyyy-MM-dd")}.pdf`;
}

function downloadPdfBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 100);
}

function drawText(doc: jsPDF, text: string, x: number, y: number, maxWidth: number, lineHeight = 11) {
  const lines = doc.splitTextToSize(text || "—", maxWidth);
  doc.text(lines, x, y);
  return y + lines.length * lineHeight;
}

function renderAiUsagePdf(args: {
  days: number;
  totals?: Totals;
  byFeature: FeatureRow[];
  dailyTokens: Array<Record<string, number | string>>;
  dailyCost: Array<{ day: string; cost_usd: number }>;
  features: string[];
}) {
  const { days, totals, byFeature, dailyTokens, dailyCost, features } = args;
  const generated = new Date();
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "landscape" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 36;
  const contentW = pageW - margin * 2;
  const errorRate = totals && totals.requests > 0 ? (totals.errors / totals.requests) * 100 : 0;

  const addFooter = () => {
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(120, 120, 120);
      doc.text(`Generated ${format(generated, "MMM d, yyyy HH:mm")} · Page ${i} of ${pageCount}`, margin, pageH - 18);
    }
  };

  doc.setFillColor(250, 249, 245);
  doc.rect(0, 0, pageW, pageH, "F");
  doc.setTextColor(28, 36, 33);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(24);
  doc.text("AI Usage Dashboard", margin, 54);
  doc.setFontSize(9);
  doc.setTextColor(92, 99, 96);
  doc.text(`Window: last ${days} days`, margin, 74);

  const kpis = [
    ["Requests", fmtNum(totals?.requests || 0)],
    ["Total tokens", fmtNum(totals?.tokens || 0)],
    ["Estimated cost", fmtUSD(Number(totals?.cost_usd || 0))],
    ["Error rate", `${errorRate.toFixed(1)}%`],
  ];
  const cardW = (contentW - 24) / 4;
  kpis.forEach(([label, value], i) => {
    const x = margin + i * (cardW + 8);
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(221, 217, 205);
    doc.roundedRect(x, 96, cardW, 64, 4, 4, "FD");
    doc.setFontSize(8);
    doc.setTextColor(92, 99, 96);
    doc.text(label, x + 12, 118);
    doc.setFontSize(18);
    doc.setTextColor(28, 36, 33);
    doc.text(value, x + 12, 145);
  });

  const chartTop = 192;
  const chartH = 150;
  const chartW = (contentW - 24) / 2;
  const chartGap = 24;
  const maxTokens = Math.max(1, ...dailyTokens.map((row) => features.reduce((sum, f) => sum + Number(row[f] || 0), 0)));
  const maxCost = Math.max(0.01, ...dailyCost.map((row) => Number(row.cost_usd || 0)));

  doc.setFontSize(11);
  doc.setTextColor(28, 36, 33);
  doc.text("Daily tokens by feature", margin, chartTop - 12);
  doc.text("Estimated cost per day", margin + chartW + chartGap, chartTop - 12);

  const drawChartBox = (x: number) => {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(221, 217, 205);
    doc.roundedRect(x, chartTop, chartW, chartH, 4, 4, "FD");
    doc.setDrawColor(235, 232, 223);
    for (let i = 1; i < 4; i++) {
      const y = chartTop + (chartH / 4) * i;
      doc.line(x + 28, y, x + chartW - 12, y);
    }
  };
  drawChartBox(margin);
  drawChartBox(margin + chartW + chartGap);

  const plotX = margin + 32;
  const plotY = chartTop + 16;
  const plotW = chartW - 48;
  const plotH = chartH - 34;
  const barGap = 3;
  const barW = dailyTokens.length ? Math.max(3, (plotW - barGap * (dailyTokens.length - 1)) / dailyTokens.length) : plotW;

  dailyTokens.forEach((row, idx) => {
    const x = plotX + idx * (barW + barGap);
    let stackBase = plotY + plotH;
    features.forEach((f, featureIdx) => {
      const value = Number(row[f] || 0);
      if (!value) return;
      const h = Math.max(1, (value / maxTokens) * plotH);
      const [r, g, b] = PDF_FEATURE_COLORS[featureIdx % PDF_FEATURE_COLORS.length];
      doc.setFillColor(r, g, b);
      doc.rect(x, stackBase - h, barW, h, "F");
      stackBase -= h;
    });
  });

  if (features.length) {
    let legendX = margin + 12;
    let legendY = chartTop + chartH + 18;
    doc.setFontSize(7);
    features.slice(0, 8).forEach((f, i) => {
      const [r, g, b] = PDF_FEATURE_COLORS[i % PDF_FEATURE_COLORS.length];
      doc.setFillColor(r, g, b);
      doc.rect(legendX, legendY - 6, 6, 6, "F");
      doc.setTextColor(92, 99, 96);
      const label = f.length > 18 ? `${f.slice(0, 17)}…` : f;
      doc.text(label, legendX + 9, legendY);
      legendX += 78;
      if (legendX > margin + chartW - 70) {
        legendX = margin + 12;
        legendY += 10;
      }
    });
  }

  const costX = margin + chartW + chartGap + 32;
  const costY = chartTop + 16;
  const costW = chartW - 48;
  const costH = chartH - 34;
  doc.setDrawColor(49, 74, 67);
  doc.setLineWidth(1.5);
  dailyCost.forEach((row, idx) => {
    if (dailyCost.length < 2) return;
    const x = costX + (idx / (dailyCost.length - 1)) * costW;
    const y = costY + costH - (Number(row.cost_usd || 0) / maxCost) * costH;
    if (idx === 0) doc.moveTo(x, y);
    else doc.lineTo(x, y);
  });
  doc.stroke();

  let y = 390;
  doc.setFontSize(12);
  doc.setTextColor(28, 36, 33);
  doc.text("By feature", margin, y);
  y += 18;

  const columns = [
    { label: "Feature", x: margin, w: 175, align: "left" as const },
    { label: "Requests", x: margin + 185, w: 58, align: "right" as const },
    { label: "Prompt", x: margin + 253, w: 58, align: "right" as const },
    { label: "Completion", x: margin + 321, w: 70, align: "right" as const },
    { label: "Total", x: margin + 401, w: 64, align: "right" as const },
    { label: "Avg/req", x: margin + 475, w: 58, align: "right" as const },
    { label: "Errors", x: margin + 543, w: 46, align: "right" as const },
    { label: "Cost", x: margin + 599, w: 70, align: "right" as const },
    { label: "Last call", x: margin + 679, w: 88, align: "right" as const },
  ];

  const drawHeader = () => {
    doc.setFillColor(235, 232, 223);
    doc.rect(margin, y - 12, contentW, 20, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(92, 99, 96);
    columns.forEach((c) => doc.text(c.label, c.align === "right" ? c.x + c.w : c.x + 4, y, { align: c.align }));
    doc.setFont("helvetica", "normal");
    y += 18;
  };

  drawHeader();
  const rows = byFeature.length ? byFeature : [];
  if (!rows.length) {
    doc.setFontSize(8);
    doc.setTextColor(92, 99, 96);
    doc.text("No AI usage recorded in this window yet.", margin + 4, y + 8);
  }

  rows.forEach((r, idx) => {
    if (y > pageH - 44) {
      doc.addPage("a4", "landscape");
      doc.setFillColor(250, 249, 245);
      doc.rect(0, 0, pageW, pageH, "F");
      y = margin + 18;
      drawHeader();
    }
    if (idx % 2 === 0) {
      doc.setFillColor(255, 255, 255);
      doc.rect(margin, y - 11, contentW, 18, "F");
    }
    doc.setFontSize(7.5);
    doc.setTextColor(28, 36, 33);
    const feature = r.feature.length > 38 ? `${r.feature.slice(0, 37)}…` : r.feature;
    const values = [
      feature,
      fmtNum(r.requests),
      fmtNum(r.prompt_tokens),
      fmtNum(r.completion_tokens),
      fmtNum(r.tokens),
      fmtNum(r.avg_tokens),
      fmtNum(r.errors),
      fmtUSD(Number(r.cost_usd || 0)),
      r.last_call ? format(new Date(r.last_call), "MMM d, HH:mm") : "—",
    ];
    columns.forEach((c, i) => doc.text(values[i], c.align === "right" ? c.x + c.w : c.x + 4, y, { align: c.align }));
    y += 18;
  });

  y += 12;
  if (y > pageH - 50) {
    doc.addPage("a4", "landscape");
    doc.setFillColor(250, 249, 245);
    doc.rect(0, 0, pageW, pageH, "F");
    y = margin;
  }
  doc.setFontSize(7.5);
  doc.setTextColor(120, 120, 120);
  drawText(
    doc,
    "Cost figures are estimates calculated from the maintained model price map. This export is generated directly as a PDF with a fixed filename and does not use the browser print dialog.",
    margin,
    y,
    contentW,
    10,
  );

  addFooter();
  return doc.output("blob");
}

export default function TradeAiUsageDashboard() {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { user, isAdmin, loading, rolesLoaded } = useAuth();
  const [days, setDays] = useState(30);

  const range = useMemo(() => {
    const to = new Date();
    const from = subDays(to, days);
    return { from: from.toISOString(), to: to.toISOString() };
  }, [days]);

  const { data, isLoading } = useQuery({
    queryKey: ["ai-usage-summary", days],
    enabled: !!user && isAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_ai_usage_summary", {
        _from: range.from,
        _to: range.to,
      });
      if (error) throw error;
      return data as unknown as {
        totals: Totals;
        daily: DailyRow[];
        by_feature: FeatureRow[];
        by_tier?: TierRow[];
        daily_tier?: DailyTierRow[];
        tier_feature_day?: TierFeatureDayRow[];
        pricing?: PricingRow[];
        pricing_meta?: PricingMeta;
      };
    },
  });

  // Pivot daily rows: one row per day with per-feature token columns.
  const { dailyTokens, dailyCost, features } = useMemo(() => {
    const daily = data?.daily || [];
    const featureSet = new Set<string>();
    const byDay = new Map<string, Record<string, number>>();
    const byDayCost = new Map<string, number>();
    for (const r of daily) {
      featureSet.add(r.feature);
      const dKey = format(new Date(r.day), "MMM d");
      if (!byDay.has(dKey)) byDay.set(dKey, { day: dKey } as any);
      const bucket = byDay.get(dKey)!;
      bucket[r.feature] = (Number(bucket[r.feature]) || 0) + Number(r.tokens || 0);
      byDayCost.set(dKey, (byDayCost.get(dKey) || 0) + Number(r.cost_usd || 0));
    }
    return {
      dailyTokens: Array.from(byDay.values()),
      dailyCost: Array.from(byDayCost.entries()).map(([day, cost_usd]) => ({ day, cost_usd })),
      features: Array.from(featureSet),
    };
  }, [data]);

  // Tier breakdown: Flash vs Frontier share + daily token trend per tier.
  const { tierRows, tierTotals, dailyTier, tiers } = useMemo(() => {
    const rows = (data?.by_tier || []).slice().sort(
      (a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier),
    );
    const sum = (k: keyof TierRow) => rows.reduce((acc, r) => acc + Number(r[k] || 0), 0);
    const totals = {
      requests: sum("requests"),
      tokens: sum("tokens"),
      cost_usd: sum("cost_usd"),
    };

    const tierSet = new Set<string>();
    const byDay = new Map<string, Record<string, number | string>>();
    for (const r of data?.daily_tier || []) {
      tierSet.add(r.tier);
      const dKey = format(new Date(r.day), "MMM d");
      if (!byDay.has(dKey)) byDay.set(dKey, { day: dKey });
      const bucket = byDay.get(dKey)!;
      bucket[r.tier] = (Number(bucket[r.tier]) || 0) + Number(r.tokens || 0);
    }
    // Recharts needs every key present per point for a clean line.
    const orderedTiers = TIER_ORDER.filter((t) => tierSet.has(t));
    const points = Array.from(byDay.values()).map((p) => {
      const filled: Record<string, number | string> = { ...p };
      for (const t of orderedTiers) filled[t] = Number(filled[t] || 0);
      return filled;
    });

    return { tierRows: rows, tierTotals: totals, dailyTier: points, tiers: orderedTiers };
  }, [data]);

  // Drilldown: tier × feature × day, filterable by tier and groupable.
  const [tierFilter, setTierFilter] = useState<string>("all");
  const [groupBy, setGroupBy] = useState<"feature" | "day" | "both">("both");
  const drilldownSource = (data?.tier_feature_day || []) as TierFeatureDayRow[];
  const drilldownTiers = useMemo(() => {
    const s = new Set(drilldownSource.map((r) => r.tier));
    return TIER_ORDER.filter((t) => s.has(t));
  }, [drilldownSource]);

  const drilldown = useMemo(() => {
    const rows = drilldownSource.filter((r) => tierFilter === "all" || r.tier === tierFilter);
    const keyOf = (r: TierFeatureDayRow) =>
      groupBy === "feature"
        ? `${r.tier}||${r.feature}`
        : groupBy === "day"
          ? `${r.tier}||${r.day}`
          : `${r.tier}||${r.feature}||${r.day}`;
    const map = new Map<
      string,
      {
        key: string;
        tier: string;
        feature: string | null;
        day: string | null;
        requests: number;
        prompt_tokens: number;
        completion_tokens: number;
        tokens: number;
        cost_usd: number;
        errors: number;
        unpriced_events: number;
      }
    >();
    for (const r of rows) {
      const k = keyOf(r);
      if (!map.has(k)) {
        map.set(k, {
          key: k,
          tier: r.tier,
          feature: groupBy === "day" ? null : r.feature,
          day: groupBy === "feature" ? null : r.day,
          requests: 0,
          prompt_tokens: 0,
          completion_tokens: 0,
          tokens: 0,
          cost_usd: 0,
          errors: 0,
          unpriced_events: 0,
        });
      }
      const b = map.get(k)!;
      b.requests += Number(r.requests || 0);
      b.prompt_tokens += Number(r.prompt_tokens || 0);
      b.completion_tokens += Number(r.completion_tokens || 0);
      b.tokens += Number(r.tokens || 0);
      b.cost_usd += Number(r.cost_usd || 0);
      b.errors += Number(r.errors || 0);
      b.unpriced_events += Number(r.unpriced_events || 0);
    }
    const out = Array.from(map.values());
    out.sort((a, b) => {
      if (groupBy !== "feature") {
        const d = (b.day || "").localeCompare(a.day || "");
        if (d !== 0) return d;
      }
      return b.cost_usd - a.cost_usd;
    });
    return out;
  }, [drilldownSource, tierFilter, groupBy]);

  const drilldownTotals = useMemo(
    () =>
      drilldown.reduce(
        (acc, r) => ({
          requests: acc.requests + r.requests,
          tokens: acc.tokens + r.tokens,
          cost_usd: acc.cost_usd + r.cost_usd,
        }),
        { requests: 0, tokens: 0, cost_usd: 0 },
      ),
    [drilldown],
  );


  if (loading || (user && !rolesLoaded && !isAdmin)) return null;
  if (!user) return <Navigate to="/auth" replace />;
  if (!isAdmin) return <Navigate to="/" replace />;

  const totals = data?.totals;
  const byFeature = data?.by_feature || [];
  const pricing = (data?.pricing || []) as PricingRow[];
  const pricingMeta = data?.pricing_meta as PricingMeta | undefined;
  const errorRate = totals && totals.requests > 0 ? (totals.errors / totals.requests) * 100 : 0;

  return (
    <div className="min-h-screen bg-background print-root">
      <Helmet>
        <meta name="robots" content="noindex" />

        <style>{`
          @media print {
            @page { size: A4 landscape; margin: 10mm; }
            html, body { background: #ffffff !important; color: #111 !important; }
            /* Hide all app chrome (nav, sidebars, headers from TradeLayout) */
            body * { visibility: hidden !important; }
            .print-root, .print-root * { visibility: visible !important; }
            .print-root {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              min-height: 0 !important;
              background: #ffffff !important;
            }
            .no-print { display: none !important; }
            .print-break-inside-avoid { break-inside: avoid; page-break-inside: avoid; }
            .print-root, .print-root * {
              color: #111 !important;
              border-color: #d4d4d4 !important;
              box-shadow: none !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .print-root .bg-card, .print-root section { background: #ffffff !important; }
            .print-root .bg-muted\\/40 { background: #f5f5f5 !important; }
            .print-root .text-muted-foreground { color: #555 !important; }
            .recharts-wrapper, .recharts-surface { overflow: visible !important; }
            .recharts-cartesian-axis-tick text, .recharts-legend-item-text { fill: #333 !important; color: #333 !important; }
            .recharts-cartesian-grid line { stroke: #e5e5e5 !important; }
            table { font-size: 10px !important; }
            th, td { padding: 4px 8px !important; }
          }
        `}</style>


      </Helmet>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8 print:px-0 print:py-0 print:space-y-4">
        <header className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-light tracking-tight"><FrenchText text={"AI Usage Dashboard"} /></h1>
            <p className="text-sm text-muted-foreground mt-1">
              <FrenchText text={"Tokens, requests, and estimated cost by feature and day. Estimates based on published model pricing."} /></p>
            <p className="hidden print:block text-xs text-muted-foreground mt-1">
              <FrenchText text={"Window: last "} />{days} <FrenchText text={" days · Generated "} />{format(new Date(), "MMM d, yyyy HH:mm")}
            </p>
          </div>
          <div className="flex gap-2 no-print items-center">
            <a
              href="/trade/admin/rag-debug"
              className="px-3 py-1.5 text-xs rounded-md border border-border bg-background text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5"
              title={frenchCopy("RAG Debug — top matched catalog items and injected context per concierge answer")}
            >
              <Database className="h-3.5 w-3.5" />
              <FrenchText text={"RAG Debug"} /></a>
            {PRESETS.map((p) => (
              <button
                key={p.days}
                onClick={() => setDays(p.days)}
                className={`px-3 py-1.5 text-xs rounded-md border transition-colors ${
                  days === p.days
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {p.label}
              </button>
            ))}
            <button
              onClick={() => {
                const blob = renderAiUsagePdf({ days, totals, byFeature, dailyTokens, dailyCost, features });
                downloadPdfBlob(blob, exportFilename());
              }}
              disabled={isLoading}
              className="px-3 py-1.5 text-xs rounded-md border border-border bg-background text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
              title={frenchCopy("Download PDF")}
            >
              <Download className="h-3.5 w-3.5" />
              <FrenchText text={"Download PDF"} /></button>


          </div>
        </header>

        <EmbedCatalogPanel />



        {/* KPI cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Kpi icon={<Activity className="h-4 w-4" />} label="Requests" value={fmtNum(totals?.requests || 0)} />
          <Kpi icon={<BarChart3 className="h-4 w-4" />} label="Total tokens" value={fmtNum(totals?.tokens || 0)} />
          <Kpi icon={<Coins className="h-4 w-4" />} label="Estimated cost" value={fmtUSD(Number(totals?.cost_usd || 0))} />
          <Kpi
            icon={<AlertTriangle className="h-4 w-4" />}
            label="Error rate"
            value={`${errorRate.toFixed(1)}%`}
            tone={errorRate > 5 ? "warn" : "ok"}
          />
        </div>

        {isLoading && <div className="text-sm text-muted-foreground"><FrenchText text={"Loading…"} /></div>}

        {/* Daily tokens stacked by feature */}
        <section className="bg-card border border-border rounded-lg p-4 print-break-inside-avoid">
          <h2 className="text-sm font-medium mb-3"><FrenchText text={"Daily tokens by feature"} /></h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyTokens}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {features.map((f, i) => (
                  <Bar key={f} dataKey={f} stackId="t" fill={FEATURE_COLORS[i % FEATURE_COLORS.length]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Tier breakdown — Flash vs Frontier */}
        <section className="bg-card border border-border rounded-lg p-4 space-y-4 print-break-inside-avoid">
          <div>
            <h2 className="text-sm font-medium"><FrenchText text={"Model tier — Flash vs Frontier"} /></h2>
            <p className="text-xs text-muted-foreground mt-1">
              <FrenchText text={"Share of calls, tokens and estimated cost by routing tier. “Untagged” covers calls logged before tier tracking was added."} /></p>
          </div>

          {tierRows.length === 0 ? (
            <p className="text-sm text-muted-foreground"><FrenchText text={"No tier data in this window."} /></p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {tierRows.map((r) => {
                  const pct = (v: number, total: number) => (total > 0 ? (v / total) * 100 : 0);
                  return (
                    <div key={r.tier} className="border border-border rounded-md p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ background: TIER_COLORS[r.tier] || "hsl(var(--primary))" }}
                        />
                        <span className="text-xs font-medium tracking-wide uppercase">{r.tier}</span>
                      </div>
                      <div className="text-lg font-light">{pct(Number(r.tokens), tierTotals.tokens).toFixed(1)}%</div>
                      <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full"
                          style={{
                            width: `${pct(Number(r.tokens), tierTotals.tokens)}%`,
                            background: TIER_COLORS[r.tier] || "hsl(var(--primary))",
                          }}
                        />
                      </div>
                      <dl className="text-xs text-muted-foreground space-y-0.5">
                        <div className="flex justify-between">
                          <dt><FrenchText text={"Calls"} /></dt>
                          <dd className="text-foreground">
                            {fmtNum(r.requests)} · {pct(Number(r.requests), tierTotals.requests).toFixed(1)}%
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt><FrenchText text={"Tokens"} /></dt>
                          <dd className="text-foreground">{fmtNum(r.tokens)}</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt><FrenchText text={"Est. cost"} /></dt>
                          <dd className="text-foreground">
                            {fmtUSD(Number(r.cost_usd || 0))} · {pct(Number(r.cost_usd), tierTotals.cost_usd).toFixed(1)}%
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt><FrenchText text={"Avg tokens / call"} /></dt>
                          <dd className="text-foreground">{fmtNum(r.avg_tokens)}</dd>
                        </div>
                      </dl>
                    </div>
                  );
                })}
              </div>

              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={dailyTier}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip
                      formatter={(v: any) => fmtNum(Number(v))}
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                      labelStyle={{ color: "hsl(var(--foreground))" }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {tiers.map((t) => (
                      <Line
                        key={t}
                        type="monotone"
                        dataKey={t}
                        stroke={TIER_COLORS[t] || "hsl(var(--primary))"}
                        strokeWidth={2}
                        dot={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </section>

        {/* Tier drilldown */}
        <section className="bg-card border border-border rounded-lg overflow-hidden print-break-inside-avoid">
          <div className="p-4 border-b border-border flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-sm font-medium"><FrenchText text={"Tier drilldown"} /></h2>
              <p className="text-xs text-muted-foreground mt-1">
                <FrenchText text={"Flash vs Frontier broken down by feature and by day — calls, tokens and cost priced from the model pricing table."} /></p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <span className="text-xs text-muted-foreground mr-1"><FrenchText text={"Tier"} /></span>
                {["all", ...drilldownTiers].map((t) => (
                  <button
                    key={t}
                    onClick={() => setTierFilter(t)}
                    className={`px-2.5 py-1 text-xs border transition-colors ${
                      tierFilter === t
                        ? "bg-foreground text-background border-foreground"
                        : "border-border hover:bg-muted/40"
                    }`}
                  >
                    {t === "all" ? frenchCopy("All") : t}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <span className="text-xs text-muted-foreground mr-1"><FrenchText text={"Group"} /></span>
                {([
                  ["both", "Feature × Day"],
                  ["feature", "Feature"],
                  ["day", "Day"],
                ] as const).map(([v, label]) => (
                  <button
                    key={v}
                    onClick={() => setGroupBy(v)}
                    className={`px-2.5 py-1 text-xs border transition-colors ${
                      groupBy === v
                        ? "bg-foreground text-background border-foreground"
                        : "border-border hover:bg-muted/40"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground sticky top-0">
                <tr>
                  <th className="text-left px-4 py-2 font-medium"><FrenchText text={"Tier"} /></th>
                  {groupBy !== "day" && <th className="text-left px-4 py-2 font-medium"><FrenchText text={"Feature"} /></th>}
                  {groupBy !== "feature" && <th className="text-left px-4 py-2 font-medium"><FrenchText text={"Day"} /></th>}
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Calls"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Prompt"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Completion"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Tokens"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Errors"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Est. cost"} /></th>
                </tr>
              </thead>
              <tbody>
                {drilldown.length === 0 && !isLoading && (
                  <tr>
                    <td colSpan={9} className="text-center px-4 py-8 text-muted-foreground text-xs">
                      <FrenchText text={"No tier-tagged usage in this window."} /></td>
                  </tr>
                )}
                {drilldown.map((r) => (
                  <tr key={r.key} className="border-t border-border hover:bg-muted/20">
                    <td className="px-4 py-2">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ background: TIER_COLORS[r.tier] || "hsl(var(--primary))" }}
                        />
                        {r.tier}
                      </span>
                    </td>
                    {groupBy !== "day" && <td className="px-4 py-2 font-medium">{r.feature}</td>}
                    {groupBy !== "feature" && (
                      <td className="px-4 py-2 text-xs text-muted-foreground">
                        {r.day ? format(new Date(r.day), "MMM d, yyyy") : "—"}
                      </td>
                    )}
                    <td className="px-4 py-2 text-right">{fmtNum(r.requests)}</td>
                    <td className="px-4 py-2 text-right">{fmtNum(r.prompt_tokens)}</td>
                    <td className="px-4 py-2 text-right">{fmtNum(r.completion_tokens)}</td>
                    <td className="px-4 py-2 text-right">{fmtNum(r.tokens)}</td>
                    <td className={`px-4 py-2 text-right ${r.errors > 0 ? "text-destructive" : ""}`}>
                      {fmtNum(r.errors)}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {fmtUSD(r.cost_usd)}
                      {r.unpriced_events > 0 && (
                        <span className="ml-1 text-[10px] text-muted-foreground" title={frenchCopy("Some events use a model with no pricing row")}>
                          *
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              {drilldown.length > 0 && (
                <tfoot className="bg-muted/30 text-xs">
                  <tr className="border-t border-border">
                    <td className="px-4 py-2 font-medium" colSpan={groupBy === "both" ? 3 : 2}>
                      <FrenchText text={"Total"} /></td>
                    <td className="px-4 py-2 text-right font-medium">{fmtNum(drilldownTotals.requests)}</td>
                    <td className="px-4 py-2" colSpan={2} />
                    <td className="px-4 py-2 text-right font-medium">{fmtNum(drilldownTotals.tokens)}</td>
                    <td className="px-4 py-2" />
                    <td className="px-4 py-2 text-right font-medium">{fmtUSD(drilldownTotals.cost_usd)}</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </section>

        {/* Pricing source */}
        <section className="bg-card border border-border rounded-lg overflow-hidden print-break-inside-avoid">
          <div className="p-4 border-b border-border">
            <h2 className="text-sm font-medium"><FrenchText text={"Pricing source"} /></h2>
            <p className="text-xs text-muted-foreground mt-1">
              <FrenchText text={"Costs are computed per event from the exact input / output rates below (or a flat per-image rate), not a blended average. Cached responses are counted at zero."} />{" "}
              {pricingMeta
                ? frenchTemplate("__MA_VALUE_0__ events priced from this table · __MA_VALUE_1__ fell back to the logged estimate · __MA_VALUE_2__ cached.", [fmtNum(pricingMeta.priced_events), fmtNum(
                    pricingMeta.unpriced_events,
                  ), fmtNum(pricingMeta.cached_events)])
                : ""}
            </p>
            {pricingMeta && pricingMeta.unpriced_models?.length > 0 && (
              <p className="text-xs text-destructive mt-1">
                <FrenchText text={"Missing pricing rows: "} />{pricingMeta.unpriced_models.filter(Boolean).join(", ")}
              </p>
            )}
          </div>
          <div className="overflow-x-auto max-h-80">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground sticky top-0">
                <tr>
                  <th className="text-left px-4 py-2 font-medium"><FrenchText text={"Model"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Input / 1M"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Output / 1M"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Flat / call"} /></th>
                  <th className="text-left px-4 py-2 font-medium"><FrenchText text={"Source"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Effective"} /></th>
                </tr>
              </thead>
              <tbody>
                {pricing.map((p) => (
                  <tr key={p.model} className="border-t border-border hover:bg-muted/20">
                    <td className="px-4 py-2 font-mono text-xs">{p.model}</td>
                    <td className="px-4 py-2 text-right">
                      {p.input_usd_per_mtok != null ? fmtUSD(Number(p.input_usd_per_mtok)) : "—"}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {p.output_usd_per_mtok != null ? fmtUSD(Number(p.output_usd_per_mtok)) : "—"}
                    </td>
                    <td className="px-4 py-2 text-right">
                      {p.flat_per_call_usd != null ? fmtUSD(Number(p.flat_per_call_usd)) : "—"}
                    </td>
                    <td className="px-4 py-2 text-xs text-muted-foreground">
                      {p.source_url ? (
                        <a href={p.source_url} target="_blank" rel="noreferrer" className="underline">
                          {p.source}
                        </a>
                      ) : (
                        p.source
                      )}
                    </td>
                    <td className="px-4 py-2 text-right text-xs text-muted-foreground">
                      {p.effective_from ? format(new Date(p.effective_from), "MMM d, yyyy") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>


        {/* Daily cost line */}
        <section className="bg-card border border-border rounded-lg p-4 print-break-inside-avoid">
          <h2 className="text-sm font-medium mb-3"><FrenchText text={"Estimated cost (USD) per day"} /></h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyCost}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                <Tooltip
                  formatter={(v: any) => fmtUSD(Number(v))}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                />
                <Line type="monotone" dataKey="cost_usd" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Per-feature table */}
        <section className="bg-card border border-border rounded-lg overflow-hidden print-break-inside-avoid">
          <div className="p-4 border-b border-border">
            <h2 className="text-sm font-medium"><FrenchText text={"By feature"} /></h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-2 font-medium"><FrenchText text={"Feature"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Requests"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Prompt"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Completion"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Total tokens"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Avg / req"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Errors"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Est. cost"} /></th>
                  <th className="text-right px-4 py-2 font-medium"><FrenchText text={"Last call"} /></th>
                </tr>
              </thead>
              <tbody>
                {byFeature.length === 0 && !isLoading && (
                  <tr>
                    <td colSpan={9} className="text-center px-4 py-8 text-muted-foreground text-xs">
                      <FrenchText text={"No AI usage recorded in this window yet."} /></td>
                  </tr>
                )}
                {byFeature.map((r) => (
                  <tr key={r.feature} className="border-t border-border hover:bg-muted/20">
                    <td className="px-4 py-2 font-medium">{r.feature}</td>
                    <td className="px-4 py-2 text-right">{fmtNum(r.requests)}</td>
                    <td className="px-4 py-2 text-right">{fmtNum(r.prompt_tokens)}</td>
                    <td className="px-4 py-2 text-right">{fmtNum(r.completion_tokens)}</td>
                    <td className="px-4 py-2 text-right">{fmtNum(r.tokens)}</td>
                    <td className="px-4 py-2 text-right">{fmtNum(r.avg_tokens)}</td>
                    <td className={`px-4 py-2 text-right ${r.errors > 0 ? "text-destructive" : ""}`}>
                      {fmtNum(r.errors)}
                    </td>
                    <td className="px-4 py-2 text-right">{fmtUSD(Number(r.cost_usd || 0))}</td>
                    <td className="px-4 py-2 text-right text-xs text-muted-foreground">
                      {r.last_call ? format(new Date(r.last_call), "MMM d, HH:mm") : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <p className="text-xs text-muted-foreground">
          <FrenchText text={"Cost is recomputed per event at query time from the exact per-model rates in the pricing table above (prompt tokens × input rate + completion tokens × output rate, or the flat per-image rate). Events whose model has no pricing row fall back to the cost logged at write time by"} /><code className="mx-1"><FrenchText text={"supabase/functions/_shared/aiUsage.ts"} /></code><FrenchText text={"; keep both in sync when Lovable pricing changes."} /></p>
      </div>
    </div>
  );
}

function Kpi({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone?: "ok" | "warn";
}) {
  return (
    <div className="bg-card border border-border rounded-lg p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        {icon}
        <span>{label}</span>
      </div>
      <div className={`mt-2 text-2xl font-light ${tone === "warn" ? "text-destructive" : "text-foreground"}`}>
        {value}
      </div>
    </div>
  );
}

interface EmbedStats {
  trade_products: number;
  designer_curator_picks: number;
  skipped: number;
  failed: number;
}

function EmbedCatalogPanel() {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const qc = useQueryClient();
  const [lastResult, setLastResult] = useState<EmbedStats | null>(null);

  const { data: coverage, isLoading: coverageLoading } = useQuery({
    queryKey: ["embed-coverage"],
    queryFn: async () => {
      const [tpTotal, tpEmbedded, dpTotal, dpEmbedded] = await Promise.all([
        supabase.from("trade_products").select("id", { count: "exact", head: true }).eq("is_active", true),
        supabase.from("trade_products").select("id", { count: "exact", head: true }).eq("is_active", true).not("embedding", "is", null),
        supabase.from("designer_curator_picks").select("id", { count: "exact", head: true }),
        supabase.from("designer_curator_picks").select("id", { count: "exact", head: true }).not("embedding", "is", null),
      ]);
      return {
        tp: { total: tpTotal.count ?? 0, embedded: tpEmbedded.count ?? 0 },
        dp: { total: dpTotal.count ?? 0, embedded: dpEmbedded.count ?? 0 },
      };
    },
    refetchInterval: (q) => (q.state.data ? false : 30000),
  });

  const run = useMutation({
    mutationFn: async (opts: { force: boolean }) => {
      const { data, error } = await supabase.functions.invoke("embed-catalog", {
        body: { table: "both", limit: 500, force: opts.force },
      });
      if (error) throw error;
      return data as EmbedStats;
    },
    onSuccess: (data) => {
      setLastResult(data);
      const written = (data.trade_products || 0) + (data.designer_curator_picks || 0);
      toast.success(`Embedded ${written} row(s) · skipped ${data.skipped} · failed ${data.failed}`);
      qc.invalidateQueries({ queryKey: ["embed-coverage"] });
    },
    onError: (err: any) => toast.error(err?.message || "Embed run failed"),
  });

  const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
  const tp = coverage?.tp;
  const dp = coverage?.dp;
  const tpRemaining = tp ? Math.max(0, tp.total - tp.embedded) : 0;
  const dpRemaining = dp ? Math.max(0, dp.total - dp.embedded) : 0;
  const totalRemaining = tpRemaining + dpRemaining;

  return (
    <div className="bg-card border border-border rounded-lg p-4 no-print">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 text-muted-foreground"><Database className="h-4 w-4" /></div>
          <div>
            <div className="text-sm font-medium"><FrenchText text={"Catalog embeddings (RAG)"} /></div>
            <div className="text-xs text-muted-foreground mt-1">
              <FrenchText text={"Backfills semantic vectors for trade products and curator picks. Idempotent — only rows with changed content are re-embedded unless you force."} /></div>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <CoverageRow
                label="Trade products"
                embedded={tp?.embedded ?? 0}
                total={tp?.total ?? 0}
                pct={pct(tp?.embedded ?? 0, tp?.total ?? 0)}
                loading={coverageLoading}
              />
              <CoverageRow
                label="Curator picks"
                embedded={dp?.embedded ?? 0}
                total={dp?.total ?? 0}
                pct={pct(dp?.embedded ?? 0, dp?.total ?? 0)}
                loading={coverageLoading}
              />
            </div>
            {lastResult && (
              <div className="mt-3 text-xs text-muted-foreground">
                <FrenchText text={"Last run: wrote "} />{lastResult.trade_products} <FrenchText text={" trade · "} />{lastResult.designer_curator_picks} <FrenchText text={" picks · skipped "} />{lastResult.skipped} <FrenchText text={" · failed "} />{lastResult.failed}
              </div>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => run.mutate({ force: false })}
            disabled={run.isPending}
            className="px-3 py-1.5 text-xs rounded-md border border-primary bg-primary text-primary-foreground inline-flex items-center gap-1.5 disabled:opacity-50"
            title={totalRemaining > 0 ? frenchTemplate("__MA_VALUE_0__ rows pending", [totalRemaining]) : frenchCopy("All rows embedded — nothing to do")}
          >
            {run.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Database className="h-3.5 w-3.5" />}
            {run.isPending ? frenchCopy("Embedding…") : frenchTemplate("Run backfill__MA_VALUE_0__", [totalRemaining ? ` (${totalRemaining})` : ""])}
          </button>
          <button
            onClick={() => {
              if (confirm("Force re-embed up to 500 rows? This re-runs even if content is unchanged and costs tokens.")) {
                run.mutate({ force: true });
              }
            }}
            disabled={run.isPending}
            className="px-3 py-1.5 text-xs rounded-md border border-border bg-background text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            <FrenchText text={"Force re-embed"} /></button>
        </div>
      </div>
      <div className="mt-2 text-[10px] text-muted-foreground">
        <FrenchText text={"Processes up to 500 rows per click. Re-run until the pending count reaches 0."} /></div>
    </div>
  );
}

function CoverageRow({ label, embedded, total, pct, loading }: { label: string; embedded: number; total: number; pct: number; loading: boolean }) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono">{loading ? "…" : `${embedded.toLocaleString()} / ${total.toLocaleString()} (${pct}%)`}</span>
      </div>
      <div className="mt-1 h-1.5 bg-muted rounded-full overflow-hidden">
        <div className="h-full bg-primary transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
