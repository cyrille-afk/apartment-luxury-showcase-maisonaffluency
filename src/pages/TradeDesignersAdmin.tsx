import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState, useMemo, useCallback, Fragment, useEffect, useRef } from "react";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import { cn } from "@/lib/utils";
import { priceRugVariantFromLabel, isRugCategory } from "@/lib/rugPricing";
import { Helmet } from "react-helmet-async";
import { Link } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Navigate } from "@/lib/router-compat";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Search, Save, ChevronDown, ChevronUp, ExternalLink, Eye, EyeOff, Plus, Trash2, GripVertical, BookOpen, Monitor, Smartphone, AlertTriangle, Instagram, Wand2, Loader2, X, FileDown, ArrowUp, ArrowDown, Copy, Gem, Lock, LockOpen, PanelsTopLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { lazy, Suspense } from "react";
import CloudUpload from "@/components/trade/CloudUpload";
import LegendPreview from "@/components/admin/LegendPreview";
import CsvBulkUpload from "@/components/admin/CsvBulkUpload";
import BiographyToolbar from "@/components/admin/BiographyToolbar";
import DesignerCompletenessAudit from "@/components/admin/DesignerCompletenessAudit";
import CatalogueSpecAudit from "@/components/admin/CatalogueSpecAudit";
import GalleryThumbnailsEditor from "@/components/admin/GalleryThumbnailsEditor";
import BulkUrlPaste from "@/components/admin/BulkUrlPaste";
import CratesEditor from "@/components/admin/CratesEditor";


import SlugHealthBadge, { useSlugHealthMap } from "@/components/admin/SlugHealthBadge";
import VariantPreviewPanel from "@/components/admin/VariantPreviewPanel";
import ProductFabricsPanel from "@/components/admin/ProductFabricsPanel";
import SwatchSyncDialog from "@/components/admin/SwatchSyncDialog";
import { CuratorPickHistoryDialog, DeletedPicksDialog } from "@/components/admin/CuratorPickHistory";
import { History } from "lucide-react";
import MakerSelect from "@/components/admin/MakerSelect";

// Pilot: surface inline Fabrics & Finishes editor only for these picks for now.
const FABRICS_PANEL_PILOT_PICK_IDS = new Set<string>([
  "0d33b077-dc1a-4aed-bc8e-86dd2884b2dd", // Jean-Michel Frank — Transat c. 1929
  "1547d5cf-ccf4-4ea5-b28a-40cedea1d6c2", // ECART — Wolf Armchair
  "fc3a68b1-65cd-4d6f-941c-b8a2451dd064", // ECART — Corbeille Sofa c. 1923
  "9baeef6c-d0fa-4789-ac9d-2703209486dd", // Paul László — Carmelina Chair c. 1947
  "b1534548-cba8-4df4-b6fb-616f802b7bd2", // Paul László — Rodeo Chair c. 1947
  "d423e61c-baac-4e9e-af3d-f80b82b6726a", // Jean-Michel Frank — Croisillon Lamp (Wood) c. 1924
  "99f811c1-8fa5-4dda-a926-a35de571c606", // Jean-Michel Frank — Croisillon Lamp (Brass) c. 1924
]);
import { variantImageKey } from "@/lib/variantImageMap";
import BiographyPdfButton from "@/components/BiographyPdfButton";
import { applyCuratorPickOrder, sortCuratorPicks } from "@/lib/curatorPickSort";
import { sanitizeBiographyCitations } from "@/lib/sanitizeBiographyCitations";
import { lastNameInitial, sortNameKey } from "@/lib/nameFormat";
import { recoverDesignerEditorDraft } from "./designerEditorRecovery";
import AdminPriceHistory from "@/components/admin/AdminPriceHistory";
import { priceDifferences, startPriceAttempt, finishPriceAttempt, type PriceSnapshot } from "@/lib/adminPriceHistory";
import { completePriceSave, PRICE_EDITOR_FIELDS, type PriceSaveState } from "@/lib/priceSaveFeedback";
import { translateDesignerProfilesToChinese, type DesignerTranslationProgress } from "@/lib/designerContentTranslationBatch";

const EditorialBiography = lazy(() => import("@/components/EditorialBiography"));

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const INITIAL_DESIGNER_ROWS = 60;

/** Small helper: type L × W × H in cm, auto-compute CBM (m³). */
function DimsToCbm({ onCompute }: { onCompute: (cbm: number) => void }) {
  const frenchCopy = useFrenchCopy();
  const [l, setL] = useState("");
  const [w, setW] = useState("");
  const [h, setH] = useState("");
  const compute = (lv: string, wv: string, hv: string) => {
    const ln = parseFloat(lv), wn = parseFloat(wv), hn = parseFloat(hv);
    if ([ln, wn, hn].every((x) => Number.isFinite(x) && x > 0)) {
      const cbm = Math.round((ln * wn * hn) / 1_000_000 * 1000) / 1000;
      onCompute(cbm);
    }
  };
  const cbmPreview = (() => {
    const ln = parseFloat(l), wn = parseFloat(w), hn = parseFloat(h);
    if ([ln, wn, hn].every((x) => Number.isFinite(x) && x > 0)) {
      return (Math.round((ln * wn * hn) / 1_000_000 * 1000) / 1000).toFixed(3);
    }
    return null;
  })();
  return (
    <div className="flex items-center gap-1.5 mt-1">
      <Input type="number" step="0.1" value={l} placeholder={frenchCopy("L")}
        onChange={(e) => { setL(e.target.value); compute(e.target.value, w, h); }}
        className="text-xs h-9" />
      <span className="text-xs text-muted-foreground">×</span>
      <Input type="number" step="0.1" value={w} placeholder={frenchCopy("W")}
        onChange={(e) => { setW(e.target.value); compute(l, e.target.value, h); }}
        className="text-xs h-9" />
      <span className="text-xs text-muted-foreground">×</span>
      <Input type="number" step="0.1" value={h} placeholder={frenchCopy("H")}
        onChange={(e) => { setH(e.target.value); compute(l, w, e.target.value); }}
        className="text-xs h-9" />
      <span className="text-[10px] text-muted-foreground whitespace-nowrap"> <FrenchText text={"cm"} /> {cbmPreview ? `→ ${cbmPreview} m³` : ""}
      </span>
    </div>
  );
}


const parseBiographyMediaEntry = (entry: string) => {
  const rawSegments = entry.split("|");
  const url = (rawSegments[0] || "").trim();
  const hasMetadata = rawSegments.length > 2;
  const caption = rawSegments.length > 1
    ? rawSegments[1]
        .replace(/^ /, "")
        .replace(hasMetadata ? / $/ : /$^/, "")
    : "";

  return {
    url,
    caption,
    metadata: rawSegments.slice(2).map((segment) => segment.trim()),
  };
};

const serializeBiographyMediaEntry = (url: string, caption: string, metadata: string[] = []) => {
  const parts = [url.trim()];

  if (caption !== "" || metadata.length > 0) {
    parts.push(caption);
  }

  parts.push(...metadata.map((segment) => segment.trim()));

  while (parts.length > 1 && parts[parts.length - 1] === "") parts.pop();

  return parts.join(" | ");
};

/** Inline heritage slide manager for each designer */
function HeritageSlideManager({ designerId }: { designerId: string }) {
  const frenchCopy = useFrenchCopy();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [slides, setSlides] = useState<{ id: string; image_url: string; caption: string | null; sort_order: number }[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [urlInput, setUrlInput] = useState("");

  useEffect(() => {
    supabase
      .from("designer_heritage_slides" as any)
      .select("*")
      .eq("designer_id", designerId)
      .order("sort_order", { ascending: true })
      .then(({ data }) => {
        setSlides((data as any[]) || []);
        setLoaded(true);
      });
  }, [designerId]);

  const addSlide = async (url: string) => {
    const order = slides.length;
    const { data, error } = await (supabase.from("designer_heritage_slides" as any) as any)
      .insert({ designer_id: designerId, image_url: url, sort_order: order })
      .select()
      .single();
    if (error) {
      toast({ title: frenchCopy("Could not add slide"), description: error.message, variant: "destructive" });
    } else if (data) {
      setSlides((prev) => [...prev, data as any]);
    }
  };

  const handleUpload = async (urls: string[]) => {
    for (const url of urls) {
      await addSlide(url);
    }
    queryClient.invalidateQueries({ queryKey: ["heritage-slides", designerId] });
  };

  const handleAddUrl = async () => {
    const url = urlInput.trim();
    if (!url) return;
    if (!/^https:\/\//i.test(url)) {
      toast({ title: frenchCopy("Invalid URL"), description: frenchCopy("Paste a full https:// image URL (e.g. a Cloudinary link)."), variant: "destructive" });
      return;
    }
    await addSlide(url);
    setUrlInput("");
    queryClient.invalidateQueries({ queryKey: ["heritage-slides", designerId] });
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this heritage slide? This action cannot be undone.")) return;
    await (supabase.from("designer_heritage_slides" as any) as any).delete().eq("id", id);
    setSlides((prev) => prev.filter((s) => s.id !== id));
    queryClient.invalidateQueries({ queryKey: ["heritage-slides", designerId] });
  };

  const handleCaptionChange = async (id: string, caption: string) => {
    setSlides((prev) => prev.map((s) => (s.id === id ? { ...s, caption: caption || null } : s)));
    await (supabase.from("designer_heritage_slides" as any) as any).update({ caption: caption || null }).eq("id", id);
  };

  if (!loaded) return null;

  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider"> <FrenchText text={"Heritage Slides"} /> <span className="normal-case font-normal"><FrenchText text={"(5–7 historical photos shown as a slider between paragraphs)"} /></span>
      </label>
      <div className="mt-2 space-y-2">
        {slides.map((slide) => (
          <div key={slide.id} className="flex items-start gap-2">
            <img src={slide.image_url} alt="" className="w-16 h-10 object-cover rounded shrink-0 bg-muted" />
            <Input
              value={slide.caption || ""}
              onChange={(e) => handleCaptionChange(slide.id, e.target.value)}
              placeholder={frenchCopy("Caption (optional)")}
              className="text-xs flex-1"
            />
            <button
              onClick={() => handleDelete(slide.id)}
              className="text-muted-foreground hover:text-destructive transition-colors p-1 mt-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        <div className="flex items-center gap-2">
          <Input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAddUrl(); } }}
            placeholder={frenchCopy("Paste image URL (Cloudinary, …)")}
            className="text-xs flex-1"
          />
          <button
            type="button"
            onClick={handleAddUrl}
            className="px-3 py-2 border border-border rounded-md text-xs text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors shrink-0"
          > <FrenchText text={"Add URL"} /> </button>
        </div>
        <CloudUpload
          folder="heritage-slides"
          accept="image/*"
          multiple
          label="Upload heritage photos"
          onUpload={handleUpload}
        />
      </div>
    </div>
  );
}

/** Inline Curator Picks manager for each designer */
const IMMEDIATE_PICK_AUTOSAVE_FIELDS = new Set<string>(["title", "trade_only"]);

// Pickup details are shared across a designer's whole catalogue: saving one
// pick's pickup address/country/postcode applies it to every pick of that
// designer (the mirror trigger propagates to trade_products).
const PICKUP_SHARED_FIELDS = new Set(["pickup_address", "pickup_country", "pickup_postcode"]);

