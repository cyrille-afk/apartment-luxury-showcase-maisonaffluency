import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { Helmet } from "react-helmet-async";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "@/lib/router-compat";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Save, Award, Sparkles, TrendingUp, TrendingDown, Minus, Eye } from "lucide-react";
import { useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import Breadcrumbs from "@/components/Breadcrumbs";

type Tier = "silver" | "gold" | "platinum";

interface TierRow {
  tier: Tier;
  label: string;
  discount_pct: number;     // 0–1
  min_spend_cents: number;  // cents
}

const TIER_ORDER: Tier[] = ["silver", "gold", "platinum"];

const formatCurrency = (cents: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(cents / 100);

export default function TradeAdminTiers() {
  const frenchCopy = useFrenchCopy();
  const { isAdmin, loading } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Record<Tier, Partial<TierRow>>>({} as any);
  const [recomputing, setRecomputing] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["admin-trade-tier-config"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("trade_tier_config")
        .select("tier, label, discount_pct, min_spend_cents");
      if (error) throw error;
      const list = (data || []) as TierRow[];
      // Sort by tier order
      list.sort((a, b) => TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier));
      return list;
    },
    enabled: isAdmin,
  });

  const merged = useMemo<TierRow[]>(() => {
    return rows.map((r) => ({ ...r, ...(draft[r.tier] || {}) }));
  }, [rows, draft]);

  // Pull all trade users with their current tier + 12-month spend for impact preview.
  const { data: profiles = [], isLoading: profilesLoading } = useQuery({
    queryKey: ["admin-trade-tier-profiles"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("profiles")
        .select("id, first_name, last_name, email, company, trade_tier, trade_tier_12mo_spend_cents")
        .not("trade_tier", "is", null);
      if (error) throw error;
      return (data || []) as Array<{
        id: string; first_name: string | null; last_name: string | null;
        email: string | null; company: string | null;
        trade_tier: Tier | null; trade_tier_12mo_spend_cents: number | null;
      }>;
    },
    enabled: isAdmin,
  });

  const tierFor = (cents: number, cfg: TierRow[]): Tier => {
    const g = cfg.find((r) => r.tier === "gold")?.min_spend_cents ?? Infinity;
    const p = cfg.find((r) => r.tier === "platinum")?.min_spend_cents ?? Infinity;
    if (cents >= p) return "platinum";
    if (cents >= g) return "gold";
    return "silver";
  };

  const impact = useMemo(() => {
    const moves: Array<{ id: string; name: string; spendCents: number; from: Tier; to: Tier; direction: "up" | "down" | "same" }> = [];
    const counts = { up: 0, down: 0, same: 0 } as Record<"up" | "down" | "same", number>;
    const toTotals: Record<Tier, number> = { silver: 0, gold: 0, platinum: 0 };
    for (const p of profiles) {
      const spend = p.trade_tier_12mo_spend_cents ?? 0;
      const from = (p.trade_tier ?? "silver") as Tier;
      const to = tierFor(spend, merged);
      toTotals[to]++;
      const dir: "up" | "down" | "same" =
        TIER_ORDER.indexOf(to) > TIER_ORDER.indexOf(from) ? "up" :
        TIER_ORDER.indexOf(to) < TIER_ORDER.indexOf(from) ? "down" : "same";
      counts[dir]++;
      if (dir !== "same") {
        const name = [p.first_name, p.last_name].filter(Boolean).join(" ") || p.company || p.email || "Unknown user";
        moves.push({ id: p.id, name, spendCents: spend, from, to, direction: dir });
      }
    }
    moves.sort((a, b) => b.spendCents - a.spendCents);
    return { moves, counts, total: profiles.length, toTotals };
  }, [profiles, merged]);

  if (loading) return null;
  if (!isAdmin) return <Navigate to="/trade" replace />;

  const setField = (tier: Tier, field: keyof TierRow, value: any) => {
    setDraft((d) => ({ ...d, [tier]: { ...d[tier], [field]: value } }));
  };

  const isDirty = (tier: Tier) => Object.keys(draft[tier] || {}).length > 0;
  const anyDirty = TIER_ORDER.some(isDirty);

  // Validation: thresholds must be strictly increasing silver < gold < platinum
  const orderingError = (() => {
    const s = merged.find((r) => r.tier === "silver")?.min_spend_cents ?? 0;
    const g = merged.find((r) => r.tier === "gold")?.min_spend_cents ?? 0;
    const p = merged.find((r) => r.tier === "platinum")?.min_spend_cents ?? 0;
    if (!(s <= g && g < p)) return "Thresholds must satisfy: Silver ≤ Gold < Platinum.";
    return null;
  })();

  const saveAll = async () => {
    if (orderingError) {
      toast({ title: frenchCopy("Cannot save"), description: orderingError, variant: "destructive" });
      return;
    }
    for (const tier of TIER_ORDER) {
      const patch = draft[tier];
      if (!patch) continue;
      const clean: any = {};
      if (patch.label !== undefined) clean.label = patch.label;
      if (patch.discount_pct !== undefined) clean.discount_pct = patch.discount_pct;
      if (patch.min_spend_cents !== undefined) clean.min_spend_cents = patch.min_spend_cents;
      clean.updated_at = new Date().toISOString();
      const { error } = await (supabase as any)
        .from("trade_tier_config")
        .update(clean)
        .eq("tier", tier);
      if (error) {
        toast({ title: `Failed to save ${tier}`, description: error.message, variant: "destructive" });
        return;
      }
    }
    toast({ title: frenchCopy("Tier configuration saved") });
    setDraft({} as any);
    qc.invalidateQueries({ queryKey: ["admin-trade-tier-config"] });
    qc.invalidateQueries({ queryKey: ["trade-tier-config"] });
  };

  const recomputeSuggestions = async () => {
    setRecomputing(true);
    const { data, error } = await (supabase as any).rpc("recompute_trade_tier_suggestions");
    setRecomputing(false);
    if (error) {
      toast({ title: frenchCopy("Recompute failed"), description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: `Recomputed ${data ?? 0} profile suggestions` });
  };

  return (
    <>
      <Helmet><title>{frenchCopy("Trade Tiers — Admin — Maison Affluency")}</title></Helmet>
      <div className="mx-auto w-full max-w-4xl space-y-6 [@media(min-width:1440px)]:max-w-[min(90vw,1800px)]">
        <Breadcrumbs
          variant="compact"
          className="mb-1"
          items={[
            { label: "Admin", to: "/trade/admin-dashboard" },
            { label: "Trade Tiers" },
          ]}
        />
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <Link to="/trade/admin-dashboard" className="p-1.5 rounded-md hover:bg-muted transition-colors">
              <ArrowLeft className="h-4 w-4 text-muted-foreground" />
            </Link>
            <div>
              <h1 className="font-display text-2xl text-foreground"><FrenchText text={"Trade Tiers"} /></h1>
              <p className="font-body text-sm text-muted-foreground mt-0.5"> <FrenchText text={"Edit the Silver / Gold / Platinum discount % and the rolling 12-month spend thresholds used to suggest tier upgrades."} /> </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={recomputeSuggestions}
              disabled={recomputing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] uppercase tracking-wider font-body rounded-md border border-border bg-background text-foreground hover:bg-muted disabled:opacity-50"
              title={frenchCopy("Recalculate every trade user's 12-month spend and suggested tier.")}
            >
              <Sparkles className="h-3 w-3" /> {recomputing ? frenchCopy("Recomputing…") : frenchCopy("Recompute suggestions")}
            </button>
            <button
              onClick={() => setShowPreview((v) => !v)}
              disabled={!anyDirty || profilesLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] uppercase tracking-wider font-body rounded-md border border-border bg-background text-foreground hover:bg-muted disabled:opacity-40"
              title={frenchCopy("Estimate how many users would move tiers with the drafted thresholds.")}
            >
              <Eye className="h-3 w-3" /> {showPreview ? frenchCopy("Hide preview") : frenchCopy("Preview impact")}
            </button>
            <button
              onClick={saveAll}
              disabled={!anyDirty || !!orderingError}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] uppercase tracking-wider font-body rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
            >
              <Save className="h-3 w-3" /> <FrenchText text={"Save changes"} /> </button>
          </div>
        </div>

        {orderingError && (
          <div className="border border-destructive/30 bg-destructive/5 text-destructive font-body text-xs rounded-md px-3 py-2">
            {orderingError}
          </div>
        )}

        {showPreview && anyDirty && (
          <div className="border border-border rounded-lg bg-muted/30 p-4 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="font-display text-base text-foreground flex items-center gap-2">
                  <Eye className="h-4 w-4" /> <FrenchText text={"Preview impact"} /> </h2>
                <p className="font-body text-[11px] text-muted-foreground mt-0.5"> <FrenchText text={"Based on each user's current 12-month spend on confirmed quotes. Saving updates the thresholds; tier assignments still need to be confirmed per-user."} /> </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-body">
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <TrendingUp className="h-3.5 w-3.5" /> {impact.counts.up} <FrenchText text={"promoted"} /> </span>
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <TrendingDown className="h-3.5 w-3.5" /> {impact.counts.down} <FrenchText text={"demoted"} /> </span>
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <Minus className="h-3.5 w-3.5" /> {impact.counts.same} <FrenchText text={"unchanged"} /> </span>
                <span className="text-muted-foreground">/ {impact.total} <FrenchText text={"users"} /></span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {TIER_ORDER.map((t) => {
                const row = merged.find((r) => r.tier === t);
                return (
                  <div key={t} className="rounded-md border border-border bg-background px-3 py-2">
                    <div className="font-body text-[10px] uppercase tracking-wider text-muted-foreground">{row?.label || t}</div>
                    <div className="font-display text-lg text-foreground tabular-nums">{impact.toTotals[t]}</div>
                    <div className="font-body text-[10px] text-muted-foreground"><FrenchText text={"would land here"} /></div>
                  </div>
                );
              })}
            </div>

            {impact.moves.length === 0 ? (
              <div className="text-xs font-body text-muted-foreground py-2"> <FrenchText text={"No users would change tier with these thresholds."} /> </div>
            ) : (
              <div className="max-h-72 overflow-auto rounded-md border border-border bg-background">
                <table className="w-full text-xs font-body">
                  <thead className="bg-muted/50 text-muted-foreground">
                    <tr className="text-left">
                      <th className="px-3 py-2 font-medium"><FrenchText text={"User"} /></th>
                      <th className="px-3 py-2 font-medium tabular-nums"><FrenchText text={"12-mo spend"} /></th>
                      <th className="px-3 py-2 font-medium"><FrenchText text={"From"} /></th>
                      <th className="px-3 py-2 font-medium"><FrenchText text={"To"} /></th>
                    </tr>
                  </thead>
                  <tbody>
                    {impact.moves.slice(0, 100).map((m) => (
                      <tr key={m.id} className="border-t border-border">
                        <td className="px-3 py-2 text-foreground">{m.name}</td>
                        <td className="px-3 py-2 tabular-nums text-foreground">{formatCurrency(m.spendCents)}</td>
                        <td className="px-3 py-2 capitalize text-muted-foreground">{m.from}</td>
                        <td className="px-3 py-2 capitalize">
                          <span className={`inline-flex items-center gap-1 ${m.direction === "up" ? "text-emerald-700" : "text-amber-700"}`}>
                            {m.direction === "up" ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                            {m.to}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {impact.moves.length > 100 && (
                  <div className="px-3 py-2 text-[11px] text-muted-foreground border-t border-border"> <FrenchText text={"Showing top 100 of"} /> {impact.moves.length} <FrenchText text={"affected users (sorted by spend)."} /> </div>
                )}
              </div>
            )}
          </div>
        )}

        {isLoading ? (
          <div className="text-sm text-muted-foreground py-8 text-center"><FrenchText text={"Loading…"} /></div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 [@media(min-width:1440px)]:gap-8">
            {merged.map((row, idx) => {
              const dirty = isDirty(row.tier);
              const accent =
                row.tier === "platinum" ? "border-zinc-400 bg-zinc-50" :
                row.tier === "gold"     ? "border-amber-300 bg-amber-50/60" :
                                          "border-slate-300 bg-slate-50/60";
              const nextRow = merged[idx + 1];
              const upperLabel = nextRow ? `up to ${formatCurrency(nextRow.min_spend_cents)}` : "and above";
              return (
                <div
                  key={row.tier}
                  className={`rounded-lg border p-4 space-y-4 ${accent} ${dirty ? "ring-2 ring-primary/30" : ""}`}
                >
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-foreground/70" />
                    <input
                      className="font-display text-base bg-transparent border-b border-transparent focus:border-border outline-hidden w-full"
                      value={row.label}
                      onChange={(e) => setField(row.tier, "label", e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block font-body text-[10px] uppercase tracking-wider text-muted-foreground mb-1"> <FrenchText text={"Discount %"} /> </label>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step={0.1}
                        min={0}
                        max={100}
                        className="w-24 px-2 py-1.5 text-sm font-body rounded border border-border bg-background"
                        value={(row.discount_pct * 100).toString()}
                        onChange={(e) => {
                          const pct = e.target.value === "" ? 0 : Number(e.target.value);
                          setField(row.tier, "discount_pct", Math.max(0, Math.min(100, pct)) / 100);
                        }}
                      />
                      <span className="font-body text-xs text-muted-foreground">%</span>
                    </div>
                  </div>

                  <div>
                    <label className="block font-body text-[10px] uppercase tracking-wider text-muted-foreground mb-1"> <FrenchText text={"Minimum 12-month spend (€)"} /> </label>
                    <div className="flex items-center gap-1">
                      <span className="font-body text-xs text-muted-foreground">€</span>
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        className="w-full px-2 py-1.5 text-sm font-body rounded border border-border bg-background tabular-nums"
                        value={(row.min_spend_cents / 100).toString()}
                        onChange={(e) => {
                          const units = e.target.value === "" ? 0 : Number(e.target.value);
                          setField(row.tier, "min_spend_cents", Math.max(0, Math.round(units * 100)));
                        }}
                        disabled={row.tier === "silver"}
                      />
                    </div>
                    {row.tier === "silver" && (
                      <p className="mt-1 font-body text-[10px] text-muted-foreground"> <FrenchText text={"Silver is the entry tier — threshold is fixed at €0."} /> </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-border/60 font-body text-[11px] text-muted-foreground leading-relaxed"> <FrenchText text={"Trade users with confirmed spend from"} />{" "}
                    <span className="text-foreground font-medium">{formatCurrency(row.min_spend_cents)}</span>{" "}
                    {upperLabel} <FrenchText text={"are auto-suggested for"} />{" "}
                    <span className="text-foreground font-medium">{row.label}</span>.
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="text-[11px] font-body text-muted-foreground leading-relaxed border-t border-border pt-4"> <FrenchText text={"Tier assignments aren't applied automatically — they show as"} /> <em><FrenchText text={"suggestions"} /></em> <FrenchText text={"next to each user on the Registered Users page so the team can review and confirm. Saving changes here also updates the discount applied to all quotes for users in that tier."} /> </div>
      </div>
    </>
  );
}
