import { usePublicImageAlt } from "@/hooks/usePublicImageAlt";
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useNavigate } from "@/lib/router-compat";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAuth } from "@/hooks/useAuth";
import { Plus, X, Trash2, GripVertical, Pencil, Check, ShoppingCart, MessageSquare, FileText, Settings, Copy, ClipboardPaste } from "lucide-react";
import { toast } from "sonner";
import HotspotPickMapper, { type HotspotPickOption } from "@/components/HotspotPickMapper";
import { supabase } from "@/integrations/supabase/client";
import { fetchPublicMicMacPins, mergeGalleryPins } from "@/lib/publicGalleryHotspots";
import { getAllTradeProducts } from "@/lib/tradeProducts";
import { formatEditionLabel } from "@/lib/editionLabel";
import { buildSpecSheetUrl } from "@/lib/specSheetUrl";
import { motion, AnimatePresence } from "framer-motion";
import { useTradeDiscount } from "@/hooks/useTradeDiscount";
import { rugCardPriceCents } from "@/lib/rugPricing";
import { useClientSafeMode } from "@/lib/clientSafeMode";
import { picturedVariantPriceCents } from "@/lib/picturedVariantPrice";

/* ── Price helpers ── */
interface TradePrice { cents: number; currency: string; price_unit?: string; from?: boolean; }

const normalizeName = (s: string) =>
  s.toLowerCase()
    .replace(/['']/g, "'")
    .replace(/\([^)]*\)/g, " ") // strip parenthetical suffixes like "(Edition of 12)"
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const tokenize = (s: string) => normalizeName(s).split(" ").filter(t => t.length > 2);

function fuzzyPriceMatch(
  name: string,
  exactMap: Map<string, TradePrice>,
  entries: (TradePrice & { name: string })[],
): TradePrice | null {
  const key = normalizeName(name);
  const exact = exactMap.get(key);
  if (exact) return exact;
  const tokens = tokenize(name);
  if (!tokens.length) return null;
  let best: TradePrice | null = null;
  let bestScore = 0;
  for (const e of entries) {
    const eTokens = tokenize(e.name);
    const overlap = tokens.filter(t => eTokens.includes(t)).length;
    const shorter = Math.min(tokens.length, eTokens.length);
    const score = shorter > 0 ? overlap / shorter : 0;
    if (score > bestScore && score > 0.5) {
      bestScore = score;
      best = { cents: e.cents, currency: e.currency, price_unit: e.price_unit, from: e.from };
    }
  }
  return best;
}

function formatPrice(cents: number, currency: string, priceUnit?: string): string {
  const amount = cents / 100;
  const suffix = priceUnit === "per_sqm" ? "/m²" : "";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount) + suffix;
  } catch {
    return `${currency} ${amount.toLocaleString()}` + suffix;
  }
}

interface Hotspot {
  id: string;
  x_percent: number;
  y_percent: number;
  product_name: string;
  designer_name: string | null;
  product_image_url: string | null;
  link_url: string | null;
  materials?: string | null;
  dimensions?: string | null;
  mapped_pick_id?: string | null;
}

interface HotspotProduct {
  product_name: string;
  designer_name: string | null;
  product_image_url: string | null;
  materials: string | null;
  dimensions: string | null;
  link_url?: string | null;
}

interface GalleryHotspotsProps {
  imageIdentifier: string;
  visible: boolean;
  onCloseLightbox?: () => void;
  /** Trade: callback to add hotspot product to active quote */
  onAddToQuote?: (product: HotspotProduct) => void;
  /** Public: callback to open quote request dialog pre-filled */
  onRequestQuote?: (productName: string, designerName: string) => void;
  /** Public: callback to open product lightbox for a matched curator's pick.
   *  When `mappedPickId` is provided, the consumer should open that exact
   *  catalog item and skip fuzzy matching. */
  onViewProduct?: (productName: string, designerName: string, linkUrl?: string | null, mappedPickId?: string | null) => void;
  onViewFullProduct?: (productName: string, designerName: string, linkUrl?: string | null, mappedPickId?: string | null) => void;
  /** When set, only show hotspots matching this designer name */
  filterDesigner?: string | null;
}

interface PendingHotspot {
  x_percent: number;
  y_percent: number;
}