function CuratorPicksManager({ designerId, designerName, designerSlug }: { designerId: string; designerName?: string; designerSlug?: string }) {
  const frenchCopy = useFrenchCopy();
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  type PdfEntry = { label: string; url: string; filename?: string };
  type Pick = {
    id: string; designer_id: string; image_url: string; hover_image_url: string | null;
    gallery_images: string[] | null;
    title: string; subtitle: string | null; category: string | null; subcategory: string | null;
    materials: string | null; materials_description: string | null; dimensions: string | null; description: string | null;
    edition: string | null; photo_credit: string | null; pdf_url: string | null; trade_only: boolean;
    hidden_in_studio: boolean;
    pdf_filename: string | null; pdf_urls: PdfEntry[] | null; currency: string; trade_price_cents: number | null;
    price_per_sqm_cents: number | null;
    price_prefix: string | null; sort_order: number; created_at: string;
    size_variants: { label?: string; base?: string; top?: string; price_cents: number }[] | null;
    variant_placeholder: string | null;
    base_axis_label: string | null;
    top_axis_label: string | null;
    wood_label_override: string | null;
    variant_image_map: Record<string, number> | null;
    pack_cbm: number | null;
    pack_weight_kg: number | null;
    pack_carton_count: number | null;
    default_ship_mode: string | null;
    pickup_country: string | null;
    pickup_postcode: string | null;
    pickup_address: string | null;
  };
  const [picks, setPicks] = useState<Pick[]>([]);
  const [priceSaveStates, setPriceSaveStates] = useState<Record<string, PriceSaveState>>({});
  const priceRevisions = useRef<Record<string, number>>({});
  const unsavedPriceValues = useRef(new Map<string, { id: string; field: string; value: any }>());
  const [historyPickId, setHistoryPickId] = useState<string | null>(null);
  const [deletedOpen, setDeletedOpen] = useState(false);
  const [syncPickId, setSyncPickId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const expandedPickStorageKey = `designer_editor_expanded_pick_v1::${designerId}`;
  const [expandedPickId, setExpandedPickIdState] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try { return sessionStorage.getItem(expandedPickStorageKey); } catch { return null; }
  });
  const setExpandedPickId = useCallback((value: string | null | ((prev: string | null) => string | null)) => {
    setExpandedPickIdState((prev) => {
      const next = typeof value === "function" ? (value as (p: string | null) => string | null)(prev) : value;
      try {
        if (next) sessionStorage.setItem(expandedPickStorageKey, next);
        else sessionStorage.removeItem(expandedPickStorageKey);
      } catch { /* ignore */ }
      return next;
    });
  }, [expandedPickStorageKey]);

  // Bulk Studio Mode visibility: per-row selection + one UPDATE for the set.
  const [selectedPickIds, setSelectedPickIds] = useState<Set<string>>(new Set());
  const [bulkStudioBusy, setBulkStudioBusy] = useState(false);

  const togglePickSelected = useCallback((id: string, checked: boolean) => {
    setSelectedPickIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const loadPicks = useCallback(async () => {
    const { data, error } = await applyCuratorPickOrder(
      supabase
        .from("designer_curator_picks")
        .select("*")
        .eq("designer_id", designerId)
    );

    if (error) {
      toast({ title: frenchCopy("Failed to load picks"), description: error.message, variant: "destructive" });
      setLoaded(true);
      return;
    }

    let merged = ((data as any[]) || []);

    // Arnold Madsen owns no picks of his own: his portrait surfaces Dagmar's
    // pieces explicitly attributed to him (subtitle "Arnold Madsen"), so his
    // editor mirrors those same rows from Dagmar's list (tagged "via Dagmar").
    if (designerSlug === "arnold-madsen") {
      const { data: dagmar } = await supabase
        .from("designers")
        .select("id")
        .eq("slug", "dagmar-london")
        .maybeSingle();
      if (dagmar?.id) {
        const { data: attributed } = await applyCuratorPickOrder(
          supabase
            .from("designer_curator_picks")
            .select("*")
            .eq("designer_id", dagmar.id)
            .ilike("subtitle", "Arnold Madsen%")
        );
        const ownIds = new Set(merged.map((p) => p.id));
        merged = [
          ...merged,
          ...(((attributed as any[]) || [])
            .filter((p) => !ownIds.has(p.id))
            .map((p) => ({ ...p, _via: "Dagmar" }))),
        ];
      }
    }

    setPicks(sortCuratorPicks(merged) as any);
    setLoaded(true);
  }, [designerId, designerSlug, toast]);

  useEffect(() => {
    void loadPicks();
  }, [loadPicks]);

  const didRestorePickScrollRef = useRef(false);
  const scrollStorageKey = `designer_editor_scroll_v1::${designerId}`;
  useEffect(() => {
    if (!loaded || didRestorePickScrollRef.current) return;
    // Priority 1: restore the exact saved window scroll position for this
    // designer. An expanded pick card is very tall, so centering it would
    // dump you into the middle (variants) instead of where you were.
    let savedY: number | null = null;
    try {
      const raw = sessionStorage.getItem(scrollStorageKey);
      if (raw) savedY = Number(raw);
    } catch { /* ignore */ }
    if (savedY != null && !Number.isNaN(savedY) && savedY > 0) {
      didRestorePickScrollRef.current = true;
      // Expand the rendered window so the document is tall enough for the
      // saved scroll position; otherwise scrollTo clamps to the short page.
      setVisiblePicksCount((n) => Math.max(n, picks.length));
      requestAnimationFrame(() =>
        requestAnimationFrame(() =>
          window.scrollTo({ top: savedY!, behavior: "instant" as ScrollBehavior }),
        ),
      );
      return;
    }
    // Priority 2: no saved position — align the expanded pick's top edge.
    if (expandedPickId) {
      const el = document.querySelector(`[data-pick-row-id="${expandedPickId}"]`);
      if (el) {
        didRestorePickScrollRef.current = true;
        requestAnimationFrame(() => el.scrollIntoView({ block: "start", behavior: "auto" }));
      }
    }
  }, [loaded, expandedPickId, picks.length, scrollStorageKey]);


  // Persist window scroll position per designer (throttled via rAF) so
  // switching designers and coming back lands you where you left off.
  useEffect(() => {
    if (!loaded) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        try { sessionStorage.setItem(scrollStorageKey, String(window.scrollY)); } catch { /* ignore */ }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [loaded, scrollStorageKey]);

  const handleAdd = async () => {
    const order = picks.length;
    // New items inherit the designer's saved pickup details from any sibling
    // pick that has them, even before packing dimensions are entered.
    const donor = picks.find((p: any) => p.pickup_address || p.pickup_country || p.pickup_postcode) as any;
    const inherited = donor
      ? {
          pickup_address: donor.pickup_address || null,
          pickup_country: donor.pickup_country || null,
          pickup_postcode: donor.pickup_postcode || null,
        }
      : {};
    const { data, error } = await supabase
      .from("designer_curator_picks")
      .insert({ designer_id: designerId, title: "Untitled Piece", image_url: "", sort_order: order, trade_only: true, ...inherited } as any)
      .select()
      .single();
    if (error) {
      toast({ title: frenchCopy("Failed to add pick"), description: error.message, variant: "destructive" });
    } else if (data) {
      setPicks((prev) => [...prev, data as any]);
      setExpandedPickId((data as any).id);
      queryClient.invalidateQueries({ queryKey: ["admin-public-picks-counts"] });
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this curator pick? You can bring it back later from \"Deleted products\".")) return;
    const { data, error } = await supabase
      .from("designer_curator_picks")
      .delete()
      .eq("id", id)
      .select("id")
      .maybeSingle();

    if (error) {
      toast({ title: frenchCopy("Delete failed"), description: error.message, variant: "destructive" });
      return;
    }

    if (!data) {
      toast({
        title: frenchCopy("Delete did not persist"),
        description: frenchCopy("This pick was removed from the editor view, but not from the backend. The list has been refreshed."),
        variant: "destructive",
      });
      await loadPicks();
      return;
    }

    setPicks((prev) => prev.filter((p) => p.id !== id));
    setExpandedPickId((prev) => (prev === id ? null : prev));
    queryClient.invalidateQueries({ queryKey: ["admin-public-picks-counts"] });
    toast({ title: frenchCopy("Pick deleted") });
  };

  // Debounced autosave: coalesce rapid keystrokes per (pick, field) into a
  // single UPDATE 600ms after the user stops typing. Cuts trigger-chain
  // pressure (audit log + mirror triggers) by ~10-20x on long text fields.
  const pendingWritesRef = useRef<Map<string, { id: string; field: string; value: any; timer: number }>>(new Map());

  // Writes to the same pick are chained so parallel field saves never queue
  // on the same row lock (which surfaced as "statement timeout"). A timeout
  // is retried once before the user sees an error.
  const pickWriteChainRef = useRef<Map<string, Promise<void>>>(new Map());

  const persistPickField = useCallback((id: string, field: string, value: any) => {
    const feedbackKey = `${id}::${field}`;
    const revision = priceRevisions.current[feedbackKey] ?? 0;
    const run = async () => {
      const isPrice = PRICE_EDITOR_FIELDS.has(field);
      if (isPrice) setPriceSaveStates((states) => {
        const current = states[feedbackKey];
        return current?.revision === revision ? { ...states, [feedbackKey]: { revision, status: "saving" } } : states;
      });
      let priceAttemptId: string | undefined;
      try {
      if (isPrice && user) {
        const { data: before, error: beforeError } = await supabase.from("designer_curator_picks")
          .select("title,currency,trade_price_cents,price_per_sqm_cents,size_variants").eq("id", id).maybeSingle();
        if (beforeError || !before) throw new Error("Could not verify the previous price");
        if (before) {
          const snapshot = before as unknown as PriceSnapshot;
          const changes = priceDifferences(snapshot, { ...snapshot, [field]: value });
          if (changes.length) priceAttemptId = startPriceAttempt({ userId: user.id, product: before.title, currency: before.currency || "EUR", changes });
        }
      }
      let durableId: string | undefined;
      if (isPrice) {
        durableId = priceAttemptId ?? crypto.randomUUID();
        const { error } = await supabase.rpc("begin_admin_price_save", { _id: durableId, _product_id: id, _field: field, _value: value });
        if (error) throw error;
      }
      const attempt = async () => {
        if (durableId) {
          const { data: result, error } = await supabase.rpc("commit_admin_price_save", { _id: durableId });
          if (error) return { data: null, error };
          const outcome = result as { status?: string; error_code?: string } | null;
          if (outcome?.status === "Saved") return { data: [{ id }], error: null };
          return { data: null, error: { code: outcome?.error_code ?? "UNCONFIRMED", message: outcome?.error_code === "40001" ? "This price changed elsewhere. Refresh the product before retrying." : "Price was not saved. Your edit is retained; retry when ready." } };
        }
        const query = supabase
          .from("designer_curator_picks")
          .update({ [field]: value } as any);
        return PICKUP_SHARED_FIELDS.has(field)
          ? query.eq("designer_id", designerId)
          : query.eq("id", id).select("id");
      };

      let { error, data } = await attempt();
      if (!durableId && error && (error.code === "57014" || /statement timeout/i.test(error.message))) {
        await new Promise((r) => setTimeout(r, 800));
        ({ error, data } = await attempt());
      }

      if (priceAttemptId) {
        finishPriceAttempt(priceAttemptId, error ? "Failed" : Array.isArray(data) && data.some((row) => row.id === id) ? "Saved" : "Unconfirmed");
        queryClient.invalidateQueries({ queryKey: ["admin-price-history"] });
      }
      if (durableId) queryClient.invalidateQueries({ queryKey: ["admin-price-history"] });
      if (isPrice) {
        const confirmed = !error && Array.isArray(data) && data.some((row) => row.id === id);
        setPriceSaveStates((states) => {
          const current = states[feedbackKey];
          return current ? { ...states, [feedbackKey]: completePriceSave(current, revision, confirmed, new Date().toISOString()) } : states;
        });
        if (confirmed && priceRevisions.current[feedbackKey] === revision) unsavedPriceValues.current.delete(feedbackKey);
      }

      if (error) {
        toast({ title: frenchCopy("Save failed"), description: error.message, variant: "destructive" });
        if (!isPrice) await loadPicks();
      } else if (["sort_order", "image_url", "hover_image_url", "is_hidden", "hidden_in_studio", "trade_only"].includes(field)) {
        queryClient.invalidateQueries({ queryKey: ["designer-picks"] });
        queryClient.invalidateQueries({ queryKey: ["designer-grouped-picks"] });
        queryClient.invalidateQueries({ queryKey: ["designer-attributed-picks"] });
        queryClient.invalidateQueries({ queryKey: ["trade-live-products"] });
      }
      } catch {
        if (priceAttemptId) finishPriceAttempt(priceAttemptId, "Unconfirmed");
        queryClient.invalidateQueries({ queryKey: ["admin-price-history"] });
        if (isPrice) toast({ title: frenchCopy("Price not confirmed saved"), description: frenchCopy("Your edit is retained. Check Price history and retry."), variant: "destructive" });
        if (isPrice) setPriceSaveStates((states) => {
          const current = states[feedbackKey];
          return current ? { ...states, [feedbackKey]: completePriceSave(current, revision, false, new Date().toISOString()) } : states;
        });
      }
    };
    const prev = pickWriteChainRef.current.get(id) ?? Promise.resolve();
    const next = prev.then(run, run);
    pickWriteChainRef.current.set(id, next);
    void next.finally(() => {
      if (pickWriteChainRef.current.get(id) === next) pickWriteChainRef.current.delete(id);
    });
    return next;
  }, [loadPicks, toast, queryClient, designerId, user]);

  const flushPendingWrites = useCallback(() => {
    const entries = Array.from(pendingWritesRef.current.values());
    pendingWritesRef.current.clear();
    entries.forEach((entry) => {
      window.clearTimeout(entry.timer);
      void persistPickField(entry.id, entry.field, entry.value);
    });
  }, [persistPickField]);

  // Flush any pending debounced writes before the page unloads or loses focus,
  // so a quick refresh after pasting (e.g. a gallery image URL) doesn't drop
  // the change. `visibilitychange` covers tab switch + mobile background;
  // `pagehide` is more reliable than `beforeunload` on iOS Safari.
  useEffect(() => {
    const onHide = () => flushPendingWrites();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushPendingWrites();
    };
    window.addEventListener("pagehide", onHide);
    window.addEventListener("beforeunload", onHide);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("beforeunload", onHide);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [flushPendingWrites]);

  const updateField = (id: string, field: string, value: any) => {
    if (PRICE_EDITOR_FIELDS.has(field)) {
      const key = `${id}::${field}`;
      const revision = (priceRevisions.current[key] ?? 0) + 1;
      priceRevisions.current[key] = revision;
      unsavedPriceValues.current.set(key, { id, field, value });
      setPriceSaveStates((states) => ({ ...states, [key]: { revision, status: "unsaved" } }));
    }
    const shared = PICKUP_SHARED_FIELDS.has(field);
    setPicks((prev) => prev.map((p) => (shared || p.id === id ? { ...p, [field]: value } : p)));
    const key = shared ? `designer::${field}` : `${id}::${field}`;
    const existing = pendingWritesRef.current.get(key);
    if (existing) {
      window.clearTimeout(existing.timer);
      pendingWritesRef.current.delete(key);
    }
    if (IMMEDIATE_PICK_AUTOSAVE_FIELDS.has(field)) {
      void persistPickField(id, field, value);
      return;
    }
    const timer = window.setTimeout(() => {
      const entry = pendingWritesRef.current.get(key);
      if (!entry) return;
      pendingWritesRef.current.delete(key);
      void persistPickField(entry.id, entry.field, entry.value);
    }, 600);
    pendingWritesRef.current.set(key, { id, field, value, timer });
  };

  const applyFieldToAll = async (field: string, value: any) => {
    setPicks((prev) => prev.map((p) => ({ ...p, [field]: value })));
    const { error } = await supabase
      .from("designer_curator_picks")
      .update({ [field]: value } as any)
      .eq("designer_id", designerId);
    if (error) {
      toast({ title: frenchCopy("Apply to all failed"), description: error.message, variant: "destructive" });
      await loadPicks();
      return;
    }
    toast({ title: `Applied ${field} to all ${picks.length} picks` });
  };

  const bulkSetStudioHidden = async (hidden: boolean) => {
    const ids = Array.from(selectedPickIds);
    if (ids.length === 0 || bulkStudioBusy) return;
    setBulkStudioBusy(true);
    const { error } = await supabase
      .from("designer_curator_picks")
      .update({ hidden_in_studio: hidden } as any)
      .in("id", ids);
    setBulkStudioBusy(false);
    if (error) {
      toast({ title: frenchCopy("Bulk update failed"), description: error.message, variant: "destructive" });
      return;
    }
    setPicks((prev) => prev.map((p) => (selectedPickIds.has(p.id) ? { ...p, hidden_in_studio: hidden } : p)));
    setSelectedPickIds(new Set());
    queryClient.invalidateQueries({ queryKey: ["trade-live-products"] });
    toast({
      title: hidden
        ? `${ids.length} piece${ids.length > 1 ? "s" : ""} hidden from Studio Mode`
        : `${ids.length} piece${ids.length > 1 ? "s" : ""} visible in Studio Mode`,
    });
  };


  const movePick = async (id: string, direction: -1 | 1) => {
    const idx = picks.findIndex((p) => p.id === id);
    if (idx < 0) return;
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= picks.length) return;
    const reordered = [...picks];
    [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
    const renumbered = reordered.map((p, i) => ({ ...p, sort_order: i }));
    setPicks(renumbered);
    await Promise.all(
      renumbered.map((p) =>
        supabase.from("designer_curator_picks").update({ sort_order: p.sort_order }).eq("id", p.id)
      )
    );
    queryClient.invalidateQueries({ queryKey: ["admin-public-picks-counts"] });
    queryClient.invalidateQueries({ queryKey: ["designer-picks"] });
    queryClient.invalidateQueries({ queryKey: ["designer-grouped-picks"] });
    queryClient.invalidateQueries({ queryKey: ["designer-attributed-picks"] });
    queryClient.invalidateQueries({ queryKey: ["trade-live-products"] });
  };

  const PICKS_PAGE_SIZE = 12;
  const [visiblePicksCount, setVisiblePicksCount] = useState(PICKS_PAGE_SIZE);
  // Reset visible window when the designer changes or picks reload.
  useEffect(() => {
    setVisiblePicksCount(PICKS_PAGE_SIZE);
  }, [designerId]);
  // If the user restored an expanded pick that lives beyond the current
  // window, widen the window so it actually renders.
  useEffect(() => {
    if (!expandedPickId) return;
    const idx = picks.findIndex((p) => p.id === expandedPickId);
    if (idx >= 0 && idx >= visiblePicksCount) {
      const next = Math.ceil((idx + 1) / PICKS_PAGE_SIZE) * PICKS_PAGE_SIZE;
      setVisiblePicksCount(next);
    }
  }, [expandedPickId, picks, visiblePicksCount]);

  const picksSentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const node = picksSentinelRef.current;
    if (!node) return;
    if (visiblePicksCount >= picks.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisiblePicksCount((n) => Math.min(n + PICKS_PAGE_SIZE, picks.length));
          }
        }
      },
      { rootMargin: "400px 0px" },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [visiblePicksCount, picks.length]);

  if (!loaded) return null;

  const visiblePicks = picks.slice(0, visiblePicksCount);
  const remainingPicks = Math.max(0, picks.length - visiblePicksCount);


  return (
    <div>
      <label className="block text-xs font-medium uppercase tracking-widest text-muted-foreground mb-1"> <FrenchText text={"Curators&apos; Picks ("} />{picks.length})
        {remainingPicks > 0 && (
          <span className="ml-2 normal-case tracking-normal text-muted-foreground/70"> <FrenchText text={"— showing"} /> {visiblePicks.length}
          </span>
        )}
      </label>
      {picks.length > 0 && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
            <Checkbox
              checked={
                selectedPickIds.size === 0
                  ? false
                  : selectedPickIds.size === picks.length
                    ? true
                    : "indeterminate"
              }
              onCheckedChange={(c) =>
                setSelectedPickIds(c === true ? new Set(picks.map((p) => p.id)) : new Set())
              }
            /> <FrenchText text={"Select all"} /> </label>
          {selectedPickIds.size > 0 && (
            <>
              <span className="text-[10px] text-muted-foreground">
                {selectedPickIds.size} <FrenchText text={"selected"} /> </span>
              <Button
                size="sm"
                variant="outline"
                className="h-6 px-2 text-[10px]"
                disabled={bulkStudioBusy}
                onClick={() => bulkSetStudioHidden(false)}
              > <FrenchText text={"Show in Studio Mode"} /> </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-6 px-2 text-[10px]"
                disabled={bulkStudioBusy}
                onClick={() => bulkSetStudioHidden(true)}
              > <FrenchText text={"Hide from Studio Mode"} /> </Button>
              <button
                type="button"
                className="text-[10px] text-muted-foreground transition-colors hover:text-foreground"
                onClick={() => setSelectedPickIds(new Set())}
              > <FrenchText text={"Clear"} /> </button>
            </>
          )}
        </div>
      )}
      <div className="mt-2 space-y-2">
        {visiblePicks.map((pick) => (
          <div key={pick.id} data-pick-row-id={pick.id} className={`rounded-md border border-border/60 p-2 ${(pick as any).is_hidden ? "opacity-60" : ""}`}>
            <div className="flex items-center gap-2">
              <Checkbox
                checked={selectedPickIds.has(pick.id)}
                onCheckedChange={(c) => togglePickSelected(pick.id, c === true)}
                aria-label={`Select ${pick.title || "piece"}`}
                className="shrink-0"
              />
              {pick.image_url && (
                <img src={pick.image_url} alt="" className="w-10 h-10 object-cover rounded shrink-0" />
              )}
              <span className="text-xs font-medium flex-1 truncate">
                {pick.title || "Untitled"}
                {(pick as any).is_hidden && <span className="ml-2 text-[10px] uppercase tracking-wider text-muted-foreground"><FrenchText text={"(hidden)"} /></span>}
                {(pick as any).hidden_in_studio && !(pick as any).is_hidden && <span className="ml-2 text-[10px] uppercase tracking-wider text-muted-foreground"><FrenchText text={"(studio off)"} /></span>}
              </span>
              {(pick.pdf_url || (pick.pdf_urls && pick.pdf_urls.length > 0)) && (
                <Badge variant="outline" className="text-[10px] border-[hsl(var(--pdf-red))]/40 text-[hsl(var(--pdf-red))]">
                  <FileDown className="w-2.5 h-2.5 mr-0.5" /> <FrenchText text={"PDF"} />{pick.pdf_urls && pick.pdf_urls.length > 1 ? ` ×${pick.pdf_urls.length}` : ''}
                </Badge>
              )}
              {pick.category && <Badge variant="outline" className="text-[10px]">{pick.category}</Badge>}
              {(pick as any)._via && (
                <Badge variant="outline" className="text-[10px]"><FrenchText text={"via"} /> {(pick as any)._via}</Badge>
              )}
              {(() => {
                const idx = picks.findIndex((p) => p.id === pick.id);
                return (
                  <>
                    <button
                      onClick={() => movePick(pick.id, -1)}
                      disabled={idx <= 0}
                      title={frenchCopy("Move up")}
                      className="text-muted-foreground hover:text-foreground transition-colors p-1 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => movePick(pick.id, 1)}
                      disabled={idx >= picks.length - 1}
                      title={frenchCopy("Move down")}
                      className="text-muted-foreground hover:text-foreground transition-colors p-1 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </>
                );
              })()}
              <button
                onClick={() => updateField(pick.id, "is_hidden", !(pick as any).is_hidden)}
                title={(pick as any).is_hidden ? frenchCopy("Show on galleries") : frenchCopy("Hide from galleries")}
                className="text-muted-foreground hover:text-foreground transition-colors p-1"
              >
                {(pick as any).is_hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  updateField(pick.id, "trade_only", !pick.trade_only);
                  queryClient.invalidateQueries({ queryKey: ["admin-public-picks-counts"] });
                }}
                aria-label={`${pick.title || "Piece"}: ${pick.trade_only ? frenchCopy("Trade Only; publish publicly") : frenchCopy("Public; make Trade Only")}`}
                title={pick.trade_only ? frenchCopy("Trade Only — hidden from visitors. Click to publish this product only.") : frenchCopy("Public — visible to visitors and Trade. Click to make this product Trade Only.")}
                className={`inline-flex h-7 shrink-0 items-center gap-1 rounded border border-border/60 px-2 text-[9px] uppercase tracking-wider transition-colors ${pick.trade_only ? "text-primary hover:text-foreground" : "text-foreground hover:text-primary"}`}
              >
                {pick.trade_only ? <Lock className="w-3.5 h-3.5" /> : <LockOpen className="w-3 h-3" />}
                <span>{pick.trade_only ? frenchCopy("Trade Only") : frenchCopy("Public")}</span>
              </button>
              <button
                onClick={() => updateField(pick.id, "hidden_in_studio", !(pick as any).hidden_in_studio)}
                title={(pick as any).hidden_in_studio ? frenchCopy("Hidden from Studio Mode (click to show)") : frenchCopy("Visible in Studio Mode (click to hide)")}
                className={`transition-colors p-1 ${(pick as any).hidden_in_studio ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
              >
                <PanelsTopLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setExpandedPickId(expandedPickId === pick.id ? null : pick.id)}
                className="text-muted-foreground hover:text-foreground transition-colors p-1"
              >
                {expandedPickId === pick.id ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setHistoryPickId(pick.id)}
                title={frenchCopy("Version history")}
                className="text-muted-foreground hover:text-foreground transition-colors p-1"
              >
                <History className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleDelete(pick.id)}
                className="text-muted-foreground hover:text-destructive transition-colors p-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            {expandedPickId === pick.id && (
              <div className="mt-3 space-y-2">
                <div>
                  <label className="text-[10px] text-muted-foreground"><FrenchText text={"Maker (published profile)"} /></label>
                  <MakerSelect
                    value={designerId}
                    onChange={async (newId, name) => {
                      if (newId === designerId) return;
                      if (!window.confirm(`Move "${pick.title}" to ${name}?`)) return;
                      const { error } = await supabase.from("designer_curator_picks").update({ designer_id: newId } as any).eq("id", pick.id);
                      if (error) { toast({ title: "Move failed", description: error.message, variant: "destructive" }); return; }
                      setPicks((prev) => prev.filter((p) => p.id !== pick.id));
                      queryClient.invalidateQueries();
                      toast({ title: `Moved to ${name}` });
                    }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Title"} /></label>
                    <Input value={pick.title} onChange={(e) => updateField(pick.id, "title", e.target.value)} className="text-xs" />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Subtitle"} /></label>
                    <Input value={pick.subtitle || ""} onChange={(e) => updateField(pick.id, "subtitle", e.target.value || null)} className="text-xs" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Category"} /></label>
                    <Input value={pick.category || ""} onChange={(e) => updateField(pick.id, "category", e.target.value || null)} className="text-xs" />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Subcategory"} /></label>
                    <Input value={pick.subcategory || ""} onChange={(e) => updateField(pick.id, "subcategory", e.target.value || null)} className="text-xs" />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground"><FrenchText text={"Image URL"} /></label>
                  <Input value={pick.image_url} onChange={(e) => updateField(pick.id, "image_url", e.target.value)} className="text-xs" />
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground"><FrenchText text={"Hover Image URL"} /></label>
                  <Input value={pick.hover_image_url || ""} onChange={(e) => updateField(pick.id, "hover_image_url", e.target.value || null)} className="text-xs" />
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground"><FrenchText text={"Gallery Thumbnails (shown on the public product page — reorder with ↑/↓, insert between rows with +). Unlimited — add as many as you need."} /></label>
                  <GalleryThumbnailsEditor
                    value={pick.gallery_images || []}
                    storageKey={pick.id}
                    onChange={(next) => updateField(pick.id, "gallery_images", next.length ? next : null)}
                  />

                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Materials (each option becomes a dropdown choice — leave empty when using the legend below)"} /></label>
                    <Input value={pick.materials || ""} onChange={(e) => updateField(pick.id, "materials", e.target.value || null)} className="text-xs" />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Dimensions"} /></label>
                    <Input value={pick.dimensions || ""} onChange={(e) => updateField(pick.id, "dimensions", e.target.value || null)} className="text-xs" />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground"><FrenchText text={"Product Legend (start with “Description:” for always-visible text, or “Technical Specs:” for specifications)"} /></label>
                  <Textarea
                    value={(pick as any).materials_description || ""}
                    onChange={(e) => updateField(pick.id, "materials_description" as any, e.target.value || null)}
                    className="text-xs min-h-[60px]"
                    placeholder={frenchCopy("Description:\nProduct description")}
                  />
                  <LegendPreview text={(pick as any).materials_description || ""} />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Edition (manual override)"} /></label>
                    <Input value={pick.edition || ""} onChange={(e) => updateField(pick.id, "edition", e.target.value || null)} className="text-xs" placeholder={frenchCopy("leave empty to auto-compose")} />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Edition Number"} /></label>
                    <Input value={(pick as any).edition_number || ""} onChange={(e) => updateField(pick.id, "edition_number" as any, e.target.value || null)} className="text-xs" placeholder={frenchCopy("e.g. 1/8")} />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Signing Details"} /></label>
                    <Input value={(pick as any).edition_signing || ""} onChange={(e) => updateField(pick.id, "edition_signing" as any, e.target.value || null)} className="text-xs" placeholder={frenchCopy("e.g. Signed and dated by the artist")} />
                  </div>
                 </div>
                 <div>
                   <label className="text-[10px] text-muted-foreground"><FrenchText text={"Upholstered (finish selector)"} /></label>
                   <select
                     value={
                       (pick as any).is_upholstered === true
                         ? "yes"
                         : (pick as any).is_upholstered === false
                         ? "no"
                         : "auto"
                     }
                     onChange={(e) => {
                       const v = e.target.value;
                       updateField(
                         pick.id,
                         "is_upholstered" as any,
                         v === "yes" ? true : v === "no" ? false : null,
                       );
                     }}
                     className="w-full text-xs h-8 rounded-md border border-input bg-background px-2"
                   >
                     <option value="auto"><FrenchText text={"Auto-detect by category"} /></option>
                    <option value="yes"><FrenchText text={"Yes — show finish selector"} /></option>
                    <option value="no"><FrenchText text={"No — hide finish selector"} /></option>
                   </select>
                 </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Lead Time"} /></label>
                    <Input value={(pick as any).lead_time || ""} onChange={(e) => updateField(pick.id, "lead_time", e.target.value || null)} className="text-xs" placeholder={frenchCopy("e.g. 8–10 weeks")} />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Photo Credit"} /></label>
                    <Input value={pick.photo_credit || ""} onChange={(e) => updateField(pick.id, "photo_credit", e.target.value || null)} className="text-xs" />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground"><FrenchText text={"Origin"} /></label>
                  <div className="flex gap-2">
                    <Input value={(pick as any).origin || ""} onChange={(e) => updateField(pick.id, "origin", e.target.value || null)} className="text-xs" placeholder={frenchCopy("e.g. Handmade in Europe")} />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-[10px] h-8 whitespace-nowrap"
                      onClick={() => applyFieldToAll("origin", (pick as any).origin || null)}
                      title={frenchCopy("Copy this origin to all picks for this designer")}
                    > <FrenchText text={"Apply to all"} /> </Button>
                  </div>
                </div>


                {/* Logistics & packing — feeds the shipping estimator on quotes */}
                <div className="space-y-2 border border-dashed border-border rounded-md p-2.5 bg-muted/20">
                  <label className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider"> <FrenchText text={"Logistics & packing"} /> <span className="italic normal-case font-normal"><FrenchText text={"— used to pre-fill shipping on quotes"} /></span>
                  </label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    <div className="col-span-2 md:col-span-4">
                      <label className="text-[10px] text-muted-foreground"><FrenchText text={"Packed dimensions (cm) — auto-fills CBM below"} /></label>
                      <DimsToCbm onCompute={(cbm) => updateField(pick.id, "pack_cbm", cbm)} />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground"><FrenchText text={"Packing CBM (m³)"} /></label>
                      <Input
                        type="number"
                        step="0.001"
                        value={pick.pack_cbm != null ? String(pick.pack_cbm) : ""}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === "") { updateField(pick.id, "pack_cbm", null); return; }
                          const n = parseFloat(v);
                          updateField(pick.id, "pack_cbm", Number.isFinite(n) ? n : null);
                        }}
                        placeholder={frenchCopy("e.g. 0.50")}
                        className="text-xs"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] text-muted-foreground"><FrenchText text={"Weight (kg, gross)"} /></label>
                      <Input
                        type="number"
                        step="0.01"
                        value={pick.pack_weight_kg != null ? String(pick.pack_weight_kg) : ""}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === "") { updateField(pick.id, "pack_weight_kg", null); return; }
                          const n = parseFloat(v);
                          updateField(pick.id, "pack_weight_kg", Number.isFinite(n) ? n : null);
                        }}
                        placeholder={frenchCopy("e.g. 84")}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground"><FrenchText text={"Cartons / crates"} /></label>
                      <Input
                        type="number"
                        step="1"
                        value={pick.pack_carton_count != null ? String(pick.pack_carton_count) : ""}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === "") { updateField(pick.id, "pack_carton_count", null); return; }
                          const n = parseInt(v, 10);
                          updateField(pick.id, "pack_carton_count", Number.isFinite(n) ? n : null);
                        }}
                        placeholder={frenchCopy("e.g. 1")}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground"><FrenchText text={"Default ship mode"} /></label>
                      <select
                        value={pick.default_ship_mode || ""}
                        onChange={(e) => updateField(pick.id, "default_ship_mode", e.target.value || null)}
                        className="w-full h-9 px-2 text-xs border border-input bg-background rounded-md"
                      >
                        <option value=""><FrenchText text={"Auto (by destination)"} /></option>
                        <option value="sea_lcl"><FrenchText text={"Sea LCL"} /></option>
                        <option value="sea_fcl"><FrenchText text={"Sea FCL"} /></option>
                        <option value="air"><FrenchText text={"Air freight"} /></option>
                        <option value="road"><FrenchText text={"Road"} /></option>
                        <option value="courier"><FrenchText text={"Courier"} /></option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    <div>
                      <label className="text-[10px] text-muted-foreground"><FrenchText text={"Pickup country (ISO-2)"} /></label>
                      <Input
                        value={pick.pickup_country || ""}
                        onChange={(e) => {
                          const v = e.target.value.toUpperCase().slice(0, 2).replace(/[^A-Z]/g, "");
                          updateField(pick.id, "pickup_country", v || null);
                        }}
                        placeholder={frenchCopy("FR")}
                        className="text-xs uppercase"
                        maxLength={2}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground"><FrenchText text={"Pickup postcode"} /></label>
                      <Input
                        value={pick.pickup_postcode || ""}
                        onChange={(e) => updateField(pick.id, "pickup_postcode", e.target.value || null)}
                        placeholder="75011"
                        className="text-xs"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="text-[10px] text-muted-foreground"><FrenchText text={"Pickup address"} /> <span className="italic"><FrenchText text={"(internal, for carriers — shared by all of this designer's items)"} /></span></label>
                      <Input
                        value={pick.pickup_address || ""}
                        onChange={(e) => updateField(pick.id, "pickup_address", e.target.value || null)}
                        placeholder={frenchCopy("Atelier, 12 rue de Charonne, Paris")}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground"><FrenchText text={"HS code"} /> <span className="italic"><FrenchText text={"(customs)"} /></span></label>
                      <div className="flex gap-2">
                        <Input
                          value={(pick as any).hs_code || ""}
                          onChange={(e) => {
                            const v = e.target.value.replace(/[^0-9.]/g, "").slice(0, 14);
                            updateField(pick.id, "hs_code" as any, v || null);
                          }}
                          placeholder="9405.10"
                          className="text-xs"
                          inputMode="numeric"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="text-[10px] h-8 whitespace-nowrap"
                          onClick={() => applyFieldToAll("hs_code" as any, (pick as any).hs_code || null)}
                          title={frenchCopy("Copy this HS code to all picks for this designer")}
                        > <FrenchText text={"Apply to all"} /> </Button>
                      </div>
                    </div>
                  </div>

                </div>

                {/* Crates & customs — multiple crates, size-linked, finish-driven HS codes */}
                <CratesEditor
                  crateSpecsRaw={(pick as any).crate_specs}
                  hsCodeRulesRaw={(pick as any).hs_code_rules}
                  sizeVariantsRaw={(pick as any).size_variants}
                  currency={pick.currency}
                  onChangeCrates={(next) => updateField(pick.id, "crate_specs" as any, next)}
                  onChangeHsRules={(next) => updateField(pick.id, "hs_code_rules" as any, next)}
                />

                <div className="min-h-10 flex items-center justify-between gap-3 border-b border-border pb-2" role="status" aria-live="polite" data-price-save-status={pick.id}>
                  {(() => {
                    const states = Object.entries(priceSaveStates).filter(([key]) => key.startsWith(`${pick.id}::`)).map(([, state]) => state);
                    const failed = states.some((state) => state.status === "failed");
                    const pending = states.some((state) => state.status === "unsaved" || state.status === "saving");
                    const latest = states.map((state) => state.confirmedAt).filter((time): time is string => Boolean(time)).sort().at(-1);
                    return <>
                      <span className={cn("text-xs", failed ? "text-destructive" : "text-muted-foreground")}>
                        {failed ? frenchCopy("Price changes not saved. Your edits are still here—retry before leaving.") : pending ? frenchCopy("Unsaved price changes—wait for confirmation before leaving.") : latest ? `Prices saved · ${new Date(latest).toLocaleTimeString("en-GB")}` : frenchCopy("No unsaved price changes")}
                      </span>
                      {(failed || pending) && <Button variant="outline" size="sm" disabled={states.some((state) => state.status === "saving")} onClick={() => {
                        const entries = Array.from(unsavedPriceValues.current.values()).filter((entry) => entry.id === pick.id);
                        entries.forEach((entry) => {
                          const key = `${entry.id}::${entry.field}`;
                          const queued = pendingWritesRef.current.get(key);
                          if (queued) { window.clearTimeout(queued.timer); pendingWritesRef.current.delete(key); }
                          void persistPickField(entry.id, entry.field, entry.value);
                        });
                      }}><Save className="h-3.5 w-3.5" />{failed ? frenchCopy("Retry save") : frenchCopy("Save now")}</Button>}
                    </>;
                  })()}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Currency"} /></label>
                    <Input value={pick.currency} onChange={(e) => updateField(pick.id, "currency", e.target.value)} className="text-xs" />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Price Type"} /></label>
                    <select
                      value={pick.price_prefix === "From" ? "from" : "fixed"}
                      onChange={(e) => updateField(pick.id, "price_prefix", e.target.value === "from" ? "From" : null)}
                      className="w-full h-9 px-2 text-xs border border-input bg-background rounded-md"
                    >
                      <option value="fixed"><FrenchText text={"Fixed"} /></option>
                      <option value="from"><FrenchText text={"From"} /></option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Default RRP ("} />{pick.currency || "EUR"})</label>
                    <Input
                      type="number"
                      step="0.01"
                      aria-label={`Default RRP for ${pick.title}`}
                      value={pick.trade_price_cents != null ? (pick.trade_price_cents / 100).toString() : ""}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === "") { updateField(pick.id, "trade_price_cents", null); return; }
                        const num = parseFloat(v);
                        updateField(pick.id, "trade_price_cents", Number.isFinite(num) ? Math.round(num * 100) : null);
                      }}
                      placeholder={frenchCopy("Used when no size variants")}
                      className="text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground"> <FrenchText text={"Price / m² ("} />{pick.currency || "EUR"}) <span className="italic"><FrenchText text={"— rugs"} /></span>
                    </label>
                    <Input
                      type="number"
                      step="0.01"
                      value={pick.price_per_sqm_cents != null ? (pick.price_per_sqm_cents / 100).toString() : ""}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === "") { updateField(pick.id, "price_per_sqm_cents" as any, null); return; }
                        const num = parseFloat(v);
                        updateField(pick.id, "price_per_sqm_cents" as any, Number.isFinite(num) ? Math.round(num * 100) : null);
                      }}
                      placeholder={frenchCopy("e.g. 600 → auto-prices variants by W×L")}
                      className="text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-muted-foreground"><FrenchText text={"Sort Order"} /></label>
                    <Input type="number" value={pick.sort_order} onChange={(e) => updateField(pick.id, "sort_order", parseInt(e.target.value) || 0)} className="text-xs" />
                  </div>
                  <div className="col-span-2 md:col-span-3">
                    <label className="text-[10px] text-muted-foreground"> <FrenchText text={"Variant Dropdown Label"} /> <span className="italic"><FrenchText text={"(optional — overrides default \"Select your finish…\")"} /></span>
                    </label>
                    <Input
                      value={pick.variant_placeholder || ""}
                      onChange={(e) => updateField(pick.id, "variant_placeholder", e.target.value || null)}
                      placeholder={frenchCopy("e.g. \"Select your fabric\", \"Select your finish\"")}
                      className="text-xs"
                    />
                  </div>
                  <div className="col-span-2 md:col-span-3 grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-muted-foreground"> <FrenchText text={"Base axis label"} /> <span className="italic"><FrenchText text={"(e.g. \"Plinth\", \"Frame\", \"Base\")"} /></span>
                      </label>
                      <Input
                        value={pick.base_axis_label || ""}
                        onChange={(e) => updateField(pick.id, "base_axis_label", e.target.value || null)}
                        placeholder={frenchCopy("Base")}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground"> <FrenchText text={"Top axis label"} /> <span className="italic"><FrenchText text={"(e.g. \"Fabric\", \"Upholstery\", \"Top\")"} /></span>
                      </label>
                      <Input
                        value={pick.top_axis_label || ""}
                        onChange={(e) => updateField(pick.id, "top_axis_label", e.target.value || null)}
                        placeholder={frenchCopy("Top")}
                        className="text-xs"
                      />
                    </div>
                  </div>
                  <div className="col-span-2 md:col-span-3">
                    <label className="text-[10px] text-muted-foreground"> <FrenchText text={"Wood swatch picker label"} /> <span className="italic"><FrenchText text={"(optional — overrides default \"Select the Wood Finish of the Frame\")"} /></span>
                    </label>
                    <Input
                      value={pick.wood_label_override || ""}
                      onChange={(e) => updateField(pick.id, "wood_label_override", e.target.value || null)}
                      placeholder={frenchCopy("e.g. \"Select the Wood Finish of the Base\"")}
                      className="text-xs"
                    />
                  </div>
                </div>


                {/* Variant pricing — supports single-axis (Size) and dual-axis (Base × Top) */}
                <div className="space-y-2 border border-dashed border-border rounded-md p-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider"> <FrenchText text={"Variant Pricing (per Size, or"} /> {pick.base_axis_label || "Base"} × {pick.top_axis_label || "Top"})
                    </label>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-[10px]"
                        onClick={() => {
                          const current = pick.size_variants || [];
                          updateField(pick.id, "size_variants", [...current, { label: "", base: "", top: "", price_cents: 0 }] as any);
                        }}
                      > <FrenchText text={"+ Add row"} /> </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-[10px]"
                        title={frenchCopy("Copy one price to every variant row (use when finishes share the same price)")}
                        onClick={() => {
                          const current = pick.size_variants || [];
                          if (current.length === 0) {
                            toast({ title: "No rows", description: "Add variant rows first.", variant: "destructive" });
                            return;
                          }
                          const firstPriced = current.find((v) => v.price_cents && v.price_cents > 0)?.price_cents || 0;
                          const seedUsd = firstPriced ? (firstPriced / 100).toString() : "";
                          const input = window.prompt("Apply this price (in major units, e.g. 5000) to all variant rows:", seedUsd);
                          if (input === null) return;
                          const num = parseFloat(input);
                          if (!Number.isFinite(num) || num < 0) {
                            toast({ title: "Invalid price", variant: "destructive" });
                            return;
                          }
                          const cents = Math.round(num * 100);
                          const next = current.map((v) => ({ ...v, price_cents: cents }));
                          updateField(pick.id, "size_variants", next as any);
                          toast({ title: "Price applied", description: `${current.length} rows set to ${num.toLocaleString()}` });
                        }}
                      > <FrenchText text={"Apply price to all"} /> </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-[10px]"
                        title={frenchCopy("Auto-fill all Base × Top combinations from rows that have only Base or only Top set")}
                        onClick={() => {
                          const current = pick.size_variants || [];
                          const bases = Array.from(new Set(current.map((v) => (v.base || "").trim()).filter(Boolean)));
                          const tops = Array.from(new Set(current.map((v) => (v.top || "").trim()).filter(Boolean)));
                          if (bases.length === 0 || tops.length === 0) {
                            toast({ title: "Need at least 1 Base and 1 Top", description: "Add some rows with Base and Top filled in, then click Build matrix.", variant: "destructive" });
                            return;
                          }
                           // Label axis (size or wood finish) is a third dimension of the matrix.
                           const labels = Array.from(new Set(current.map((v) => (v.label || "").trim()).filter(Boolean)));
                           const labelAxis = labels.length ? labels : [""];
                           const dimsByLabel = new Map<string, string>();
                           current.forEach((v: any) => { if (v.dimensions) dimsByLabel.set((v.label || "").trim(), v.dimensions); });
                           const fallbackDims = (current as any[]).find((v) => v.dimensions)?.dimensions || "";
                           // Preserve any existing prices for matching combos
                           const priceMap = new Map<string, number>();
                           current.forEach((v) => {
                             if (v.base && v.top) priceMap.set(`${v.base.trim()}|${v.top.trim()}|${(v.label || "").trim()}`, v.price_cents || 0);
                           });
                           const matrix = labelAxis.flatMap((l) => bases.flatMap((b) =>
                             tops.map((t) => ({
                               ...(l ? { label: l } : {}),
                               base: b,
                               top: t,
                               ...((dimsByLabel.get(l) || fallbackDims) ? { dimensions: dimsByLabel.get(l) || fallbackDims } : {}),
                               price_cents: priceMap.get(`${b}|${t}|${l}`) || 0,
                             }))
                           ));
                           updateField(pick.id, "size_variants", matrix as any);
                           toast({ title: "Matrix built", description: `${labelAxis.length} × ${bases.length} × ${tops.length} = ${matrix.length} rows — fill in prices for the new combinations` });
                        }}
                      > <FrenchText text={"Build matrix"} /> </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-[10px]"
                        title={frenchCopy("Match each variant against gallery image filenames and auto-assign Image #")}
                        onClick={() => {
                          const variants = pick.size_variants || [];
                          const gallery = pick.gallery_images || [];
                          if (variants.length === 0 || gallery.length === 0) {
                            toast({ title: "Nothing to match", description: "Add gallery images and at least one variant row first.", variant: "destructive" });
                            return;
                          }
                          const normTokens = (s: string) =>
                            s.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(/\s+/).filter((t) => t.length >= 3);
                          const galleryTokens = gallery.map((url) => {
                            const file = (url.split("/").pop() || "").replace(/\.[a-z0-9]+$/i, "");
                            return new Set(normTokens(file));
                          });
                          // Start fresh — drop stale keys (e.g. from when keys were derived from Base only)
                          const nextMap: Record<string, number> = {};
                          let assigned = 0;
                          let sequentialAssigned = 0;
                          for (const [variantIdx, v] of variants.entries()) {
                            const baseTrim = (v.base || "").trim();
                            const topTrim = (v.top || "").trim();
                            const labelTrim = (v.label || "").trim();
                            const key = variantImageKey(baseTrim, topTrim, labelTrim, labelTrim);
                            // Match against the full row identity so rows with the same
                            // Base × Top but different dimensions/concepts map separately.
                            const labelSrc = [baseTrim, topTrim, labelTrim].filter(Boolean).join(" ");
                            if (!key || !labelSrc) continue;
                            const tokens = normTokens(labelSrc);
                            if (tokens.length === 0) continue;
                            let bestIdx = -1;
                            let bestScore = 0;
                            galleryTokens.forEach((gset, i) => {
                              const score = tokens.reduce((acc, t) => acc + (gset.has(t) ? 1 : 0), 0);
                              if (score > bestScore) { bestScore = score; bestIdx = i; }
                            });
                            const fallbackIdx = variantIdx < gallery.length ? variantIdx : -1;
                            const resolvedIdx = bestIdx >= 0 && bestScore > 0 ? bestIdx : fallbackIdx;
                            if (resolvedIdx >= 0) {
                              nextMap[key] = resolvedIdx;
                              assigned++;
                              if (bestScore === 0) sequentialAssigned++;
                            }
                          }
                          updateField(pick.id, "variant_image_map", Object.keys(nextMap).length ? nextMap : null);
                          toast({
                            title: assigned > 0 ? "Images auto-filled" : "No matches found",
                            description: assigned > 0
                              ? `${assigned} variant(s) mapped${sequentialAssigned ? `, including ${sequentialAssigned} by row order` : " by filename token match"}.`
                              : "Couldn't map variants because there are more rows than gallery images.",
                            variant: assigned > 0 ? "default" : "destructive",
                          });
                        }}
                      > <FrenchText text={"Auto-fill Image #"} /> </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-[10px]"
                        title={frenchCopy("Pull Base axis options from Fabrics & Finishes library (matched by designer/brand name)")}
                        onClick={() => setSyncPickId(pick.id)}
                      > <FrenchText text={"Sync Base from Library"} /> </Button>
                    </div>
                  </div>
                  <SwatchSyncDialog
                    open={syncPickId === pick.id}
                    onOpenChange={(v) => setSyncPickId(v ? pick.id : null)}
                    designerName={designerName}
                    currentVariants={pick.size_variants || []}
                    currentBaseAxisLabel={pick.base_axis_label}
                    onApply={(merged, nextBaseLabel) => {
                      updateField(pick.id, "size_variants", merged as any);
                      if (nextBaseLabel !== pick.base_axis_label) {
                        updateField(pick.id, "base_axis_label", nextBaseLabel as any);
                      }
                      toast({ title: "Base axis synced", description: `${merged.length} variant row(s) generated.` });
                    }}
                  />
                  <p className="text-[10px] text-muted-foreground italic leading-snug"> <FrenchText text={"For a single dropdown (size only), fill"} /> <em><FrenchText text={"Label"} /></em> + <em><FrenchText text={"Price"} /></em><FrenchText text={". For two dropdowns (e.g. Base × Top finish), fill"} /> <em><FrenchText text={"Base"} /></em> <FrenchText text={"and"} /> <em><FrenchText text={"Top"} /></em><FrenchText text={"; the product sheet will render two selectors and price by combination."} /> </p>
                  <p className="text-[10px] text-muted-foreground italic">
                    <strong><FrenchText text={"Image #"} /></strong><FrenchText text={": optional. Enter the gallery image number (1, 2, 3…) that should appear when this finish/size is selected. Leave blank to keep the current image."} /> </p>
                  {(pick.size_variants || []).length === 0 && (
                    <p className="text-[10px] text-muted-foreground italic"> <FrenchText text={"No variants. The Default RRP above will be used."} /> </p>
                  )}
                  {(pick.size_variants || []).length > 0 && (
                    <div className="grid grid-cols-[2.25rem_1fr_1fr_1fr_1fr_7rem_4rem_1.75rem] gap-1.5 items-center text-[9px] uppercase tracking-wider text-muted-foreground/70">
                      <span className="text-center"><FrenchText text={"Order"} /></span>
                      <span><FrenchText text={"Label / Size / Wood"} /></span>
                      <span>{pick.base_axis_label || "Base"}</span>
                      <span>{pick.top_axis_label || "Top"}</span>
                      <span><FrenchText text={"Dimensions"} /></span>
                      <span><FrenchText text={"Price ("} />{pick.currency || "EUR"})</span>
                      <span><FrenchText text={"Image #"} /></span>
                      <span></span>
                    </div>
                  )}
                  {(pick.size_variants || []).map((variant, idx) => {
                    const galleryCount = (pick.gallery_images || []).length;
                    const baseTrim = variant.base?.trim() || "";
                    const topTrim = variant.top?.trim() || "";
                    const labelTrim = variant.label?.trim() || "";
                    // Prefer the full Base × Top × Label key so rows that share the
                    // same finishes but have different dimensions/concepts do not collide.
                    const isTriple = Boolean(baseTrim && topTrim && labelTrim);
                    const isComposite = Boolean(baseTrim && topTrim);
                    const keySource: "Base × Top × Label" | "Base × Top" | "Top × Label" | "Base × Label" | "Top" | "Base" | "Label" | null =
                      isTriple ? "Base × Top × Label"
                      : isComposite ? "Base × Top"
                      : topTrim && labelTrim ? "Top × Label"
                      : baseTrim && labelTrim ? "Base × Label"
                      : topTrim ? "Top"
                      : baseTrim ? "Base"
                      : labelTrim ? "Label"
                      : null;
                    const mapKey = variantImageKey(baseTrim, topTrim, labelTrim, labelTrim);
                    const keyDisplay = mapKey.replace(/\|/g, " | ");
                    const currentImageIdx = mapKey && pick.variant_image_map
                      ? pick.variant_image_map[mapKey]
                      : undefined;
                    const currentImageNum = typeof currentImageIdx === "number" ? currentImageIdx + 1 : "";
                    return (
                    <div key={idx} className="space-y-1">
                    <div className="grid grid-cols-[2.25rem_1fr_1fr_1fr_1fr_7rem_4rem_1.75rem] gap-1.5 items-center">
                      <div className="flex flex-col items-center justify-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-3.5 w-5 p-0 text-muted-foreground hover:text-foreground disabled:opacity-30"
                          disabled={idx === 0}
                          title={frenchCopy("Move up")}
                          onClick={() => {
                            const updated = [...(pick.size_variants || [])];
                            if (idx <= 0 || idx >= updated.length) return;
                            [updated[idx - 1], updated[idx]] = [updated[idx], updated[idx - 1]];
                            updateField(pick.id, "size_variants", updated as any);
                          }}
                        >
                          <ChevronUp className="h-3 w-3" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-3.5 w-5 p-0 text-muted-foreground hover:text-foreground disabled:opacity-30"
                          disabled={idx === (pick.size_variants || []).length - 1}
                          title={frenchCopy("Move down")}
                          onClick={() => {
                            const updated = [...(pick.size_variants || [])];
                            if (idx < 0 || idx >= updated.length - 1) return;
                            [updated[idx], updated[idx + 1]] = [updated[idx + 1], updated[idx]];
                            updateField(pick.id, "size_variants", updated as any);
                          }}
                        >
                          <ChevronDown className="h-3 w-3" />
                        </Button>
                      </div>
                      <Input
                        value={variant.label || ""}
                        onChange={(e) => {
                          const updated = [...(pick.size_variants || [])];
                          updated[idx] = { ...variant, label: e.target.value };
                          updateField(pick.id, "size_variants", updated as any);
                        }}
                        placeholder={frenchCopy("e.g. M 130")}
                        className="text-xs h-8"
                      />
                      <Input
                        value={variant.base || ""}
                        onChange={(e) => {
                          const updated = [...(pick.size_variants || [])];
                          updated[idx] = { ...variant, base: e.target.value };
                          updateField(pick.id, "size_variants", updated as any);
                        }}
                        placeholder={frenchCopy("e.g. Brass")}
                        className="text-xs h-8"
                      />
                      <Input
                        value={variant.top || ""}
                        onChange={(e) => {
                          const updated = [...(pick.size_variants || [])];
                          updated[idx] = { ...variant, top: e.target.value };
                          updateField(pick.id, "size_variants", updated as any);
                        }}
                        placeholder={frenchCopy("e.g. Carrara")}
                        className="text-xs h-8"
                      />
                      <Input
                        value={(variant as any).dimensions || ""}
                        onChange={(e) => {
                          const updated = [...(pick.size_variants || [])];
                          updated[idx] = { ...variant, dimensions: e.target.value } as any;
                          updateField(pick.id, "size_variants", updated as any);
                        }}
                        placeholder={frenchCopy("W 90 x D 77 x H 75 cm")}
                        className="text-xs h-8"
                      />
                      {(() => {
                        const computedCents = (isRugCategory(pick.category) && pick.price_per_sqm_cents)
                          ? priceRugVariantFromLabel(variant.base || variant.label || "", pick.price_per_sqm_cents)
                          : null;
                        const placeholderText = computedCents
                          ? `${(computedCents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })} (auto)`
                          : "0.00";
                        return (
                          <Input
                            type="number"
                            step="0.01"
                            value={variant.price_cents ? (variant.price_cents / 100).toString() : ""}
                            onChange={(e) => {
                              const updated = [...(pick.size_variants || [])];
                              const num = parseFloat(e.target.value);
                              updated[idx] = { ...variant, price_cents: Number.isFinite(num) ? Math.round(num * 100) : 0 };
                              updateField(pick.id, "size_variants", updated as any);
                            }}
                            placeholder={placeholderText}
                            title={computedCents ? frenchCopy("Auto-computed from Price / m² × size. Leave blank to use this value, or type to override.") : undefined}
                            className={cn("text-xs h-8", computedCents && !variant.price_cents && "text-muted-foreground italic")}
                          />
                        );
                      })()}
                      <Input
                        type="number"
                        min={1}
                        max={galleryCount || undefined}
                        value={currentImageNum}
                        aria-label={`Image for ${labelTrim || topTrim || baseTrim || `variant ${idx + 1}`}`}
                        onChange={(e) => {
                          if (!mapKey) return;
                          const next = { ...(pick.variant_image_map || {}) };
                          const raw = e.target.value.trim();
                          if (raw === "") {
                            delete next[mapKey];
                          } else {
                            const n = parseInt(raw, 10);
                            if (Number.isFinite(n) && n >= 1) next[mapKey] = n - 1;
                          }
                          updateField(pick.id, "variant_image_map", Object.keys(next).length ? next : null);
                        }}
                        placeholder="—"
                        title={mapKey ? `Mapped key: ${mapKey}` : frenchCopy("Fill Base or Label first")}
                        disabled={!mapKey}
                        className="text-xs h-8"
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
                        title={frenchCopy("Duplicate this row (then edit frame and/or size)")}
                        onClick={() => {
                          const updated = [...(pick.size_variants || [])];
                          updated.splice(idx + 1, 0, { ...variant });
                          updateField(pick.id, "size_variants", updated as any);
                        }}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0 text-destructive"
                        onClick={() => {
                          const updated = (pick.size_variants || []).filter((_, i) => i !== idx);
                          updateField(pick.id, "size_variants", updated as any);
                        }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                    {/* Image key preview — shows which field drives the variant_image_map lookup */}
                    <div className="pl-1 text-[10px] flex flex-wrap items-center gap-1.5 text-muted-foreground/80">
                      <span className="uppercase tracking-wider"><FrenchText text={"Image key:"} /></span>
                      {keySource ? (
                        <>
                          <span className="rounded bg-muted px-1.5 py-0.5 font-medium text-foreground/80">
                            {keySource}
                          </span>
                          <span className="text-muted-foreground">→</span>
                          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground/80">
                            {keyDisplay || "(empty)"}
                          </code>
                          {typeof currentImageIdx === "number" ? (
                            <span className="text-muted-foreground"> <FrenchText text={"(image #"} />{currentImageIdx + 1})
                            </span>
                          ) : (
                            <span className="italic text-muted-foreground/60"><FrenchText text={"unmapped"} /></span>
                          )}
                        </>
                      ) : (
                        <span className="italic text-muted-foreground/60"> <FrenchText text={"Fill Top, Base, or Label to enable mapping"} /> </span>
                      )}
                    </div>
                    </div>
                    );
                  })}
                </div>
                <ProductFabricsPanel pickId={pick.id} currency={pick.currency} />

                <div>
                  <label className="text-[10px] text-muted-foreground"><FrenchText text={"Description"} /></label>
                  <Textarea value={pick.description || ""} onChange={(e) => updateField(pick.id, "description", e.target.value || null)} className="text-xs min-h-[60px]" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] text-muted-foreground font-medium"><FrenchText text={"Spec Sheets / PDFs"} /></label>
                  {/* Legacy single PDF */}
                  {pick.pdf_url && !(pick.pdf_urls && pick.pdf_urls.length > 0) && (
                    <div className="flex items-center gap-2">
                      <Input value={pick.pdf_url} onChange={(e) => updateField(pick.id, "pdf_url", e.target.value || null)} placeholder={frenchCopy("PDF URL")} className="text-xs flex-1" />
                      <Input value={pick.pdf_filename || ""} onChange={(e) => updateField(pick.id, "pdf_filename", e.target.value || null)} placeholder={frenchCopy("Filename")} className="text-xs w-36" />
                      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => {
                        // Migrate to pdf_urls
                        const entries: PdfEntry[] = [{ label: pick.pdf_filename || "Spec Sheet", url: pick.pdf_url! }];
                        updateField(pick.id, "pdf_urls", entries);
                        updateField(pick.id, "pdf_url", null);
                        updateField(pick.id, "pdf_filename", null);
                      }}><span className="text-[9px]"><FrenchText text={"→ multi"} /></span></Button>
                    </div>
                  )}
                  {/* Multi-PDF list */}
                  {(pick.pdf_urls || []).map((entry: PdfEntry, idx: number) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Input value={entry.label} onChange={(e) => {
                        const updated = [...(pick.pdf_urls || [])];
                        updated[idx] = { ...entry, label: e.target.value };
                        updateField(pick.id, "pdf_urls", updated);
                      }} placeholder={frenchCopy("Label (e.g. Small Lamp)")} className="text-xs w-32" />
                      <Input value={entry.url} onChange={(e) => {
                        const updated = [...(pick.pdf_urls || [])];
                        updated[idx] = { ...entry, url: e.target.value };
                        updateField(pick.id, "pdf_urls", updated);
                      }} placeholder={frenchCopy("PDF URL")} className="text-xs flex-1" />
                      <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-destructive" onClick={() => {
                        const updated = (pick.pdf_urls || []).filter((_: PdfEntry, i: number) => i !== idx);
                        updateField(pick.id, "pdf_urls", updated.length ? updated : null);
                      }}><X className="w-3.5 h-3.5" /></Button>
                    </div>
                  ))}
                  <Button variant="outline" size="sm" className="text-[10px] h-6" onClick={() => {
                    const current = pick.pdf_urls || [];
                    updateField(pick.id, "pdf_urls", [...current, { label: "", url: "" }]);
                  }}>
                    <Plus className="w-3 h-3 mr-1" /> <FrenchText text={"Add PDF"} /> </Button>
                </div>
              </div>
            )}
          </div>
        ))}
        {remainingPicks > 0 && (
          <div ref={picksSentinelRef} className="flex justify-center py-3">
            <Button
              variant="ghost"
              size="sm"
              className="text-[11px] text-muted-foreground"
              onClick={() => setVisiblePicksCount((n) => Math.min(n + PICKS_PAGE_SIZE, picks.length))}
            > <FrenchText text={"Show"} /> {Math.min(PICKS_PAGE_SIZE, remainingPicks)} <FrenchText text={"more ("} />{remainingPicks} <FrenchText text={"remaining)"} /> </Button>
          </div>
        )}
      </div>
      <div className="mt-2 flex items-center gap-2 flex-wrap">
        <Button variant="outline" size="sm" onClick={handleAdd}>
          <Plus className="w-3.5 h-3.5 mr-1" /> <FrenchText text={"Add Pick"} /> </Button>
        <Button variant="ghost" size="sm" onClick={() => setDeletedOpen(true)}>
          <History className="w-3.5 h-3.5 mr-1" /> <FrenchText text={"Deleted products"} /> </Button>
        <CuratorPickHistoryDialog
          pickId={historyPickId}
          open={!!historyPickId}
          onOpenChange={(o) => { if (!o) setHistoryPickId(null); }}
          onRestored={() => { void loadPicks(); }}
        />
        <DeletedPicksDialog
          designerId={designerId}
          open={deletedOpen}
          onOpenChange={setDeletedOpen}
          onRestored={() => { void loadPicks(); }}
        />
        <CsvBulkUpload
          designerId={designerId}
          designerName={designerName}
          currentCount={picks.length}
          onComplete={() => {
            void loadPicks();
          }}
        />
      </div>
    </div>
  );
}

/** Inline Instagram post manager for each designer */
function InstagramPostManager({ designerId, instagramUrls = [] }: { designerId: string; instagramUrls?: string[] }) {
  const frenchCopy = useFrenchCopy();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [posts, setPosts] = useState<{ id: string; post_url: string; caption: string | null; sort_order: number; image_url: string | null }[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [newUrl, setNewUrl] = useState("");
  const bulkTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  // Persist bulk-import draft per designer so navigating away (or a preview
  // refresh) doesn't wipe URLs the user is still collecting. Cleared on
  // successful import or explicit Cancel.
  const bulkDraftKey = `ig-bulk-draft:${designerId}`;
  const readBulkDraft = useCallback(() => {
    try {
      return localStorage.getItem(bulkDraftKey) || sessionStorage.getItem(bulkDraftKey) || "";
    } catch {
      return "";
    }
  }, [bulkDraftKey]);
  const writeBulkDraft = useCallback((value: string) => {
    try {
      if (value) {
        localStorage.setItem(bulkDraftKey, value);
        sessionStorage.setItem(bulkDraftKey, value);
      } else {
        localStorage.removeItem(bulkDraftKey);
        sessionStorage.removeItem(bulkDraftKey);
      }
    } catch { /* storage full / disabled */ }
  }, [bulkDraftKey]);
  const [bulkMode, setBulkMode] = useState(() => {
    try { return !!(localStorage.getItem(bulkDraftKey) || sessionStorage.getItem(bulkDraftKey)); } catch { return false; }
  });
  const [bulkText, setBulkText] = useState(() => readBulkDraft());
  const updateBulkText = useCallback((value: string) => {
    setBulkText(value);
    writeBulkDraft(value);
  }, [writeBulkDraft]);
  useEffect(() => {
    writeBulkDraft(bulkText);
  }, [bulkText, writeBulkDraft]);
  useEffect(() => {
    const persistFromDom = () => writeBulkDraft(bulkTextareaRef.current?.value || bulkText);
    window.addEventListener("pagehide", persistFromDom);
    window.addEventListener("beforeunload", persistFromDom);
    return () => {
      window.removeEventListener("pagehide", persistFromDom);
      window.removeEventListener("beforeunload", persistFromDom);
    };
  }, [bulkText, writeBulkDraft]);
  const [fetchingIds, setFetchingIds] = useState<Set<string>>(new Set());
  const [fetchingAll, setFetchingAll] = useState(false);

  const needsHostedImage = (imageUrl: string | null) =>
    !imageUrl || /cdninstagram\.com|fbcdn\.net/i.test(imageUrl) || imageUrl.includes("&amp;");

  const hostedImageTargets = posts.filter((p) => needsHostedImage(p.image_url));

  const extractImageForPost = async (postId: string, postUrl: string): Promise<string | null> => {
    setFetchingIds((prev) => new Set(prev).add(postId));
    try {
      const { data, error } = await supabase.functions.invoke("extract-instagram-image", {
        body: { url: postUrl, postId },
      });
      if (error || !data?.success) {
        toast({
          title: frenchCopy("Could not extract image"),
          description: data?.error || error?.message || "Try pasting the URL manually",
          variant: "destructive",
        });
        return null;
      }
      const imageUrl = data.imageUrl as string;
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, image_url: imageUrl } : p)));
      queryClient.invalidateQueries({ queryKey: ["designer-instagram-posts", designerId] });
      return imageUrl;
    } finally {
      setFetchingIds((prev) => {
        const next = new Set(prev);
        next.delete(postId);
        return next;
      });
    }
  };

  const handleFetchAll = async () => {
    const targets = posts.filter((p) => needsHostedImage(p.image_url));
    if (!targets.length) {
      toast({ title: frenchCopy("All posts already use hosted images") });
      return;
    }
    setFetchingAll(true);
    let fetched = 0;
    for (const post of targets) {
      const result = await extractImageForPost(post.id, post.post_url);
      if (result) fetched++;
    }
    setFetchingAll(false);
    queryClient.invalidateQueries({ queryKey: ["designer-instagram-posts", designerId] });
    toast({ title: `Refreshed ${fetched} of ${targets.length} images` });
  };

  // Extract handles from Instagram URLs
  const handles = instagramUrls.map((url) => {
    const match = url.match(/instagram\.com\/([^/?]+)/);
    return match ? match[1] : null;
  }).filter(Boolean) as string[];

  useEffect(() => {
    supabase
      .from("designer_instagram_posts" as any)
      .select("*")
      .eq("designer_id", designerId)
      .order("sort_order", { ascending: true })
      .then(({ data }) => {
        setPosts((data as any[]) || []);
        setLoaded(true);
      });
  }, [designerId]);

  const handleAdd = async () => {
    const url = newUrl.trim();
    if (!url) return;
    const order = posts.length;
    const { data, error } = await (supabase.from("designer_instagram_posts" as any) as any)
      .insert({ designer_id: designerId, post_url: url, sort_order: order })
      .select()
      .single();
    if (error) {
      toast({ title: frenchCopy("Failed to add"), description: error.message, variant: "destructive" });
    } else if (data) {
      setPosts((prev) => [...prev, data as any]);
      setNewUrl("");
      queryClient.invalidateQueries({ queryKey: ["designer-instagram-posts", designerId] });
    }
  };

  const [bulkImporting, setBulkImporting] = useState(false);

  const handleBulkAdd = async () => {
    const urls = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && l.includes("instagram.com"));
    if (!urls.length) {
      toast({ title: frenchCopy("No valid URLs found"), description: frenchCopy("Paste Instagram post URLs, one per line."), variant: "destructive" });
      return;
    }
    setBulkImporting(true);
    let startOrder = posts.length;
    const rows = urls.map((url, i) => ({
      designer_id: designerId,
      post_url: url,
      sort_order: startOrder + i,
    }));
    const { data, error } = await (supabase.from("designer_instagram_posts" as any) as any)
      .insert(rows)
      .select();
    if (error) {
      toast({ title: frenchCopy("Bulk import failed"), description: error.message, variant: "destructive" });
      setBulkImporting(false);
      return;
    }
    if (!data) {
      setBulkImporting(false);
      return;
    }
    const newPosts = data as any[];
    setPosts((prev) => [...prev, ...newPosts]);
    updateBulkText("");
    setBulkMode(false);
    queryClient.invalidateQueries({ queryKey: ["designer-instagram-posts", designerId] });
    toast({ title: `${newPosts.length} posts added — auto-fetching images…` });

    // Immediately auto-fetch images for all new posts
    let fetched = 0;
    for (const post of newPosts) {
      const result = await extractImageForPost(post.id, post.post_url);
      if (result) fetched++;
    }
    setBulkImporting(false);
    queryClient.invalidateQueries({ queryKey: ["designer-instagram-posts", designerId] });
    toast({ title: `Fetched ${fetched} of ${newPosts.length} images` });
  };
  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this Instagram post? This action cannot be undone.")) return;
    await (supabase.from("designer_instagram_posts" as any) as any).delete().eq("id", id);
    setPosts((prev) => prev.filter((p) => p.id !== id));
    queryClient.invalidateQueries({ queryKey: ["designer-instagram-posts", designerId] });
  };

  const handleCaptionChange = async (id: string, caption: string) => {
    setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, caption: caption || null } : p)));
    await (supabase.from("designer_instagram_posts" as any) as any).update({ caption: caption || null }).eq("id", id);
  };

  const handleImageUrlChange = async (id: string, imageUrl: string) => {
    setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, image_url: imageUrl || null } : p)));
    await (supabase.from("designer_instagram_posts" as any) as any).update({ image_url: imageUrl || null }).eq("id", id);
  };

  const handlePostUrlChange = async (id: string, postUrl: string) => {
    setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, post_url: postUrl } : p)));
    await (supabase.from("designer_instagram_posts" as any) as any).update({ post_url: postUrl }).eq("id", id);
  };

  const handleMovePost = async (index: number, direction: "up" | "down") => {
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= posts.length) return;
    const updated = [...posts];
    [updated[index], updated[newIndex]] = [updated[newIndex], updated[index]];
    const reordered = updated.map((p, i) => ({ ...p, sort_order: i }));
    setPosts(reordered);
    for (const p of reordered) {
      await (supabase.from("designer_instagram_posts" as any) as any)
        .update({ sort_order: p.sort_order })
        .eq("id", p.id);
    }
    queryClient.invalidateQueries({ queryKey: ["designer-instagram-posts", designerId] });
  };

  if (!loaded) return null;

  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
        <Instagram className="w-3.5 h-3.5" /> <FrenchText text={"Instagram Posts"} /> {handles.length > 0 && (
          <span className="normal-case font-normal flex items-center gap-1.5 ml-1">
            —
            {handles.map((handle) => (
              <a
                key={handle}
                href={`https://www.instagram.com/${handle}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline font-normal"
              >
                @{handle}
              </a>
            ))}
          </span>
        )}
        {handles.length === 0 && (
          <span className="normal-case font-normal"><FrenchText text={"(curated posts displayed on the designer profile)"} /></span>
        )}
      </label>
      <div className="mt-2 mb-1 flex items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={handleFetchAll}
          disabled={fetchingAll || posts.length === 0}
          className="text-xs gap-1.5"
        >
          {fetchingAll ? <DotCircleLoader size="sm" /> : <Wand2 className="w-3 h-3" />}
          {fetchingAll
            ? frenchCopy("Refreshing…")
            : posts.length === 0
              ? frenchCopy("Auto-fetch images")
              : hostedImageTargets.length > 0
                ? `Auto-fetch ${hostedImageTargets.length} image${hostedImageTargets.length > 1 ? frenchCopy("s") : ""}`
                : `Refresh all ${posts.length} image${posts.length > 1 ? frenchCopy("s") : ""}`}
        </Button>
        {posts.length === 0 && (
          <span className="text-xs text-muted-foreground"><FrenchText text={"Add post URLs below (single or bulk), then click Auto-fetch to pull thumbnails automatically."} /></span>
        )}
      </div>
      <div className="mt-2 space-y-2">
        {posts.map((post) => (
          <div key={post.id} className="flex flex-wrap items-start gap-2 rounded-md border border-border/60 p-2">
            <div className="flex flex-col gap-0.5 shrink-0 mt-1">
              <button
                onClick={() => handleMovePost(posts.indexOf(post), "up")}
                disabled={posts.indexOf(post) === 0}
                className="text-muted-foreground hover:text-foreground disabled:opacity-20 transition-colors p-0.5"
                title={frenchCopy("Move up")}
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleMovePost(posts.indexOf(post), "down")}
                disabled={posts.indexOf(post) === posts.length - 1}
                className="text-muted-foreground hover:text-foreground disabled:opacity-20 transition-colors p-0.5"
                title={frenchCopy("Move down")}
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>
            {post.image_url && (
              <img src={post.image_url} alt="" className="w-10 h-10 object-cover rounded shrink-0 mt-0.5" />
            )}
            <div className="flex items-center gap-1 min-w-[120px] max-w-[300px] flex-1 mt-0.5">
              <Input
                value={post.post_url}
                onChange={(e) => handlePostUrlChange(post.id, e.target.value)}
                placeholder={frenchCopy("https://www.instagram.com/p/...")}
                className="text-[10px] flex-1"
              />
              <a href={post.post_url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary shrink-0">
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <Input
              value={post.image_url || ""}
              onChange={(e) => handleImageUrlChange(post.id, e.target.value)}
              placeholder={frenchCopy("Image URL")}
              className="text-xs min-w-[220px] flex-1"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => extractImageForPost(post.id, post.post_url)}
              disabled={fetchingIds.has(post.id)}
              className="h-9 shrink-0 gap-1.5 text-xs"
              title={needsHostedImage(post.image_url) ? frenchCopy("Fetch hosted image") : frenchCopy("Refresh hosted image")}
            >
              {fetchingIds.has(post.id) ? <DotCircleLoader size="sm" className="w-3.5 h-3.5" /> : <Wand2 className="w-3.5 h-3.5" />}
              {needsHostedImage(post.image_url) ? frenchCopy("Auto-fetch") : frenchCopy("Refresh")}
            </Button>
            <Input
              value={post.caption || ""}
              onChange={(e) => handleCaptionChange(post.id, e.target.value)}
              placeholder={frenchCopy("Caption")}
              className="text-xs w-32 min-w-[140px]"
            />
            <button
              onClick={() => handleDelete(post.id)}
              className="text-muted-foreground hover:text-destructive transition-colors p-1 mt-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        {bulkMode ? (
          <div className="space-y-2">
            <textarea
              ref={bulkTextareaRef}
              value={bulkText}
              onChange={(e) => updateBulkText(e.target.value)}
              onInput={(e) => writeBulkDraft(e.currentTarget.value)}
              placeholder={frenchCopy("Paste Instagram post URLs, one per line:\nhttps://www.instagram.com/p/ABC123/\nhttps://www.instagram.com/p/DEF456/")}
              className="w-full text-xs border rounded-md p-2 h-24 resize-y bg-background text-foreground"
            />
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={handleBulkAdd} disabled={!bulkText.trim() || bulkImporting} className="text-xs h-8 gap-1.5">
                {bulkImporting ? <DotCircleLoader size="sm" /> : <Plus className="w-3 h-3" />}
                {bulkImporting ? frenchCopy("Importing & fetching images…") : frenchCopy("Import & Auto-fetch")}
              </Button>
              <button onClick={() => { setBulkMode(false); updateBulkText(""); }} className="text-xs text-muted-foreground hover:text-foreground" disabled={bulkImporting}> <FrenchText text={"Cancel"} /> </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Input
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder={frenchCopy("https://www.instagram.com/p/...")}
              className="text-xs flex-1"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAdd(); } }}
            />
            <Button size="sm" variant="outline" onClick={handleAdd} disabled={!newUrl.trim()} className="text-xs h-8">
              <Plus className="w-3 h-3 mr-1" /> <FrenchText text={"Add"} /> </Button>
            <button onClick={() => setBulkMode(true)} className="text-xs text-muted-foreground hover:text-primary whitespace-nowrap"> <FrenchText text={"Bulk import"} /> </button>
          </div>
        )}
      </div>
    </div>
  );
}
interface DesignerRow {
  id: string;
  slug: string;
  name: string;
  display_name: string | null;
  specialty: string;
  biography: string;
  philosophy: string;
  notable_works: string;
  image_url: string;
  hero_image_url: string | null;
  source: string;
  is_published: boolean;
  trade_only: boolean;
  biography_images: string[];
  links: Record<string, string> | null;
  instagram_handle: string | null;
  instagram_handle_2: string | null;
  parent_badge_label: string | null;
  /** Optional brand safety cap on trade discount, in percent (5 = 5%). */
  max_trade_discount: number | null;
}


