import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState, useEffect, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Globe, Users, TrendingUp, RefreshCw, MapPin, ExternalLink, AlertTriangle,
  CheckCircle2, BarChart3, Plus, Save,
} from "lucide-react";
import { toast } from "sonner";
import {
  fetchCompetitorGalleries,
  fetchCompetitorDesigners,
  fetchAuctionBenchmarks,
  fetchCompetitorTraffic,
  upsertTrafficEntry,
  triggerCompetitorScrape,
  fetchLatestIntelRun,
  triggerSimilarWebScrape,
} from "@/lib/api/competitors";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ScatterChart, Scatter, ZAxis,
} from "recharts";

interface Gallery {
  id: string;
  name: string;
  website_url: string;
  location: string;
  region: string;
  description: string | null;
  last_scraped_at: string | null;
  scrape_status: string;
}

interface Designer {
  id: string;
  gallery_id: string;
  designer_name: string;
  is_overlap: boolean;
  profile_url: string | null;
  competitor_galleries: { name: string } | null;
}

interface AuctionLot {
  id: string;
  auction_house: string;
  designer_name: string;
  piece_title: string;
  sold_price_usd: number | null;
  estimate_low_usd: number | null;
  estimate_high_usd: number | null;
  sale_date: string | null;
  lot_url: string | null;
}

interface TrafficRow {
  id: string;
  gallery_id: string;
  month: string;
  monthly_visits: number | null;
  bounce_rate: number | null;
  avg_duration_seconds: number | null;
  source: string;
  competitor_galleries: { name: string } | null;
}

const formatUsd = (cents: number | null) =>
  cents ? `$${cents.toLocaleString()}` : "—";

const regionLabels: Record<string, string> = {
  asia: "Asia-Pacific",
  middle_east: "Middle East",
  international: "International",
};

const CHART_COLORS = [
  "hsl(var(--primary))",
  "hsl(24, 80%, 55%)",
  "hsl(160, 60%, 40%)",
  "hsl(280, 50%, 55%)",
  "hsl(45, 85%, 50%)",
  "hsl(340, 60%, 50%)",
  "hsl(200, 70%, 45%)",
  "hsl(100, 50%, 40%)",
];

const AUCTION_COLORS = [
  "hsl(var(--primary))",
  "hsl(24, 80%, 55%)",
  "hsl(160, 60%, 40%)",
  "hsl(280, 50%, 55%)",
  "hsl(45, 85%, 50%)",
  "hsl(340, 60%, 50%)",
  "hsl(200, 70%, 45%)",
  "hsl(100, 50%, 40%)",
];

