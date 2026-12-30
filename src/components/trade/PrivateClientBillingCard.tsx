import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

type BillingDetails = Record<string, unknown>;
const text = (value: unknown) => typeof value === "string" ? value : "";

export default function PrivateClientBillingCard({ quoteId, isEditable, onSaved }: { quoteId: string; isEditable: boolean; onSaved?: (billing: BillingDetails) => void }) {
  const [details, setDetails] = useState({ name: "", email: "", address: "" });
  const [nameConfirmed, setNameConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    void supabase.from("trade_quotes").select("end_client_billing, ship_to_email").eq("id", quoteId).maybeSingle().then(({ data, error: loadError }) => {
      if (!active) return;
      if (loadError || !data) setError("Could not load billing details. Reopen the quote to try again.");
      else {
        const billing = (data.end_client_billing ?? {}) as BillingDetails;
        setNameConfirmed(billing["name_confirmation"] === "confirmed");
        setDetails({ name: text(billing["name"]), email: text(billing["email"] ?? data.ship_to_email), address: text(billing["address"]) });
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [quoteId]);

  const save = async () => {
    if (!isEditable || saving || !details.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim())) return;
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const { data: latest, error: readError } = await supabase.from("trade_quotes").select("end_client_billing").eq("id", quoteId).maybeSingle();
      if (readError || !latest) throw new Error("read");
      const billing = { ...(latest.end_client_billing as BillingDetails ?? {}), name: details.name.trim(), email: details.email.trim(), address: details.address.trim(), name_confirmation: nameConfirmed ? "confirmed" : "to_confirm" };
      const { data, error: saveError } = await supabase.from("trade_quotes").update({ end_client_billing: billing }).eq("id", quoteId).eq("quote_kind", "public").in("status", ["draft", "priced"]).select("id").maybeSingle();
      if (saveError || !data) throw new Error("save");
      setDetails({ name: billing.name, email: billing.email, address: billing.address });
      setSaved(true);
      onSaved?.(billing);
    } catch {
      setError("Billing details were not saved. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const change = (field: keyof typeof details, value: string) => {
    setDetails((previous) => ({ ...previous, [field]: value }));
    setSaved(false);
    if (field === "name") setNameConfirmed(false);
  };

  return (
    <section id="quote-billing-mode" aria-label="Private-client billing" className="border-t border-border p-4 md:p-6 lg:p-8 print:hidden space-y-3">
      <h3 className="font-display text-xs uppercase tracking-[0.15em]">Private-client billing</h3>
      <p className="font-body text-xs text-muted-foreground">You may issue the proforma using the known name. Until confirmed, the quote and PDF show “Billing name to confirm”. The known email is prefilled.</p>
      {loading ? <p role="status">Loading billing details…</p> : <>
        <div className="grid md:grid-cols-2 gap-3">
          <div><Label htmlFor="private-billing-name">Client name (for billing)</Label><Input id="private-billing-name" value={details.name} onChange={(event) => change("name", event.target.value)} disabled={!isEditable || saving} /></div>
          <div><Label htmlFor="private-billing-email">Client email (invoice goes here)</Label><Input id="private-billing-email" type="email" value={details.email} onChange={(event) => change("email", event.target.value)} disabled={!isEditable || saving} /></div>
        </div>
        <label className="flex items-center gap-2 font-body text-xs"><input type="checkbox" checked={nameConfirmed} disabled={!isEditable || saving} onChange={(event) => { setNameConfirmed(event.target.checked); setSaved(false); }} />Client has confirmed this billing name</label>
        {!nameConfirmed && <p className="font-body text-xs text-muted-foreground">Billing name to confirm</p>}
        <div><Label htmlFor="private-billing-address">Billing address (optional)</Label><Input id="private-billing-address" value={details.address} onChange={(event) => change("address", event.target.value)} disabled={!isEditable || saving} /></div>
        {isEditable && <Button variant="outline" size="sm" onClick={save} disabled={saving || !details.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim())}>{saving ? "Saving…" : "Save end-client details"}</Button>}
      </>}
      {error && <p role="alert" className="font-body text-xs text-destructive">{error}</p>}
      {saved && <p role="status" className="font-body text-xs">End-client billing saved.</p>}
    </section>
  );
}