const DESIGNER_EDITOR_DRAFT_KEY = "ma-designer-editor-draft-v2";
/**
 * Tiny, always-written companion key holding only the navigation state
 * (search / letter / open row). The full draft write is debounced 500ms
 * because it serializes every buffered biography; this one is cheap enough to
 * write synchronously on every change, so an unexpected reload (iOS memory
 * purge, build refresh, Cmd+R) can never lose the open designer.
 */
const DESIGNER_EDITOR_NAV_KEY = "ma-designer-editor-nav-v1";

type DesignerEditorNav = {
  search: string;
  activeLetter: string | null;
  expandedId: string | null;
};

type DesignerEditorDraft = {
  search: string;
  activeLetter: string | null;
  expandedId: string | null;
  editBuffer: Record<string, Partial<DesignerRow>>;
  previewId: string | null;
  previewMobile: boolean;
  previewDebug: boolean;
  updatedAt: number;
};

/**
 * Freeze-loop guard. Set before restoring the open designer and cleared once
 * the editor has stayed responsive for a few seconds. If a load hangs (or is
 * killed mid-restore), the marker survives, and the next load opens fresh
 * instead of re-entering the same stuck state.
 */
const DESIGNER_EDITOR_RESTORE_GUARD_KEY = "ma-designer-editor-restore-guard-v1";
// Decided once per page load (module scope), so StrictMode double-invokes and
// remounts within the same load never mistake their own marker for a hang.
let previousLoadHungDecision: boolean | null = null;
const didPreviousLoadHang = (): boolean => {
  if (previousLoadHungDecision !== null) return previousLoadHungDecision;
  previousLoadHungDecision = false;
  try {
    previousLoadHungDecision = sessionStorage.getItem(DESIGNER_EDITOR_RESTORE_GUARD_KEY) === "1";
    sessionStorage.setItem(DESIGNER_EDITOR_RESTORE_GUARD_KEY, "1");
  } catch { /* storage unavailable */ }
  return previousLoadHungDecision;
};

