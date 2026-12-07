import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams, useSearchParams } from "@/lib/router-compat";
import { useProjectFilter } from "@/hooks/useProjectFilter";
import { useDesignerDisplayName } from "@/hooks/useDesignerDisplayName";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useStudio } from "@/hooks/useStudio";
import { useToast } from "@/hooks/use-toast";
import { Plus, ShoppingCart, ChevronRight, FolderOpen } from "lucide-react";
import { quoteStatusConfig, quoteLastActivity, formatQuoteDate } from "@/lib/quoteStatusMeta";
import { QuoteCardSkeleton } from "@/components/trade/skeletons";
import QuoteDetail from "@/components/trade/QuoteDetail";
import { InvoiceStatusDrawer } from "@/components/trade/InvoiceStatusDrawer";

import ActiveFilterChips from "@/components/trade/ActiveFilterChips";
import TradeBreadcrumb from "@/components/trade/TradeBreadcrumb";
import { getConciergeSession, updateConciergeSession } from "@/hooks/useConciergeSession";
import {
  applyQuoteFilters,
  emptyQuoteFilters,
  isQuoteFilterActive,
  isRangePresetActive,
  lastNDaysRange,
  quoteStatusCounts,
  yearToDateRange,
  type QuoteFilterState,
} from "@/lib/quoteFilters";

interface Quote {
  id: string;
  user_id: string;
  status: string;
  notes: string | null;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
  item_count: number;
  last_activity: string | null;
  project_id?: string | null;
  project_name?: string | null;
  profiles?: { first_name: string; last_name: string; company: string; email: string } | null;
}

const statusConfig = quoteStatusConfig;

const filterPillClass = (active: boolean) =>
  `inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 font-body text-[10px] uppercase tracking-[0.15em] transition-colors ${
    active
      ? "border-foreground bg-foreground text-background"
      : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"
  }`;

const filterDateInputClass =
  "min-h-[38px] rounded-md border border-border bg-background px-2.5 py-1 font-body text-xs normal-case tracking-normal text-foreground focus:border-foreground focus:outline-none";

