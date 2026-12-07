import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, CalendarDays, ClipboardList, FileText, Package, Paperclip, ReceiptText } from "lucide-react";
import { autoPoNumber } from "@/lib/procurementExcel";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import PODocumentViewer from "@/components/trade/PODocumentViewer";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export interface QuoteLineDrawerItem {
  item_id: string;
  quote_id: string;
  quote_ref: string;
  product_name: string;
  brand_name: string;
  quantity: number;
  client_name?: string | null;
  project_name?: string | null;
  po_number?: string | null;
  price_cents?: number | null;
  currency?: string | null;
  cost_code?: string | null;
  lead_time?: string | null;
  lead_time_weeks_override?: number | null;
  required_by_date?: string | null;
  dimensions?: string | null;
  materials?: string | null;
  sku?: string | null;
  stage?: string | null;
  po_status?: string | null;
  po_approved_by_name?: string | null;
  po_approved_at?: string | null;
  /** Slack in days before this edit — used to detect an Amber -> Red escalation. */
  slack?: number | null;
  /** Expected-ready date before this edit. */
  expected?: Date | string | null;
}

interface QuoteLineDrawerProps {
  item: QuoteLineDrawerItem | null;
  onOpenChange: (open: boolean) => void;
}

const stageLabel = (stage?: string | null) =>
  stage ? stage.replace(/_/g, " ").replace(/^./, (letter) => letter.toUpperCase()) : "Not started";