const readDesignerEditorDraft = (): Partial<DesignerEditorDraft> => {
  if (typeof window === "undefined") return {};
  const previousLoadHung = didPreviousLoadHang();
  // Escape hatch: ?fresh=1 (or a previous load that never became responsive)
  // opens the editor with nothing expanded (unsaved text edits in the draft
  // buffer are kept) so a stuck restore can be bypassed.
  try {
    if (new URLSearchParams(window.location.search).get("fresh") === "1") {
      localStorage.removeItem(DESIGNER_EDITOR_NAV_KEY);
      sessionStorage.removeItem(DESIGNER_EDITOR_NAV_KEY);
      Object.keys(sessionStorage)
        .filter((k) => k.startsWith("designer_editor_expanded_pick_v1::"))
        .forEach((k) => sessionStorage.removeItem(k));
      const raw = localStorage.getItem(DESIGNER_EDITOR_DRAFT_KEY) || sessionStorage.getItem(DESIGNER_EDITOR_DRAFT_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return { editBuffer: parsed.editBuffer ?? {} };
    }
  } catch { /* fall through to normal restore */ }
  let draft: Partial<DesignerEditorDraft> = {};
  try {
    // Prefer localStorage (survives tab close + hard reloads); fall back to
    // sessionStorage for drafts saved by older builds.
    const raw =
      localStorage.getItem(DESIGNER_EDITOR_DRAFT_KEY) ||
      sessionStorage.getItem(DESIGNER_EDITOR_DRAFT_KEY);
    if (raw) draft = JSON.parse(raw);
  } catch {
    draft = {};
  }
  // The nav key is written synchronously, so it is always at least as fresh as
  // the debounced draft — let it win for the three fields it owns.
  try {
    const rawNav =
      localStorage.getItem(DESIGNER_EDITOR_NAV_KEY) ||
      sessionStorage.getItem(DESIGNER_EDITOR_NAV_KEY);
    if (rawNav) {
      const nav = JSON.parse(rawNav) as Partial<DesignerEditorNav>;
      draft = {
        ...draft,
        search: nav.search ?? draft.search,
        activeLetter: Object.hasOwn(nav, "activeLetter") ? nav.activeLetter : draft.activeLetter ?? null,
        expandedId: Object.hasOwn(nav, "expandedId") ? nav.expandedId : draft.expandedId ?? null,
      };
    }
  } catch { /* noop */ }
  // A genuinely interrupted restore may collapse the heavy accordion, but
  // must never send the editor back to the beginning of All designers.
  return recoverDesignerEditorDraft(draft, {}, previousLoadHung);
};



const TradeDesignersAdmin = () => {
  const frenchCopy = useFrenchCopy();
  const { isAdmin, isSuperAdmin, loading, rolesLoaded, user } = useAuth();
  // Tab focus re-fires auth events and flips `loading` briefly; never tear
  // down the editor (and all its pick state) once it has rendered.
  const didMountEditorRef = useRef(false);
  if (!loading) didMountEditorRef.current = true;
  const showAuthCheck = (loading && !didMountEditorRef.current) || (!!user && !rolesLoaded && !isAdmin);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [initialDraft] = useState<Partial<DesignerEditorDraft>>(() => readDesignerEditorDraft());
  // Clear the freeze-loop guard once the editor has stayed responsive.
  useEffect(() => {
    const markResponsive = () => {
      try { sessionStorage.removeItem(DESIGNER_EDITOR_RESTORE_GUARD_KEY); } catch { /* noop */ }
    };
    const t = window.setTimeout(markResponsive, 5000);
    // A normal reload/navigation is not a hung page. Only abrupt termination
    // without these lifecycle events should leave the crash-loop marker.
    window.addEventListener("pagehide", markResponsive);
    window.addEventListener("beforeunload", markResponsive);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("pagehide", markResponsive);
      window.removeEventListener("beforeunload", markResponsive);
      markResponsive();
    };
  }, []);

  // Restore filter state (search + letter) AND the open designer accordion so a
  // refresh keeps the editor exactly where it was. The preview pane stays
  // closed: reopening that heaviest subtree synchronously on mount can trap it.
  const [search, setSearch] = useState(initialDraft.search ?? "");
  const [activeLetter, setActiveLetter] = useState<string | null>(initialDraft.activeLetter ?? null);
  const [expandedId, setExpandedId] = useState<string | null>(initialDraft.expandedId ?? null);

  const [editBuffer, setEditBuffer] = useState<Record<string, Partial<DesignerRow>>>(initialDraft.editBuffer ?? {});
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewMobile, setPreviewMobile] = useState(false);
  const [previewDebug, setPreviewDebug] = useState(false);
  const [visibleRowCount, setVisibleRowCount] = useState(INITIAL_DESIGNER_ROWS);
  const [chineseProgress, setChineseProgress] = useState<DesignerTranslationProgress>({ running: false, completed: 0, total: 0, failed: 0 });

  // Synchronous, cheap persistence of the navigation state. Runs on every
  // change (no debounce) so the open designer survives any reload — including
  // ones we get no unload event for (iOS tab eviction, crash, forced refresh).
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const hasNav = search.trim() !== "" || activeLetter !== null || expandedId !== null;
      if (!hasNav) {
        localStorage.removeItem(DESIGNER_EDITOR_NAV_KEY);
        sessionStorage.removeItem(DESIGNER_EDITOR_NAV_KEY);
        return;
      }
      const payload = JSON.stringify({ search, activeLetter, expandedId } satisfies DesignerEditorNav);
      localStorage.setItem(DESIGNER_EDITOR_NAV_KEY, payload);
      sessionStorage.setItem(DESIGNER_EDITOR_NAV_KEY, payload);
    } catch { /* storage full / disabled — editing must still work */ }
  }, [search, activeLetter, expandedId]);

  useEffect(() => {

    const hasUnsaved = Object.keys(editBuffer).length > 0;

    const persistDraft = () => {
      if (typeof window === "undefined") return;
      const hasState =
        search.trim() !== "" ||
        activeLetter !== null ||
        expandedId !== null ||
        previewId !== null ||
        previewMobile ||
        previewDebug ||
        hasUnsaved;

      try {
        if (!hasState) {
          localStorage.removeItem(DESIGNER_EDITOR_DRAFT_KEY);
          sessionStorage.removeItem(DESIGNER_EDITOR_DRAFT_KEY);
          return;
        }

        const payload = JSON.stringify({
          search,
          activeLetter,
          expandedId,
          editBuffer,
          previewId,
          previewMobile,
          previewDebug,
          updatedAt: Date.now(),
        } satisfies DesignerEditorDraft);

        // Write to BOTH stores: localStorage survives reloads / new-build
        // banners / accidental tab closes; sessionStorage keeps per-tab
        // isolation for restoration when reopening the same tab.
        localStorage.setItem(DESIGNER_EDITOR_DRAFT_KEY, payload);
        sessionStorage.setItem(DESIGNER_EDITOR_DRAFT_KEY, payload);
      } catch {
        /* keep editing even if browser storage is unavailable */
      }
    };

    // Browser storage writes are synchronous. Debounce them so editing a long
    // biography never serializes the entire draft buffer on every keystroke.
    const persistTimer = window.setTimeout(persistDraft, 500);
    window.addEventListener("pagehide", persistDraft);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") persistDraft();
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Persist the draft on unload WITHOUT a blocking "Leave site?" prompt.
    // The prompt froze the embedded preview on every reload (code updates
    // reload the iframe, where the dialog can be invisible). Drafts are
    // restored from sessionStorage on next load, so nothing is lost.
    const onBeforeUnload = () => {
      if (hasUnsaved) persistDraft();
    };
    window.addEventListener("beforeunload", onBeforeUnload);

    return () => {
      window.clearTimeout(persistTimer);
      persistDraft();
      window.removeEventListener("pagehide", persistDraft);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [search, activeLetter, expandedId, editBuffer, previewId, previewMobile, previewDebug]);


  // After data loads on mount, scroll the previously expanded row back into view
  const didRestoreScrollRef = useRef(false);

  const { data: designers = [], isLoading } = useQuery({
    queryKey: ["admin-designers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("designers")
        .select("id, slug, name, display_name, founder, specialty, biography, philosophy, notable_works, image_url, hero_image_url, source, is_published, trade_only, biography_images, links, instagram_handle, instagram_handle_2, parent_badge_label, max_trade_discount");
      if (error) throw error;
      return (data || [])
        .map((row) => ({
          ...row,
          biography: sanitizeBiographyCitations(row.biography),
        }))
        .sort((a, b) => sortNameKey(a.display_name || a.name).localeCompare(sortNameKey(b.display_name || b.name))) as DesignerRow[];
    },
    enabled: !!isAdmin,
    staleTime: 5 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const handleChineseTranslation = async () => {
    if (chineseProgress.running) return;
    setChineseProgress({ running: true, completed: 0, total: 0, failed: 0 });
    try {
      const result = await translateDesignerProfilesToChinese(designers, setChineseProgress);
      toast({
        title: result.failed.length ? "Chinese translation partially completed" : "Chinese profiles saved",
        description: `${result.translated} translated · ${result.skipped} unchanged${result.failed.length ? ` · ${result.failed.length} need retry` : ""}`,
        variant: result.failed.length ? "destructive" : "default",
      });
      await queryClient.invalidateQueries({ queryKey: ["designer-content-translation"] });
    } catch (error) {
      toast({ title: frenchCopy("Chinese translation could not start"), description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
      setChineseProgress((current) => ({ ...current, running: false }));
    }
  };

  // Once designers are loaded, scroll the previously expanded row into view
  // so returning from another page lands you exactly where you left off.
  useEffect(() => {
    if (didRestoreScrollRef.current) return;
    if (!expandedId || designers.length === 0) return;
    didRestoreScrollRef.current = true;
    // Wait a tick for the accordion content to render before scrolling.
    const t = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-designer-row-id="${expandedId}"]`,
      );
      if (el) {
        el.scrollIntoView({ block: "start", behavior: "instant" as ScrollBehavior });
        // Nudge up a bit so the row header isn't glued to the top edge.
        window.scrollBy({ top: -80, behavior: "instant" as ScrollBehavior });
      }
    }, 120);
    return () => window.clearTimeout(t);
  }, [designers.length, expandedId]);

  // Fetch public vs total picks count per designer for debug counter
  const { data: picksCountMap = {} } = useQuery({
    queryKey: ["admin-public-picks-counts"],
    queryFn: async () => {
      const [pubRes, allRes] = await Promise.all([
        supabase.from("designer_curator_picks_public").select("designer_id"),
        supabase.from("designer_curator_picks").select("designer_id, trade_only"),
      ]);
      if (pubRes.error) throw pubRes.error;
      if (allRes.error) throw allRes.error;
      const counts: Record<string, { public: number; total: number; tradeOnly: number }> = {};
      (allRes.data || []).forEach((row) => {
        if (!row.designer_id) return;
        counts[row.designer_id] = counts[row.designer_id] || { public: 0, total: 0, tradeOnly: 0 };
        counts[row.designer_id].total += 1;
        if (row.trade_only) counts[row.designer_id].tradeOnly += 1;
      });
      (pubRes.data || []).forEach((row) => {
        if (!row.designer_id) return;
        counts[row.designer_id] = counts[row.designer_id] || { public: 0, total: 0, tradeOnly: 0 };
        counts[row.designer_id].public += 1;
      });
      return counts;
    },
    enabled: !!isAdmin,
    staleTime: 5 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const { data: pickSearchMap = {} } = useQuery({
    queryKey: ["admin-pick-search-map"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("designer_curator_picks")
        .select("designer_id, title, subtitle");
      if (error) throw error;
      return ((data || []) as { designer_id: string | null; title: string | null; subtitle: string | null }[]).reduce<Record<string, string>>(
        (acc, row) => {
          if (!row.designer_id) return acc;
          acc[row.designer_id] = [acc[row.designer_id], row.title, row.subtitle].filter(Boolean).join(" ");
          return acc;
        },
        {},
      );
    },
    enabled: !!isAdmin,
    staleTime: 5 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  const saveMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<DesignerRow> }) => {
      const payload = { ...updates, updated_at: new Date().toISOString() };
      // Filter out empty strings from biography_images before saving
      if (payload.biography_images) {
        payload.biography_images = payload.biography_images.filter((u: string) => u.trim() !== "");
      }
      const { error } = await supabase
        .from("designers")
        .update(payload)
        .eq("id", id);
      if (error) throw error;
      return { id, payload };
    },
    onSuccess: async ({ id, payload }) => {
      // Optimistically patch the query cache so the UI never loses data
      queryClient.setQueryData<DesignerRow[]>(["admin-designers"], (old) =>
        old?.map((d) => (d.id === id ? { ...d, ...payload } : d))
      );
      toast({ title: frenchCopy("Saved"), description: frenchCopy("Designer updated successfully.") });
      // Wait for refetch to complete before clearing buffer, so fresh server
      // data is available and the UI never falls back to stale cached values
      await queryClient.invalidateQueries({ queryKey: ["admin-designers"] });
      queryClient.invalidateQueries({ queryKey: ["brand-discount-caps"] });
      // Clear the edit buffer only after the refetch has landed
      setEditBuffer((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    },
    onError: (err: any) => {
      toast({ title: frenchCopy("Error"), description: err.message, variant: "destructive" });
    },
  });

  const filtered = useMemo(() => {
    let list = designers;
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          (d.display_name?.toLowerCase().includes(q)) ||
          d.specialty.toLowerCase().includes(q) ||
          (pickSearchMap[d.id]?.toLowerCase().includes(q) ?? false)
      );
    }
    if (activeLetter) {
      list = list.filter((d) => lastNameInitial(d.display_name || d.name) === activeLetter);
    }
    return list;
  }, [designers, search, activeLetter, pickSearchMap]);

  const visibleDesigners = useMemo(() => {
    const visible = filtered.slice(0, visibleRowCount);
    if (expandedId && !visible.some((designer) => designer.id === expandedId)) {
      const expanded = filtered.find((designer) => designer.id === expandedId);
      if (expanded) visible.push(expanded);
    }
    return visible;
  }, [filtered, visibleRowCount, expandedId]);

  const letterCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    designers.forEach((d) => {
      const letter = lastNameInitial(d.display_name || d.name);
      if (letter) counts[letter] = (counts[letter] || 0) + 1;
    });
    return counts;
  }, [designers]);

  // Detect broken/missing/duplicate slugs (read-only audit, never auto-mutates)
  const slugHealthMap = useSlugHealthMap(designers);

  const designersById = useMemo(
    () => new Map(designers.map((designer) => [designer.id, designer])),
    [designers]
  );

  const getField = useCallback(
    (id: string, field: keyof DesignerRow) => {
      return (editBuffer[id]?.[field] ?? designersById.get(id)?.[field]) as string;
    },
    [editBuffer, designersById]
  );

  const setField = useCallback(<K extends keyof DesignerRow>(id: string, field: K, value: DesignerRow[K]) => {
    setEditBuffer((prev) => ({
      ...prev,
      [id]: { ...prev[id], [field]: value },
    }));
  }, []);

  const hasChanges = (id: string) => !!editBuffer[id] && Object.keys(editBuffer[id]).length > 0;

  /* ── Sub-component: Biography preview with duplicate-media warning ── */
  const PreviewWithDuplicateCheck = useCallback(
    ({ designer, editBuffer: eb, previewMobile: pm, previewDebug: pd, getField: gf }: {
      designer: DesignerRow;
      editBuffer: Record<string, Partial<DesignerRow>>;
      previewMobile: boolean;
      previewDebug: boolean;
      getField: (id: string, field: keyof DesignerRow) => string;
    }) => {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      const { data: curatorPicks = [] } = useQuery({
        queryKey: ["admin-designer-picks", designer.id],
        queryFn: async () => {
          const { data, error } = await supabase
            .from("designer_curator_picks")
            .select("id, image_url, title")
            .eq("designer_id", designer.id);
          if (error) throw error;
          return data || [];
        },
      });

      const bioText = gf(designer.id, "biography") || "";
      const bioImages = (eb[designer.id]?.biography_images ?? designer.biography_images) || [];

      // Collect all bio media URLs (manual + inline)
      const bioUrls = new Set<string>();
      bioImages.forEach((raw: string) => {
        const url = raw.split("|")[0].trim();
        if (url) bioUrls.add(url);
      });
      // Extract inline URLs from biography text
      bioText.split("\n").forEach((line: string) => {
        const trimmed = line.trim();
        if (/^https?:\/\/.+\.(jpg|jpeg|png|webp|gif|mp4|mov)/i.test(trimmed)) {
          bioUrls.add(trimmed.split("|")[0].trim());
        }
      });

      // Find duplicates
      const duplicates = curatorPicks.filter((p) => bioUrls.has(p.image_url));

      return (
        <div className="mt-4 rounded-lg border border-dashed border-border bg-background overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-3 pb-2">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium"> <FrenchText text={"Editorial render preview"} /> </p>
            <div className="flex flex-col items-end gap-2">
              <div className="flex items-center gap-1 bg-muted rounded-md p-0.5">
                <button
                  onClick={() => setPreviewMobile(false)}
                  className={cn(
                    "flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium transition-colors",
                    !pm ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Monitor className="w-3 h-3" /> <FrenchText text={"Desktop"} /> </button>
                <button
                  onClick={() => setPreviewMobile(true)}
                  className={cn(
                    "flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium transition-colors",
                    pm ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Smartphone className="w-3 h-3" /> <FrenchText text={"Mobile"} /> </button>
              </div>
              <label className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground"> <FrenchText text={"Debug media order"} /> <Switch checked={pd} onCheckedChange={setPreviewDebug} />
              </label>
            </div>
          </div>

          {duplicates.length > 0 && (
            <div className="mx-4 mb-2 rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700 px-3 py-2 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
              <div className="text-xs text-amber-800 dark:text-amber-300">
                <span className="font-semibold">{duplicates.length} <FrenchText text={"image"} />{duplicates.length > 1 ? frenchCopy("s") : ""} <FrenchText text={"also used in Curators&apos; Picks"} /></span>
                {" — "}<FrenchText text={"these will be deprioritised in the grid."} /> <ul className="mt-1 list-disc pl-4 text-[11px] opacity-80">
                  {duplicates.map((p) => (
                    <li key={p.id} className="truncate max-w-sm">
                      <a
                        href={`/designers/${designer.slug}?highlight=${p.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline decoration-amber-400 underline-offset-2 hover:text-amber-900 dark:hover:text-amber-200 transition-colors cursor-pointer"
                      >
                        {p.title} <ExternalLink className="w-2.5 h-2.5 inline-block ml-0.5" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className={cn(
            "mx-auto p-4 transition-all duration-300",
            pm ? "max-w-[375px] border-x border-border" : "max-w-none"
          )}>
            <Suspense fallback={<div className="h-20 flex items-center justify-center text-xs text-muted-foreground"><FrenchText text={"Loading…"} /></div>}>
              <EditorialBiography
                biography={bioText}
                biographyImages={bioImages}
                pickImages={[]}
                designerName={designer.name}
                debugMediaOrder={pd}
              />
            </Suspense>
          </div>
        </div>
      );
    },
    [setPreviewMobile, setPreviewDebug]
  );

  if (showAuthCheck) {
    return (
      <div className="p-8 text-sm text-muted-foreground font-body"> <FrenchText text={"Checking admin access…"} /> </div>
    );
  }
  if (!isAdmin) {
    if (import.meta.env.DEV) {
      return (
        <div className="p-8 max-w-xl space-y-3">
          <h1 className="font-display text-xl"><FrenchText text={"Admin access required"} /></h1>
          <p className="text-sm text-muted-foreground font-body"> <FrenchText text={"You're signed in but your account doesn't have the"} /> <code><FrenchText text={"admin"} /></code> <FrenchText text={"role, so the Designer Editor can't load. In production you'd be redirected to"} />{" "}
            <code><FrenchText text={"/trade"} /></code><FrenchText text={"; in the preview we show this message instead so the page isn't silently blank."} /> </p>
        </div>
      );
    }
    return <Navigate to="/trade" replace />;
  }

  return (
    <>
      <Helmet>
        <title>{frenchCopy("Designer Editor — Trade Admin")}</title>
      </Helmet>

      <div className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h1 className="font-display text-2xl tracking-wide"><FrenchText text={"Designer Editor"} /></h1>
            <p className="text-sm text-muted-foreground mt-1">
              {designers.length} <FrenchText text={"designers · Search, filter, and edit biographies inline."} /> </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleChineseTranslation()}
              disabled={chineseProgress.running || designers.length === 0}
              className="h-auto gap-1.5 px-3 py-1.5 text-xs font-body"
              title={frenchCopy("Translate changed designer biographies into Simplified Chinese; designer and product names stay unchanged")}
            >
              {chineseProgress.running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
              {chineseProgress.running ? `中文 ${chineseProgress.completed}/${chineseProgress.total}` : frenchCopy("Translate Chinese")}
            </Button>
            <AdminPriceHistory />
            {(() => {
              const expanded = designers.find((d) => d.id === expandedId);
              if (!expanded) {
                return (
                  <span
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-dashed border-border text-xs font-body text-muted-foreground/70"
                    title={frenchCopy("Expand a designer accordion below to enable the biography PDF download")}
                  >
                    <FileDown className="h-3.5 w-3.5" /> <FrenchText text={"Biography PDF"} /> </span>
                );
              }
              const merged = { ...expanded, ...(editBuffer[expanded.id] ?? {}) } as DesignerRow;
              return (
                <BiographyPdfButton
                  designerName={merged.display_name || merged.name}
                  specialty={merged.specialty}
                  philosophy={merged.philosophy ?? ""}
                  biography={merged.biography ?? ""}
                  biographyImages={(merged.biography_images as string[] | null) ?? []}
                  heroImageUrl={merged.hero_image_url ?? merged.image_url ?? null}
                  heroImageFallbackUrl={
                    merged.hero_image_url && merged.image_url && merged.hero_image_url !== merged.image_url
                      ? merged.image_url
                      : null
                  }
                  profileUrl={`https://www.maisonaffluency.com/designers/${merged.slug}`}
                />
              );
            })()}
            <Link
              to="/trade/collectibles/admin"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-xs font-body text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-all"
              title={frenchCopy("Toggle Collectibles ateliers between Public and Trade Only")}
            >
              <Gem className="h-3.5 w-3.5" /> <FrenchText text={"Collectibles"} /> </Link>
            <Link
              to="/trade/designers/instagram"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border text-xs font-body text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-all"
            >
              <Instagram className="h-3.5 w-3.5" /> <FrenchText text={"IG Audit"} /> </Link>
          </div>
        </div>

        {/* Completeness Audit */}
        <DesignerCompletenessAudit />
        <CatalogueSpecAudit />


        <div className="space-y-3">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder={frenchCopy("Search by name or specialty…")}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setActiveLetter(null);
              }}
              className="pl-10"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            <button
              onClick={() => setActiveLetter(null)}
              className={`px-2 py-1 text-xs rounded transition-colors ${
                !activeLetter
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            > <FrenchText text={"All"} /> </button>
            {ALPHABET.map((letter) => {
              const count = letterCounts[letter] || 0;
              return (
                <button
                  key={letter}
                  onClick={() => {
                    setActiveLetter(letter === activeLetter ? null : letter);
                    setSearch("");
                  }}
                  disabled={count === 0}
                  className={`px-2 py-1 text-xs rounded transition-colors ${
                    activeLetter === letter
                      ? "bg-primary text-primary-foreground"
                      : count > 0
                      ? "bg-muted text-muted-foreground hover:text-foreground"
                      : "bg-muted/50 text-muted-foreground/30 cursor-not-allowed"
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>

        {/* Results */}
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground py-8 text-center"><FrenchText text={"No designers match your search."} /></p>
        ) : (
          <div className="space-y-1">
            {visibleDesigners.map((d) => {
              const isOpen = expandedId === d.id;
              const dirty = hasChanges(d.id);

              return (
                <div
                  key={d.id}
                  data-designer-row-id={d.id}
                  className="border border-border rounded-sm overflow-hidden"
                >
                  {/* Row header */}
                  <button
                    onClick={() => setExpandedId(isOpen ? null : d.id)}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/30 transition-colors"
                  >
                    {(d.image_url || d.hero_image_url) && (
                      <img
                        src={d.image_url || d.hero_image_url || ""}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="w-10 h-10 rounded-full object-cover shrink-0 bg-muted"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (d.hero_image_url && img.src !== d.hero_image_url) {
                            img.src = d.hero_image_url;
                          } else {
                            img.style.visibility = "hidden";
                          }
                        }}
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm truncate">{d.display_name || d.name}</span>
                        <Badge variant={d.is_published ? "default" : "secondary"} className="text-[10px] px-1.5 py-0">
                          {d.is_published ? frenchCopy("Published") : frenchCopy("Draft")}
                        </Badge>
                        {(picksCountMap[d.id]?.total ?? 0) > 0 && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-mono">
                            {picksCountMap[d.id].public} <FrenchText text={"public"} /> {(picksCountMap[d.id].tradeOnly ?? 0) > 0 &&
                              ` · ${picksCountMap[d.id].tradeOnly} trade-only`}
                          </Badge>
                        )}
                        {dirty && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-secondary text-secondary"> <FrenchText text={"Unsaved"} /> </Badge>
                        )}
                        {slugHealthMap.get(d.id) && (
                          <SlugHealthBadge
                            designer={d}
                            issue={slugHealthMap.get(d.id)!}
                            allDesigners={designers}
                          />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{d.specialty}</p>
                    </div>
                    {isOpen ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                  </button>

                  {/* Expanded editor */}
                  {isOpen && (
                    <div className="border-t border-border px-4 py-4 space-y-4 bg-muted/10">
                      <div>
                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider"><FrenchText text={"Biography"} /></label>
                        <BiographyToolbar
                          textareaId={`bio-editor-${d.id}`}
                          value={getField(d.id, "biography")}
                          onChange={(v) => setField(d.id, "biography", v)}
                        />
                        <Textarea
                          id={`bio-editor-${d.id}`}
                          value={getField(d.id, "biography")}
                          onChange={(e) => setField(d.id, "biography", e.target.value)}
                          rows={10}
                          className="font-body text-sm font-mono"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider"><FrenchText text={"Philosophy / Pull-quote"} /></label>
                        <Textarea
                          value={getField(d.id, "philosophy")}
                          onChange={(e) => setField(d.id, "philosophy", e.target.value)}
                          rows={3}
                          className="mt-1 font-body text-sm"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider"><FrenchText text={"Specialty"} /></label>
                        <Input
                          value={getField(d.id, "specialty")}
                          onChange={(e) => setField(d.id, "specialty", e.target.value)}
                          className="mt-1 text-sm"
                        />
                      </div>

                      {/* Brand margin safety cap */}
                      {(() => {
                        const edited = editBuffer[d.id] && "max_trade_discount" in editBuffer[d.id]!;
                        const raw = edited ? editBuffer[d.id]!.max_trade_discount : d.max_trade_discount;
                        return (
                          <div>
                            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider"> <FrenchText text={"Maximum Eligible Trade Discount (%)"} />{" "}
                              <span className="normal-case font-normal"><FrenchText text={"(optional — caps the tier discount for this supplier)"} /></span>
                            </label>
                            <Input
                              type="number"
                              min={0}
                              max={100}
                              step={0.5}
                              inputMode="decimal"
                              placeholder={frenchCopy("No cap")}
                              value={raw === null || raw === undefined ? "" : String(raw)}
                              onChange={(e) => {
                                const v = e.target.value.trim();
                                if (v === "") return setField(d.id, "max_trade_discount", null);
                                const n = Number(v);
                                if (!Number.isFinite(n)) return;
                                setField(d.id, "max_trade_discount", Math.min(100, Math.max(0, n)));
                              }}
                              className="mt-1 text-sm w-40"
                            />
                          </div>
                        );
                      })()}


                      {/* Hero Image Override */}
                      {(() => {
                        // Use key presence (not ??) so an explicit null from "Clear hero" wins
                        const heroEdited = editBuffer[d.id] && "hero_image_url" in editBuffer[d.id]!;
                        const currentHero = (heroEdited ? editBuffer[d.id]!.hero_image_url : d.hero_image_url) || "";
                        return (
                          <div>
                            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider"> <FrenchText text={"Hero Image"} /> <span className="normal-case font-normal"><FrenchText text={"(optional — overrides card image for the profile hero)"} /></span>
                            </label>
                            <div className="mt-2 flex items-start gap-3">
                              <div className="w-32 h-20 rounded border border-border bg-muted overflow-hidden shrink-0 flex items-center justify-center">
                                {currentHero ? (
                                  <img src={currentHero} alt={frenchCopy("Hero preview")} className="w-full h-full object-cover" />
                                ) : (
                                  <span className="text-[10px] text-muted-foreground text-center px-2"><FrenchText text={"No hero set — card image will be used"} /></span>
                                )}
                              </div>
                              <div className="flex-1 space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <CloudUpload
                                    folder={`designers/${d.slug || d.id}/hero`}
                                    accept="image/*"
                                    label="Upload Hero"
                                    onUpload={(urls) => {
                                      if (urls[0]) setField(d.id, "hero_image_url", urls[0]);
                                    }}
                                  />
                                  {currentHero && (
                                    <button
                                      type="button"
                                      onClick={() => setField(d.id, "hero_image_url", null)}
                                      className="text-xs font-body text-destructive hover:text-destructive/80 transition-colors px-2 py-1"
                                    > <FrenchText text={"Clear hero"} /> </button>
                                  )}
                                </div>
                                <Input
                                  value={currentHero}
                                  onChange={(e) => setField(d.id, "hero_image_url", e.target.value || null)}
                                  placeholder={frenchCopy("Or paste an absolute Cloudinary/Supabase URL…")}
                                  className="font-mono text-xs"
                                />
                                <p className="text-[10px] text-muted-foreground"> <FrenchText text={"Remember to click"} /> <span className="font-medium"><FrenchText text={"Save"} /></span> <FrenchText text={"at the top of the row to persist changes."} /> </p>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Editorial Media */}
                      <div>
                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider"> <FrenchText text={"Editorial Media"} /> <span className="normal-case font-normal"><FrenchText text={"(images, YouTube/Vimeo links, or MP4 URLs — shown between biography paragraphs)"} /></span>
                        </label>
                        <div className="mt-2 space-y-3">
                          {((editBuffer[d.id]?.biography_images ?? d.biography_images) || []).map((entry: string, idx: number) => {
                            const { url: rawUrl, caption, metadata } = parseBiographyMediaEntry(entry);
                            const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(rawUrl) || /youtube|youtu\.be|vimeo|instagram\.com\/(reel|reels|p|tv)\//i.test(rawUrl) || /res\.cloudinary\.com\/.+\/video\/upload/i.test(rawUrl);

                            const posterMetaIdx = metadata.findIndex((m) => /^poster:/i.test(m));
                            const posterUrl = posterMetaIdx >= 0 ? metadata[posterMetaIdx].replace(/^poster:/i, "").trim() : "";

                            const writeEntry = (newUrl: string, newCaption: string, newPoster: string) => {
                              const nextMeta = [...metadata];
                              if (posterMetaIdx >= 0) nextMeta.splice(posterMetaIdx, 1);
                              if (newPoster.trim()) nextMeta.push(`poster:${newPoster.trim()}`);
                              const imgs = [...((editBuffer[d.id]?.biography_images ?? d.biography_images) || [])];
                              imgs[idx] = serializeBiographyMediaEntry(newUrl, newCaption, nextMeta);
                              setField(d.id, "biography_images", imgs);

                              // Sync inline biography token when caption changes
                              const bioVal = getField(d.id, "biography") || "";
                              if (bioVal && rawUrl) {
                                const escapedUrl = rawUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                                const oldInlinePattern = new RegExp(
                                  `(^|\\n)(${escapedUrl})(?:\\s*\\|\\s*${caption.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})?\\s*(?=\\n|$)`,
                                  "m"
                                );
                                const newInlineToken = newCaption ? `${newUrl} | ${newCaption}` : newUrl;
                                const updatedBio = bioVal.replace(oldInlinePattern, `$1${newInlineToken}`);
                                if (updatedBio !== bioVal) setField(d.id, "biography", updatedBio);
                              }
                            };

                            const updateEntry = (newUrl: string, newCaption: string) => writeEntry(newUrl, newCaption, posterUrl);
                            const updatePoster = (newPoster: string) => writeEntry(rawUrl, caption, newPoster);
                            const moveMedia = (direction: -1 | 1) => {
                              const imgs = [...((editBuffer[d.id]?.biography_images ?? d.biography_images) || [])];
                              const target = idx + direction;
                              if (target < 0 || target >= imgs.length) return;
                              [imgs[idx], imgs[target]] = [imgs[target], imgs[idx]];
                              setField(d.id, "biography_images", imgs);
                            };

                            return (
                              <div key={idx} className="flex items-start gap-2 border border-border/50 rounded-md p-2">
                                {posterUrl ? (
                                  <img src={posterUrl} alt="" className="w-16 h-16 object-cover rounded shrink-0 bg-muted" />
                                ) : isVideo ? (
                                  <div className="w-16 h-16 rounded shrink-0 bg-muted flex items-center justify-center text-muted-foreground text-[9px] font-medium"><FrenchText text={"▶ Video"} /></div>
                                ) : rawUrl.startsWith("http") ? (
                                  <img src={rawUrl} alt="" className="w-16 h-16 object-cover rounded shrink-0 bg-muted" />
                                ) : (
                                  <div className="w-16 h-16 rounded shrink-0 bg-muted" />
                                )}
                                <div className="flex-1 min-w-0 space-y-1.5">
                                  <Input
                                    value={rawUrl}
                                    onChange={(e) => updateEntry(e.target.value, caption)}
                                    placeholder={frenchCopy("Media URL (https://...jpg or video link)")}
                                    className="text-xs font-mono"
                                  />
                                  <input
                                    value={caption}
                                    onChange={(e) => updateEntry(rawUrl, e.target.value)}
                                    spellCheck={false}
                                    autoCorrect="off"
                                    autoCapitalize="words"
                                    className="w-full pb-1 border-b border-border bg-transparent font-body text-xs text-foreground outline-hidden focus:border-foreground transition-colors"
                                    placeholder={frenchCopy("Caption (e.g. Designer Name, 'Title', 2025)")}
                                  />
                                  {isVideo && (
                                    <div className="flex items-center gap-2">
                                      <Input
                                        value={posterUrl}
                                        onChange={(e) => updatePoster(e.target.value)}
                                        placeholder={frenchCopy("Cover image URL (Instagram/Vimeo/MP4 — shown before play)")}
                                        className="text-[11px] font-mono flex-1"
                                      />
                                      <CloudUpload
                                        folder={`designers/${d.slug || d.id}/covers`}
                                        accept="image/*"
                                        label="Upload cover"
                                        onUpload={(urls) => { if (urls[0]) updatePoster(urls[0]); }}
                                      />
                                    </div>
                                  )}
                                  <button
                                    type="button"
                                    title={frenchCopy("Insert this media into biography text at cursor position")}
                                    className="font-body text-[10px] text-primary/70 hover:text-primary transition-colors"
                                    onClick={() => {
                                      const ta = document.getElementById(`bio-editor-${d.id}`) as HTMLTextAreaElement | null;
                                      if (!ta || !rawUrl) return;
                                      const pos = ta.selectionStart;
                                      const bioVal = getField(d.id, "biography") || "";
                                      const insertion = caption ? `\n${rawUrl} | ${caption}\n` : `\n${rawUrl}\n`;
                                      const newBio = bioVal.substring(0, pos) + insertion + bioVal.substring(pos);
                                      setField(d.id, "biography", newBio);
                                      requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(pos + insertion.length, pos + insertion.length); });
                                    }}
                                  > <FrenchText text={"↳ Insert in biography"} /> </button>
                                </div>
                                <div className="flex shrink-0 flex-col gap-1">
                                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8"
                                    title={frenchCopy("Move media up")} aria-label={`Move editorial media ${idx + 1} up`}
                                    disabled={idx === 0} onClick={() => moveMedia(-1)}>
                                    <ArrowUp className="h-4 w-4" />
                                  </Button>
                                  <Button type="button" variant="ghost" size="icon" className="h-8 w-8"
                                    title={frenchCopy("Move media down")} aria-label={`Move editorial media ${idx + 1} down`}
                                    disabled={idx === ((editBuffer[d.id]?.biography_images ?? d.biography_images) || []).length - 1}
                                    onClick={() => moveMedia(1)}>
                                    <ArrowDown className="h-4 w-4" />
                                  </Button>
                                  <Button type="button" variant="ghost" size="icon"
                                    title={frenchCopy("Remove media")} aria-label={`Remove editorial media ${idx + 1}`}
                                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                                    onClick={() => {
                                      const imgs = [...((editBuffer[d.id]?.biography_images ?? d.biography_images) || [])];
                                      imgs.splice(idx, 1);
                                      setField(d.id, "biography_images", imgs);
                                    }}>
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              const imgs = [...((editBuffer[d.id]?.biography_images ?? d.biography_images) || []), ""];
                              setField(d.id, "biography_images", imgs);
                            }}
                          >
                            <Plus className="w-3.5 h-3.5 mr-1" /> <FrenchText text={"Add Media"} /> </Button>
                          <BulkUrlPaste
                            label="Bulk paste media URLs"
                            storageKey={`designer-media:${d.id}`}
                            onAdd={(urls) => {

                              const imgs = [
                                ...((editBuffer[d.id]?.biography_images ?? d.biography_images) || []).filter(
                                  (u: string) => u.trim() !== "",
                                ),
                                ...urls,
                              ];
                              setField(d.id, "biography_images", imgs);
                            }}
                          />

                        </div>
                      </div>

                      {/* Heritage Slides */}
                      <HeritageSlideManager designerId={d.id} />

                      {/* Instagram Handle */}
                      <div>
                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                          <Instagram className="w-3.5 h-3.5" /> <FrenchText text={"Instagram Handle"} /> </label>
                        <Input
                          value={(editBuffer[d.id]?.instagram_handle ?? d.instagram_handle) || ""}
                          onChange={(e) => setField(d.id, "instagram_handle", e.target.value || null)}
                          placeholder={frenchCopy("@handle (e.g. @achille_salvagni)")}
                          className="mt-1 text-sm font-mono"
                        />
                        <Input
                          value={(editBuffer[d.id]?.instagram_handle_2 ?? d.instagram_handle_2) || ""}
                          onChange={(e) => setField(d.id, "instagram_handle_2", e.target.value || null)}
                          placeholder={frenchCopy("Second handle (optional)")}
                          className="mt-1 text-sm font-mono"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider"> <FrenchText text={"Parent Badge Override"} /> </label>
                        <Input
                          value={(editBuffer[d.id]?.parent_badge_label ?? d.parent_badge_label) || ""}
                          onChange={(e) => setField(d.id, "parent_badge_label", e.target.value || null)}
                          placeholder={frenchCopy("e.g. \"Edition by MSE\" or \"REEDITION by Ecart\" (leave blank for default)")}
                          className="mt-1 text-sm"
                        />
                        <p className="text-[10px] text-muted-foreground mt-1"> <FrenchText text={"Overrides the auto-generated parent-brand badge shown on the public profile."} /> </p>
                      </div>


                      {/* Instagram Posts */}
                      <InstagramPostManager
                        designerId={d.id}
                        instagramUrls={
                          (() => {
                            const urls: string[] = [];
                            const handle = (editBuffer[d.id]?.instagram_handle ?? d.instagram_handle);
                            if (handle) {
                              const clean = handle.replace(/^@/, "").trim();
                              if (clean) urls.push(`https://www.instagram.com/${clean}/`);
                            }
                            const handle2 = (editBuffer[d.id]?.instagram_handle_2 ?? d.instagram_handle_2);
                            if (handle2) {
                              const clean2 = handle2.replace(/^@/, "").trim();
                              if (clean2) urls.push(`https://www.instagram.com/${clean2}/`);
                            }
                            if (d.links) {
                              Object.values(d.links).forEach((v) => {
                                if (typeof v === "string" && v.includes("instagram.com")) urls.push(v);
                              });
                            }
                            return urls;
                          })()
                        }
                      />

                      {/* Curator Picks */}
                      <CuratorPicksManager designerId={d.id} designerName={d.name} designerSlug={(d as any).slug} />

                      <div className="flex items-center gap-3 flex-wrap">
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={getField(d.id, "is_published") as unknown as boolean}
                            onCheckedChange={(checked) => setField(d.id, "is_published", checked)}
                          />
                          <span className="text-xs text-muted-foreground">
                            {getField(d.id, "is_published") ? (
                              <span className="flex items-center gap-1"><Eye className="w-3 h-3" /> <FrenchText text={"Published"} /></span>
                            ) : (
                              <span className="flex items-center gap-1"><EyeOff className="w-3 h-3" /> <FrenchText text={"Draft"} /></span>
                            )}
                          </span>
                        </div>

                        <div
                          className="flex items-center gap-2 pl-3 border-l border-border/60"
                          title={frenchCopy("When ON, this maker's profile and directory entry stay inside the Trade Program. Each product's own PUBLIC / TRADE ONLY control decides its public visibility independently.")}
                        >
                          <Switch
                            checked={getField(d.id, "trade_only") as unknown as boolean}
                            onCheckedChange={(checked) => setField(d.id, "trade_only", checked)}
                          />
                          <span className="text-xs text-muted-foreground">
                            {getField(d.id, "trade_only") ? (
                              <span className="flex items-center gap-1 text-primary"><FrenchText text={"🔒 Trade-only"} /></span>
                            ) : (
                              <span className="flex items-center gap-1"><FrenchText text={"Public + Trade"} /></span>
                            )}
                          </span>
                        </div>


                        <div className="flex items-center gap-2 ml-auto">
                          {dirty && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setEditBuffer((prev) => {
                                  const next = { ...prev };
                                  delete next[d.id];
                                  return next;
                                })
                              }
                            > <FrenchText text={"Discard"} /> </Button>
                          )}
                          <Button
                            size="sm"
                            disabled={!dirty || saveMutation.isPending}
                            onClick={() => saveMutation.mutate({ id: d.id, updates: editBuffer[d.id] })}
                          >
                            <Save className="w-3.5 h-3.5 mr-1.5" /> <FrenchText text={"Save"} /> </Button>
                          <a
                            href={`/designers/${d.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                          > <FrenchText text={"Preview"} /> <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>

                      {/* Biography Preview Toggle */}
                      <div className="border-t border-border pt-4">
                        <button
                          onClick={() => setPreviewId(previewId === d.id ? null : d.id)}
                          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          {previewId === d.id ? frenchCopy("Hide") : frenchCopy("Show")} <FrenchText text={"Biography Preview"} /> </button>

                        {previewId === d.id && (
                          <PreviewWithDuplicateCheck designer={d} editBuffer={editBuffer} previewMobile={previewMobile} previewDebug={previewDebug} getField={getField} />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
            {visibleDesigners.length < filtered.length && (
              <div className="flex justify-center py-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setVisibleRowCount((count) => count + INITIAL_DESIGNER_ROWS)}
                > <FrenchText text={"Load more designers ("} />{filtered.length - visibleDesigners.length} <FrenchText text={"remaining)"} /> </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default TradeDesignersAdmin;

