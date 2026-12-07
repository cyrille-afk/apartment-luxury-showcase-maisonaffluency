import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Pencil, Trash2, Save } from "lucide-react";
import AdminOnly from "@/components/trade/AdminOnly";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { useCuratedPairingRules } from "@/hooks/useCuratedPairingRules";
import { useDbCuratorPicks } from "@/hooks/useDbCuratorPicks";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { PAIRING_CATEGORIES, pairingCategory, type PairingCategory, type PairingRule } from "@/lib/curatedPairings";
import { parsePairingFinishOptions, pairingFinishError } from "@/lib/pairingFinishPricing";
import PairingFinishEditor from "@/components/product/PairingFinishEditor";
import PairingCsvTools from "@/components/product/PairingCsvTools";
import PairingChangeHistory from "@/components/product/PairingChangeHistory";
import PairingMediaEditor from '@/components/product/PairingMediaEditor';
import { parsePairingMedia, pairingMediaError } from '@/lib/pairingMedia';

const label = (category: string) => PAIRING_CATEGORIES[category as PairingCategory] || category;
function Catalog() {
  const frenchCopy = useFrenchCopy();
  const { data: rules = [], isLoading, error, refetch } = useCuratedPairingRules(true, true);
  const { data: catalog = [], isLoading: productsLoading, error: productsError } = useDbCuratorPicks();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [source, setSource] = useState("ceiling");
  const [draft, setDraft] = useState<PairingRule | null>(null);
  const [remove, setRemove] = useState<PairingRule | null>(null);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const products = useMemo(() => catalog.flatMap(({ pick, designerName, designerId }) => pick.id ? [{ id: pick.id, title: pick.title, brand: designerName, image: pick.image, category: pairingCategory(pick), path: `/designers/${designerId}/${pick.slug}`, materials: pick.materials }] : []), [catalog]);
  const visible = rules.filter((r) => r.source_category === source);
  const selected = products.find((p) => p.id === draft?.preferred_pick_id);
  const candidates = products.filter((p) => p.category === draft?.target_category && (`${p.brand} ${p.title}`.toLowerCase().includes(search.toLowerCase()) || p.id === draft?.preferred_pick_id));
  async function refreshCatalog() {
    await Promise.all([qc.invalidateQueries({ queryKey: ["curated-pairing-rules"] }), qc.invalidateQueries({ queryKey: ["curated-pairing-history"] })]);
  }
  async function save() {
    if (!draft || busy || uploading) return;
    const mediaError = pairingMediaError(parsePairingMedia(draft.finish_media));
    if (mediaError) { toast({ title: mediaError, variant: 'destructive' }); return; }
    const finishOptions = parsePairingFinishOptions(draft.finish_options);
    const finishError = pairingFinishError((draft.finish_options || []) as typeof finishOptions, draft.preferred_pick_id);
    if (finishError) { toast({ title: finishError, variant: "destructive" }); return; }
    if (draft.source_category === draft.target_category || !Number.isInteger(draft.sort_order) || draft.sort_order < 0 || draft.sort_order > 999) {
      toast({ title: frenchCopy("Choose a different category and a priority from 0 to 999"), variant: "destructive" }); return;
    }
    if (draft.preferred_pick_id && (!selected || selected.category !== draft.target_category)) {
      toast({ title: frenchCopy("Choose a published piece from the selected category"), variant: "destructive" }); return;
    }
    setBusy(true);
    const { id, ...rest } = draft;
    const values = { ...rest, finish_media: parsePairingMedia(draft.finish_media).map(e => ({ key: e.key, label: e.label, product_image_url: e.product_image_url || null, macro_image_url: e.macro_image_url || null })), finish_options: finishOptions.map((o) => ({ ...o, name: o.name.trim() })), finish_currency: draft.finish_currency || "USD" };
    const result = id ? await supabase.from("curated_pairing_rules").update(values).eq("id", id).select().single() : await supabase.from("curated_pairing_rules").insert(values).select().single();
    setBusy(false);
    if (result.error) { toast({ title: frenchCopy("Pairing could not be saved"), description: result.error.message, variant: "destructive" }); return; }
    await refreshCatalog();
    setDraft(null); toast({ title: frenchCopy("Pairing saved") });
  }
  async function deleteRule() {
    if (!remove || busy) return;
    setBusy(true);
    const { error: deleteError } = await supabase.from("curated_pairing_rules").delete().eq("id", remove.id).select().single();
    setBusy(false);
    if (deleteError) { toast({ title: frenchCopy("Pairing could not be removed"), description: deleteError.message, variant: "destructive" }); return; }
    await refreshCatalog();
    setRemove(null); toast({ title: frenchCopy("Pairing removed") });
  }
  return <>
    <Helmet><title>{frenchCopy("Curated Pairings — Maison Affluency")}</title><meta name="robots" content="noindex, nofollow" /></Helmet>
    <div className="max-w-6xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4"><h1 className="font-display text-3xl text-foreground"><FrenchText text={"Curated Pairings"} /></h1><div className="flex flex-wrap gap-2"><PairingChangeHistory products={products} /><PairingCsvTools rules={rules} products={products} disabled={busy || isLoading || productsLoading || !!error || !!productsError} onSaved={refreshCatalog} /><Button onClick={() => { setSearch(""); setDraft({ id: "", source_category: source, target_category: source === "decor" ? "tables" : "decor", preferred_pick_id: null, sort_order: visible.length, enabled: true }); }}><Plus className="h-4 w-4" /><FrenchText text={"Add pairing"} /></Button></div></header>
      <div className="max-w-xs space-y-2"><Label><FrenchText text={"Primary selection"} /></Label><Select value={source} onValueChange={setSource}><SelectTrigger aria-label={frenchCopy("Primary selection")}><SelectValue /></SelectTrigger><SelectContent>{Object.entries(PAIRING_CATEGORIES).map(([value, name]) => <SelectItem key={value} value={value}>{name}</SelectItem>)}</SelectContent></Select></div>
      {error ? <div role="alert" className="text-destructive"><FrenchText text={"Pairings could not be loaded."} /> <Button variant="link" onClick={() => refetch()}><FrenchText text={"Retry"} /></Button></div> : isLoading ? <p className="text-muted-foreground"><FrenchText text={"Loading pairings…"} /></p> : <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left font-body text-sm"><thead className="border-b border-border text-xs text-muted-foreground"><tr><th className="py-3"><FrenchText text={"Priority"} /></th><th><FrenchText text={"Complementary category"} /></th><th><FrenchText text={"Preferred piece"} /></th><th><FrenchText text={"Status"} /></th><th><span className="sr-only"><FrenchText text={"Actions"} /></span></th></tr></thead><tbody>{visible.map((row) => {
        const piece = products.find((p) => p.id === row.preferred_pick_id);
        return <tr key={row.id} className="border-b border-border/60"><td className="py-5">{row.sort_order}</td><td>{label(row.target_category)}</td><td><div className="flex items-center gap-3">{piece?.image && <img src={piece.image} alt={piece.title} className="h-14 w-14 object-contain" />}<div>{row.preferred_pick_id ? piece?.title || "Unavailable piece" : frenchCopy("Automatic selection")}{piece && <div className="text-xs text-muted-foreground">{piece.brand}</div>}</div></div></td><td>{row.enabled ? frenchCopy("Active") : frenchCopy("Paused")}</td><td><div className="flex justify-end gap-1"><Button size="icon" variant="ghost" aria-label={`Edit ${label(row.target_category)} pairing`} title={frenchCopy("Edit pairing")} onClick={() => { setSearch(""); setDraft({ ...row }); }}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label={`Delete ${label(row.target_category)} pairing`} title={frenchCopy("Delete pairing")} onClick={() => setRemove(row)}><Trash2 className="h-4 w-4" /></Button></div></td></tr>;
      })}</tbody></table>{!visible.length && <p className="py-8 text-muted-foreground"><FrenchText text={"No pairings for"} /> {label(source).toLowerCase()}.</p>}</div>}
    </div>
    <Dialog open={!!draft} onOpenChange={(open) => { if (!open && !busy && !uploading) setDraft(null); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{draft?.id ? frenchCopy("Edit pairing") : frenchCopy("New pairing")}</DialogTitle></DialogHeader>{draft && <div className="space-y-4">
      <div className="space-y-2"><Label><FrenchText text={"Primary category"} /></Label><Select disabled={uploading || busy} value={draft.source_category} onValueChange={(value) => setDraft({ ...draft, source_category: value, ...(value === draft.target_category ? { target_category: value === "decor" ? "tables" : "decor", preferred_pick_id: null, finish_options: [], finish_media: [] } : {}) })}><SelectTrigger aria-label={frenchCopy("Primary category")}><SelectValue /></SelectTrigger><SelectContent>{Object.entries(PAIRING_CATEGORIES).map(([value, name]) => <SelectItem key={value} value={value}>{name}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2"><Label><FrenchText text={"Complementary category"} /></Label><Select disabled={uploading || busy} value={draft.target_category} onValueChange={(value) => { setSearch(""); setDraft({ ...draft, target_category: value, preferred_pick_id: null, finish_options: [], finish_media: [] }); }}><SelectTrigger aria-label={frenchCopy("Complementary category")}><SelectValue /></SelectTrigger><SelectContent>{Object.entries(PAIRING_CATEGORIES).filter(([value]) => value !== draft.source_category).map(([value, name]) => <SelectItem key={value} value={value}>{name}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2"><Label htmlFor="piece-search"><FrenchText text={"Find a preferred piece"} /></Label><Input id="piece-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={frenchCopy("Search by name or designer")} /><Select disabled={uploading || busy} value={draft.preferred_pick_id || "automatic"} onValueChange={(value) => setDraft({ ...draft, preferred_pick_id: value === "automatic" ? null : value, finish_options: [], finish_media: [] })}><SelectTrigger aria-label={frenchCopy("Preferred piece")}><SelectValue placeholder={frenchCopy("Automatic selection")} /></SelectTrigger><SelectContent><SelectItem value="automatic"><FrenchText text={"Automatic selection"} /></SelectItem>{draft.preferred_pick_id && !selected && <SelectItem value={draft.preferred_pick_id}><FrenchText text={"Unavailable piece"} /></SelectItem>}{candidates.map((p) => <SelectItem key={p.id} value={p.id}>{p.brand} — {p.title}</SelectItem>)}</SelectContent></Select>{productsLoading && <p className="text-sm text-muted-foreground"><FrenchText text={"Loading pieces…"} /></p>}{productsError && <p role="alert" className="text-sm text-destructive"><FrenchText text={"Published pieces could not be loaded."} /></p>}</div>
      {selected?.image && <div className="flex items-center gap-4"><img src={selected.image} alt={selected.title} className="h-24 w-24 object-contain" /><span className="font-display">{selected.title}</span></div>}
      <PairingFinishEditor options={(draft.finish_options || []) as ReturnType<typeof parsePairingFinishOptions>} currency={draft.finish_currency || "USD"} disabled={!selected || uploading || busy} onChange={(finish_options) => setDraft({ ...draft, finish_options })} onCurrencyChange={(finish_currency) => setDraft({ ...draft, finish_currency })} />
      {selected && draft.preferred_pick_id && <PairingMediaEditor key={draft.preferred_pick_id} pickId={draft.preferred_pick_id} hero={selected.image || ''} previewPiece={{ ...selected, image: selected.image || '', pairingRuleId: draft.id || 'preview', finishCurrency: draft.finish_currency || 'USD' }} options={parsePairingFinishOptions(draft.finish_options)} entries={parsePairingMedia(draft.finish_media)} onBusy={setUploading} onChange={finish_media => setDraft(current => current ? { ...current, finish_media } : current)} />}
      <div className="space-y-2"><Label htmlFor="pairing-priority"><FrenchText text={"Priority"} /></Label><Input id="pairing-priority" type="number" min={0} max={999} step={1} value={draft.sort_order} onChange={(e) => setDraft({ ...draft, sort_order: Number(e.target.value) })} /></div>
      <div className="flex items-center justify-between"><Label htmlFor="pairing-active"><FrenchText text={"Active"} /></Label><Switch id="pairing-active" checked={draft.enabled} onCheckedChange={(enabled) => setDraft({ ...draft, enabled })} /></div>
    </div>}<DialogFooter><Button variant="outline" disabled={busy || uploading} onClick={() => setDraft(null)}><FrenchText text={"Cancel"} /></Button><Button disabled={busy || uploading || productsLoading} onClick={save}><Save className="h-4 w-4" />{busy ? frenchCopy("Saving…") : frenchCopy("Save pairing")}</Button></DialogFooter></DialogContent></Dialog>
    <AlertDialog open={!!remove} onOpenChange={(open) => { if (!open && !busy) setRemove(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle><FrenchText text={"Remove pairing?"} /></AlertDialogTitle><AlertDialogDescription>{remove && `${label(remove.source_category)} → ${label(remove.target_category)}`}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}><FrenchText text={"Cancel"} /></AlertDialogCancel><AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); deleteRule(); }}><FrenchText text={"Remove pairing"} /></AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </>;
}
export default function TradeAdminCuratedPairings() { return <AdminOnly><Catalog /></AdminOnly>; }
