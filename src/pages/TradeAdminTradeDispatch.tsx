/** Admin-only Weekly Trade Dispatch composer. The server functions re-check the admin role and own every send. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarClock, Check, ChevronsUpDown, Loader2, Monitor, RefreshCw, Send, Smartphone, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DISPATCH_MAX_BYTES, dispatchBytes, dispatchDesignerUrl, dispatchLimit, dispatchLinks, dispatchProductUrl, dispatchSwatches,
  emptyDispatch, normalizeDispatch, plainText, renderTradeDispatch, type TradeDispatchContent,
} from "@/lib/tradeDispatchEmail";
import { dispatchProductFields } from "@/lib/tradeDispatchProduct";
import { getTradeDispatchSchedule, getTradeDispatchSummary, refreshTradeDispatchQueueItem, removeTradeDispatchQueueItem, rescheduleTradeDispatchQueueItem, saveTradeDispatchSchedule, sendTradeDispatch, sendTradeDispatchTest } from "@/lib/tradeDispatch.functions";
import { groupDispatchCatalogue, type DispatchCatalogueRow } from "@/lib/tradeDispatchCatalogue";

const DRAFT_KEY = "ma-trade-dispatch-draft-v1";
const PREVIEW_LINKS = dispatchLinks("0".repeat(64));

type PickOption = { id: string; title: string; designer: string; designerId: string | null };
type Draft = { content: TradeDispatchContent; pick: PickOption | null; includeNewsletter: boolean };
type QueueItem = {
  id: string; pickId: string | null; scheduledFor: string; productTitle: string; designerName: string;
  status: string; content: TradeDispatchContent;
};
type Notice = { tone: "ok" | "error"; text: string } | null;

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="font-body text-xs uppercase tracking-[0.14em] text-muted-foreground">{label}</Label>
      {children}
      {hint ? <p className="font-body text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export default function TradeAdminTradeDispatch() {
  const { user, isAdmin, rolesLoaded } = useAuth();
  const enabled = !!user && isAdmin;
  const queryClient = useQueryClient();
  const summaryFn = useServerFn(getTradeDispatchSummary);
  const testFn = useServerFn(sendTradeDispatchTest);
  const sendFn = useServerFn(sendTradeDispatch);
  const scheduleFn = useServerFn(getTradeDispatchSchedule);
  const saveScheduleFn = useServerFn(saveTradeDispatchSchedule);
  const removeQueueFn = useServerFn(removeTradeDispatchQueueItem);
  const rescheduleQueueFn = useServerFn(rescheduleTradeDispatchQueueItem);
  const refreshQueueFn = useServerFn(refreshTradeDispatchQueueItem);

  const [content, setContent] = useState<TradeDispatchContent>(emptyDispatch);
  const [pick, setPick] = useState<PickOption | null>(null);
  const [includeNewsletter, setIncludeNewsletter] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [designerSearch, setDesignerSearch] = useState("");
  const [selectedDesignerId, setSelectedDesignerId] = useState<string | null>(null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [testEmail, setTestEmail] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [scheduleConfirmOpen, setScheduleConfirmOpen] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [filling, setFilling] = useState(false);
  const attemptKey = useRef<string>("");

  // Unfinished copy survives a reload; restored once, written only afterwards.
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(DRAFT_KEY) ?? "null") as Partial<Draft> | null;
      if (saved?.content) setContent({ ...emptyDispatch(), ...normalizeDispatch(saved.content).content });
      if (saved?.pick?.id) setPick(saved.pick);
      if (saved?.includeNewsletter === true) setIncludeNewsletter(true);
    } catch { /* start empty */ }
    attemptKey.current = crypto.randomUUID();
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ content, pick, includeNewsletter } satisfies Draft));
    } catch { /* storage unavailable */ }
  }, [hydrated, content, pick, includeNewsletter]);
  useEffect(() => {
    if (user?.email) setTestEmail((current) => current || (user.email ?? ""));
  }, [user?.email]);
  const summary = useQuery({
    queryKey: ["trade-dispatch-summary"],
    enabled,
    queryFn: async () => {
      const result = await summaryFn();
      if (!result.ok) throw new Error(result.error);
      return result;
    },
  });

  const schedule = useQuery({
    queryKey: ["trade-dispatch-schedule"],
    enabled,
    queryFn: async () => {
      const result = await scheduleFn();
      if (!result.ok) throw new Error(result.error);
      return result.schedule;
    },
  });

  const history = useQuery({
    queryKey: ["trade-dispatch-history"],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("trade_dispatches")
        .select("id, created_at, product_title, designer_name, subject, recipient_count, sent_count, failed_count, status")
        .order("created_at", { ascending: false })
        .order("id")
        .limit(8);
      if (error) throw error;
      return data;
    },
  });

  const catalogue = useQuery({
    queryKey: ["trade-dispatch-catalogue"],
    enabled: enabled && pickerOpen,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("designer_curator_picks")
        .select("id, title, designer_id, image_url, designers!inner(name)")
        .not("is_hidden", "is", true)
        .limit(5000);
      if (error) throw error;
      return groupDispatchCatalogue((data ?? []) as DispatchCatalogueRow[]);
    },
  });

  const filteredDesigners = useMemo(() => {
    const needle = designerSearch.trim().toLocaleLowerCase("en");
    return (catalogue.data ?? []).filter((designer) => !needle || designer.name.toLocaleLowerCase("en").includes(needle));
  }, [catalogue.data, designerSearch]);
  const activeDesigner = filteredDesigners.find((designer) => designer.id === selectedDesignerId) ?? filteredDesigners[0] ?? null;
  const designerGroups = useMemo(() => {
    const groups = new Map<string, typeof filteredDesigners>();
    for (const designer of filteredDesigners) {
      const initial = designer.name.charAt(0).toLocaleUpperCase("en") || "#";
      groups.set(initial, [...(groups.get(initial) ?? []), designer]);
    }
    return [...groups.entries()];
  }, [filteredDesigners]);

  const loadProduct = async (option: PickOption, base: TradeDispatchContent) => {
    const { data: p, error } = await supabase
      .from("designer_curator_picks")
      .select("id, title, slug, designer_id, image_url, gallery_images, dimensions, materials, lead_time, edition, edition_number, edition_signing, description, size_variants")
      .eq("id", option.id)
      .single();
    if (error || !p) throw new Error("load");
    const maker = p.designer_id
      ? (await supabase.from("designers").select("name, slug, image_url, biography").eq("id", p.designer_id).maybeSingle()).data
      : null;
    // The same Curator Notes and finish samples the product page shows for this piece.
    const [notes, finishes] = await Promise.all([
      supabase.from("product_design_notes").select("form, texture").eq("pick_id", p.id).maybeSingle(),
      supabase.from("product_fabrics").select("sort_order, image_indices, fabric:fabrics(name, image_url, category, is_active)")
        .eq("pick_id", p.id).order("sort_order"),
    ]);
    if (notes.error || finishes.error) throw new Error("load");
    const title = p.title.trim();
    const designer = maker?.name ?? option.designer;
    const swatches = (finishes.data ?? []).flatMap((row) =>
      row.fabric && row.fabric.is_active !== false
        ? [{ name: row.fabric.name, image_url: row.fabric.image_url, category: row.fabric.category, image_indices: row.image_indices }]
        : []);
    return {
      pick: { id: p.id, title, designer, designerId: p.designer_id },
      content: {
        ...base,
        subject: `${title} by ${designer} · Trade Dispatch`.slice(0, dispatchLimit("subject")),
        productTitle: title,
        designerName: designer,
        ...dispatchProductFields(p, notes.data, swatches, designer),
        productUrl: maker?.slug && p.slug ? dispatchProductUrl(maker.slug, p.slug) : "",
        designerUrl: maker?.slug ? dispatchDesignerUrl(maker.slug) : "",
        designerPortrait: maker?.image_url ?? "",
        designerBio: plainText(maker?.biography, 280),
      },
    };
  };

  const choose = async (option: PickOption) => {
    setPickerOpen(false);
    setFilling(true);
    setNotice(null);
    try {
      const loaded = await loadProduct(option, content);
      setPick(loaded.pick);
      attemptKey.current = crypto.randomUUID();
      setContent(loaded.content);
    } catch {
      setNotice({ tone: "error", text: "That piece could not be loaded. Please choose it again." });
    } finally {
      setFilling(false);
    }
  };

  const checked = useMemo(() => normalizeDispatch(content), [content]);
  const html = useMemo(() => renderTradeDispatch(checked.content, PREVIEW_LINKS), [checked]);
  const bytes = useMemo(() => dispatchBytes(html), [html]);
  const tooLarge = bytes > DISPATCH_MAX_BYTES;
  const ready = checked.errors.length === 0 && !tooLarge;
  const recipients = summary.data ? (includeNewsletter ? summary.data.withNewsletter : summary.data.members) : null;
  const extra = summary.data ? summary.data.withNewsletter - summary.data.members : 0;

  const test = useMutation({
    // A queued piece tests its own reviewed snapshot; otherwise the composer's copy is sent.
    mutationFn: (queued?: QueueItem) =>
      testFn({ data: { content: { ...(queued ? normalizeDispatch(queued.content).content : checked.content) }, to: testEmail } }),
    onMutate: () => setNotice(null),
    onSuccess: (result) =>
      setNotice(result.ok ? { tone: "ok", text: `Test email sent to ${result.to}.` } : { tone: "error", text: result.error }),
    onError: () => setNotice({ tone: "error", text: "The test email could not be sent. Please try again." }),
  });

  const send = useMutation({
    mutationFn: () =>
      sendFn({ data: { content: { ...checked.content }, attemptKey: attemptKey.current, pickId: pick?.id ?? null, includeNewsletter } }),
    onMutate: () => setNotice(null),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["trade-dispatch-history"] });
      if (!result.ok) { setNotice({ tone: "error", text: result.error }); return; }
      attemptKey.current = crypto.randomUUID();
      setNotice(result.failed === 0
        ? { tone: "ok", text: `Dispatch sent to ${result.sent} recipient${result.sent === 1 ? "" : "s"}.` }
        : { tone: "error", text: `Sent to ${result.sent} of ${result.recipients}; ${result.failed} were not accepted. ${result.detail}` });
    },
    // The outcome is unknown, so the same send reference is kept: retrying cannot send twice.
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: ["trade-dispatch-history"] });
      setNotice({ tone: "error", text: "The connection dropped before a result came back. Check Recent dispatches below before sending again." });
    },
  });

  const saveSchedule = useMutation({
    mutationFn: () =>
      saveScheduleFn({ data: { content: { ...checked.content }, pickId: pick?.id ?? null, includeNewsletter } }),
    onMutate: () => setNotice(null),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["trade-dispatch-schedule"] });
      setNotice(result.ok
        ? { tone: "ok", text: `Queued for ${new Date(`${result.queuedFor}T12:00:00`).toLocaleDateString("en-SG", { day: "numeric", month: "long", year: "numeric" })}. No email was sent now.` }
        : { tone: "error", text: result.error });
    },
    onError: () => setNotice({ tone: "error", text: "The weekly schedule could not be saved. Please try again." }),
  });

  const removeQueue = useMutation({
    mutationFn: (id: string) => removeQueueFn({ data: { id } }),
    onMutate: () => setNotice(null),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["trade-dispatch-schedule"] });
      setNotice(result.ok && result.removed
        ? { tone: "ok", text: "Queued dispatch removed. No email was sent." }
        : { tone: "error", text: result.ok ? "That dispatch is no longer removable." : result.error });
    },
    onError: () => setNotice({ tone: "error", text: "The queued dispatch could not be removed. Please try again." }),
  });

  const rescheduleQueue = useMutation({
    mutationFn: ({ id, scheduledFor }: { id: string; scheduledFor: string }) => rescheduleQueueFn({ data: { id, scheduledFor } }),
    onMutate: () => setNotice(null),
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ["trade-dispatch-schedule"] });
      setNotice(result.ok
        ? { tone: "ok", text: `Dispatch moved to ${new Date(`${result.scheduledFor}T12:00:00`).toLocaleDateString("en-SG", { day: "numeric", month: "long", year: "numeric" })}. No email was sent.` }
        : { tone: "error", text: result.error });
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: ["trade-dispatch-schedule"] });
      setNotice({ tone: "error", text: "The dispatch date could not be changed. Please try again." });
    },
  });

  const refreshQueue = useMutation({
    mutationFn: async (item: QueueItem) => {
      if (!item.pickId) throw new Error("This hand-written issue has no product page to refresh.");
      const loaded = await loadProduct({
        id: item.pickId, title: item.productTitle, designer: item.designerName, designerId: null,
      }, item.content);
      const result = await refreshQueueFn({
        data: { id: item.id, pickId: item.pickId, content: { ...loaded.content } },
      });
      return { result, item };
    },
    onMutate: () => setNotice(null),
    onSuccess: ({ result, item }) => {
      void queryClient.invalidateQueries({ queryKey: ["trade-dispatch-schedule"] });
      setNotice(result.ok
        ? { tone: "ok", text: `${item.productTitle} refreshed from its product page for ${new Date(`${result.scheduledFor}T12:00:00`).toLocaleDateString("en-SG", { day: "numeric", month: "long", year: "numeric" })}. No email was sent.` }
        : { tone: "error", text: result.error });
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: ["trade-dispatch-schedule"] });
      setNotice({ tone: "error", text: "The product details could not be refreshed. The queued email was left unchanged." });
    },
  });

  const busy = test.isPending || send.isPending || saveSchedule.isPending || removeQueue.isPending || rescheduleQueue.isPending || refreshQueue.isPending;
  const set = (field: keyof TradeDispatchContent) => (event: { target: { value: string } }) =>
    setContent((current) => ({ ...current, [field]: event.target.value }));

  if (!rolesLoaded) return <div className="p-10"><Loader2 className="h-5 w-5 animate-spin" /></div>;
  if (!enabled) return <div className="p-10 text-muted-foreground">Admins only.</div>;

  return (
    <div className="mx-auto max-w-[1500px] px-6 py-10">
      <Helmet><title>Trade Dispatch · Admin</title><meta name="robots" content="noindex" /></Helmet>
      <header className="mb-8">
        <h1 className="font-display text-2xl text-foreground">Weekly Trade Dispatch</h1>
        <p className="mt-1 font-body text-sm text-muted-foreground">One piece, one note, sent to approved Trade members.</p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
        <section aria-label="Composer" className="space-y-5">
          <Field id="dispatch-product" label="Featured piece" hint="Choose a designer first, then select a piece by its photo.">
            <Dialog
              open={pickerOpen}
              onOpenChange={(open) => {
                setPickerOpen(open);
                if (open) {
                  setDesignerSearch("");
                  setSelectedDesignerId(pick?.designerId ?? null);
                }
              }}
            >
              <DialogTrigger asChild>
                <Button id="dispatch-product" variant="outline" className="w-full justify-between font-body font-normal">
                  <span className="truncate">{pick ? `${pick.title} — ${pick.designer}` : "Browse designers A–Z"}</span>
                  {filling ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />}
                </Button>
              </DialogTrigger>
              <DialogContent className="flex h-[90svh] max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
                <DialogHeader className="border-b border-border px-6 py-5 pr-12">
                  <DialogTitle className="font-display text-xl font-normal">Choose a featured piece</DialogTitle>
                  <DialogDescription className="font-body">Designers are listed A–Z. Select one to see all available pieces with their photos.</DialogDescription>
                </DialogHeader>
                <div className="grid min-h-0 flex-1 grid-rows-[minmax(180px,32vh)_minmax(0,1fr)] md:grid-cols-[260px_minmax(0,1fr)] md:grid-rows-1">
                  <aside className="flex min-h-0 flex-col border-b border-border md:border-b-0 md:border-r">
                    <div className="border-b border-border p-3">
                      <Input aria-label="Find a designer" placeholder="Find a designer" value={designerSearch} onChange={(event) => setDesignerSearch(event.target.value)} />
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto p-2" aria-label="Designers A to Z">
                      {catalogue.isLoading ? <p className="p-3 font-body text-sm text-muted-foreground">Loading designers…</p> : null}
                      {catalogue.isError ? (
                        <div className="p-3">
                          <p className="font-body text-sm text-destructive">The catalogue could not be loaded.</p>
                          <Button variant="link" className="h-auto p-0" onClick={() => void catalogue.refetch()}>Retry</Button>
                        </div>
                      ) : null}
                      {!catalogue.isLoading && !catalogue.isError && designerGroups.length === 0 ? <p className="p-3 font-body text-sm text-muted-foreground">No designer matches that search.</p> : null}
                      {designerGroups.map(([initial, designers]) => (
                        <div key={initial} className="mb-2">
                          <p className="px-3 pb-1 pt-2 font-body text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{initial}</p>
                          {designers.map((designer) => (
                            <button
                              key={designer.id}
                              type="button"
                              aria-pressed={activeDesigner?.id === designer.id}
                              className={`flex w-full items-center justify-between gap-3 rounded-sm px-3 py-2 text-left font-body text-sm transition-colors ${activeDesigner?.id === designer.id ? "bg-secondary text-secondary-foreground" : "hover:bg-muted"}`}
                              onClick={() => setSelectedDesignerId(designer.id)}
                            >
                              <span>{designer.name}</span>
                              <span className="shrink-0 text-xs text-muted-foreground">{designer.pieces.length}</span>
                            </button>
                          ))}
                        </div>
                      ))}
                    </div>
                  </aside>
                  <section className="min-h-0 overflow-y-auto p-5" aria-label={activeDesigner ? `Pieces by ${activeDesigner.name}` : "Catalogue pieces"}>
                    {activeDesigner ? (
                      <>
                        <div className="mb-4 flex items-baseline justify-between gap-4">
                          <h3 className="font-display text-lg text-foreground">{activeDesigner.name}</h3>
                          <p className="shrink-0 font-body text-xs text-muted-foreground">{activeDesigner.pieces.length} piece{activeDesigner.pieces.length === 1 ? "" : "s"}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                          {activeDesigner.pieces.map((option) => (
                            <button
                              key={option.id}
                              type="button"
                              className={`group relative overflow-hidden rounded-md border bg-background text-left transition-colors hover:border-foreground ${pick?.id === option.id ? "border-foreground" : "border-border"}`}
                              onClick={() => void choose(option)}
                            >
                              <div className="aspect-[4/3] w-full bg-muted/40 p-2">
                                {option.imageUrl ? (
                                  <img src={option.imageUrl} alt={option.title} loading="lazy" className="h-full w-full object-contain" />
                                ) : (
                                  <span className="flex h-full items-center justify-center font-body text-xs text-muted-foreground">No catalogue photo</span>
                                )}
                              </div>
                              <div className="flex items-start justify-between gap-2 p-3">
                                <span className="font-body text-sm leading-snug text-foreground">{option.title}</span>
                                {pick?.id === option.id ? <Check className="h-4 w-4 shrink-0" aria-label="Currently selected" /> : null}
                              </div>
                            </button>
                          ))}
                        </div>
                      </>
                    ) : !catalogue.isLoading && !catalogue.isError ? <p className="py-16 text-center font-body text-sm text-muted-foreground">Choose a designer to see their pieces.</p> : null}
                  </section>
                </div>
              </DialogContent>
            </Dialog>
          </Field>

          <Field id="dispatch-subject" label="Subject line">
            <Input id="dispatch-subject" value={content.subject} onChange={set("subject")} maxLength={dispatchLimit("subject")} />
          </Field>
          <Field id="dispatch-issue" label="Issue label" hint="For example: DISPATCH NO. 14 · COLLECTIBLE OBJECTS">
            <Input id="dispatch-issue" value={content.issueLabel} onChange={set("issueLabel")} maxLength={dispatchLimit("issueLabel")} />
          </Field>
          <Field id="dispatch-note" label="Curatorial note" hint="Three or four short sentences. Leave a blank line to start a new paragraph.">
            <Textarea id="dispatch-note" rows={6} value={content.curatorialNote} onChange={set("curatorialNote")} maxLength={dispatchLimit("curatorialNote")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="dispatch-lead" label="Lead time">
              <Input id="dispatch-lead" value={content.leadTime} onChange={set("leadTime")} maxLength={dispatchLimit("leadTime")} />
            </Field>
            <Field id="dispatch-edition" label="Edition note">
              <Input id="dispatch-edition" value={content.edition} onChange={set("edition")} maxLength={dispatchLimit("edition")} />
            </Field>
          </div>

          <details className="rounded-md border border-border px-4 py-3">
            <summary className="cursor-pointer font-body text-sm text-foreground">Piece and designer details</summary>
            <div className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="dispatch-title" label="Piece title"><Input id="dispatch-title" value={content.productTitle} onChange={set("productTitle")} maxLength={dispatchLimit("productTitle")} /></Field>
                <Field id="dispatch-designer" label="Designer name"><Input id="dispatch-designer" value={content.designerName} onChange={set("designerName")} maxLength={dispatchLimit("designerName")} /></Field>
              </div>
              <Field id="dispatch-materials" label="Materials"><Input id="dispatch-materials" value={content.materials} onChange={set("materials")} maxLength={dispatchLimit("materials")} /></Field>
              <Field id="dispatch-dimensions" label="Dimensions"><Input id="dispatch-dimensions" value={content.dimensions} onChange={set("dimensions")} maxLength={dispatchLimit("dimensions")} /></Field>
              <Field id="dispatch-caption" label="Hero caption"><Input id="dispatch-caption" value={content.heroCaption} onChange={set("heroCaption")} maxLength={dispatchLimit("heroCaption")} /></Field>
              <Field id="dispatch-hero" label="Hero image address"><Input id="dispatch-hero" value={content.heroImage} onChange={set("heroImage")} /></Field>
              <Field id="dispatch-detail1" label="Gallery image 1"><Input id="dispatch-detail1" value={content.detailImage} onChange={set("detailImage")} /></Field>
              <Field id="dispatch-detail2" label="Gallery image 2"><Input id="dispatch-detail2" value={content.detailImage2} onChange={set("detailImage2")} /></Field>
              <Field id="dispatch-detail3" label="Gallery image 3"><Input id="dispatch-detail3" value={content.detailImage3} onChange={set("detailImage3")} /></Field>
              <div className="space-y-1.5">
                <p className="font-body text-xs uppercase tracking-[0.14em] text-muted-foreground">Finish samples</p>
                <p className="font-body text-sm text-foreground" data-testid="dispatch-swatches">
                  {dispatchSwatches(content).map((swatch) => swatch.name).join(" · ") || "None recorded for this piece; the Materials text is shown instead."}
                </p>
                <p className="font-body text-xs text-muted-foreground">Taken from the piece's product page when you choose it.</p>
              </div>
              <Field id="dispatch-portrait" label="Designer portrait address"><Input id="dispatch-portrait" value={content.designerPortrait} onChange={set("designerPortrait")} /></Field>
              <Field id="dispatch-bio" label="Designer bio" hint="About three lines.">
                <Textarea id="dispatch-bio" rows={4} value={content.designerBio} onChange={set("designerBio")} maxLength={dispatchLimit("designerBio")} />
              </Field>
              <Field id="dispatch-url" label="Product page"><Input id="dispatch-url" value={content.productUrl} onChange={set("productUrl")} /></Field>
            </div>
          </details>

          <div className="space-y-3 rounded-md border border-border px-4 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-body text-sm text-foreground">Recipients</span>
              <Badge variant="secondary" data-testid="dispatch-recipient-count">
                {summary.isLoading ? "Counting…" : summary.isError ? "Count unavailable" : `${recipients} recipient${recipients === 1 ? "" : "s"}`}
              </Badge>
              {summary.isError ? <Button variant="link" size="sm" className="h-auto p-0" onClick={() => void summary.refetch()}>Retry</Button> : null}
            </div>
            <p className="font-body text-xs text-muted-foreground">Approved Trade members with Trade access, excluding anyone who unsubscribed or whose address bounced.</p>
            <label className="flex items-center gap-2 font-body text-sm text-foreground">
              <Checkbox checked={includeNewsletter} onCheckedChange={(value) => setIncludeNewsletter(value === true)} />
              Include Newsletter Subscribers{summary.data ? ` (+${extra})` : ""}
            </label>
          </div>

          <div className="space-y-3 rounded-md border border-border px-4 py-4">
            <div className="flex flex-wrap items-center gap-2">
              <CalendarClock className="h-4 w-4 text-muted-foreground" />
              <span className="font-body text-sm text-foreground">Upcoming dispatches</span>
              <Badge variant="secondary" data-testid="dispatch-schedule-status">
                {schedule.isLoading ? "Checking…" : schedule.isError ? "Unavailable" : !schedule.data?.enabled ? "Not enabled" : `${schedule.data.queue.length} queued`}
              </Badge>
            </div>
            <p className="font-body text-xs text-muted-foreground">Each Tuesday between 09:00 and 09:59 Singapore time sends the next queued piece once. Add weeks, change a Tuesday, refresh a piece from its current product page, or remove it; an empty queue sends nothing.</p>
            {schedule.data?.queue.length ? (
              <ol className="divide-y divide-border border-y border-border" aria-label="Queued dispatches">
                {schedule.data.queue.map((item) => (
                  <li key={item.id} className="flex items-start gap-3 py-3" data-testid="dispatch-queue-item">
                    <div className="min-w-0 flex-1">
                      <Input
                        type="date"
                        aria-label={`Date for ${item.productTitle}`}
                        className="h-8 w-[150px] font-body text-xs"
                        value={item.scheduledFor}
                        disabled={busy || item.status !== "queued"}
                        onChange={(event) => {
                          const scheduledFor = event.target.value;
                          if (!scheduledFor) return;
                          if (new Date(`${scheduledFor}T00:00:00.000Z`).getUTCDay() !== 2) {
                            setNotice({ tone: "error", text: "Dispatches can be scheduled only on Tuesdays." });
                            void queryClient.invalidateQueries({ queryKey: ["trade-dispatch-schedule"] });
                            return;
                          }
                          rescheduleQueue.mutate({ id: item.id, scheduledFor });
                        }}
                      />
                      <p className="mt-0.5 font-body text-sm text-foreground">{item.productTitle}</p>
                      <p className="font-body text-xs text-muted-foreground">{item.designerName}{item.status === "sending" ? " · Send in progress" : ""}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {item.pickId ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 px-2 font-body text-xs"
                          aria-label={`Refresh ${item.productTitle} from product page`}
                          disabled={busy || item.status !== "queued"}
                          onClick={() => refreshQueue.mutate(item)}
                        >
                          {refreshQueue.isPending && refreshQueue.variables?.id === item.id
                            ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                            : <RefreshCw className="mr-1 h-3.5 w-3.5" />}
                          Refresh
                        </Button>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 font-body text-xs"
                        aria-label={`Send test email of ${item.productTitle}`}
                        disabled={busy || !testEmail.includes("@")}
                        onClick={() => test.mutate(item)}
                      >
                        {test.isPending && test.variables?.id === item.id
                          ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                          : <Send className="mr-1 h-3.5 w-3.5" />}
                        Test
                      </Button>
                      <Button variant="ghost" size="icon" aria-label={`Remove ${item.productTitle} from queue`} disabled={busy || item.status !== "queued"} onClick={() => removeQueue.mutate(item.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ol>
            ) : schedule.data?.enabled ? <p className="font-body text-xs text-muted-foreground">No upcoming pieces. Nothing will be sent until you add one.</p> : null}
            {schedule.isError ? <Button variant="link" size="sm" className="h-auto p-0" onClick={() => void schedule.refetch()}>Retry</Button> : null}
            <Button variant="outline" className="w-full" disabled={!ready || busy || !recipients} onClick={() => setScheduleConfirmOpen(true)}>
              {saveSchedule.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Add to Weekly Queue
            </Button>
          </div>

          <div className="min-h-[2.75rem]" role="status" aria-live="polite">
            {notice ? (
              <p className={`font-body text-sm ${notice.tone === "ok" ? "text-foreground" : "text-destructive"}`}>{notice.text}</p>
            ) : !ready && pick ? (
              <p className="font-body text-sm text-destructive">{tooLarge ? "The email is too large; shorten the copy." : checked.errors[0]}</p>
            ) : null}
          </div>

          <div className="space-y-3">
            <div className="flex gap-2">
              <Input type="email" aria-label="Test email address" placeholder="you@maisonaffluency.com" value={testEmail} onChange={(event) => setTestEmail(event.target.value)} />
              <Button variant="outline" className="shrink-0" disabled={!ready || busy || !testEmail.includes("@")} onClick={() => test.mutate(undefined)}>
                {test.isPending && !test.variables ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Send Test Email to Me
              </Button>
            </div>
            {!ready && !pick ? (
              <p className="font-body text-xs text-muted-foreground" data-testid="dispatch-test-hint">
                This button tests the piece being composed above; choose a designer and a piece first. To test a piece already in the queue, use Test beside it.
              </p>
            ) : null}
            <Button className="w-full" disabled={!ready || busy || !recipients} onClick={() => setConfirmOpen(true)}>
              {send.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Send Weekly Dispatch to Trade Members
            </Button>
          </div>
        </section>

        <section aria-label="Live email preview" className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1 rounded-md border border-border p-1">
              <Button size="sm" variant={device === "desktop" ? "secondary" : "ghost"} aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}><Monitor className="mr-1.5 h-4 w-4" />Desktop 600px</Button>
              <Button size="sm" variant={device === "mobile" ? "secondary" : "ghost"} aria-pressed={device === "mobile"} onClick={() => setDevice("mobile")}><Smartphone className="mr-1.5 h-4 w-4" />Mobile 375px</Button>
            </div>
            <span className={`font-body text-xs ${tooLarge ? "text-destructive" : "text-muted-foreground"}`} data-testid="dispatch-size">
              {(bytes / 1024).toFixed(1)} KB of 65 KB
            </span>
          </div>
          <div className="overflow-x-auto rounded-md border border-border bg-muted/40 p-2">
            {pick || content.productTitle ? (
              <iframe
                title="Email preview"
                data-testid="dispatch-preview"
                sandbox="allow-popups allow-popups-to-escape-sandbox"
                srcDoc={html.replace("<head>", '<head><base target="_blank">')}
                className="mx-auto block h-[1100px] border-0 bg-white"
                style={{ width: device === "desktop" ? 624 : 375 }}
              />
            ) : (
              <p className="py-24 text-center font-body text-sm text-muted-foreground">Choose a piece to see the email.</p>
            )}
          </div>
        </section>
      </div>

      <section aria-label="Recent dispatches" className="mt-12">
        <h2 className="mb-3 font-display text-lg text-foreground">Recent dispatches</h2>
        {history.isError ? <p className="font-body text-sm text-destructive">The dispatch log could not be loaded.</p> : null}
        {history.data && history.data.length === 0 ? <p className="font-body text-sm text-muted-foreground">Nothing sent yet.</p> : null}
        {history.data && history.data.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full font-body text-sm">
              <thead><tr className="border-b border-border text-left text-xs uppercase tracking-[0.12em] text-muted-foreground">
                <th className="py-2 pr-4 font-normal">Date</th><th className="py-2 pr-4 font-normal">Piece</th><th className="py-2 pr-4 font-normal">Subject</th><th className="py-2 pr-4 font-normal">Recipients</th><th className="py-2 font-normal">Result</th>
              </tr></thead>
              <tbody>
                {history.data.map((row) => (
                  <tr key={row.id} className="border-b border-border/60">
                    <td className="py-2 pr-4 whitespace-nowrap">{new Date(row.created_at).toLocaleString()}</td>
                    <td className="py-2 pr-4">{row.product_title} — {row.designer_name}</td>
                    <td className="py-2 pr-4">{row.subject}</td>
                    <td className="py-2 pr-4">{row.recipient_count}</td>
                    <td className="py-2">{row.status === "sending" ? "Not confirmed" : `${row.sent_count} sent${row.failed_count ? `, ${row.failed_count} failed` : ""}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Send this dispatch to {recipients} recipient{recipients === 1 ? "" : "s"}?</AlertDialogTitle>
            <AlertDialogDescription>
              “{checked.content.subject}” will be emailed now to approved Trade members{includeNewsletter ? " and newsletter subscribers" : ""}. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => send.mutate()}>Send dispatch</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={scheduleConfirmOpen} onOpenChange={setScheduleConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Add this dispatch to the weekly queue?</AlertDialogTitle>
            <AlertDialogDescription>
              “{checked.content.subject}” will take the next available Tuesday after the pieces already queued, sending between 09:00 and 09:59 Singapore time to approved Trade members{includeNewsletter ? " and newsletter subscribers" : ""}. The current audience is {recipients} recipient{recipients === 1 ? "" : "s"}. No email will be sent now.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => saveSchedule.mutate()}>Add to queue</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
