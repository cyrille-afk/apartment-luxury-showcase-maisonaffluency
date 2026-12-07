import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useParams } from "@/lib/router-compat";
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, Download, Loader2, Pencil, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { hydrateQuotePricesFromPicks } from "@/lib/hydrateQuotePricesFromPicks";

interface QuoteRow {
  id: string;
  status: string;
  currency: string | null;
  notes: string | null;
  created_at: string;
  project_id: string | null;
}

interface ItemRow {
  id: string;
  quantity: number;
  unit_price_cents: number | null;
  room: string | null;
  variant_label: string | null;
  product_id: string | null;
  trade_products: {
    product_name: string | null;
    brand_name: string | null;
    trade_price_cents: number | null;
    rrp_price_cents: number | null;
    currency: string | null;
    image_url: string | null;
    source_pick_id?: string | null;
  } | null;
}

const fmt = (cents: number | null | undefined, currency: string, locale = navigator.language) => {
  if (cents == null || isNaN(cents)) return "—";
  const amount = cents / 100;
  // Show 2 decimals only when the value has a sub-unit component; integers stay clean.
  const hasFraction = Math.round(amount * 100) % 100 !== 0;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(amount);
};

interface PriceCellProps {
  value: number | null;
  currency: string;
  saving: boolean;
  onSave: (newCents: number | null) => Promise<void>;
  placeholder?: string;
}

const PriceCell = ({ value, currency, saving, onSave, placeholder }: PriceCellProps) => {
  const frenchCopy = useFrenchCopy();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const start = () => {
    setDraft(value != null ? (value / 100).toString() : "");
    setEditing(true);
  };

  const commit = async () => {
    const trimmed = draft.trim();
    if (trimmed === "") {
      await onSave(null);
    } else {
      const num = parseFloat(trimmed.replace(/[^0-9.]/g, ""));
      if (isNaN(num) || num < 0) {
        setEditing(false);
        return;
      }
      await onSave(Math.round(num * 100));
    }
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="flex items-center justify-end gap-1">
        <span className="font-body text-[10px] text-muted-foreground">{currency}</span>
        <input
          autoFocus
          type="text"
          inputMode="decimal"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") setEditing(false);
          }}
          className="w-24 px-1.5 py-0.5 border border-border rounded text-xs font-body bg-background text-foreground outline-hidden focus:ring-1 focus:ring-accent text-right"
          placeholder={placeholder ?? "0"}
        />
        <button onClick={commit} disabled={saving} className="p-0.5 text-emerald-600 hover:text-emerald-700">
          {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
        </button>
        <button onClick={() => setEditing(false)} className="p-0.5 text-muted-foreground hover:text-foreground">
          <X className="h-3 w-3" />
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={start}
      className="group/price inline-flex items-center justify-end gap-1.5 cursor-pointer hover:text-accent transition-colors"
      title={frenchCopy("Edit price")}
    >
      <span>{value == null ? (placeholder ?? "—") : fmt(value, currency)}</span>
      <Pencil className="h-2.5 w-2.5 text-muted-foreground/40 opacity-0 group-hover/price:opacity-100 transition-opacity" />
    </button>
  );
};