export default function QuoteLineDrawer({ item, onOpenChange }: QuoteLineDrawerProps) {
  const frenchCopy = useFrenchCopy();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [poNumber, setPoNumber] = useState("");
  const [costCode, setCostCode] = useState("");
  const [requiredBy, setRequiredBy] = useState("");
  const [leadWeeks, setLeadWeeks] = useState("");
  const [saving, setSaving] = useState(false);
  const [generatingPo, setGeneratingPo] = useState(false);
  const [viewingPo, setViewingPo] = useState(false);
  const [approval, setApproval] = useState<{
    po_status: string;
    po_approved_by_name: string | null;
    po_approved_at: string | null;
  }>({ po_status: "pending", po_approved_by_name: null, po_approved_at: null });


  /**
   * Generate and persist a PO reference for this line, matching the
   * `{quoteRef}-NNN` sequence used across the procurement workbook.
   */
  const generatePoReference = async () => {
    if (!item) return;
    setGeneratingPo(true);
    const { data: siblings, error: fetchError } = await supabase
      .from("trade_quote_items")
      .select("id, po_number")
      .eq("quote_id", item.quote_id)
      .order("created_at", { ascending: true });
    if (fetchError) {
      setGeneratingPo(false);
      toast({ title: frenchCopy("Could not generate PO"), description: fetchError.message, variant: "destructive" });
      return;
    }
    const rows = siblings ?? [];
    const idx = rows.findIndex((row) => row.id === item.item_id);
    let seq = idx >= 0 ? idx + 1 : rows.length + 1;
    const taken = new Set(rows.map((row) => row.po_number).filter(Boolean));
    while (taken.has(autoPoNumber(item.quote_ref, seq))) seq += 1;
    const po = autoPoNumber(item.quote_ref, seq);
    const { error } = await supabase
      .from("trade_quote_items")
      .update({ po_number: po })
      .eq("id", item.item_id);
    setGeneratingPo(false);
    if (error) {
      toast({ title: frenchCopy("Could not generate PO"), description: error.message, variant: "destructive" });
      return;
    }
    setPoNumber(po);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["delivery-tracker"] }),
      queryClient.invalidateQueries({ queryKey: ["ffe-schedule"] }),
    ]);
    toast({ title: frenchCopy("Purchase order generated"), description: `${po} is now linked to this line.` });
  };

  useEffect(() => {
    setViewingPo(false);
    setApproval({
      po_status: item?.po_status || "pending",
      po_approved_by_name: item?.po_approved_by_name || null,
      po_approved_at: item?.po_approved_at || null,
    });
    setPoNumber(item?.po_number || "");
    setCostCode(item?.cost_code || "");
    setRequiredBy(item?.required_by_date || "");
    setLeadWeeks(item?.lead_time_weeks_override?.toString() || "");
  }, [item]);

  const save = async () => {
    if (!item) return;
    setSaving(true);
    const parsedLead = leadWeeks === "" ? null : Number(leadWeeks);
    const { error } = await supabase
      .from("trade_quote_items")
      .update({
        po_number: poNumber.trim() || null,
        cost_code: costCode.trim() || null,
        required_by_date: requiredBy || null,
        lead_time_weeks_override: Number.isFinite(parsedLead) ? parsedLead : null,
      })
      .eq("id", item.item_id);
    setSaving(false);
    if (error) {
      toast({ title: frenchCopy("Could not save"), description: error.message, variant: "destructive" });
      return;
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["delivery-tracker"] }),
      queryClient.invalidateQueries({ queryKey: ["ffe-schedule"] }),
    ]);

    // Amber (<= 14 days slack) -> Red escalation: the database trigger raises the
    // in-app notification, this hook sends the procurement email.
    const priorSlack = typeof item.slack === "number" ? item.slack : null;
    if (priorSlack != null && priorSlack >= 0 && priorSlack <= 14) {
      const priorExpected = item.expected
        ? new Date(item.expected as string | Date).toISOString()
        : null;
      supabase.functions
        .invoke("notify-delivery-escalation", {
          body: { item_id: item.item_id, previous_slack: priorSlack, previous_expected: priorExpected },
        })
        .catch((err) => console.warn("delivery escalation hook failed", err));
    }
    toast({ title: frenchCopy("FF&E line updated"), description: `${item.quote_ref} configuration saved.` });
    onOpenChange(false);
  };

  return (
    <Sheet open={!!item} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="h-[100dvh] w-full overflow-y-auto overscroll-contain p-0 sm:max-w-xl lg:max-w-2xl"
        overlayClassName="bg-foreground/35 backdrop-blur-sm"
      >
        {item && (
          <div className="px-5 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-10">
            <SheetHeader className="border-b border-border pb-6 pr-10">
              <p className="font-body text-[10px] uppercase tracking-[0.24em] text-muted-foreground"><FrenchText text={"Quote line workspace"} /></p>
              <SheetTitle className="font-display text-2xl font-normal sm:text-3xl">{item.quote_ref}</SheetTitle>
              <SheetDescription className="font-body text-xs">
                {[item.project_name, item.client_name].filter(Boolean).join(" · ") || frenchCopy("Unassigned project")}
              </SheetDescription>
            </SheetHeader>

            <section className="grid grid-cols-2 gap-px border border-border bg-border mt-6">
              <div className="bg-background p-4">
                <Package className="h-4 w-4 text-muted-foreground mb-3" />
                <p className="font-body text-[10px] uppercase tracking-wider text-muted-foreground"><FrenchText text={"Item"} /></p>
                <p className="font-display text-base text-foreground mt-1">{item.product_name}</p>
                <p className="font-body text-xs text-muted-foreground mt-1">{item.brand_name}</p>
              </div>
              <div className="bg-background p-4">
                <ClipboardList className="h-4 w-4 text-muted-foreground mb-3" />
                <p className="font-body text-[10px] uppercase tracking-wider text-muted-foreground"><FrenchText text={"Order"} /></p>
                <p className="font-display text-base text-foreground mt-1">{item.quantity} <FrenchText text={" unit"} />{item.quantity === 1 ? "" : "s"}</p>
                <p className="font-body text-xs text-muted-foreground mt-1">{stageLabel(item.stage)}</p>
              </div>
            </section>

            <section className="mt-6 border border-border">
              <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-4 py-3">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <h3 className="font-body text-[11px] uppercase tracking-[0.18em] text-foreground"><FrenchText text={"Associated purchase order"} /></h3>
              </div>
              <div className="p-4">
                {(item.po_number || poNumber.trim()) ? (
                  <button
                    type="button"
                    onClick={() => setViewingPo(true)}
                    className="group inline-flex items-center gap-2.5 rounded-sm border border-border bg-background px-3.5 py-2.5 text-left transition-colors hover:border-foreground/40 hover:bg-muted/50"
                  >
                    <Paperclip className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-foreground" />
                    <span className="font-body text-sm font-medium tracking-wide text-foreground underline-offset-4 group-hover:underline">
                      {item.po_number || poNumber.trim()}
                    </span>
                    <span className="font-body text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                      <FrenchText text={"View PO document"} /></span>
                  </button>
                ) : null}
                {(item.po_number || poNumber.trim()) ? (
                  <p className="mt-3 font-body text-[10px] uppercase tracking-[0.16em]">
                    {approval.po_status === "approved" ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-700">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        <FrenchText text={"Approved"} />{approval.po_approved_by_name ? ` · ${approval.po_approved_by_name}` : ""}
                      </span>
                    ) : approval.po_status === "changes_requested" ? (
                      <span className="text-amber-700"><FrenchText text={"Status: Changes requested"} /></span>
                    ) : (
                      <span className="text-muted-foreground"><FrenchText text={"Status: Pending review"} /></span>
                    )}
                  </p>
                ) : null}
                {!(item.po_number || poNumber.trim()) && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-body text-xs italic text-muted-foreground"><FrenchText text={"PO Status: Pending Generation"} /></p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="font-body text-xs"
                      onClick={generatePoReference}
                      disabled={generatingPo}
                    >
                      {generatingPo ? frenchCopy("Generating…") : frenchCopy("Generate PO reference")}
                    </Button>
                  </div>
                )}
              </div>
            </section>

            <section className="mt-8 space-y-5">
              <div className="flex items-center gap-2 border-b border-border pb-3">
                <ReceiptText className="h-4 w-4 text-muted-foreground" />
                <h3 className="font-body text-[11px] uppercase tracking-[0.18em] text-foreground"><FrenchText text={"PO information"} /></h3>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="drawer-po" className="font-body text-xs text-muted-foreground"><FrenchText text={"PO number"} /></Label>
                  <Input id="drawer-po" value={poNumber} onChange={(event) => setPoNumber(event.target.value)} placeholder={frenchCopy("Auto-generated if empty")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="drawer-cost" className="font-body text-xs text-muted-foreground"><FrenchText text={"Cost code"} /></Label>
                  <Input id="drawer-cost" value={costCode} onChange={(event) => setCostCode(event.target.value)} placeholder={frenchCopy("Optional")} />
                </div>
              </div>
            </section>

            <section className="mt-8 space-y-5">
              <div className="flex items-center gap-2 border-b border-border pb-3">
                <CalendarDays className="h-4 w-4 text-muted-foreground" />
                <h3 className="font-body text-[11px] uppercase tracking-[0.18em] text-foreground"><FrenchText text={"Delivery configuration"} /></h3>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="drawer-required" className="font-body text-xs text-muted-foreground"><FrenchText text={"Required by"} /></Label>
                  <Input id="drawer-required" type="date" value={requiredBy} onChange={(event) => setRequiredBy(event.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="drawer-lead" className="font-body text-xs text-muted-foreground"><FrenchText text={"Lead time override (weeks)"} /></Label>
                  <Input id="drawer-lead" type="number" min="0" value={leadWeeks} onChange={(event) => setLeadWeeks(event.target.value)} placeholder={item.lead_time || frenchCopy("Supplier lead time")} />
                </div>
              </div>
              {(item.sku || item.dimensions || item.materials) && (
                <dl className="grid gap-3 border-t border-border pt-4 font-body text-xs sm:grid-cols-2">
                  {item.sku && <div><dt className="text-muted-foreground"><FrenchText text={"SKU"} /></dt><dd className="mt-1 text-foreground">{item.sku}</dd></div>}
                  {item.dimensions && <div><dt className="text-muted-foreground"><FrenchText text={"Dimensions"} /></dt><dd className="mt-1 text-foreground">{item.dimensions}</dd></div>}
                  {item.materials && <div className="sm:col-span-2"><dt className="text-muted-foreground"><FrenchText text={"Configuration"} /></dt><dd className="mt-1 text-foreground">{item.materials}</dd></div>}
                </dl>
              )}
            </section>

            <div className="sticky bottom-0 mt-10 border-t border-border bg-background/95 py-4 backdrop-blur-sm">
              <Button className="w-full" onClick={save} disabled={saving}>{saving ? frenchCopy("Saving…") : frenchCopy("Save FF&E configuration")}</Button>
            </div>
          </div>
        )}
      </SheetContent>
      {item && (
        <PODocumentViewer
          document={
            viewingPo && (item.po_number || poNumber.trim())
              ? {
                  item_id: item.item_id,
                  po_number: item.po_number || poNumber.trim(),
                  po_status: approval.po_status,
                  po_approved_by_name: approval.po_approved_by_name,
                  po_approved_at: approval.po_approved_at,
                  quote_ref: item.quote_ref,
                  product_name: item.product_name,
                  brand_name: item.brand_name,
                  quantity: item.quantity,
                  client_name: item.client_name,
                  project_name: item.project_name,
                  cost_code: costCode || item.cost_code,
                  sku: item.sku,
                  dimensions: item.dimensions,
                  materials: item.materials,
                  lead_time: item.lead_time,
                  required_by_date: requiredBy || item.required_by_date,
                  price_cents: item.price_cents,
                  currency: item.currency,
                }
              : null
          }
          onOpenChange={(open) => !open && setViewingPo(false)}
          onStatusChange={(next) => {
            setApproval(next);
            void Promise.all([
              queryClient.invalidateQueries({ queryKey: ["delivery-tracker"] }),
              queryClient.invalidateQueries({ queryKey: ["ffe-schedule"] }),
            ]);
          }}
        />
      )}
    </Sheet>
  );
}