const TradeQuotes = () => {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { user } = useAuth();
  const { currentStudio, canEdit } = useStudio();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { quoteId } = useParams<{ quoteId?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    projectFilter,
    designerFilter,
    clearDesignerFilter,
    clearAllFilters,
  } = useProjectFilter();
  const designerLabel = useDesignerDisplayName(designerFilter);
  const [projectFilterName, setProjectFilterName] = useState<string | null>(null);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [metrics, setMetrics] = useState<{ currency: string; committed: number; escrowed: number; outstanding: number }>({
    currency: "EUR", committed: 0, escrowed: 0, outstanding: 0,
  });
  const [matchingQuoteIds, setMatchingQuoteIds] = useState<Set<string> | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Status + date filters over the quotes already loaded for this studio.
  const [quoteFilters, setQuoteFilters] = useState<QuoteFilterState>(emptyQuoteFilters);
  const today = useMemo(() => new Date(), []);
  const quoteRangePresets = useMemo(
    () => [
      { label: "Last 7 days", ...lastNDaysRange(7, today) },
      { label: "Last 30 days", ...lastNDaysRange(30, today) },
      { label: "This year", ...yearToDateRange(today) },
    ],
    [today],
  );
  const statusCounts = useMemo(() => quoteStatusCounts(quotes), [quotes]);
  const statusOptions = useMemo(
    () => Object.keys(statusConfig).filter((s) => (statusCounts[s] || 0) > 0),
    [statusCounts],
  );
  const filteredQuotes = useMemo(
    () => applyQuoteFilters(quotes, quoteFilters),
    [quotes, quoteFilters],
  );
  const visibleQuotes = useMemo(
    () =>
      designerFilter && matchingQuoteIds
        ? filteredQuotes.filter((q) => matchingQuoteIds.has(q.id))
        : filteredQuotes,
    [filteredQuotes, designerFilter, matchingQuoteIds],
  );
  const filtersActive = isQuoteFilterActive(quoteFilters);

  const isDrawerQuote = (id?: string | null) =>
    typeof id === "string" && id.toLowerCase().startsWith("200169");
  

  const fetchQuotes = async () => {
    if (!user) return;
    setLoading(true);
    // List view only needs the card fields — never the full 50-column row.
    let query = supabase
      .from("trade_quotes")
      .select("id, user_id, status, notes, submitted_at, created_at, updated_at, project_id, studio_id, currency")
      .order("created_at", { ascending: false });
    
    // Scope to current studio so all teammates see each other's work.
    // Also include legacy quotes (studio_id NULL) owned by the user so they
    // don't disappear once the user joins/creates a studio.
    // RLS enforces actual visibility based on role + per-project overrides.
    if (currentStudio) {
      query = query.or(`studio_id.eq.${currentStudio.id},and(studio_id.is.null,user_id.eq.${user.id})`);
    } else {
      query = query.eq("user_id", user.id);
    }

    if (projectFilter) {
      query = query.eq("project_id", projectFilter);
    }

    const { data: quotesData } = await query;

    const quoteIds = (quotesData || []).map((q: any) => q.id);
    const userIds: string[] = [];
    const projectIds = [...new Set(((quotesData || []) as any[]).map((q) => q.project_id).filter(Boolean))] as string[];

    // Parallelize secondary fetches
    const [profilesRes, itemsRes, projectsRes] = await Promise.all([
      userIds.length > 0
        ? supabase.from("profiles").select("id, first_name, last_name, company, email").in("id", userIds)
        : Promise.resolve({ data: [] as any[] }),
      quoteIds.length > 0
        ? supabase
            .from("trade_quote_items")
            .select("quote_id, quantity, unit_price_cents, fabric_upcharge_cents, crating_cents, created_at")
            .in("quote_id", quoteIds)
        : Promise.resolve({ data: [] as any[] }),
      projectIds.length > 0
        ? supabase.from("projects" as any).select("id, name").in("id", projectIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const profileMap: Record<string, any> = {};
    (profilesRes.data || []).forEach((p: any) => { profileMap[p.id] = p; });

    const itemCounts: Record<string, number> = {};
    const quoteTotals: Record<string, number> = {};
    const itemDates: Record<string, string[]> = {};
    (itemsRes.data || []).forEach((item: any) => {
      itemCounts[item.quote_id] = (itemCounts[item.quote_id] || 0) + 1;
      if (item.created_at) (itemDates[item.quote_id] ||= []).push(item.created_at);
      const qty = Number(item.quantity) || 0;
      const unit = (Number(item.unit_price_cents) || 0) + (Number(item.fabric_upcharge_cents) || 0);
      quoteTotals[item.quote_id] =
        (quoteTotals[item.quote_id] || 0) + qty * unit + (Number(item.crating_cents) || 0);
    });

    // Real ledger metrics — never demo figures.
    const active = (quotesData || []).filter((q: any) => q.status !== "cancelled");
    const currency =
      (active.find((q: any) => q.currency)?.currency as string | undefined) || "EUR";
    const sumFor = (rows: any[]) =>
      rows.reduce((acc, q) => acc + (quoteTotals[q.id] || 0), 0);
    const committed = sumFor(active);
    const depositStages = ["deposit_paid", "confirmed"];
    const escrowed = Math.round(
      sumFor(active.filter((q: any) => depositStages.includes(q.status))) / 2,
    );
    const outstanding = sumFor(
      active.filter((q: any) => q.status !== "paid" && q.status !== "draft"),
    ) - escrowed;
    setMetrics({
      currency,
      committed,
      escrowed,
      outstanding: Math.max(0, outstanding),
    });

    const projectMap: Record<string, string> = {};
    (projectsRes.data || []).forEach((p: any) => { projectMap[p.id] = p.name; });

    setQuotes(
      (quotesData || []).map((q: any) => ({
        ...q,
        item_count: itemCounts[q.id] || 0,
        last_activity: quoteLastActivity(q.updated_at, itemDates[q.id] || []),
        profiles: profileMap[q.user_id] || null,
        project_name: q.project_id ? projectMap[q.project_id] || null : null,
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    fetchQuotes();
  }, [user, projectFilter, currentStudio?.id]);

  useEffect(() => {
    if (!projectFilter) { setProjectFilterName(null); return; }
    (async () => {
      const { data } = await supabase.from("projects" as any).select("name").eq("id", projectFilter).maybeSingle();
      setProjectFilterName((data as any)?.name || null);
    })();
  }, [projectFilter]);

  // Resolve which quotes contain the selected designer/brand
  useEffect(() => {
    if (!designerFilter) { setMatchingQuoteIds(null); return; }
    (async () => {
      const { data } = await supabase
        .from("trade_quote_items")
        .select("quote_id, trade_products!inner(brand_name)")
        .eq("trade_products.brand_name", designerFilter);
      setMatchingQuoteIds(new Set(((data as any[]) || []).map((r) => r.quote_id)));
    })();
  }, [designerFilter]);

  // Deep-link: open a specific quote when /quotes/:quoteId or ?quote=<id> is in the URL
  useEffect(() => {
    const q = quoteId || searchParams.get("quote");
    if (q && q !== selectedQuoteId) {
      setSelectedQuoteId(q);
      if (isDrawerQuote(q)) setDrawerOpen(true);
    }
  }, [quoteId, searchParams, selectedQuoteId]);

  // Concierge session handoff: when arriving with ?fromSession=1, auto-create a
  // draft quote seeded with the brief + product + finishes summary in `notes`,
  // stamp the quote id back into the session, and open the detail view. The
  // guard fires once per session id per mount.
  const sessionSeedRef = useState<{ done: string | null }>({ done: null })[0];
  useEffect(() => {
    if (!user) return;
    if (searchParams.get("fromSession") !== "1") return;
    const sess = getConciergeSession();
    if (!sess) return;
    if (sessionSeedRef.done === sess.id) return;
    sessionSeedRef.done = sess.id;

    (async () => {
      // Resolve the session's product to a trade_products row so the quote is
      // seeded with an actual line item (the session id may be a curator pick).
      const resolveTradeProductId = async (): Promise<{ id: string; price: number | null; currency: string | null } | null> => {
        const pid = sess.product?.id;
        if (!pid) return null;
        const direct = await supabase
          .from("trade_products")
          .select("id, trade_price_cents, currency")
          .eq("id", pid)
          .maybeSingle();
        if ((direct.data as any)?.id) {
          const d = direct.data as any;
          return { id: d.id, price: d.trade_price_cents ?? null, currency: d.currency ?? null };
        }
        const twin = await supabase
          .from("trade_products")
          .select("id, trade_price_cents, currency")
          .eq("source_pick_id", pid)
          .maybeSingle();
        if ((twin.data as any)?.id) {
          const t = twin.data as any;
          return { id: t.id, price: t.trade_price_cents ?? null, currency: t.currency ?? null };
        }
        return null;
      };

      const seedItem = async (targetQuoteId: string) => {
        const { count } = await supabase
          .from("trade_quote_items")
          .select("id", { count: "exact", head: true })
          .eq("quote_id", targetQuoteId);
        if ((count ?? 0) > 0) return;
        const prod = await resolveTradeProductId();
        if (!prod) {
          toast({
            title: frenchCopy("Product not in the trade catalogue"),
            description: frenchCopy("The quote was created — add the piece manually from the catalogue."),
            variant: "destructive",
          });
          return;
        }
        const variantLabel = sess.finishes.variant || sess.finishes.fabric || null;
        const { error: itemError } = await supabase.from("trade_quote_items").insert({
          quote_id: targetQuoteId,
          product_id: prod.id,
          quantity: 1,
          variant_label: variantLabel,
          unit_price_cents: prod.price ?? null,
          unit_price_currency: prod.currency ?? null,
          image_url: sess.product?.imageUrl ?? null,
          notes: [
            sess.finishes.fabric && `Fabric: ${sess.finishes.fabric}`,
            sess.finishes.wood && `Wood: ${sess.finishes.wood}`,
          ].filter(Boolean).join(" · ") || null,
        } as any);
        if (itemError) {
          toast({ title: frenchCopy("Could not add the piece to the quote"), description: itemError.message, variant: "destructive" });
        }
      };

      // If the session already has a quoteId, just open it.
      if (sess.quoteId) {
        await seedItem(sess.quoteId);
        setSelectedQuoteId(sess.quoteId);
        const clean = new URLSearchParams(searchParams);
        clean.delete("fromSession");
        setSearchParams(clean, { replace: true });
        return;
      }
      if (currentStudio && !canEdit) return;

      const finishLine = [
        sess.finishes.fabric && `Fabric: ${sess.finishes.fabric}`,
        sess.finishes.wood && `Wood: ${sess.finishes.wood}`,
        sess.finishes.variant && `Variant: ${sess.finishes.variant}`,
      ].filter(Boolean).join(" · ");
      const notesParts = [
        sess.product ? `Concierge selection: ${sess.product.title}${sess.product.designer_name ? ` — ${sess.product.designer_name}` : ""}` : null,
        finishLine ? `Locked finishes — ${finishLine}` : null,
        sess.briefText ? `\n— Brief —\n${sess.briefText}` : null,
      ].filter(Boolean);

      const { data, error } = await supabase
        .from("trade_quotes")
        .insert({
          user_id: user.id,
          studio_id: currentStudio?.id ?? null,
          status: "draft",
          notes: notesParts.length ? notesParts.join("\n\n") : null,
        } as any)
        .select()
        .single();
      if (error || !data) {
        toast({ title: frenchCopy("Could not start quote"), description: error?.message || "Please try again.", variant: "destructive" });
        return;
      }
      updateConciergeSession({ quoteId: (data as any).id });
      await seedItem((data as any).id);
      const clean = new URLSearchParams(searchParams);
      clean.delete("fromSession");
      setSearchParams(clean, { replace: true });
      setSelectedQuoteId((data as any).id);
      toast({ title: frenchCopy("Quote seeded from concierge session"), description: frenchCopy("Your piece, brief and locked finishes were added to the quote.") });
    })();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, currentStudio, canEdit, searchParams]);


  const handleCreateQuote = async () => {
    if (!user) return;
    if (currentStudio && !canEdit) {
      toast({ title: frenchCopy("Read-only role"), description: frenchCopy("Your role in this studio doesn't allow creating quotes."), variant: "destructive" });
      return;
    }
    setCreating(true);
    const { data, error } = await supabase
      .from("trade_quotes")
      .insert({ user_id: user.id, studio_id: currentStudio?.id ?? null, status: "draft" } as any)
      .select()
      .single();

    if (error) {
      toast({ title: frenchCopy("Error"), description: error.message, variant: "destructive" });
    } else if (data) {
      setSelectedQuoteId(data.id);
    }
    setCreating(false);
  };

  // Show detail view
  if (selectedQuoteId && !isDrawerQuote(selectedQuoteId)) {
    const quote = quotes.find((q) => q.id === selectedQuoteId);
    return (
      <QuoteDetail
        quoteId={selectedQuoteId}
        quoteStatus={quote?.status || "draft"}
        quoteCreatedAt={quote?.created_at || new Date().toISOString()}
        quoteNotes={quote?.notes || null}
        onBack={() => {
          setSelectedQuoteId(null);
          if (quoteId) {
            navigate("/trade/quotes", { replace: true });
          } else if (searchParams.get("quote")) {
            searchParams.delete("quote");
            setSearchParams(searchParams, { replace: true });
          }
          fetchQuotes();
        }}
        onStatusChange={() => {
          // Issuance stays on the document so its shared status and archive are visible.
          if (selectedQuoteId) {
            void fetchQuotes();
            return;
          }
          setSelectedQuoteId(null);
          if (quoteId) {
            navigate("/trade/quotes", { replace: true });
          } else if (searchParams.get("quote")) {
            searchParams.delete("quote");
            setSearchParams(searchParams, { replace: true });
          }
          fetchQuotes();
        }}
      />
    );
  }

  return (
    <>
      <Helmet><title>Quotes & Proformas — Trade Portal — Maison Affluency</title></Helmet>
    <div className="max-w-4xl">
      <header className="bg-background">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-6">
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-light text-foreground leading-tight">
              <FrenchText text={"Quotes & Proformas"} /></h1>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              <FrenchText text={"OFFICIAL LEDGER // VALIDATED RUNNING ACCOUNTS"} /></p>
          </div>
          <button
            data-tour-target="brief"
            data-felix-target="quotes-create"
            onClick={handleCreateQuote}
            disabled={creating}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground font-sans text-[11px] uppercase tracking-[0.15em] rounded-none hover:bg-primary/90 transition-colors disabled:opacity-50 shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <FrenchText text={"[ + NEW PROFORMA SPECIFICATION ]"} /></button>
        </div>

        <div data-felix-target="quotes-ledger-panel" className="grid grid-cols-1 md:grid-cols-3 gap-8 py-8 border-t border-b border-border">
          {(() => {
            const fmt = (cents: number) =>
              new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: metrics.currency || "EUR",
                maximumFractionDigits: 0,
              }).format(Math.round(cents / 100));
            return [
              { value: fmt(metrics.committed), label: "PORTFOLIO VALUE COMMITTED" },
              { value: fmt(metrics.escrowed), label: "ESCROWED DEPOSITS IN PRODUCTION" },
              { value: fmt(metrics.outstanding), label: "OUTSTANDING PROCUREMENT BALANCES" },
            ];
          })().map((metric) => (
            <div key={metric.label} className="space-y-1">
              <p className="font-display text-2xl md:text-3xl font-light text-foreground tracking-tight">
                {metric.value}
              </p>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                {metric.label}
              </p>
            </div>
          ))}
        </div>
      </header>

      <TradeBreadcrumb current="Quotes & Proformas" currentProjectTab="quotes" />
      <ActiveFilterChips className="mb-4" confirmClearAll />

      <section
        aria-label={frenchCopy("Filter quotes by status and date")}
        className="mb-6 rounded-lg border border-border bg-background p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            <FrenchText text={"Status"} /></span>
          {[
            { key: "all", label: "All", count: quotes.length },
            ...statusOptions.map((s) => ({
              key: s,
              label: statusConfig[s].label,
              count: statusCounts[s] || 0,
            })),
          ].map((opt) => {
            const active = quoteFilters.status === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => setQuoteFilters((f) => ({ ...f, status: opt.key }))}
                className={filterPillClass(active)}
              >
                {opt.label}
                <span
                  className={`font-mono text-[9px] tabular-nums ${
                    active ? "text-background/70" : "text-muted-foreground"
                  }`}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            <FrenchText text={"Date"} /></span>
          {quoteRangePresets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              aria-pressed={isRangePresetActive(quoteFilters, preset)}
              onClick={() =>
                setQuoteFilters((f) => ({ ...f, from: preset.from, to: preset.to }))
              }
              className={filterPillClass(isRangePresetActive(quoteFilters, preset))}
            >
              {<FrenchText text={preset.label} />}
            </button>
          ))}
          <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
          <label className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            <FrenchText text={"From"} /><input
              type="date"
              value={quoteFilters.from}
              max={quoteFilters.to || undefined}
              onChange={(e) => setQuoteFilters((f) => ({ ...f, from: e.target.value }))}
              className={filterDateInputClass}
            />
          </label>
          <label className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            <FrenchText text={"To"} /><input
              type="date"
              value={quoteFilters.to}
              min={quoteFilters.from || undefined}
              onChange={(e) => setQuoteFilters((f) => ({ ...f, to: e.target.value }))}
              className={filterDateInputClass}
            />
          </label>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-3">
          <p aria-live="polite" className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            <FrenchText text={"Showing "} />{visibleQuotes.length} <FrenchText text={" of "} />{quotes.length}{" "}
            {quotes.length === 1 ? frenchCopy("quote") : frenchCopy("quotes")}
          </p>
          {filtersActive && (
            <button
              type="button"
              onClick={() => setQuoteFilters(emptyQuoteFilters)}
              className="font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
            >
              <FrenchText text={"Clear filters"} /></button>
          )}
        </div>
      </section>

      {(() => {
        return loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <QuoteCardSkeleton key={i} />)}
        </div>
      ) : visibleQuotes.length === 0 ? (
        <div className="border border-dashed border-border rounded-lg p-16 text-center">
          <ShoppingCart className="h-8 w-8 text-muted-foreground/40 mx-auto mb-3" />
          <p className="font-body text-sm text-muted-foreground mb-4">
            {designerFilter
              ? frenchTemplate("No quotes contain __MA_VALUE_0__.", [designerLabel])
              : filtersActive
                ? frenchCopy("No quotes match these filters. Widen the date range or pick another status.")
                : frenchCopy("No quotes yet. Create your first quote to start building a product selection.")}
          </p>
          {filtersActive ? (
            <button
              onClick={() => setQuoteFilters(emptyQuoteFilters)}
              className="inline-flex items-center gap-2 px-5 py-2.5 border border-foreground text-foreground font-body text-xs uppercase tracking-[0.1em] rounded-md hover:bg-foreground hover:text-background transition-colors"
            >
              <FrenchText text={"Clear filters"} /></button>
          ) : (
            <button
              onClick={handleCreateQuote}
              disabled={creating}
              className="inline-flex items-center gap-2 px-5 py-2.5 border border-foreground text-foreground font-body text-xs uppercase tracking-[0.1em] rounded-md hover:bg-foreground hover:text-background transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <FrenchText text={"Create First Quote"} /></button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleQuotes.map((quote) => {
            const config = statusConfig[quote.status] || statusConfig.draft;
            const StatusIcon = config.icon;

            return (
              <div
                key={quote.id}
                data-felix-quote-review={!isDrawerQuote(quote.id) && quote.item_count > 0 ? "available" : undefined}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (isDrawerQuote(quote.id)) {
                    setSelectedQuoteId(quote.id);
                    setDrawerOpen(true);
                  } else {
                    setSelectedQuoteId(quote.id);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (isDrawerQuote(quote.id)) {
                      setSelectedQuoteId(quote.id);
                      setDrawerOpen(true);
                    } else {
                      setSelectedQuoteId(quote.id);
                    }
                  }
                }}
                className="w-full text-left border border-border rounded-lg p-4 hover:border-foreground/20 transition-colors group cursor-pointer"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="font-display text-sm text-foreground">
                        <FrenchText text={"QU-"} />{quote.id.slice(0, 6).toUpperCase()}
                      </h3>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-body uppercase tracking-wider ${config.className}`}>
                        <StatusIcon className="h-3 w-3" />
                        {config.label}
                      </span>
                      {quote.item_count > 0 && (
                        <span className="font-body text-[10px] text-muted-foreground">
                          {quote.item_count} {quote.item_count === 1 ? frenchCopy("item") : frenchCopy("items")}
                        </span>
                      )}
                      {quote.project_name && (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => { e.stopPropagation(); navigate(`/trade/projects/${quote.project_id}`); }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              e.stopPropagation();
                              navigate(`/trade/projects/${quote.project_id}`);
                            }
                          }}
                          className="inline-flex items-center gap-1 font-body text-[10px] text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                        >
                          <FolderOpen className="h-3 w-3" />
                          {quote.project_name}
                        </span>
                      )}
                    </div>
                    <p className="font-body text-[10px] text-muted-foreground">
                      <FrenchText text={"Created "} />{formatQuoteDate(quote.created_at)}
                      {quote.last_activity && frenchTemplate(" · Updated __MA_VALUE_0__", [formatQuoteDate(quote.last_activity)])}
                      {quote.submitted_at && frenchTemplate(" · Submitted __MA_VALUE_0__", [formatQuoteDate(quote.submitted_at)])}
                    </p>
                    {quote.notes && (
                      <p className="font-body text-xs text-muted-foreground mt-1 italic truncate">"{quote.notes}"</p>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isDrawerQuote(quote.id)) {
                          setSelectedQuoteId(quote.id);
                          setDrawerOpen(true);
                        } else {
                          setSelectedQuoteId(quote.id);
                        }
                      }}
                      className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground transition-colors underline-offset-4 hover:underline"
                    >
                      <FrenchText text={"[ VIEW RECORD ]"} /></span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      );
      })()}

      {isDrawerQuote(selectedQuoteId) && selectedQuoteId && (
        <InvoiceStatusDrawer
          quoteId={selectedQuoteId}
          open={drawerOpen}
          onClose={() => {
            setDrawerOpen(false);
            setTimeout(() => {
              setSelectedQuoteId(null);
              if (quoteId) {
                navigate("/trade/quotes", { replace: true });
              } else if (searchParams.get("quote")) {
                searchParams.delete("quote");
                setSearchParams(searchParams, { replace: true });
              }
              fetchQuotes();
            }, 480);
          }}
          projectName={quotes.find((q) => q.id === selectedQuoteId)?.project_name || undefined}
        />
      )}
    </div>
    </>
  );
};

export default TradeQuotes;