const TradeQuoteReview = () => {
  const frenchCopy = useFrenchCopy();
  const { quoteId } = useParams<{ quoteId: string }>();
  const { toast } = useToast();
  const [quote, setQuote] = useState<QuoteRow | null>(null);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingIds, setSavingIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!quoteId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [q, i] = await Promise.all([
        supabase.from("trade_quotes").select("id, status, currency, notes, created_at, project_id").eq("id", quoteId).maybeSingle(),
        supabase
          .from("trade_quote_items")
          .select("id, quantity, unit_price_cents, room, variant_label, product_id, trade_products(product_name, brand_name, trade_price_cents, rrp_price_cents, currency, image_url, source_pick_id)")
          .eq("quote_id", quoteId)
          .order("room", { ascending: true }),
      ]);
      if (cancelled) return;
      setQuote((q.data as QuoteRow) || null);
      const rawItems = (i.data as unknown as ItemRow[]) || [];
      const hydrated = await hydrateQuotePricesFromPicks(rawItems, "trade_products");
      setItems(hydrated);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [quoteId]);

  const currency = quote?.currency || "EUR";

  const setSaving = (id: string, v: boolean) =>
    setSavingIds((prev) => ({ ...prev, [id]: v }));

  const saveUnitPrice = async (item: ItemRow, newCents: number | null) => {
    const prev = items.find((it) => it.id === item.id)?.unit_price_cents ?? null;
    // optimistic
    setItems((prevItems) =>
      prevItems.map((it) => (it.id === item.id ? { ...it, unit_price_cents: newCents } : it)),
    );
    setSaving(item.id, true);
    const { error } = await supabase
      .from("trade_quote_items")
      .update({ unit_price_cents: newCents })
      .eq("id", item.id);
    setSaving(item.id, false);
    if (error) {
      // rollback
      setItems((prevItems) =>
        prevItems.map((it) => (it.id === item.id ? { ...it, unit_price_cents: prev } : it)),
      );
      toast({ title: frenchCopy("Failed to update unit price"), description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: frenchCopy("Unit price updated") });
  };

  const saveCatalogPrice = async (item: ItemRow, newCents: number | null) => {
    if (!item.product_id) {
      toast({ title: frenchCopy("No catalog product linked"), variant: "destructive" });
      return;
    }
    const prevMap = new Map(
      items.filter((it) => it.product_id === item.product_id).map((it) => [it.id, it.trade_products?.trade_price_cents ?? null]),
    );
    // optimistic
    setItems((prevItems) =>
      prevItems.map((it) =>
        it.product_id === item.product_id && it.trade_products
          ? { ...it, trade_products: { ...it.trade_products, trade_price_cents: newCents } }
          : it,
      ),
    );
    setSaving(`catalog-${item.id}`, true);
    const { error } = await supabase
      .from("trade_products")
      .update({ trade_price_cents: newCents })
      .eq("id", item.product_id);
    setSaving(`catalog-${item.id}`, false);
    if (error) {
      // rollback
      setItems((prevItems) =>
        prevItems.map((it) => {
          if (it.product_id !== item.product_id || !it.trade_products) return it;
          const prevCents = prevMap.get(it.id) ?? it.trade_products.trade_price_cents;
          return { ...it, trade_products: { ...it.trade_products, trade_price_cents: prevCents } };
        }),
      );
      toast({ title: frenchCopy("Failed to update catalog price"), description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: frenchCopy("Catalog price updated") });
  };

  const { grouped, needsReview, totalCents } = useMemo(() => {
    const groups: Record<string, ItemRow[]> = {};
    const review: ItemRow[] = [];
    let total = 0;
    for (const it of items) {
      const key = it.room?.trim() || "Other items";
      (groups[key] ||= []).push(it);
      const effective =
        it.unit_price_cents ??
        it.trade_products?.trade_price_cents ??
        it.trade_products?.rrp_price_cents ??
        null;
      if (effective == null) review.push(it);
      else total += effective * it.quantity;
    }
    return { grouped: groups, needsReview: review, totalCents: total };
  }, [items]);

  if (loading) {
    return (
      <div className="max-w-5xl space-y-4 p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!quote) {
    return (
      <div className="max-w-5xl p-6">
        <p className="font-body text-sm text-muted-foreground"><FrenchText text={"Quote not found."} /></p>
        <Link to="/trade/quotes" className="text-accent underline text-sm"><FrenchText text={"Back to quotes"} /></Link>
      </div>
    );
  }

  const reviewIds = new Set(needsReview.map((r) => r.id));
  const quoteCode = `QU-${quote.id.slice(0, 6).toUpperCase()}`;

  const buildBreakdown = () => {
    const rooms = Object.entries(grouped).map(([room, rows]) => {
      let pricedCount = 0;
      let freeCount = 0;
      let unpricedCount = 0;
      let roomTotalCents = 0;
      for (const it of rows) {
        const eff = it.unit_price_cents ?? it.trade_products?.trade_price_cents ?? it.trade_products?.rrp_price_cents ?? null;
        if (eff == null) unpricedCount += it.quantity;
        else if (eff === 0) freeCount += it.quantity;
        else { pricedCount += it.quantity; roomTotalCents += eff * it.quantity; }
      }
      return { room, pricedCount, freeCount, unpricedCount, roomTotalCents };
    });
    return rooms;
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const escapeCsv = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const exportCsv = () => {
    const rooms = buildBreakdown();
    const lines: string[] = [];
    lines.push(["Room", "Priced items", "Free items", "Unpriced items", `Subtotal (${currency})`].map(escapeCsv).join(","));
    let totalPriced = 0, totalFree = 0, totalUnpriced = 0, grand = 0;
    for (const r of rooms) {
      totalPriced += r.pricedCount;
      totalFree += r.freeCount;
      totalUnpriced += r.unpricedCount;
      grand += r.roomTotalCents;
      const subtotal = r.pricedCount === 0 && r.freeCount === 0
        ? "Unpriced"
        : r.roomTotalCents === 0 ? "Free" : (r.roomTotalCents / 100).toFixed(2);
      lines.push([r.room, r.pricedCount, r.freeCount, r.unpricedCount, subtotal].map(escapeCsv).join(","));
    }
    lines.push(["Total", totalPriced, totalFree, totalUnpriced, (grand / 100).toFixed(2)].map(escapeCsv).join(","));
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    downloadBlob(blob, `${quoteCode}-breakdown.csv`);
  };

  const exportPdf = async () => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const rooms = buildBreakdown();
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const marginX = 48;
    let y = 56;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(`Quote ${quoteCode} — Per-room breakdown`, marginX, y);
    y += 18;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(110);
    doc.text(
      `${items.length} items · ${rooms.length} rooms · ${currency} · ${new Date().toLocaleDateString()}`,
      marginX,
      y,
    );
    y += 24;
    doc.setTextColor(20);

    const cols = [
      { label: "Room", x: marginX, w: 200, align: "left" as const },
      { label: "Priced", x: marginX + 200, w: 60, align: "right" as const },
      { label: "Free", x: marginX + 260, w: 50, align: "right" as const },
      { label: "Unpriced", x: marginX + 310, w: 70, align: "right" as const },
      { label: `Subtotal (${currency})`, x: marginX + 380, w: pageW - marginX - (marginX + 380), align: "right" as const },
    ];

    const drawHeader = () => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      cols.forEach((c) => {
        const tx = c.align === "right" ? c.x + c.w : c.x;
        doc.text(c.label, tx, y, { align: c.align });
      });
      y += 6;
      doc.setDrawColor(180);
      doc.line(marginX, y, pageW - marginX, y);
      y += 12;
      doc.setFont("helvetica", "normal");
    };
    drawHeader();

    const fmtSubtotal = (r: { pricedCount: number; freeCount: number; roomTotalCents: number }) => {
      if (r.pricedCount === 0 && r.freeCount === 0) return "Unpriced";
      if (r.roomTotalCents === 0) return "Free";
      return fmt(r.roomTotalCents, currency);
    };

    let totalPriced = 0, totalFree = 0, totalUnpriced = 0, grand = 0;
    for (const r of rooms) {
      if (y > pageH - 80) {
        doc.addPage();
        y = 56;
        drawHeader();
      }
      totalPriced += r.pricedCount;
      totalFree += r.freeCount;
      totalUnpriced += r.unpricedCount;
      grand += r.roomTotalCents;
      const values = [r.room, String(r.pricedCount), String(r.freeCount), String(r.unpricedCount), fmtSubtotal(r)];
      cols.forEach((c, i) => {
        const tx = c.align === "right" ? c.x + c.w : c.x;
        const txt = doc.splitTextToSize(values[i], c.w);
        doc.text(txt, tx, y, { align: c.align });
      });
      y += 18;
    }

    if (y > pageH - 120) { doc.addPage(); y = 56; }
    y += 4;
    doc.setDrawColor(40);
    doc.line(marginX, y, pageW - marginX, y);
    y += 16;
    doc.setFont("helvetica", "bold");
    const totals = ["Total", String(totalPriced), String(totalFree), String(totalUnpriced), fmt(grand, currency)];
    cols.forEach((c, i) => {
      const tx = c.align === "right" ? c.x + c.w : c.x;
      doc.text(totals[i], tx, y, { align: c.align });
    });

    // Luxury branded footer on last page
    const footerY = pageH - 56;
    doc.setDrawColor(180);
    doc.line(marginX, footerY - 12, pageW - marginX, footerY - 12);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(30);
    const brandText = "Maison Affluency";
    doc.text(brandText, pageW / 2, footerY + 2, { align: "center" });

    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.setTextColor(100);
    const philosophy = "Bespoke curation of the world's finest collectible design — where rarity meets refined taste.";
    const philosophyLines = doc.splitTextToSize(philosophy, pageW - marginX * 2);
    doc.text(philosophyLines, pageW / 2, footerY + 18, { align: "center" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(130);
    const contactLine = "trade@maisonaffluency.com  ·  +44 (0)20 7946 0958  ·  www.mais onaffluency.com";
    doc.text(contactLine, pageW / 2, footerY + 36, { align: "center" });

    const blob = doc.output("blob");
    downloadBlob(blob, `${quoteCode}-breakdown.pdf`);
  };



  return (
    <>
      <Helmet>
        <title>Review {quoteCode} — Trade Portal — Maison Affluency</title>
      </Helmet>
      <div className="max-w-5xl p-6 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <Link to="/trade/quotes" className="inline-flex items-center gap-1 text-xs font-body text-muted-foreground hover:text-foreground mb-2">
              <ArrowLeft className="h-3 w-3" /> <FrenchText text={" Quotes"} /></Link>
            <h1 className="font-display text-2xl text-foreground"><FrenchText text={"Review draft quote "} />{quoteCode}</h1>
            <p className="font-body text-xs text-muted-foreground mt-1">
              {items.length} <FrenchText text={" items · "} />{Object.keys(grouped).length} <FrenchText text={" rooms · "} />{currency}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" /> <FrenchText text={" Export CSV"} /></Button>
            <Button variant="outline" size="sm" onClick={exportPdf}>
              <Download className="h-3.5 w-3.5" /> <FrenchText text={" Export PDF"} /></Button>

            <Button asChild variant="outline" size="sm">
              <Link to={`/trade/quotes/${quote.id}`}>
                <Pencil className="h-3.5 w-3.5" /> <FrenchText text={" Open in editor"} /></Link>
            </Button>
          </div>

        </div>

        {needsReview.length > 0 ? (
          <Card className="border-amber-500/40 bg-amber-50/40 dark:bg-amber-950/20">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                {needsReview.length} <FrenchText text={" item"} />{needsReview.length === 1 ? "" : "s"} <FrenchText text={" need manual pricing"} /></CardTitle>
            </CardHeader>
            <CardContent className="font-body text-xs text-muted-foreground">
              <FrenchText text={"No catalog price was found for these items. Click any price below to edit inline — unit prices save to this quote, catalog prices update the product."} /></CardContent>
          </Card>
        ) : (
          <Card className="border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/20">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <FrenchText text={"All items priced"} /></CardTitle>
            </CardHeader>
          </Card>
        )}

        {Object.entries(grouped).map(([room, rows]) => {
          let pricedCount = 0;
          let freeCount = 0;
          let unpricedCount = 0;
          let roomTotalCents = 0;
          for (const it of rows) {
            const eff = it.unit_price_cents ?? it.trade_products?.trade_price_cents ?? it.trade_products?.rrp_price_cents ?? null;
            if (eff == null) {
              unpricedCount += it.quantity;
            } else if (eff === 0) {
              freeCount += it.quantity;
            } else {
              pricedCount += it.quantity;
              roomTotalCents += eff * it.quantity;
            }
          }
          const roomHasAnyPriced = pricedCount > 0 || freeCount > 0;
          return (
            <Card key={room}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-display">{room}</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead><FrenchText text={"Product"} /></TableHead>
                      <TableHead><FrenchText text={"Variant"} /></TableHead>
                      <TableHead className="text-right"><FrenchText text={"Qty"} /></TableHead>
                      <TableHead className="text-right"><FrenchText text={"Catalog"} /></TableHead>
                      <TableHead className="text-right"><FrenchText text={"Unit"} /></TableHead>
                      <TableHead className="text-right"><FrenchText text={"Line"} /></TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((it) => {
                      const catalog = it.trade_products?.trade_price_cents ?? null;
                      const effective =
                        it.unit_price_cents ??
                        catalog ??
                        it.trade_products?.rrp_price_cents ??
                        null;
                      const flagged = reviewIds.has(it.id);
                      return (
                        <TableRow key={it.id} className={flagged ? "bg-amber-50/40 dark:bg-amber-950/20" : ""}>
                          <TableCell>
                            <div className="font-body text-sm text-foreground">{it.trade_products?.product_name || "—"}</div>
                            <div className="font-body text-xs text-muted-foreground">{it.trade_products?.brand_name || ""}</div>
                          </TableCell>
                          <TableCell className="font-body text-xs text-muted-foreground">{it.variant_label || "—"}</TableCell>
                          <TableCell className="text-right font-body text-sm">{it.quantity}</TableCell>
                          <TableCell className="text-right font-body text-sm">
                            {it.product_id ? (
                              <PriceCell
                                value={catalog}
                                currency={it.trade_products?.currency || currency}
                                saving={!!savingIds[`catalog-${it.id}`]}
                                onSave={(v) => saveCatalogPrice(it, v)}
                                placeholder={frenchCopy("Set")}
                              />
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-body text-sm">
                            <PriceCell
                              value={it.unit_price_cents}
                              currency={currency}
                              saving={!!savingIds[it.id]}
                              onSave={(v) => saveUnitPrice(it, v)}
                              placeholder={frenchCopy("Override")}
                            />
                          </TableCell>
                          <TableCell className="text-right font-body text-sm">
                            {effective == null ? (
                              <span className="text-amber-700 dark:text-amber-300"><FrenchText text={"Unpriced"} /></span>
                            ) : effective === 0 ? (
                              <span className="text-foreground"><FrenchText text={"Free"} /></span>
                            ) : (
                              fmt(effective * it.quantity, currency)
                            )}
                          </TableCell>
                          <TableCell>
                            {flagged ? (
                              <Badge variant="outline" className="border-amber-500/60 text-amber-700 dark:text-amber-300">
                                <FrenchText text={"Price required"} /></Badge>
                            ) : null}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    <TableRow className="border-t-2 border-border">
                      <TableCell colSpan={4} className="text-right font-body text-xs text-muted-foreground">
                        <FrenchText text={"Room subtotal"} /></TableCell>
                      <TableCell colSpan={2} className="text-right font-display text-sm text-foreground">
                        <div>
                          {roomHasAnyPriced
                            ? roomTotalCents === 0
                              ? frenchCopy("Free")
                              : fmt(roomTotalCents, currency)
                            : <span className="text-amber-700 dark:text-amber-300"><FrenchText text={"Unpriced"} /></span>}
                        </div>
                        <div className="flex items-center justify-end gap-1.5 mt-1">
                          {pricedCount > 0 && (
                            <span className="inline-flex items-center rounded-full bg-emerald-100 dark:bg-emerald-950/40 px-2 py-0.5 font-body text-[10px] text-emerald-700 dark:text-emerald-300">
                              {pricedCount} <FrenchText text={" priced"} /></span>
                          )}
                          {freeCount > 0 && (
                            <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-body text-[10px] text-slate-600 dark:text-slate-300">
                              {freeCount} <FrenchText text={" free"} /></span>
                          )}
                          {unpricedCount > 0 && (
                            <span className="inline-flex items-center rounded-full bg-amber-100 dark:bg-amber-950/40 px-2 py-0.5 font-body text-[10px] text-amber-700 dark:text-amber-300">
                              {unpricedCount} <FrenchText text={" unpriced"} /></span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell />
                    </TableRow>
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          );
        })}

        <div className="flex items-start justify-end gap-6 border-t border-border pt-4">
          <div className="font-body text-xs text-muted-foreground pt-2"><FrenchText text={"Subtotal"} /></div>
          <div className="text-right">
            <div className="font-display text-xl text-foreground">
              {totalCents > 0
                ? fmt(totalCents, currency)
                : needsReview.length === items.length
                  ? <span className="text-amber-700 dark:text-amber-300"><FrenchText text={"Unpriced"} /></span>
                  : frenchCopy("Free")}
            </div>
            {needsReview.length > 0 && totalCents > 0 && (
              <div className="font-body text-xs text-amber-700 dark:text-amber-300 mt-1">
                + {needsReview.reduce((s, it) => s + it.quantity, 0)} <FrenchText text={" unpriced item"} />{needsReview.length === 1 ? "" : "s"} <FrenchText text={" pending"} /></div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default TradeQuoteReview;