const GalleryHotspots = ({ imageIdentifier, visible, onCloseLightbox, onAddToQuote, onRequestQuote, onViewProduct, onViewFullProduct, filterDesigner }: GalleryHotspotsProps) => {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const { isSuperAdmin } = useAuth();
  const imageAlt = usePublicImageAlt();
  const [hotspots, setHotspots] = useState<Hotspot[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [pending, setPending] = useState<PendingHotspot | null>(null);
  const [formData, setFormData] = useState({ product_name: "", designer_name: "", product_image_url: "", link_url: "", mapped_pick_id: "" });
  const [saving, setSaving] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const didDragRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const DRAG_THRESHOLD = 5; // pixels
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState({ product_name: "", designer_name: "", product_image_url: "", link_url: "", mapped_pick_id: "" });
  // Catalog picks for the manual override dropdown (admin only)
  const [pickOptions, setPickOptions] = useState<HotspotPickOption[]>([]);
  useEffect(() => {
    if (!editMode) return;
    if (pickOptions.length > 0) return;
    (async () => {
      const [{ data: picks }, { data: designers }] = await Promise.all([
        supabase.from("designer_curator_picks").select("id, title, designer_id, image_url").order("title").range(0, 9999),
        supabase.from("designers").select("id, name").range(0, 9999),
      ]);
      if (!picks) return;
      const dmap = new Map((designers || []).map((d: any) => [d.id, d.name as string]));
      setPickOptions(
        (picks as any[]).map((p) => ({
          id: p.id,
          title: p.title,
          designer: dmap.get(p.designer_id) || "Unknown",
          image_url: p.image_url || null,
        }))
      );
    })();
  }, [editMode, pickOptions.length]);

  // Copy a hotspot's details so they can be pasted into a new pin on any picture.
  type HotspotForm = typeof formData;
  const COPY_KEY = "ma-hotspot-clipboard-v1";
  const [copiedHotspot, setCopiedHotspot] = useState<HotspotForm | null>(() => {
    try { const raw = localStorage.getItem(COPY_KEY); return raw ? JSON.parse(raw) : null; } catch { return null; }
  });
  const copyHotspot = (h: Hotspot) => {
    const data: HotspotForm = {
      product_name: h.product_name, designer_name: h.designer_name || "",
      product_image_url: h.product_image_url || "", link_url: h.link_url || "", mapped_pick_id: h.mapped_pick_id || "",
    };
    setCopiedHotspot(data);
    try { localStorage.setItem(COPY_KEY, JSON.stringify(data)); } catch { /* storage full */ }
    toast.success(`Copied "${h.product_name}" — click another picture to place it`);
  };

  // ── Trade price lookup ──
  const [tradePrices, setTradePrices] = useState<(TradePrice & { name: string })[]>([]);
  const tierDiscount = useTradeDiscount();
  const { clientSafe } = useClientSafeMode();

  useEffect(() => {
    if (!onAddToQuote) return; // only fetch for trade mode
    const fetchPrices = async () => {
      const { data } = await supabase
        .from("trade_products")
        .select("product_name, trade_price_cents, rrp_price_cents, currency, price_unit, price_prefix, size_variants, category, price_per_sqm_cents, dimensions")
        .eq("is_hidden", false);
      if (data) {
        const entries = data
          .map(p => {
            // Per-m² rugs: price = rate × this piece's own size, never a stale flat figure.
            const rugCents = rugCardPriceCents(p as any);
            if (rugCents) {
              return { name: p.product_name, cents: rugCents, currency: p.currency, price_unit: "per_piece", from: false };
            }
            // trade_price_cents stores RRP; variants may price higher, so lowest price shows as "From".
            const variantCents = (Array.isArray(p.size_variants) ? p.size_variants : [])
              .map((v: any) => Number(v?.price_cents) || 0).filter((c: number) => c > 0);
            const base = p.trade_price_cents ?? p.rrp_price_cents ?? 0;
            const all = base > 0 ? [base, ...variantCents] : variantCents;
            const cents = all.length ? Math.min(...all) : 0;
            const from = /from/i.test(p.price_prefix || "") || new Set(all).size > 1;
            return { name: p.product_name, cents, currency: p.currency, price_unit: p.price_unit, from, variants: Array.isArray(p.size_variants) ? p.size_variants : [] };
          })
          .filter(e => e.cents > 0);
        setTradePrices(entries);
      }
    };
    fetchPrices();
  }, [!!onAddToQuote]);

  const priceExactMap = useMemo(() => {
    const m = new Map<string, TradePrice>();
    for (const e of tradePrices) m.set(normalizeName(e.name), { cents: e.cents, currency: e.currency, price_unit: e.price_unit, from: e.from });
    return m;
  }, [tradePrices]);


  // ── Edition & PDF lookup from curator picks (static + DB) ──
  const [dbPicks, setDbPicks] = useState<{ title: string | null; edition: string | null; pdf_url: string | null; variant_image_map?: unknown; size_variants?: unknown }[]>([]);

  useEffect(() => {
    const fetchDbPicks = async () => {
      const { data } = await supabase
        .from("designer_curator_picks_public")
        .select("title, edition, pdf_url, variant_image_map, size_variants");
      if (data) setDbPicks(data);
    };
    fetchDbPicks();
  }, []);

  // Pictured-finish pricing (primary photo), matching the product page. The
  // public pick view supplies the photo→finish map; prices come from the
  // member's trade rows because that view strips them.
  const pickFinishLookup = useMemo(() => {
    const m = new Map<string, { map: unknown; variants: any[] }>();
    for (const p of dbPicks) {
      if (p.variant_image_map && Array.isArray(p.size_variants)) m.set(normalizeName(p.title!), { map: p.variant_image_map, variants: p.size_variants as any[] });
    }
    return m;
  }, [dbPicks]);

  const getHotspotPrice = useCallback((productName: string): TradePrice | null => {
    if (!tradePrices.length) return null;
    const match = fuzzyPriceMatch(productName, priceExactMap, tradePrices);
    const pick = pickFinishLookup.get(normalizeName(productName));
    const row = tradePrices.find((e) => normalizeName(e.name) === normalizeName(productName)) as any;
    if (match && pick && row?.variants?.length) {
      const pictured = picturedVariantPriceCents(pick.map, pick.variants, 0, row.variants);
      if (pictured != null) return { ...match, cents: pictured, from: false };
    }
    return match;
  }, [tradePrices, priceExactMap, pickFinishLookup]);

  const { editionLookup, pdfLookup } = useMemo(() => {
    const editions = new Map<string, string>();
    const pdfs = new Map<string, string>();
    // Static data
    for (const p of getAllTradeProducts()) {
      const key = normalizeName(p.product_name);
      if (p.edition) editions.set(key, formatEditionLabel(p) || p.edition);
      if (p.pdf_url) pdfs.set(key, p.pdf_url);
    }
    // DB data (overrides static)
    for (const p of dbPicks) {
      const key = normalizeName(p.title!);
      if (p.edition) editions.set(key, formatEditionLabel(p) || p.edition);
      if (p.pdf_url) pdfs.set(key, p.pdf_url);
    }
    return { editionLookup: editions, pdfLookup: pdfs };
  }, [dbPicks]);

  // Exact normalized match only — fuzzy matching caused edition strings to
  // bleed between unrelated products sharing generic tokens like
  // "Coffee Table" or "Armchair". If a product isn't in curator picks,
  // we simply don't render an edition line.
  const exactLookup = useCallback((productName: string, map: Map<string, string>): string | null => {
    return map.get(normalizeName(productName)) ?? null;
  }, []);

  const getHotspotEdition = useCallback((productName: string): string | null => {
    return exactLookup(productName, editionLookup);
  }, [editionLookup, exactLookup]);

  const getHotspotPdf = useCallback((productName: string): string | null => {
    return exactLookup(productName, pdfLookup);
  }, [pdfLookup, exactLookup]);

  useEffect(() => {
    if (!imageIdentifier) return;
    // Clear old hotspots immediately to avoid showing stale markers on new image
    setHotspots([]);
    setActiveId(null);
    const fetchHotspots = async () => {
      const [{ data }, special] = await Promise.all([
        supabase.from("gallery_hotspots").select("*").eq("image_identifier", imageIdentifier),
        onAddToQuote ? Promise.resolve([]) : fetchPublicMicMacPins(),
      ]);
      setHotspots(mergeGalleryPins(data || [], special.filter((pin) => pin.image_identifier === imageIdentifier).map((pin): Hotspot => ({
        ...pin, link_url: null, materials: null, dimensions: null, mapped_pick_id: null,
      }))));
    };
    fetchHotspots();
  }, [imageIdentifier, onAddToQuote]);

  // Filter hotspots by designer when opened from a designer card
  const displayHotspots = useMemo(() => {
     if (!filterDesigner || !hotspots.length) return hotspots;
    const filterLower = filterDesigner.toLowerCase();
    // Extract meaningful tokens: split on " - ", " for ", commas, then check overlap
    const extractTokens = (s: string) =>
      s.split(/\s[-–—]\s|\sfor\s|,\s*/).map(t => t.trim().toLowerCase()).filter(Boolean);
    const filterTokens = extractTokens(filterLower);
     const filtered = hotspots.filter(h => {
      if (!h.designer_name) return false;
      const dLower = h.designer_name.toLowerCase();
      // Direct substring match
      if (dLower.includes(filterLower) || filterLower.includes(dLower)) return true;
      // Token overlap: any token from the filter matches any token in the hotspot name
      const hotspotTokens = extractTokens(dLower);
      return filterTokens.some(ft => hotspotTokens.some(ht => ht.includes(ft) || ft.includes(ht)));
    });
     return filtered.length > 0 ? filtered : hotspots;
   }, [hotspots, filterDesigner]);


  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === "H") {
        e.preventDefault();
        setEditMode(prev => !prev);
        setPending(null);
        setActiveId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleImageClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!editMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setPending({ x_percent: Math.round(x * 10) / 10, y_percent: Math.round(y * 10) / 10 });
    setFormData({ product_name: "", designer_name: "", product_image_url: "", link_url: "", mapped_pick_id: "" });
  }, [editMode]);

  const savePending = async () => {
    if (!pending || !formData.product_name.trim()) return;
    setSaving(true);
    const { data, error } = await supabase
      .from("gallery_hotspots")
      .insert({
        image_identifier: imageIdentifier,
        x_percent: pending.x_percent,
        y_percent: pending.y_percent,
        product_name: formData.product_name.trim(),
        designer_name: formData.designer_name.trim() || null,
        product_image_url: formData.product_image_url.trim() || null,
        link_url: formData.link_url.trim() || null,
        mapped_pick_id: formData.mapped_pick_id || null,
      })
      .select()
      .single();
    if (data) {
      setHotspots(prev => [...prev, data]);
      setPending(null);
    }
    setSaving(false);
  };

  const deleteHotspot = async (id: string) => {
    await supabase.from("gallery_hotspots").delete().eq("id", id);
    setHotspots(prev => prev.filter(h => h.id !== id));
    setActiveId(null);
  };

  const startEditing = (hotspot: Hotspot) => {
    setEditingId(hotspot.id);
    setEditData({
      product_name: hotspot.product_name,
      designer_name: hotspot.designer_name || "",
      product_image_url: hotspot.product_image_url || "",
      link_url: hotspot.link_url || "",
      mapped_pick_id: hotspot.mapped_pick_id || "",
    });
  };

  const saveEdit = async () => {
    if (!editingId || !editData.product_name.trim()) return;
    setSaving(true);
    const updates = {
      product_name: editData.product_name.trim(),
      designer_name: editData.designer_name.trim() || null,
      product_image_url: editData.product_image_url.trim() || null,
      link_url: editData.link_url.trim() || null,
      mapped_pick_id: editData.mapped_pick_id || null,
    };
    await supabase.from("gallery_hotspots").update(updates).eq("id", editingId);
    setHotspots(prev => prev.map(h => h.id === editingId ? { ...h, ...updates } : h));
    setEditingId(null);
    setSaving(false);
  };

  const handleDragMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!draggingId || !editMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    // Only mark as drag if mouse moved beyond threshold
    if (!didDragRef.current && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      if (Math.sqrt(dx * dx + dy * dy) < DRAG_THRESHOLD) return;
      didDragRef.current = true;
    }
    setHotspots(prev => prev.map(h => h.id === draggingId ? { ...h, x_percent: Math.round(x * 10) / 10, y_percent: Math.round(y * 10) / 10 } : h));
  }, [draggingId, editMode]);

  const handleDragEnd = useCallback(async () => {
    if (!draggingId) return;
    const hotspot = hotspots.find(h => h.id === draggingId);
    if (hotspot) {
      await supabase.from("gallery_hotspots").update({ x_percent: hotspot.x_percent, y_percent: hotspot.y_percent }).eq("id", draggingId);
    }
    setDraggingId(null);
  }, [draggingId, hotspots]);

  if (!visible) return null;

  return (
    <div
      className={`absolute inset-0 z-30 ${editMode ? "cursor-crosshair" : "pointer-events-none"}`}
      onClick={handleImageClick}
      onMouseMove={handleDragMove}
      onMouseUp={handleDragEnd}
      onMouseLeave={handleDragEnd}
    >
      {/* Admin edit toggle button */}
      {isSuperAdmin && !editMode && (
        <button
          onClick={(e) => { e.stopPropagation(); setEditMode(true); setPending(null); setActiveId(null); }}
          className="absolute top-2 right-2 z-50 pointer-events-auto flex items-center gap-1.5 bg-black/80 backdrop-blur-sm text-white text-[10px] font-body uppercase tracking-wider px-2.5 py-1.5 rounded-full hover:bg-black transition-colors"
          title="Toggle hotspot edit mode"
        >
          <Settings className="w-3 h-3" /> Edit Hotspots
        </button>
      )}

      {/* Edit mode indicator */}
      {editMode && (
        <button
          onClick={(e) => { e.stopPropagation(); setEditMode(false); setPending(null); setActiveId(null); setEditingId(null); }}
          className="absolute top-2 left-2 z-50 pointer-events-auto bg-amber-500 text-black text-xs font-bold px-2.5 py-1 rounded-full hover:bg-amber-400 transition-colors cursor-pointer select-none"
        >
          EDIT MODE — Click to place · Click here to exit
        </button>
      )}

      {/* Existing hotspots */}
      {displayHotspots.map((hotspot) => (
        <div
          key={hotspot.id}
          className={`absolute pointer-events-auto transition-opacity duration-200 ${activeId && activeId !== hotspot.id ? "opacity-0 pointer-events-none" : "opacity-100"}`}
          style={{
            left: `${hotspot.x_percent}%`,
            top: `${hotspot.y_percent}%`,
            transform: "translate(-50%, -50%)",
          }}
        >
          {/* Marker */}
          <button
            onPointerDown={(e) => {
              if (e.pointerType === "mouse") return;
              e.stopPropagation();
              if (editMode) return;
              if (isMobile && onViewProduct) {
                e.preventDefault();
                onViewProduct(hotspot.product_name, hotspot.designer_name || "", hotspot.link_url, hotspot.mapped_pick_id);
                setActiveId(null);
              }
            }}
            onClick={(e) => {
              e.stopPropagation();
              // In edit mode, only toggle popup if we didn't drag
              if (editMode) return; // handled by onMouseUp
              if (isMobile && onViewProduct) {
                onViewProduct(hotspot.product_name, hotspot.designer_name || "", hotspot.link_url, hotspot.mapped_pick_id);
                setActiveId(null);
                return;
              }
              setActiveId(activeId === hotspot.id ? null : hotspot.id);
            }}
            onMouseDown={(e) => {
              if (editMode) {
                e.stopPropagation();
                e.preventDefault();
                didDragRef.current = false;
                dragStartRef.current = { x: e.clientX, y: e.clientY };
                setDraggingId(hotspot.id);
              }
            }}
            onMouseUp={(e) => {
              if (editMode && draggingId === hotspot.id && !didDragRef.current) {
                e.stopPropagation();
                setDraggingId(null);
                setActiveId(activeId === hotspot.id ? null : hotspot.id);
              }
            }}
            className={`relative w-5 h-5 touch-manipulation rounded-full bg-black/70 backdrop-blur-sm border-2 border-primary/70 flex items-center justify-center text-white hover:bg-black/80 hover:border-primary hover:scale-110 transition-all duration-200 shadow-[0_0_8px_hsl(var(--primary)/0.4)] ${editMode ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"}`}
            aria-label={`View details for ${hotspot.product_name}`}
          >
            <AnimatePresence mode="wait">
              {activeId === hotspot.id ? (
                <motion.div key="close" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.15 }}>
                  <X className="w-2.5 h-2.5" />
                </motion.div>
              ) : (
                <motion.div key="plus" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }} transition={{ duration: 0.15 }}>
                  <Plus className="w-2.5 h-2.5" />
                </motion.div>
              )}
            </AnimatePresence>
            {activeId !== hotspot.id && !editMode && (
              <span className="absolute inset-0 rounded-full border border-black/20 animate-ping" style={{ animationDuration: "2s" }} />
            )}
          </button>

          {/* Popup card */}
          <AnimatePresence>
            {activeId === hotspot.id && (
              <motion.div
                initial={{ opacity: 0, y: isMobile ? (hotspot.y_percent > 50 ? 8 : -8) : 0, x: !isMobile ? (hotspot.x_percent > 65 ? 8 : -8) : 0, scale: 0.95 }}
                animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: isMobile ? (hotspot.y_percent > 50 ? 8 : -8) : 0, x: !isMobile ? (hotspot.x_percent > 65 ? 8 : -8) : 0, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className={`absolute z-40 ${
                  isMobile
                    ? `min-w-[180px] max-w-[220px] ${hotspot.y_percent > 45 ? "bottom-full mb-2" : "top-full mt-2"} ${hotspot.x_percent > 55 ? "right-0" : hotspot.x_percent < 35 ? "left-0" : "left-1/2 -translate-x-1/2"}`
                    : `min-w-[240px] max-w-[300px] ${hotspot.x_percent > 65 ? "right-full mr-3" : "left-full ml-3"} ${hotspot.y_percent > 65 ? "bottom-0" : hotspot.y_percent < 35 ? "top-0" : "top-1/2 -translate-y-1/2"}`
                }`}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="bg-white/95 backdrop-blur-md rounded-xl shadow-2xl border border-primary/10 overflow-hidden">
                  {editMode && editingId === hotspot.id ? (
                    /* Inline edit form */
                    <div className="p-3 w-[260px]">
                      <h5 className="font-serif text-sm text-foreground mb-2">Edit Hotspot</h5>
                      <div className="space-y-2">
                        <input type="text" placeholder="Product name *" value={editData.product_name} onChange={e => setEditData(d => ({ ...d, product_name: e.target.value }))} className="w-full text-xs border border-primary/20 rounded px-2 py-1.5 font-body focus:outline-hidden focus:ring-1 focus:ring-primary/30" autoFocus />
                        <input type="text" placeholder="Designer name" value={editData.designer_name} onChange={e => setEditData(d => ({ ...d, designer_name: e.target.value }))} className="w-full text-xs border border-primary/20 rounded px-2 py-1.5 font-body focus:outline-hidden focus:ring-1 focus:ring-primary/30" />
                        <input type="text" placeholder="Product image URL" value={editData.product_image_url} onChange={e => setEditData(d => ({ ...d, product_image_url: e.target.value }))} className="w-full text-xs border border-primary/20 rounded px-2 py-1.5 font-body focus:outline-hidden focus:ring-1 focus:ring-primary/30" />
                        <input type="text" placeholder="Link URL" value={editData.link_url} onChange={e => setEditData(d => ({ ...d, link_url: e.target.value }))} className="w-full text-xs border border-primary/20 rounded px-2 py-1.5 font-body focus:outline-hidden focus:ring-1 focus:ring-primary/30" />
                        <div>
                          <HotspotPickMapper options={pickOptions} value={editData.mapped_pick_id} onChange={p => setEditData(d => p ? { ...d, mapped_pick_id: p.id, product_name: p.title, designer_name: p.designer, product_image_url: p.image_url || d.product_image_url } : { ...d, mapped_pick_id: "" })} />
                        </div>
                      </div>
                      <div className="flex gap-2 mt-3">
                        <button onClick={saveEdit} disabled={!editData.product_name.trim() || saving} className="flex-1 flex items-center justify-center gap-1 text-xs font-body bg-primary text-primary-foreground rounded px-3 py-1.5 hover:bg-primary/90 disabled:opacity-50 transition-colors">
                          <Check className="w-3 h-3" /> {saving ? "Saving..." : "Save"}
                        </button>
                        <button onClick={() => setEditingId(null)} className="text-xs font-body text-muted-foreground hover:text-foreground px-3 py-1.5 transition-colors">Cancel</button>
                      </div>
                    </div>
                  ) : (
                    /* Normal display */
                    <>
                      {hotspot.product_image_url && (
                        <div className="w-full h-40 overflow-hidden bg-muted/10">
                          <img src={hotspot.product_image_url} alt={imageAlt.piece({ title: hotspot.product_name, designerName: hotspot.designer_name, materials: hotspot.materials })} className="w-full h-full object-contain" />
                        </div>
                      )}
                      <div className="p-5">
                        <h5 className="font-serif text-base text-foreground leading-snug">{hotspot.product_name}</h5>
                        {hotspot.designer_name && (hotspot.product_name === "Bronze MicMac Chandelier" && hotspot.designer_name === "Hervé van der Straeten" && !onAddToQuote ? (
                          <span className="block font-body text-xs text-muted-foreground mt-0.5">{hotspot.designer_name}</span>
                        ) : (
                          <a
                            href={`/designers/${hotspot.designer_name.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")}`}
                            onClick={(e) => { e.stopPropagation(); navigate(`/designers/${hotspot.designer_name!.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")}?expanded=true`); }}
                            className="text-xs text-muted-foreground font-body mt-1.5 tracking-wide hover:text-primary hover:underline underline-offset-2 transition-colors cursor-pointer block"
                          >
                            {hotspot.designer_name}
                          </a>
                        ))}
                        {/* Edition badge */}
                        {(() => {
                          const edition = getHotspotEdition(hotspot.product_name);
                          return edition ? (
                            <p className="font-body text-[10px] uppercase tracking-[0.12em] text-[hsl(var(--gold))] mt-2">
                              {edition}
                            </p>
                          ) : null;
                        })()}
                        {/* PDF spec sheet link — trade only */}
                        {onAddToQuote && (() => {
                          const pdfUrl = getHotspotPdf(hotspot.product_name);
                          return pdfUrl ? (
                            <a
                              href={buildSpecSheetUrl(pdfUrl, hotspot.designer_name || "", hotspot.product_name)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 mt-2.5 text-[10px] font-body text-primary hover:text-primary/80 transition-colors uppercase tracking-[0.1em]"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <FileText className="w-3 h-3" />
                              View Spec Sheet
                            </a>
                          ) : null;
                        })()}
                        {onAddToQuote && (() => {
                          const price = getHotspotPrice(hotspot.product_name);
                          if (clientSafe) {
                            return <p className="font-body text-[10px] uppercase tracking-[0.1em] text-muted-foreground/70 mt-3 italic">Price Upon Request</p>;
                          }
                          return price ? (
                            <div className="mt-3">
                              <p data-trade-sensitive className="font-display text-sm text-accent font-semibold">
                                {price.from ? "From " : ""}{formatPrice(tierDiscount.apply(price.cents), price.currency, price.price_unit)}
                                <span className="ml-1.5 font-body text-[9px] uppercase tracking-[0.1em] text-muted-foreground font-normal">Net trade price</span>
                              </p>
                              <p data-trade-sensitive className="font-body text-[10px] text-muted-foreground line-through">
                                Retail: {price.from ? "From " : ""}{formatPrice(price.cents, price.currency, price.price_unit)}
                              </p>
                            </div>
                          ) : (
                            <p className="font-body text-[10px] uppercase tracking-[0.1em] text-muted-foreground/70 mt-3 italic">Price Upon Request</p>
                          );
                        })()}
                        {!onAddToQuote && (
                          <p className="font-body text-[10px] uppercase tracking-[0.1em] text-muted-foreground/70 mt-3 italic">Price Upon Request</p>
                        )}
                        {hotspot.link_url && !onAddToQuote && !onRequestQuote && (
                          <button
                            className="inline-block mt-2 text-xs text-primary underline underline-offset-2 font-body hover:text-primary/80 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation();
                              const url = hotspot.link_url!;
                              if (url.match(/^#\/?curators\//) || url.startsWith('/#curators/')) {
                                let hash = url;
                                if (url.startsWith('/#')) hash = url.slice(1);
                                if (hash.startsWith('#/curators/')) hash = '#curators/' + hash.slice('#/curators/'.length);
                                setActiveId(null);
                                sessionStorage.setItem('__gallery_hotspot_restore', JSON.stringify({ imageIdentifier }));
                                onCloseLightbox?.();
                                setTimeout(() => {
                                  window.dispatchEvent(new CustomEvent('open-curators-pick', { detail: hash }));
                                }, 150);
                              } else if (url.startsWith('/')) {
                                setActiveId(null);
                                onCloseLightbox?.();
                                setTimeout(() => { navigate(url); }, 300);
                              } else {
                                onCloseLightbox?.();
                                setTimeout(() => { window.location.href = url; }, 300);
                              }
                            }}
                          >
                            View details →
                          </button>
                        )}

                        {/* Trade: View Full Product (replaces Add to Quote) */}
                        {onAddToQuote && (
                          <button
                            className="flex items-center gap-1.5 mt-4 w-full text-xs font-body tracking-wide bg-foreground text-background rounded px-4 py-2.5 hover:bg-foreground/90 transition-colors justify-center"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onViewFullProduct) {
                                onViewFullProduct(hotspot.product_name, hotspot.designer_name || "", hotspot.link_url, hotspot.mapped_pick_id);
                                setActiveId(null);
                                return;
                              }
                              onAddToQuote({
                                product_name: hotspot.product_name,
                                designer_name: hotspot.designer_name,
                                product_image_url: hotspot.product_image_url,
                                materials: (hotspot as any).materials || null,
                                dimensions: (hotspot as any).dimensions || null,
                              });
                              setActiveId(null);
                            }}
                          >
                            {onViewFullProduct ? "View Full Product →" : (<><ShoppingCart className="w-3 h-3" />Add to Quote</>)}
                          </button>
                        )}

                        {/* Public: View Product (opens PublicProductLightbox) */}
                        {onViewProduct && (
                          <button
                            className="flex items-center gap-1.5 mt-4 w-full text-xs font-body tracking-wide bg-foreground text-background rounded px-4 py-2.5 hover:bg-foreground/90 transition-colors justify-center"
                            onClick={(e) => {
                              e.stopPropagation();
                              onViewProduct(hotspot.product_name, hotspot.designer_name || "", hotspot.link_url, hotspot.mapped_pick_id);
                              setActiveId(null);
                            }}
                          >
                            View Product →
                          </button>
                        )}

                        {/* Public: Request a Quote */}
                        {onRequestQuote && !onViewProduct && (
                          <button
                            className="flex items-center gap-1.5 mt-2.5 w-full text-xs font-body bg-foreground text-background rounded px-3 py-2 hover:bg-foreground/90 transition-colors justify-center"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRequestQuote(hotspot.product_name, hotspot.designer_name || "");
                              setActiveId(null);
                            }}
                          >
                            <MessageSquare className="w-3 h-3" />
                            Request a Quote
                          </button>
                        )}

                        {editMode && (
                          <div className="mt-2 flex items-center gap-3">
                            <button onClick={() => startEditing(hotspot)} className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors">
                              <Pencil className="w-3 h-3" /> Edit
                            </button>
                            <button onClick={() => copyHotspot(hotspot)} className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors">
                              <Copy className="w-3 h-3" /> Copy
                            </button>
                            <button onClick={() => deleteHotspot(hotspot.id)} className="flex items-center gap-1 text-xs text-destructive hover:text-destructive/80 transition-colors">
                              <Trash2 className="w-3 h-3" /> Remove
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}

      {/* Pending hotspot placement */}
      {pending && editMode && (
        <div
          className="absolute pointer-events-auto"
          style={{
            left: `${pending.x_percent}%`,
            top: `${pending.y_percent}%`,
            transform: "translate(-50%, -50%)",
          }}
        >
          <div className="w-5 h-5 rounded-full bg-amber-400 border-2 border-amber-600 flex items-center justify-center shadow-lg">
            <Plus className="w-2.5 h-2.5 text-amber-900" />
          </div>
          {/* Form */}
          <div
            className="absolute z-50 mt-2 left-1/2 -translate-x-1/2 w-[280px] bg-white rounded-lg shadow-2xl border border-primary/10 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h5 className="font-serif text-sm text-foreground">New Hotspot</h5>
              {copiedHotspot && (
                <button type="button" onClick={() => setFormData({ ...copiedHotspot })} className="flex items-center gap-1 text-[11px] text-primary hover:text-primary/80" title={`Paste ${copiedHotspot.product_name}`}>
                  <ClipboardPaste className="w-3 h-3" /> Paste copied
                </button>
              )}
            </div>
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Product name *"
                value={formData.product_name}
                onChange={e => setFormData(f => ({ ...f, product_name: e.target.value }))}
                className="w-full text-xs border border-primary/20 rounded px-2 py-1.5 font-body focus:outline-hidden focus:ring-1 focus:ring-primary/30"
                autoFocus
              />
              <input
                type="text"
                placeholder="Designer name"
                value={formData.designer_name}
                onChange={e => setFormData(f => ({ ...f, designer_name: e.target.value }))}
                className="w-full text-xs border border-primary/20 rounded px-2 py-1.5 font-body focus:outline-hidden focus:ring-1 focus:ring-primary/30"
              />
              <input
                type="text"
                placeholder="Product image URL"
                value={formData.product_image_url}
                onChange={e => setFormData(f => ({ ...f, product_image_url: e.target.value }))}
                className="w-full text-xs border border-primary/20 rounded px-2 py-1.5 font-body focus:outline-hidden focus:ring-1 focus:ring-primary/30"
              />
              <input
                type="text"
                placeholder="Link URL"
                value={formData.link_url}
                onChange={e => setFormData(f => ({ ...f, link_url: e.target.value }))}
                className="w-full text-xs border border-primary/20 rounded px-2 py-1.5 font-body focus:outline-hidden focus:ring-1 focus:ring-primary/30"
              />
              <div>
                <label className="block text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Manual product mapping (overrides fuzzy match)</label>
                <HotspotPickMapper options={pickOptions} value={formData.mapped_pick_id} onChange={p => setFormData(f => p ? { ...f, mapped_pick_id: p.id, product_name: p.title, designer_name: p.designer, product_image_url: p.image_url || f.product_image_url } : { ...f, mapped_pick_id: "" })} />
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <button
                onClick={savePending}
                disabled={!formData.product_name.trim() || saving}
                className="flex-1 text-xs font-body bg-primary text-primary-foreground rounded px-3 py-1.5 hover:bg-primary/90 disabled:opacity-50 transition-colors"
              >
                {saving ? "Saving..." : "Save"}
              </button>
              <button
                onClick={() => setPending(null)}
                className="text-xs font-body text-muted-foreground hover:text-foreground px-3 py-1.5 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GalleryHotspots;