// ── Traffic Entry Form ──────────────────────────────────────────────
function TrafficForm({
  galleries,
  onSaved,
}: {
  galleries: Gallery[];
  onSaved: () => void;
}) {
  const frenchCopy = useFrenchCopy();
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const [galleryId, setGalleryId] = useState("");
  const [month, setMonth] = useState(defaultMonth);
  const [visits, setVisits] = useState("");
  const [bounce, setBounce] = useState("");
  const [duration, setDuration] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!galleryId || !month) {
      toast.error(frenchCopy("Select a gallery and month"));
      return;
    }
    setSaving(true);
    try {
      await upsertTrafficEntry({
        gallery_id: galleryId,
        month: `${month}-01`,
        monthly_visits: visits ? parseInt(visits) : null,
        bounce_rate: bounce ? parseFloat(bounce) : null,
        avg_duration_seconds: duration ? parseInt(duration) : null,
      });
      toast.success(frenchCopy("Traffic data saved"));
      setVisits("");
      setBounce("");
      setDuration("");
      onSaved();
    } catch (err) {
      console.error(err);
      toast.error(frenchCopy("Failed to save traffic data"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
      <div className="col-span-2 md:col-span-1">
        <label className="font-body text-[10px] text-muted-foreground mb-1 block">
          <FrenchText text={"Gallery"} /></label>
        <Select value={galleryId} onValueChange={setGalleryId}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder={frenchCopy("Select…")} />
          </SelectTrigger>
          <SelectContent>
            {galleries.map((g) => (
              <SelectItem key={g.id} value={g.id} className="text-xs">
                {g.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <label className="font-body text-[10px] text-muted-foreground mb-1 block">
          <FrenchText text={"Month"} /></label>
        <Input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="h-8 text-xs"
        />
      </div>
      <div>
        <label className="font-body text-[10px] text-muted-foreground mb-1 block">
          <FrenchText text={"Monthly Visits"} /></label>
        <Input
          type="number"
          placeholder="e.g. 12500"
          value={visits}
          onChange={(e) => setVisits(e.target.value)}
          className="h-8 text-xs"
        />
      </div>
      <div>
        <label className="font-body text-[10px] text-muted-foreground mb-1 block">
          <FrenchText text={"Bounce Rate %"} /></label>
        <Input
          type="number"
          step="0.1"
          placeholder="e.g. 42.5"
          value={bounce}
          onChange={(e) => setBounce(e.target.value)}
          className="h-8 text-xs"
        />
      </div>
      <div>
        <label className="font-body text-[10px] text-muted-foreground mb-1 block">
          <FrenchText text={"Avg Duration (s)"} /></label>
        <Input
          type="number"
          placeholder="e.g. 180"
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          className="h-8 text-xs"
        />
      </div>
      <Button
        size="sm"
        onClick={handleSave}
        disabled={saving}
        className="h-8 gap-1.5 text-xs"
      >
        <Save className="w-3 h-3" />
        {saving ? frenchCopy("Saving…") : frenchCopy("Save")}
      </Button>
    </div>
  );
}

// ── Traffic Trend Charts ────────────────────────────────────────────
function TrafficCharts({
  traffic,
  galleries,
}: {
  traffic: TrafficRow[];
  galleries: Gallery[];
}) {
  const galleryNames = useMemo(() => {
    const map: Record<string, string> = {};
    galleries.forEach((g) => (map[g.id] = g.name));
    return map;
  }, [galleries]);

  // Pivot data: each month becomes a row with gallery columns
  const chartData = useMemo(() => {
    const byMonth: Record<string, Record<string, any>> = {};
    traffic.forEach((t) => {
      const m = t.month.substring(0, 7); // YYYY-MM
      if (!byMonth[m]) byMonth[m] = { month: m };
      const name = galleryNames[t.gallery_id] || "Unknown";
      byMonth[m][`${name}_visits`] = t.monthly_visits;
      byMonth[m][`${name}_bounce`] = t.bounce_rate ? Number(t.bounce_rate) : null;
      byMonth[m][`${name}_duration`] = t.avg_duration_seconds;
    });
    return Object.values(byMonth).sort((a, b) => a.month.localeCompare(b.month));
  }, [traffic, galleryNames]);

  const activeGalleryIds = useMemo(
    () => [...new Set(traffic.map((t) => t.gallery_id))],
    [traffic]
  );

  if (chartData.length < 2) {
    return (
      <p className="font-body text-[11px] text-muted-foreground text-center py-6">
        <FrenchText text={"Add at least 2 months of data to see trend charts"} /></p>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {/* Monthly Visits */}
      <div className="space-y-2">
        <h4 className="font-display text-xs text-foreground"><FrenchText text={"Monthly Visits"} /></h4>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
            <XAxis dataKey="month" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 10 }} />
            <Tooltip contentStyle={{ fontSize: 11 }} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            {activeGalleryIds.map((gid, i) => (
              <Line
                key={gid}
                type="monotone"
                dataKey={`${galleryNames[gid]}_visits`}
                name={galleryNames[gid]}
                stroke={CHART_COLORS[i % CHART_COLORS.length]}
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Bounce Rate */}
      <div className="space-y-2">
        <h4 className="font-display text-xs text-foreground"><FrenchText text={"Bounce Rate %"} /></h4>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
            <XAxis dataKey="month" tick={{ fontSize: 10 }} />
            <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
            <Tooltip contentStyle={{ fontSize: 11 }} />
            <Legend wrapperStyle={{ fontSize: 10 }} />
            {activeGalleryIds.map((gid, i) => (
              <Line
                key={gid}
                type="monotone"
                dataKey={`${galleryNames[gid]}_bounce`}
                name={galleryNames[gid]}
                stroke={CHART_COLORS[i % CHART_COLORS.length]}
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ── Latest Traffic Table ────────────────────────────────────────────
function TrafficTable({
  traffic,
  galleries,
}: {
  traffic: TrafficRow[];
  galleries: Gallery[];
}) {
  const frenchCopy = useFrenchCopy();
  // Get latest month per gallery
  const latest = useMemo(() => {
    const map: Record<string, TrafficRow> = {};
    traffic.forEach((t) => {
      if (!map[t.gallery_id] || t.month > map[t.gallery_id].month) {
        map[t.gallery_id] = t;
      }
    });
    return Object.values(map).sort(
      (a, b) => (b.monthly_visits || 0) - (a.monthly_visits || 0)
    );
  }, [traffic]);

  const galleryNames = useMemo(() => {
    const map: Record<string, string> = {};
    galleries.forEach((g) => (map[g.id] = g.name));
    return map;
  }, [galleries]);

  if (latest.length === 0) return null;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-border">
            <th className="font-body text-[10px] text-muted-foreground pb-2 pr-4"><FrenchText text={"Gallery"} /></th>
            <th className="font-body text-[10px] text-muted-foreground pb-2 pr-4 text-right"><FrenchText text={"Month"} /></th>
            <th className="font-body text-[10px] text-muted-foreground pb-2 pr-4 text-right"><FrenchText text={"Visits"} /></th>
            <th className="font-body text-[10px] text-muted-foreground pb-2 pr-4 text-right"><FrenchText text={"Bounce"} /></th>
            <th className="font-body text-[10px] text-muted-foreground pb-2 text-right"><FrenchText text={"Avg Duration"} /></th>
          </tr>
        </thead>
        <tbody>
          {latest.map((t) => (
            <tr key={t.id} className="border-b border-border last:border-0">
              <td className="font-body text-xs text-foreground py-2 pr-4">
                {galleryNames[t.gallery_id] || frenchCopy("Unknown")}
              </td>
              <td className="font-body text-xs text-muted-foreground py-2 pr-4 text-right">
                {t.month.substring(0, 7)}
              </td>
              <td className="font-display text-xs text-foreground py-2 pr-4 text-right">
                {t.monthly_visits?.toLocaleString() ?? "—"}
              </td>
              <td className="font-display text-xs text-foreground py-2 pr-4 text-right">
                {t.bounce_rate ? `${Number(t.bounce_rate).toFixed(1)}%` : "—"}
              </td>
              <td className="font-display text-xs text-foreground py-2 text-right">
                {t.avg_duration_seconds
                  ? `${Math.floor(t.avg_duration_seconds / 60)}m ${t.avg_duration_seconds % 60}s`
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Auction Price Trend Charts ───────────────────────────────────────
function AuctionTrendCharts({ auctions }: { auctions: AuctionLot[] }) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const withDates = useMemo(
    () => auctions.filter((a) => a.sale_date && a.sold_price_usd),
    [auctions]
  );

  // Top designers by number of lots
  const designerNames = useMemo(() => {
    const counts: Record<string, number> = {};
    withDates.forEach((a) => {
      counts[a.designer_name] = (counts[a.designer_name] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name]) => name);
  }, [withDates]);

  const [selectedDesigner, setSelectedDesigner] = useState<string>("all");

  // Line chart: average sold price per sale_date grouped by designer
  const trendData = useMemo(() => {
    const filtered =
      selectedDesigner === "all"
        ? withDates
        : withDates.filter((a) => a.designer_name === selectedDesigner);

    // Group by sale_date (typically YYYY-MM or YYYY)
    const byDate: Record<string, { total: number; count: number }> = {};
    filtered.forEach((a) => {
      const date = a.sale_date!;
      if (!byDate[date]) byDate[date] = { total: 0, count: 0 };
      byDate[date].total += a.sold_price_usd!;
      byDate[date].count += 1;
    });

    return Object.entries(byDate)
      .map(([date, { total, count }]) => ({
        date,
        avg_price: Math.round(total / count),
        lots: count,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [withDates, selectedDesigner]);

  // Scatter data: individual lots for the selected designer(s)
  const scatterData = useMemo(() => {
    const filtered =
      selectedDesigner === "all"
        ? withDates.filter((a) => designerNames.includes(a.designer_name))
        : withDates.filter((a) => a.designer_name === selectedDesigner);

    return filtered.map((a) => ({
      date: a.sale_date!,
      price: a.sold_price_usd!,
      title: a.piece_title.substring(0, 60),
      designer: a.designer_name,
      house: a.auction_house,
    }));
  }, [withDates, selectedDesigner, designerNames]);

  // Per-designer trend lines
  const designerTrends = useMemo(() => {
    if (selectedDesigner !== "all") return null;
    const byDesigner: Record<string, Record<string, number[]>> = {};
    withDates.forEach((a) => {
      if (!designerNames.includes(a.designer_name)) return;
      if (!byDesigner[a.designer_name]) byDesigner[a.designer_name] = {};
      if (!byDesigner[a.designer_name][a.sale_date!])
        byDesigner[a.designer_name][a.sale_date!] = [];
      byDesigner[a.designer_name][a.sale_date!].push(a.sold_price_usd!);
    });

    // Pivot: { date, Designer1: avg, Designer2: avg, … }
    const allDates = [...new Set(withDates.filter(a => designerNames.includes(a.designer_name)).map((a) => a.sale_date!))].sort();
    return allDates.map((date) => {
      const row: Record<string, any> = { date };
      designerNames.forEach((name) => {
        const vals = byDesigner[name]?.[date];
        if (vals && vals.length > 0) {
          row[name] = Math.round(vals.reduce((s, v) => s + v, 0) / vals.length);
        }
      });
      return row;
    });
  }, [withDates, selectedDesigner, designerNames]);

  if (withDates.length < 2) {
    return (
      <p className="font-body text-[11px] text-muted-foreground text-center py-4">
        <FrenchText text={"Need at least 2 auction results with dates to show trend charts"} /></p>
    );
  }

  const formatPrice = (v: number) =>
    v >= 1_000_000 ? `$${(v / 1_000_000).toFixed(1)}M` : `$${(v / 1_000).toFixed(0)}K`;

  const CustomTooltip = ({ active, payload }: any) => {
  const frenchTemplate = useFrenchTemplate();
    if (!active || !payload?.[0]) return null;
    const d = payload[0].payload;
    return (
      <div className="bg-card border border-border rounded-lg p-2.5 shadow-md max-w-[240px]">
        {d.title && (
          <p className="font-body text-[10px] text-foreground mb-1 line-clamp-2">{d.title}</p>
        )}
        {d.designer && (
          <p className="font-body text-[10px] text-muted-foreground">{d.designer}</p>
        )}
        {d.house && (
          <p className="font-body text-[10px] text-muted-foreground">{d.house}</p>
        )}
        <p className="font-display text-xs text-foreground mt-1">
          {d.price ? `$${d.price.toLocaleString()}` : d.avg_price ? frenchTemplate("Avg $__MA_VALUE_0__", [d.avg_price.toLocaleString()]) : ""}
        </p>
        {d.lots && (
          <p className="font-body text-[10px] text-muted-foreground">{d.lots} <FrenchText text={" lot"} />{d.lots > 1 ? "s" : ""}</p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Designer filter */}
      <div className="flex items-center gap-3">
        <label className="font-body text-[10px] text-muted-foreground"><FrenchText text={"Filter by designer"} /></label>
        <Select value={selectedDesigner} onValueChange={setSelectedDesigner}>
          <SelectTrigger className="h-7 text-xs w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all" className="text-xs"><FrenchText text={"All Top Designers"} /></SelectItem>
            {designerNames.map((name) => (
              <SelectItem key={name} value={name} className="text-xs">{name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Average price trend */}
        <div className="space-y-2">
          <h4 className="font-display text-xs text-foreground">
            {selectedDesigner === "all" ? frenchCopy("Avg Sold Price by Designer") : frenchTemplate("__MA_VALUE_0__ — Price Trend", [selectedDesigner])}
          </h4>
          <ResponsiveContainer width="100%" height={260}>
            {selectedDesigner === "all" && designerTrends ? (
              <LineChart data={designerTrends}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis dataKey="date" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" height={50} />
                <YAxis tickFormatter={formatPrice} tick={{ fontSize: 9 }} />
                <Tooltip contentStyle={{ fontSize: 11 }} formatter={(v: number) => `$${v.toLocaleString()}`} />
                <Legend wrapperStyle={{ fontSize: 9 }} />
                {designerNames.map((name, i) => (
                  <Line
                    key={name}
                    type="monotone"
                    dataKey={name}
                    stroke={AUCTION_COLORS[i % AUCTION_COLORS.length]}
                    strokeWidth={2}
                    dot={{ r: 2.5 }}
                    connectNulls
                  />
                ))}
              </LineChart>
            ) : (
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis dataKey="date" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" height={50} />
                <YAxis tickFormatter={formatPrice} tick={{ fontSize: 9 }} />
                <Tooltip content={<CustomTooltip />} />
                <Line
                  type="monotone"
                  dataKey="avg_price"
                  name="Avg Sold Price"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Individual lots scatter */}
        <div className="space-y-2">
          <h4 className="font-display text-xs text-foreground"><FrenchText text={"Individual Lots"} /></h4>
          <ResponsiveContainer width="100%" height={260}>
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
              <XAxis dataKey="date" name="Date" tick={{ fontSize: 9 }} angle={-30} textAnchor="end" height={50} />
              <YAxis dataKey="price" name="Sold Price" tickFormatter={formatPrice} tick={{ fontSize: 9 }} />
              <ZAxis range={[30, 30]} />
              <Tooltip content={<CustomTooltip />} />
              <Scatter
                data={scatterData}
                fill="hsl(var(--primary))"
                fillOpacity={0.6}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}


export default function CompetitiveAnalysis() {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const [galleries, setGalleries] = useState<Gallery[]>([]);
  const [designers, setDesigners] = useState<Designer[]>([]);
  const [auctions, setAuctions] = useState<AuctionLot[]>([]);
  const [traffic, setTraffic] = useState<TrafficRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [scraping, setScraping] = useState(false);
  const [scrapingSW, setScrapingSW] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [intel, setIntel] = useState<any>(null);

  const loadData = async () => {
    try {
      const [g, d, a, t, i] = await Promise.all([
        fetchCompetitorGalleries(),
        fetchCompetitorDesigners(),
        fetchAuctionBenchmarks(),
        fetchCompetitorTraffic(),
        fetchLatestIntelRun().catch(() => null),
      ]);
      setIntel(i);
      setGalleries(g as Gallery[]);
      setDesigners(d as Designer[]);
      setAuctions(a as AuctionLot[]);
      setTraffic(t as unknown as TrafficRow[]);
    } catch (err) {
      console.error("Failed to load competitive data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleScrape = async () => {
    setScraping(true);
    try {
      const result = await triggerCompetitorScrape();
      toast.success(
        `Scrape complete: ${result?.galleries?.length || 0} galleries processed, ${result?.auction_lots_found || 0} auction lots found`
      );
      await loadData();
    } catch (err) {
      console.error("Scrape failed:", err);
      toast.error(err instanceof Error && err.message ? err.message : "Scan failed");
      await loadData();
    } finally {
      setScraping(false);
    }
  };

  const handleSimilarWebScrape = async () => {
    setScrapingSW(true);
    try {
      const result = await triggerSimilarWebScrape();
      const successes = result?.results?.filter((r: any) => r.status === "success") || [];
      toast.success(
        `SimilarWeb scrape done: ${successes.length} galleries with traffic data`
      );
      await loadData();
    } catch (err) {
      console.error("SimilarWeb scrape failed:", err);
      toast.error(frenchCopy("SimilarWeb scrape failed — check Firecrawl connection"));
    } finally {
      setScrapingSW(false);
    }
  };

  const overlapDesigners = designers.filter((d) => d.is_overlap);
  const totalDesigners = designers.length;
  const overlapRate =
    totalDesigners > 0
      ? Math.round((overlapDesigners.length / totalDesigners) * 100)
      : 0;

  const designersByGallery = galleries.map((g) => ({
    gallery: g,
    designers: designers.filter((d) => d.gallery_id === g.id),
  }));

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-32 bg-muted rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-sm text-foreground">
            <FrenchText text={"Competitive Intelligence"} /></h2>
          <p className="font-body text-[11px] text-muted-foreground mt-1">
            <FrenchText text={"Automated tracking of competitor galleries and auction benchmarks"} /></p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={handleScrape}
          disabled={scraping}
          className="gap-2 font-body text-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${scraping ? "animate-spin" : ""}`} />
          {scraping ? frenchCopy("Scraping…") : frenchCopy("Run Scrape")}
        </Button>
      </div>

      {intel && (
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xs uppercase tracking-wider text-foreground"><FrenchText text={"Weekly Market Brief"} /></h3>
            <span className="font-body text-[10px] text-muted-foreground">
              {intel.status === "completed" ? new Date(intel.finished_at || intel.started_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : intel.status === "running" ? frenchCopy("Scan in progress…") : frenchTemplate("Scan __MA_VALUE_0__", [intel.status])}
            </span>
          </div>
          {intel.status === "completed" && intel.summary ? (
            <>
              <p className="font-body text-sm leading-relaxed text-foreground">{intel.summary}</p>
              {Array.isArray(intel.highlights) && intel.highlights.length > 0 && (
                <ul className="list-disc pl-5 space-y-1 font-body text-xs text-muted-foreground">
                  {intel.highlights.map((h: string, idx: number) => <li key={idx}>{h}</li>)}
                </ul>
              )}
            </>
          ) : intel.pause_reason ? (
            <p className="font-body text-xs text-destructive">{intel.pause_reason}</p>
          ) : null}
        </Card>
      )}

      {/* Overview Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Globe className="w-4 h-4 text-primary" />
            </div>
            <span className="font-body text-xs text-muted-foreground"><FrenchText text={"Galleries Tracked"} /></span>
          </div>
          <p className="font-display text-2xl text-foreground">{galleries.length}</p>
        </Card>
        <Card className="p-4 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <Users className="w-4 h-4 text-primary" />
            </div>
            <span className="font-body text-xs text-muted-foreground"><FrenchText text={"Designers Identified"} /></span>
          </div>
          <p className="font-display text-2xl text-foreground">{totalDesigners}</p>
        </Card>
        <Card className="p-4 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            </div>
            <span className="font-body text-xs text-muted-foreground"><FrenchText text={"Roster Overlap"} /></span>
          </div>
          <p className="font-display text-2xl text-foreground">{overlapRate}%</p>
          <p className="font-body text-[10px] text-muted-foreground">
            {overlapDesigners.length} <FrenchText text={" shared designers"} /></p>
        </Card>
        <Card className="p-4 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-primary" />
            </div>
            <span className="font-body text-xs text-muted-foreground"><FrenchText text={"Auction Records"} /></span>
          </div>
          <p className="font-display text-2xl text-foreground">{auctions.length}</p>
        </Card>
      </div>

      {/* ── Traffic Benchmarks ─────────────────────────────────────── */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" />
            <h3 className="font-display text-sm text-foreground">
              <FrenchText text={"Traffic Benchmarks"} /></h3>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={handleSimilarWebScrape}
              disabled={scrapingSW}
              className="gap-1.5 text-xs font-body"
            >
              <RefreshCw className={`w-3 h-3 ${scrapingSW ? "animate-spin" : ""}`} />
              {scrapingSW ? frenchCopy("Scraping…") : frenchCopy("Auto-Scrape SimilarWeb")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowForm(!showForm)}
              className="gap-1.5 text-xs font-body"
            >
              <Plus className="w-3 h-3" />
              {showForm ? frenchCopy("Hide Form") : frenchCopy("Add Data")}
            </Button>
          </div>
        </div>
        <p className="font-body text-[11px] text-muted-foreground">
          <FrenchText text={"Monthly traffic estimates from SimilarWeb or manual entry — compare visits, bounce rate, and session duration across galleries."} /></p>

        {showForm && (
          <TrafficForm galleries={galleries} onSaved={loadData} />
        )}

        <TrafficTable traffic={traffic} galleries={galleries} />
        <TrafficCharts traffic={traffic} galleries={galleries} />

        {traffic.length === 0 && !showForm && (
          <div className="text-center py-6 space-y-2">
            <BarChart3 className="w-6 h-6 text-muted-foreground mx-auto" />
            <p className="font-body text-xs text-muted-foreground">
              <FrenchText text={"No traffic data yet — click \"Add Data\" to enter SimilarWeb estimates"} /></p>
          </div>
        )}
      </Card>

      {/* Competitor Gallery Cards */}
      <div className="space-y-3">
        <h3 className="font-display text-xs text-foreground uppercase tracking-wider">
          <FrenchText text={"Competitor Galleries"} /></h3>
        <div className="grid gap-4 md:grid-cols-2">
          {designersByGallery.map(({ gallery, designers: gDesigners }) => {
            const overlap = gDesigners.filter((d) => d.is_overlap).length;
            return (
              <Card key={gallery.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-display text-sm text-foreground">{gallery.name}</h4>
                    <div className="flex items-center gap-1.5 mt-1">
                      <MapPin className="w-3 h-3 text-muted-foreground" />
                      <span className="font-body text-[10px] text-muted-foreground">{gallery.location}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-[10px] font-body">
                      {regionLabels[gallery.region] || gallery.region}
                    </Badge>
                    <a href={gallery.website_url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground transition-colors">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                {gallery.description && (
                  <p className="font-body text-[11px] text-muted-foreground">{gallery.description}</p>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-body text-[10px] text-foreground">{gDesigners.length} <FrenchText text={" designers identified"} /></span>
                    {overlap > 0 && (
                      <span className="font-body text-[10px] text-amber-500">{overlap} <FrenchText text={" overlap"} /></span>
                    )}
                  </div>
                  <Progress value={gDesigners.length > 0 ? (overlap / gDesigners.length) * 100 : 0} className="h-1.5" />
                </div>

                {gDesigners.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {gDesigners.slice(0, 8).map((d) => (
                      <Badge key={d.id} variant={d.is_overlap ? "default" : "outline"} className="text-[9px] font-body">
                        {d.designer_name}
                      </Badge>
                    ))}
                    {gDesigners.length > 8 && (
                      <Badge variant="outline" className="text-[9px] font-body">+{gDesigners.length - 8} <FrenchText text={" more"} /></Badge>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-border pt-2">
                  <span className="font-body text-[10px] text-muted-foreground">
                    {gallery.last_scraped_at
                      ? frenchTemplate("Last scraped __MA_VALUE_0__", [new Date(gallery.last_scraped_at).toLocaleDateString()])
                      : frenchCopy("Not yet scraped")}
                  </span>
                  <Badge
                    variant="secondary"
                    className={`text-[9px] font-body ${
                      gallery.scrape_status === "completed"
                        ? "bg-emerald-500/10 text-emerald-600"
                        : gallery.scrape_status === "error"
                        ? "bg-destructive/10 text-destructive"
                        : ""
                    }`}
                  >
                    {gallery.scrape_status}
                  </Badge>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Designer Overlap */}
      {overlapDesigners.length > 0 && (
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-amber-500" />
            <h3 className="font-display text-sm text-foreground"><FrenchText text={"Shared Roster — Designer Overlap"} /></h3>
          </div>
          <p className="font-body text-[11px] text-muted-foreground">
            <FrenchText text={"These designers are represented by both Maison Affluency and at least one competitor gallery."} /></p>
          <div className="space-y-2">
            {overlapDesigners.map((d) => (
              <div key={d.id} className="flex items-center justify-between py-1.5 border-b border-border last:border-0">
                <span className="font-body text-xs text-foreground">{d.designer_name}</span>
                <Badge variant="secondary" className="text-[10px] font-body">
                  {(d.competitor_galleries as any)?.name || frenchCopy("Unknown")}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Auction Benchmarks */}
      {auctions.length > 0 && (
        <Card className="p-5 space-y-3">
          <h3 className="font-display text-sm text-foreground"><FrenchText text={"Auction Price Benchmarks"} /></h3>
          <p className="font-body text-[11px] text-muted-foreground">
            <FrenchText text={"Recent auction results from Phillips, Christie's, Piasa & Sotheby's"} /></p>
          <AuctionTrendCharts auctions={auctions} />
          <div className="space-y-2">
            {auctions.slice(0, 15).map((lot) => (
              <div key={lot.id} className="flex items-center justify-between py-2 border-b border-border last:border-0 gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-body text-xs text-foreground truncate">{lot.piece_title.substring(0, 80)}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-body text-[10px] text-muted-foreground">{lot.designer_name}</span>
                    <span className="font-body text-[10px] text-muted-foreground">·</span>
                    <span className="font-body text-[10px] text-muted-foreground">{lot.auction_house}</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-display text-sm text-foreground">{formatUsd(lot.sold_price_usd)}</p>
                  {lot.estimate_low_usd && lot.estimate_high_usd && (
                    <p className="font-body text-[10px] text-muted-foreground">
                      <FrenchText text={"Est. "} />{formatUsd(lot.estimate_low_usd)} – {formatUsd(lot.estimate_high_usd)}
                    </p>
                  )}
                </div>
                {lot.lot_url && (
                  <a href={lot.lot_url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground transition-colors shrink-0">
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {auctions.length === 0 && !loading && (
        <Card className="p-5 border-dashed">
          <div className="text-center space-y-2">
            <TrendingUp className="w-6 h-6 text-muted-foreground mx-auto" />
            <p className="font-body text-xs text-muted-foreground">
              <FrenchText text={"No auction data yet — click \"Run Scrape\" to collect pricing benchmarks"} /></p>
          </div>
        </Card>
      )}
    </div>
  );
}
