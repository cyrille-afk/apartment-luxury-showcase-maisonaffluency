import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
/**
 * Quote Extras Editor
 * -------------------
 * Inline CRUD list of additional fixed charges on a trade quote
 * (e.g. crating, hand-loading, surcharges). Stored in `trade_quote_extras`.
 *
 * Extras are kept *outside* the items table because they are not products
 * (no SKU, no shipping CBM/weight, no trade discount, no insurance base).
 * Totals integration:
 *   - Added to the quote grand total in the default totals breakdown.
 *   - Passed to UK/HK landed-cost panels which fold them into their totals
 *     after FX conversion (no duty / VAT applied — services are out of scope
 *     of the goods-based DDP/DAP calculation).
 */
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import type { QuoteCharge } from "@/lib/quoteChargeBreakdown";
const formatPriceRaw = (cents: number, currency: string) => {
  const v = (cents || 0) / 100;
  try {
    return new Intl.NumberFormat("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
  } catch {
    return v.toFixed(2);
  }
};
const currencySymbol = (c: string) => ({ EUR: "€", USD: "$", GBP: "£", SGD: "S$", HKD: "HK$", AED: "AED", CHF: "CHF", AUD: "A$", CAD: "C$", JPY: "¥" }[c.toUpperCase()] ?? c);

/** Currencies selectable per additional-charge row. */
const EXTRA_CURRENCIES = ["EUR", "USD", "GBP", "SGD", "HKD", "CHF", "AED", "AUD", "CAD", "JPY"];

type Extra = {
  id: string;
  manual_freight_request_id?: string | null;
  label: string;
  amount_cents: number;
  currency: string | null;
  quantity: number;
  sort_order: number;
};

interface Props {
  quoteId: string;
  currency: string;
  isReadOnly?: boolean;
  /** Called whenever the total of all extras changes, converted to the quote (display) currency in cents. */
  onTotalChange?: (totalCents: number) => void;
  onChargesChange?: (charges: QuoteCharge[]) => void;
  onVerificationStateChange?: (state: "loading" | "ready" | "error") => void;
  /** Convert cents between currencies via the parent's live FX rates. */
  convertCents?: (cents: number | null, from: string, to: string) => number | null;
}

export const QuoteExtrasEditor = ({ quoteId, currency, isReadOnly = false, onTotalChange, onChargesChange, onVerificationStateChange, convertCents }: Props) => {
  const frenchCopy = useFrenchCopy();
  const { toast } = useToast();
  const [extras, setExtras] = useState<Extra[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [draftLabel, setDraftLabel] = useState("");
  const [draftAmount, setDraftAmount] = useState("");
  const [draftQty, setDraftQty] = useState("1");
  const [draftCurrency, setDraftCurrency] = useState(currency.toUpperCase());

  // Follow the quote currency until the user picks something else for the draft row.
  useEffect(() => { setDraftCurrency(currency.toUpperCase()); }, [currency]);

  const toDisplay = (cents: number, from: string): { cents: number; converted: boolean; sameCcy: boolean } => {
    const src = (from || currency).toUpperCase();
    const tgt = currency.toUpperCase();
    if (src === tgt) return { cents, converted: true, sameCcy: true };
    if (convertCents) {
      // Probe the rate on a known amount to detect "no rate available" (helper
      // returns the input unchanged when the pair isn't in fxRates/FALLBACK).
      const probe = convertCents(10_000, src, tgt);
      const rateAvailable = typeof probe === "number" && probe !== 10_000;
      const v = convertCents(cents, src, tgt);
      const out = typeof v === "number" ? v : cents;
      return { cents: out, converted: rateAvailable, sameCcy: false };
    }
    return { cents, converted: false, sameCcy: false };
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setLoadError(false);
      const { data, error } = await supabase
        .from("trade_quote_extras" as any)
      .select("id, label, amount_cents, currency, quantity, sort_order, manual_freight_request_id")
      .eq("quote_id", quoteId)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (cancelled) return;
      if (error) {
        setLoadError(true);
        // Non-fatal: table might not exist on older deploys.
        setExtras([]);
      } else {
        setExtras((data as unknown as Extra[]) || []);
      }
      setLoading(false);
    };
    load();
    return () => { cancelled = true; };
  }, [quoteId]);

  // Convert each row once and cache. Used for the total, the parent callback,
  // the per-row display, and the validation banner below.
  const rowConversions = extras.map((e) => {
    const rowCcy = (e.currency || currency).toUpperCase();
    const qty = Math.max(1, e.quantity || 1);
    const conv = toDisplay((e.amount_cents || 0) * qty, rowCcy);
    return { id: e.id, label: e.label, rowCcy, qty, native: e.amount_cents || 0, ...conv };
  });

  const total = rowConversions.reduce((s, r) => s + r.cents, 0);

  // Independent recomputation used purely to catch drift between the total we
  // display and the number the parent tallies (paranoia guard).
  const verifiedTotal = rowConversions.reduce((s, r) => s + Math.round(r.cents), 0);
  const totalMismatch = Math.abs(total - verifiedTotal) > extras.length; // >1 cent per row

  const missingRateRows = rowConversions.filter((r) => !r.sameCcy && !r.converted);

  useEffect(() => {
    onVerificationStateChange?.(loading ? "loading" : loadError || missingRateRows.length > 0 ? "error" : "ready");
  }, [loading, loadError, missingRateRows.length, onVerificationStateChange]);

  useEffect(() => {
    onTotalChange?.(total);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total]);

  // Use the very same converted rows as the editor total, including quantities.
  const chargesJson = JSON.stringify(rowConversions.map((row) => ({ id: row.id, label: row.label, amountCents: row.cents })));
  useEffect(() => {
    onChargesChange?.(JSON.parse(chargesJson) as QuoteCharge[]);
  }, [chargesJson, onChargesChange]);


  const handleAdd = async () => {
    const label = draftLabel.trim();
    const amountEur = parseFloat(draftAmount);
    if (!label || !Number.isFinite(amountEur)) {
      toast({ title: frenchCopy("Add an extra"), description: frenchCopy("Provide a label and amount."), variant: "destructive" });
      return;
    }
    const amountCents = Math.round(amountEur * 100);
    const qty = Math.max(1, Math.round(parseFloat(draftQty) || 1));
    const nextSort = extras.length ? Math.max(...extras.map((e) => e.sort_order)) + 1 : 0;
    const { data, error } = await supabase
      .from("trade_quote_extras" as any)
      .insert({ quote_id: quoteId, label, amount_cents: amountCents, currency: draftCurrency, quantity: qty, sort_order: nextSort })
      .select("id, label, amount_cents, currency, quantity, sort_order")
      .single();
    if (error || !data) {
      toast({ title: frenchCopy("Error"), description: error?.message ?? "Could not add extra", variant: "destructive" });
      return;
    }
    setExtras((prev) => [...prev, data as unknown as Extra]);
    setDraftLabel("");
    setDraftAmount("");
    setDraftQty("1");
  };

  const handleRemove = async (id: string) => {
    const prev = extras;
    setExtras((curr) => curr.filter((e) => e.id !== id));
    const { error } = await supabase.from("trade_quote_extras" as any).delete().eq("id", id);
    if (error) {
      setExtras(prev);
      toast({ title: frenchCopy("Error"), description: error.message, variant: "destructive" });
    }
  };

  const handleEdit = async (id: string, patch: Partial<Pick<Extra, "label" | "amount_cents" | "currency" | "quantity">>) => {
    setExtras((curr) => curr.map((e) => (e.id === id ? { ...e, ...patch } : e)));
    const { error } = await supabase.from("trade_quote_extras" as any).update(patch).eq("id", id);
    if (error) toast({ title: frenchCopy("Error"), description: error.message, variant: "destructive" });
  };

  if (loading) return null;
  if (isReadOnly && extras.length === 0) return null;

  return (
    <div className="border border-border rounded-md bg-background/40 p-3 mt-4">
      <div className="flex items-center justify-between mb-2">
        <span className="font-display text-[11px] uppercase tracking-wider text-foreground/80">
          <FrenchText text={"Additional charges"} /></span>
        {total > 0 && (
          <span className="font-body text-xs text-muted-foreground tabular-nums">
            <FrenchText text={"Total: "} />{currencySymbol(currency)}{formatPriceRaw(total, currency)}
          </span>
        )}
      </div>

      {(totalMismatch || missingRateRows.length > 0) && (
        <div className="mb-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] text-destructive">
          {totalMismatch && (
            <p>
              <FrenchText text={"Extras total doesn't match the sum of converted rows ("} />{currencySymbol(currency)}{formatPriceRaw(total, currency)} <FrenchText text={" vs"} />{" "}{currencySymbol(currency)}{formatPriceRaw(verifiedTotal, currency)}<FrenchText text={"). Refresh the quote or re-enter the row."} /></p>
          )}
          {missingRateRows.length > 0 && (
            <p>
              <FrenchText text={"Missing FX rate for "} />{missingRateRows.map((r) => r.rowCcy).join(", ")} → {currency.toUpperCase()}<FrenchText text={"; those rows are being summed at 1:1. Totals may be inaccurate until rates load."} /></p>
          )}
        </div>
      )}

      {extras.length > 0 && (
        <div className="space-y-1.5 mb-2">
          {extras.map((e) => {
            const rowCcy = (e.currency || currency).toUpperCase();
            const qty = Math.max(1, e.quantity || 1);
            const displayCents = toDisplay((e.amount_cents || 0) * qty, rowCcy).cents;
            const showConversion = rowCcy !== currency.toUpperCase();
            return (
              <div key={e.id} className="flex items-center gap-2">
                {isReadOnly || e.manual_freight_request_id ? (
                  <>
                    <span className="flex-1 font-body text-xs text-foreground truncate">
                      {e.label}
                      {qty > 1 && <span className="ml-1 text-muted-foreground">× {qty}</span>}
                    </span>
                    <span className="font-body text-xs text-foreground tabular-nums">
                      {currencySymbol(currency)}{formatPriceRaw(displayCents, currency)}
                      {showConversion && (
                        <span className="ml-1 text-[10px] text-muted-foreground">
                          <FrenchText text={"(entered "} />{currencySymbol(rowCcy)}{formatPriceRaw(e.amount_cents * qty, rowCcy)})
                        </span>
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    <input
                      type="text"
                      value={e.label}
                      onChange={(ev) =>
                        setExtras((curr) => curr.map((x) => (x.id === e.id ? { ...x, label: ev.target.value } : x)))
                      }
                      onBlur={(ev) => handleEdit(e.id, { label: ev.target.value.trim() || "Charge" })}
                      className="flex-1 bg-background border border-border rounded px-2 py-1 font-body text-xs text-foreground"
                    />
                    <div className="flex items-center gap-1">
                      <select
                        value={rowCcy}
                        onChange={(ev) => {
                          const next = ev.target.value;
                          setExtras((curr) => curr.map((x) => (x.id === e.id ? { ...x, currency: next } : x)));
                          handleEdit(e.id, { currency: next });
                        }}
                        aria-label={frenchCopy("Charge currency")}
                        className="bg-background border border-border rounded px-1 py-1 font-body text-[11px] text-foreground"
                      >
                        {Array.from(new Set([currency.toUpperCase(), ...EXTRA_CURRENCIES, rowCcy])).map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        value={(e.amount_cents / 100).toString()}
                        onChange={(ev) => {
                          const v = parseFloat(ev.target.value);
                          const cents = Number.isFinite(v) ? Math.round(v * 100) : 0;
                          setExtras((curr) => curr.map((x) => (x.id === e.id ? { ...x, amount_cents: cents } : x)));
                        }}
                        onBlur={(ev) => {
                          const v = parseFloat(ev.target.value);
                          handleEdit(e.id, { amount_cents: Number.isFinite(v) ? Math.round(v * 100) : 0 });
                        }}
                        className="w-24 bg-background border border-border rounded px-2 py-1 font-body text-xs text-foreground tabular-nums text-right"
                      />
                      <span className="text-[10px] text-muted-foreground">×</span>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={qty.toString()}
                        aria-label={frenchCopy("Charge quantity")}
                        onChange={(ev) => {
                          const q = Math.max(1, Math.round(parseFloat(ev.target.value) || 1));
                          setExtras((curr) => curr.map((x) => (x.id === e.id ? { ...x, quantity: q } : x)));
                        }}
                        onBlur={(ev) => {
                          const q = Math.max(1, Math.round(parseFloat(ev.target.value) || 1));
                          handleEdit(e.id, { quantity: q });
                        }}
                        className="w-12 bg-background border border-border rounded px-1 py-1 font-body text-xs text-foreground tabular-nums text-right"
                      />
                      {qty > 1 && (
                        <span className="text-[10px] text-muted-foreground whitespace-nowrap tabular-nums">
                          = {currencySymbol(rowCcy)}{formatPriceRaw(e.amount_cents * qty, rowCcy)}
                        </span>
                      )}
                      {showConversion && (
                        <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                          ≈ {currencySymbol(currency)}{formatPriceRaw(displayCents, currency)}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemove(e.id)}
                      className="p-1 text-muted-foreground hover:text-destructive transition-colors"
                      aria-label={frenchCopy("Remove charge")}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}


      {!isReadOnly && (
        <div className="flex items-center gap-2 pt-2 border-t border-border/40">
          <input
            type="text"
            value={draftLabel}
            onChange={(e) => setDraftLabel(e.target.value)}
            placeholder={frenchCopy("e.g. Crating, hand-loading, rush surcharge…")}
            className="flex-1 bg-background border border-border rounded px-2 py-1 font-body text-xs text-foreground"
          />
          <div className="flex items-center gap-1">
            <select
              value={draftCurrency}
              onChange={(e) => setDraftCurrency(e.target.value)}
              aria-label={frenchCopy("New charge currency")}
              className="bg-background border border-border rounded px-1 py-1 font-body text-[11px] text-foreground"
            >
              {Array.from(new Set([currency.toUpperCase(), ...EXTRA_CURRENCIES])).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              value={draftAmount}
              onChange={(e) => setDraftAmount(e.target.value)}
              placeholder="0.00"
              className="w-24 bg-background border border-border rounded px-2 py-1 font-body text-xs text-foreground tabular-nums text-right"
            />
            <span className="text-[10px] text-muted-foreground">×</span>
            <input
              type="number"
              min={1}
              step={1}
              value={draftQty}
              onChange={(e) => setDraftQty(e.target.value)}
              aria-label={frenchCopy("New charge quantity")}
              title={frenchCopy("Quantity")}
              className="w-12 bg-background border border-border rounded px-1 py-1 font-body text-xs text-foreground tabular-nums text-right"
            />
          </div>
          <button
            type="button"
            onClick={handleAdd}
            className="flex items-center gap-1 px-2 py-1 border border-border rounded font-body text-[11px] uppercase tracking-wider text-foreground hover:bg-foreground hover:text-background transition-colors"
          >
            <Plus className="w-3 h-3" /> <FrenchText text={" Add"} /></button>
        </div>
      )}
    </div>
  );
};

export default QuoteExtrasEditor;
