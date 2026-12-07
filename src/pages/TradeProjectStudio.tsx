import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "@/lib/router-compat";
import { ArrowLeft, FileDown, FileText, Sparkles, Box, Trash2, RotateCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useProject } from "@/hooks/useProjects";
import { DotCircleLoader, PageLoader } from "@/components/ui/dot-circle-loader";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useTradePriceMode } from "@/components/trade/TradePriceToggle";
import { ProjectSpecDrawer } from "@/components/trade/ProjectSpecDrawer";
import { ProjectCuratorialGuide } from "@/components/trade/ProjectCuratorialGuide";
import { ProjectProposalPreview } from "@/components/trade/ProjectProposalPreview";
import { dimensionBadgeLabel } from "@/lib/productDimensions";
import { visualiserDimensions } from "@/lib/visualiserProductMetadata";
import { convertCents, useFxRates, type DisplayCurrency } from "@/components/trade/CurrencyToggle";
import { formatMoneyIn } from "@/lib/displayMoney";
import { useTradeDisplayCurrency } from "@/hooks/useTradeDisplayCurrency";
import { useTradeDiscount } from "@/hooks/useTradeDiscount";
import { useStudio } from "@/hooks/useStudio";
import { effectiveProjectMultiplier, tradePriceCents, clientPriceCents, clientUnitCents } from "@/lib/tradePricing";
import { StudioBrand } from "@/components/trade/StudioBrand";
import { StudioSidePanel } from "@/components/trade/StudioSidePanel";
import { StudioFocusOverlay } from "@/components/trade/StudioFocusOverlay";
import { StudioPieceMovePicker } from "@/components/trade/StudioPieceMovePicker";
import type { StudioFolderPlacement } from "@/lib/studioPairingFolders";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { StudioFinishControls } from "@/components/trade/StudioFinishControls";
import { resolveStudioSelection, studioAppearance, studioFinishPrice, studioSelectedFinishes, studioVisibleItems, type StudioFinishProduct, type StudioFinishSelection, type StudioFinish } from "@/lib/studioFinishes";
import { moodBoardHandoff } from "@/lib/moodBoardHandoff";
import { readSharedRoomLayout, writeSharedRoomLayout } from "@/lib/sharedRoomLayout";
import { readStudioRoomContext } from "@/lib/studioRoomContext";
import { formatPdfMoney } from "@/lib/pdfFormatting";
import { proposalFinishDetails, proposalFinishSwatches } from "@/lib/proposalSpecifications";
import { selectedStudioBoard, studioBoardItems } from "@/lib/studioBoardScope";
import { studioBoardCount } from "@/lib/studioBoardCounts";
import { DeveloperViewingRoomAdmin } from "@/components/trade/DeveloperViewingRoomAdmin";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useBlocker } from "@tanstack/react-router";
import { studioTabPreference, projectSwitchesAway } from "@/lib/studioProjectRouting";
import { hasUnsavedAdminDraft } from "@/lib/unsavedAdminDraft";
import { adminRecoveryKey } from "@/lib/adminDraftRecovery";

type StudioItem = {
  id: string;
  product_id: string;
  name: string;
  designer: string;
  image_url: string | null;
  sku: string | null;
  lead_time: string | null;
  dimensions: string | null;
  width_mm: number | null;
  depth_mm: number | null;
  height_mm: number | null;
  size_variants: Array<{ label?: string | null; base?: string | null; top?: string | null }> | null;
  rrp_cents: number | null;
  currency: string;
  source_pick_id: string | null;
  category: string | null;
  subcategory: string | null;
  quantity: number;
  selected_finish: string | null;
  placements: StudioFolderPlacement[];
  catalog: StudioFinishProduct;
  selection: StudioFinishSelection;
  original_finish: string | null;
  catalogue_rrp: number | null;
  glb_url: string | null;
};

function leadLabel(item: StudioItem) {
  if (item.lead_time) return item.lead_time;
  return "On request";
}

function dimsLabel(item: StudioItem) {
  return dimensionBadgeLabel(item);
}

export default function TradeProjectStudio() {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedBoardId = searchParams.get("board");
  const [boards, setBoards] = useState<Array<{ id: string; title: string; item_count?: number }>>([]);
  const [hiddenCount, setHiddenCount] = useState(0);
  const [loadedBoardId, setLoadedBoardId] = useState<string | null>(null);
  const { user, isAdmin, rolesLoaded } = useAuth();
  const studioTab = searchParams.get("tab") === "admin" ? "admin" : "canvas";
  useEffect(() => {
    if (!user || !rolesLoaded || !isAdmin) return;
    const key = `trade:studio-tab:${user.id}`;
    const explicit = searchParams.get("tab");
    let remembered: string | null = null;
    try { remembered = sessionStorage.getItem(key); } catch {}
    const tab = studioTabPreference(explicit, remembered);
    if (explicit !== tab) {
      setSearchParams(previous => { previous.set("tab", tab); return previous; }, { replace: true });
    }
    try { sessionStorage.setItem(key, tab); } catch {}
  }, [id, user?.id, rolesLoaded, isAdmin, searchParams, setSearchParams]);
  const [canEdit, setCanEdit] = useState(false);
  const [savingFinishes, setSavingFinishes] = useState(false);
  const [removeItem, setRemoveItem] = useState<StudioItem | null>(null);
  const [removingItem, setRemovingItem] = useState(false);
  const [removalError, setRemovalError] = useState<string | null>(null);
  const { project, loading } = useProject(id);
  const [items, setItems] = useState<StudioItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadPhase, setLoadPhase] = useState("Loading mood boards…");
  const [itemsVersion, setItemsVersion] = useState(0);
  const { showTradePrice, setShowTradePrice } = useTradePriceMode();
  const { discountPct } = useTradeDiscount();
  const { currentStudio } = useStudio();
  const multiplier = effectiveProjectMultiplier((project as any)?.trade_multiplier, currentStudio?.default_project_markup_percentage);
  const isClientMode = !showTradePrice;
  const [specItemId, setSpecItemId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [displayCurrency] = useTradeDisplayCurrency();
  const fxRates = useFxRates();

  const [curatorialItemId, setCuratorialItemId] = useState<string | null>(null);
  const [curatorialInstanceId, setCuratorialInstanceId] = useState<string | null>(null);
  const [isRecommendationHovered, setIsRecommendationHovered] = useState(false);
  const [isAiPanelOpen, setIsAiPanelOpen] = useState(false);
  const [isSpecPanelOpen, setIsSpecPanelOpen] = useState(false);
  const [isProposalPreviewOpen, setIsProposalPreviewOpen] = useState(false);
  const [proposalFloorPlan, setProposalFloorPlan] = useState<string | null>(null);
  useEffect(() => {
    if (!isProposalPreviewOpen || !id) return;
    let cancelled = false;
    setProposalFloorPlan(null);
    supabase.from("project_visualiser_layouts").select("layout").eq("project_id", id).maybeSingle().then(({ data }) => {
      if (cancelled) return;
      const layout = data?.layout;
      if (layout && typeof layout === "object" && !Array.isArray(layout) && typeof layout.floorPlanUrl === "string") setProposalFloorPlan(layout.floorPlanUrl);
    });
    return () => { cancelled = true; };
  }, [isProposalPreviewOpen, id]);
  const specItem = items.find((i) => i.product_id === specItemId) || null;
  const curatorialItem = items.find(i => i.id === curatorialInstanceId && i.product_id === curatorialItemId) || items.find((i) => i.product_id === curatorialItemId) || items[0] || null;
  const openVisualStudio = () => {
    if (!curatorialItem) return;
    setIsSpecPanelOpen(false);
    setIsAiPanelOpen(true);
  };

  const openProposalPreview = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsProposalPreviewOpen(true);
  };

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 30000);
    const started = performance.now();
    let phase: "boards" | "pieces" | "finishes" = "boards";
    let phaseStarted = started;
    let pieceCount = 0;
    window.__lovableEvents?.track?.("project.studio_loading", { phase: "studio_total", status: "started", duration_ms: 0, piece_count: 0 });
    (async () => {
      setLoadingItems(true);
      setLoadError(null);
      setLoadPhase("Loading mood boards…");
      setItems([]);
      setHiddenCount(0);
      setLoadedBoardId(null);
      setCanEdit(false);
      const sb = supabase as any;
      const productFields =
        "id, product_name, brand_name, image_url, sku, lead_time, dimensions, width_mm, depth_mm, height_mm, size_variants, trade_price_cents, rrp_price_cents, currency, source_pick_id, glb_url, materials, base_axis_label, top_axis_label, category, subcategory";

      const b = await sb.from("client_boards").select("id, title, client_board_items(id,product_id,variant_label,wood_label,fabric_label)").eq("project_id", id).order("created_at").abortSignal(controller.signal);
      if (cancelled) return;
      if (b.error) throw new Error("Studio folder read failed");
      window.__lovableEvents?.track?.("project.studio_loading", { phase, status: "ok", duration_ms: performance.now() - phaseStarted, piece_count: 0 });
      const accessibleBoards: Array<{ id: string; title: string }> = (b.data ?? []).map((row: { id: string; title: string }) => ({ id: row.id, title: row.title }));
      setBoards(accessibleBoards);
      const selectedBoard = selectedStudioBoard(accessibleBoards, selectedBoardId);
      if (!selectedBoard) {
        if (selectedBoardId) setLoadError("The selected mood board is unavailable. Try again or choose another mood board.");
        window.__lovableEvents?.track?.("project.studio_loading", { phase: "studio_total", status: "selection_required", duration_ms: performance.now() - started, piece_count: 0 }); setLoadingItems(false); return;
      }
      phase = "pieces"; phaseStarted = performance.now();
      setLoadPhase(`Loading pieces from ${selectedBoard.title}…`);
      const folderTitles = new Map([[selectedBoard.id, selectedBoard.title]]);
      const bItems = await sb.from("client_board_items")
        .select(`id, board_id, product_id, variant_label, wood_label, fabric_label, procurement_quote_id, source_quote_item_id, trade_products(${productFields})`)
        .eq("board_id", selectedBoard.id).order("sort_order").abortSignal(controller.signal);
      if (cancelled) return;
      if (bItems.error) throw new Error("Studio piece read failed");
      pieceCount = bItems.data?.length ?? 0;
      window.__lovableEvents?.track?.("project.studio_loading", { phase, status: "ok", duration_ms: performance.now() - phaseStarted, piece_count: pieceCount });
      phase = "finishes"; phaseStarted = performance.now();
      setLoadPhase(`Loading finishes for ${pieceCount} piece${pieceCount === 1 ? "" : "s"}…`);
      if (bItems.data?.some((row: any) => !row.trade_products)) throw new Error("Studio catalogue details unavailable");

      const map = new Map<string, StudioItem>();
      const push = (row: any, quantity: number) => {
        const p = row.trade_products;
        if (!p) return;
        const selectedFinish = [row.variant_label, row.wood_label, row.fabric_label].filter(Boolean).join(" / ") || null;
        const key = JSON.stringify([p.id || row.product_id, selectedFinish]);
        const placement: StudioFolderPlacement | null = row.board_id ? { itemId: row.id, folderId: row.board_id, folderTitle: folderTitles.get(row.board_id) || "Project sub-folder", finish: selectedFinish, locked: Boolean(row.procurement_quote_id || row.source_quote_item_id) } : null;
        const existing = map.get(key);
        if (existing) {
          existing.quantity += quantity;
          if (placement) existing.placements.push(placement);
          // Different saved configurations must not masquerade as one selected finish.
          if (existing.selected_finish !== selectedFinish) existing.selected_finish = null;
          return;
        }
        map.set(key, {
          id: row.id,
          product_id: p.id || row.product_id,
          name: p.product_name || "Untitled piece",
          designer: p.brand_name || "—",
          image_url: p.image_url,
          sku: p.sku,
          lead_time: p.lead_time,
          dimensions: p.dimensions,
          width_mm: p.width_mm,
          depth_mm: p.depth_mm,
          height_mm: p.height_mm,
          size_variants: p.size_variants,
          rrp_cents: p.trade_price_cents ?? p.rrp_price_cents ?? null,
          currency: (p.currency || "SGD").toUpperCase(),
          source_pick_id: p.source_pick_id ?? null,
          category: p.category ?? null,
          subcategory: p.subcategory ?? null,
          quantity,
          selected_finish: selectedFinish,
          placements: placement ? [placement] : [],
          original_finish: selectedFinish, catalogue_rrp: p.trade_price_cents ?? p.rrp_price_cents ?? null,
          catalog: { name: p.product_name, variants: p.size_variants ?? [], finishes: [], materials: p.materials, baseLabel: p.base_axis_label, topLabel: p.top_axis_label },
          selection: { ids: {}, locked: false }, glb_url: p.glb_url,
        });
      };

      studioBoardItems((bItems.data as any[]) || [], selectedBoard.id).forEach((r) => push(r, 1));

      const list = Array.from(map.values());

      // Hydrate prices from the curator pick when the trade_products mirror
      // row is missing a price — the pick is the source of truth and this
      // guarantees the ledger and proposal preview never render blank rows.
      const missing = list.filter((i) => i.rrp_cents == null && i.source_pick_id);
      if (missing.length) {
        const pickIds = Array.from(new Set(missing.map((i) => i.source_pick_id as string)));
        const { data: picks } = await supabase
          .from("designer_curator_picks")
          .select("id, trade_price_cents")
          .in("id", pickIds).abortSignal(controller.signal);
        const priceByPick = new Map(
          ((picks as Array<{ id: string; trade_price_cents: number | null }> | null) || []).map(
            (p) => [p.id, p.trade_price_cents],
          ),
        );
        for (const item of missing) {
          const pickPrice = item.source_pick_id ? priceByPick.get(item.source_pick_id) : undefined;
          if (pickPrice != null) item.rrp_cents = pickPrice;
        }
      }

      const pickIds = [...new Set(list.map(item => item.source_pick_id || item.product_id))];
      const [{ data: links, error: finishError }, { data: picks, error: pickError }, { data: saved, error: savedError }, { data: editable, error: editError }] = await Promise.all([
        pickIds.length ? sb.from("product_fabrics").select("pick_id,sort_order,price_tier_label,image_indices,price_cents_a,fabrics(id,name,supplier,category,image_url,is_active,price_per_lm_cents,currency)").in("pick_id", pickIds).order("sort_order").abortSignal(controller.signal) : Promise.resolve({ data: [] }),
        pickIds.length ? sb.from("designer_curator_picks").select("id,dimensions,width_mm,depth_mm,height_mm,base_axis_label,top_axis_label,size_variants,materials,com_meters").in("id", pickIds).abortSignal(controller.signal) : Promise.resolve({ data: [] }),
        supabase.from("project_studio_finishes").select("item_key,selection").eq("project_id", id).abortSignal(controller.signal),
        user ? supabase.rpc("can_edit_project", { _project_id: id, _user_id: user.id }).abortSignal(controller.signal) : Promise.resolve({ data: false, error: null }),
      ]);
      if (cancelled) return;
      window.__lovableEvents?.track?.("project.studio_loading", { phase, status: finishError || savedError ? "error" : "ok", duration_ms: performance.now() - phaseStarted, piece_count: pieceCount });
      if (finishError || savedError || pickError || editError || controller.signal.aborted) throw new Error("Studio finishes unavailable");
      setBoards((b.data ?? []).map((row: { id: string; title: string; client_board_items: Parameters<typeof studioBoardCount>[0] }) => ({ id: row.id, title: row.title, item_count: studioBoardCount(row.client_board_items, saved ?? [], id) })));
      setCanEdit(editable === true && !finishError && !savedError);
      for (const item of list) {
        const pickId = item.source_pick_id || item.product_id;
        const pick = picks?.find((p: any) => p.id === pickId);
        const finishes: StudioFinish[] = (links ?? []).filter((link: any) => link.pick_id === pickId && link.fabrics?.is_active).map((link: any) => ({
          id: link.fabrics.id, name: link.fabrics.name, brand_name: link.fabrics.supplier || item.designer,
          category: link.fabrics.category || "Fabric", material_type: link.fabrics.category, color_family: null,
          image_url: link.fabrics.image_url, tier: link.price_tier_label, framePrice: link.price_cents_a,
          perMetre: link.fabrics.price_per_lm_cents, currency: link.fabrics.currency || item.currency, pictured: link.image_indices?.includes(1),
        }));
        item.catalog = { ...item.catalog, variants: pick?.size_variants ?? item.catalog.variants, baseLabel: pick?.base_axis_label ?? item.catalog.baseLabel, topLabel: pick?.top_axis_label ?? item.catalog.topLabel, materials: pick?.materials ?? item.catalog.materials, comMetres: pick?.com_meters, finishes };
        item.dimensions = visualiserDimensions(item, pick) ?? item.dimensions;
        item.size_variants = pick?.size_variants ?? item.size_variants;
        item.catalogue_rrp = item.rrp_cents;
        item.selection = resolveStudioSelection(item.catalog, item.original_finish, saved?.find(row => row.item_key === item.id)?.selection as StudioFinishSelection | undefined);
        item.rrp_cents = studioFinishPrice(item.catalog, item.selection, item.catalogue_rrp, item.original_finish, (cents, currency) => convertCents(cents, currency || item.currency, item.currency as DisplayCurrency, fxRates));
        item.selected_finish = studioSelectedFinishes(item.catalog, item.selection).map(s => s.finish.name).join(" / ") || item.catalog.materials || "Original catalogue materials";
      }
      setItems(studioVisibleItems(list));
      setHiddenCount(list.reduce((sum, item) => sum + item.quantity, 0) - studioVisibleItems(list).reduce((sum, item) => sum + item.quantity, 0));
      setLoadedBoardId(selectedBoard.id);
      setLoadingItems(false);
      window.__lovableEvents?.track?.("project.studio_loading", { phase: "studio_total", status: finishError || savedError ? "error" : "ok", duration_ms: performance.now() - started, piece_count: studioVisibleItems(list).reduce((sum, item) => sum + item.quantity, 0) });
    })().catch(() => { if (!cancelled) {
      window.__lovableEvents?.track?.("project.studio_loading", { phase, status: "error", duration_ms: performance.now() - phaseStarted, piece_count: pieceCount });
      window.__lovableEvents?.captureException?.(new Error(`Studio loading failed at ${phase}`), { source: "project_studio", phase }, { mechanism: "manual", handled: true, severity: "error" });
      setLoadingItems(false);
      setLoadError(controller.signal.aborted ? "Loading took too long. Your saved pieces are unchanged. Please try again." : phase === "finishes" ? "The selected board’s finishes couldn’t load. Your saved pieces are unchanged." : "The selected mood board couldn’t load. Your saved pieces are unchanged.");
    } }).finally(() => window.clearTimeout(timeout));
    return () => { cancelled = true; controller.abort(); window.clearTimeout(timeout); };
  }, [id, selectedBoardId, itemsVersion, user?.id]);

  const changeFinish = async (item: StudioItem, selection: StudioFinishSelection) => {
    if (!id || !user || !canEdit || savingFinishes || removingItem) return;
    setSavingFinishes(true);
    const previous = item;
    const changed = { ...item, selection, selected_finish: studioSelectedFinishes(item.catalog, selection).map(s => s.finish.name).join(" / ") || item.selected_finish,
      rrp_cents: studioFinishPrice(item.catalog, selection, item.catalogue_rrp, item.original_finish, (cents, currency) => convertCents(cents, currency || item.currency, item.currency as DisplayCurrency, fxRates)) };
    setItems(current => current.map(row => row.id === item.id ? changed : row));
    const { error } = await supabase.from("project_studio_finishes").upsert({ project_id: id, item_key: item.id, selection: JSON.parse(JSON.stringify(selection)), updated_by: user.id, updated_at: new Date().toISOString() });
    if (error) { setItems(current => current.map(row => row.id === item.id ? previous : row)); toast.error(frenchCopy("Finish couldn't save. Your previous selection is unchanged.")); }
    setSavingFinishes(false);
  };
  const confirmRemoval = async () => {
    if (!id || !user || !canEdit || !removeItem || removingItem || savingFinishes || isClientMode) return;
    const item = removeItem;
    setRemovingItem(true);
    setRemovalError(null);
    try {
      const { error } = await supabase.from("project_studio_finishes").upsert({ project_id: id, item_key: item.id, selection: JSON.parse(JSON.stringify({ ...item.selection, excluded: true })), updated_by: user.id, updated_at: new Date().toISOString() }).select("item_key").single();
      if (error) throw error;
      setItems(current => current.filter(row => row.id !== item.id));
      setHiddenCount(current => current + item.quantity);
      setBoards(current => current.map(board => board.id === loadedBoardId && board.item_count !== undefined ? { ...board, item_count: Math.max(0, board.item_count - item.quantity) } : board));
      window.dispatchEvent(new CustomEvent("concierge:artifacts-changed"));
      if (curatorialInstanceId === item.id || curatorialItem?.id === item.id) {
        setCuratorialInstanceId(null);
        setCuratorialItemId(null);
        setIsAiPanelOpen(false);
      }
      if (specItemId === item.product_id) setSpecItemId(null);
      setRemoveItem(null);
      toast.success(`${item.name} removed from Project Studio.`);
    } catch {
      setRemovalError("This piece couldn't be removed. Please try again.");
    } finally {
      setRemovingItem(false);
    }
  };
  const finishControls = (item: StudioItem, compact = false) => <StudioFinishControls product={item.catalog} selection={item.selection} compact={compact} disabled={!canEdit || savingFinishes || removingItem || isClientMode} onChange={selection => void changeFinish(item, selection)} />;
  const openInVisualiser = () => {
    if (!id || !loadedBoardId || loadingItems || loadError || !items.length || savingFinishes || removingItem) return;
    const stamp = Date.now();
    const handoffStarted = performance.now();
    const pieces = items.flatMap(item => Array.from({ length: item.quantity }, (_, index) => {
      const placement = item.placements[index];
      return {
        id: item.product_id, product_name: item.name, brand_name: item.designer,
        image_url: item.image_url, dimensions: item.dimensions, width_mm: item.width_mm, depth_mm: item.depth_mm, height_mm: item.height_mm, size_variants: item.size_variants,
        category: item.category, subcategory: item.subcategory,
        specItemId: placement && !placement.locked ? placement.itemId : null,
        glb_url: item.glb_url,
        retailCents: item.rrp_cents == null ? null : convertCents(item.rrp_cents, item.currency, "EUR", fxRates),
        appearance: studioAppearance(item.catalog, item.selection),
      };
    }));
    const previous = readSharedRoomLayout(id);
    const layout = moodBoardHandoff(pieces, id, roomContext?.roomType ?? previous?.roomType ?? "living", previous, stamp, roomContext?.targetCents == null ? previous?.budgetEur ?? null : convertCents(roomContext.targetCents, roomContext.currency, "EUR", fxRates) / 100, roomContext?.anchorId ?? null);
    layout.source = "project-studio";
    writeSharedRoomLayout(layout);
    window.__lovableEvents?.track?.("project.studio_loading", { phase: "handoff", status: "ok", duration_ms: performance.now() - handoffStarted, piece_count: pieces.length });
    navigate(`/trade/visualiser?project=${encodeURIComponent(id)}&board=${encodeURIComponent(loadedBoardId)}&handoff=curated&stamp=${stamp}`);
  };

  // Every ledger figure is expressed in the member's declared base currency.
  const baseCurrency = useMemo<string>(
    () => (displayCurrency !== "original" ? displayCurrency : items[0]?.currency || "USD"),
    [displayCurrency, items],
  );

  const toBase = useCallback(
    (cents: number | null | undefined, from: string) =>
      cents ? convertCents(cents, from, baseCurrency as DisplayCurrency, fxRates) : 0,
    [baseCurrency, fxRates],
  );

  const money = useCallback(
    (cents: number | null | undefined) => (cents ? formatMoneyIn(cents, baseCurrency) : null),
    [baseCurrency],
  );

  const totals = useMemo(() => {
    const msrp = items.reduce((s, i) => s + toBase(i.rrp_cents, i.currency) * i.quantity, 0);
    const trade = items.reduce((s, i) => s + (tradePriceCents(toBase(i.rrp_cents, i.currency), discountPct) || 0) * i.quantity, 0);
    const clientEstimateCents = items.reduce((s, i) => {
      return s + (clientUnitCents(toBase(i.rrp_cents, i.currency), discountPct, multiplier) || 0) * i.quantity;
    }, 0);
    return { msrp, trade, clientEstimateCents };
  }, [items, toBase, discountPct, multiplier]);

  const roomContext = useMemo(() => user && id ? readStudioRoomContext(user.id, id, items.flatMap(item => [item.product_id, item.source_pick_id || ""])) : null, [user, id, items]);
  const sharedRoom = useMemo(() => id ? readSharedRoomLayout(id) : null, [id]);
  const roomType = roomContext?.roomType ?? sharedRoom?.roomType;
  const roomLabel = roomType ? { living: "Living room", dining: "Dining room", bedroom: "Bedroom", office: "Office" }[roomType] : "Room type not set";
  const savedTarget = (project as any)?.target_ceiling_cents;
  const budgetCents = roomContext ? roomContext.targetCents == null ? null : toBase(roomContext.targetCents, roomContext.currency)
    : savedTarget != null ? toBase(savedTarget, (project as any)?.ceiling_currency || "EUR") : sharedRoom?.budgetEur != null ? toBase(Math.round(sharedRoom.budgetEur * 100), "EUR") : null;
  const unpriced = items.filter(item => item.rrp_cents == null).length;
  const budgetPct = budgetCents ? Math.min(100, Math.round((totals.msrp / budgetCents) * 100)) : 0;

  // Unsaved Developer Viewing Room edits may only be dropped by an explicit
  // choice, so hold a project switch and ask. Never a beforeunload prompt —
  // that freezes the embedded preview on reloads.
  const adminTabActive = studioTab === "admin" && rolesLoaded && isAdmin && !isClientMode;
  const shouldBlockProjectSwitch = useCallback(
    ({ next }: { next: { pathname: string; search?: unknown } }) =>
      adminTabActive && hasUnsavedAdminDraft() && projectSwitchesAway(id, next),
    [adminTabActive, id],
  );
  const unsavedAdminBlocker = useBlocker({
    shouldBlockFn: shouldBlockProjectSwitch,
    enableBeforeUnload: false,
    withResolver: true,
  });

  if (loading) {
    return (
      <PageLoader />
    );
  }

  if (!project) {
    return (
      <div className="py-20 text-center">
        <p className="font-body text-sm text-muted-foreground mb-4"><FrenchText text={"Project not found."} /></p>
        <Link to="/trade/projects" className="font-body text-xs underline">
          <FrenchText text={"Back to projects"} /></Link>
      </div>
    );
  }

  const titleLine = `PROJECT STUDIO // ${project.name.toUpperCase()}`;

  return (
    <div className="-mx-4 md:-mx-8 lg:-mx-12 lg:flex lg:h-[calc(100dvh-4rem)] lg:flex-col lg:overflow-hidden">
      {/* Masthead */}
      <div className="shrink-0 border-b border-border px-4 py-6 md:px-8 lg:px-12">
        <Link
          to={`/trade/projects/${project.id}`}
          className="inline-flex items-center gap-1.5 font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" /> <FrenchText text={" Project file"} /></Link>
        <h1 className="mt-4 font-body text-lg md:text-2xl uppercase tracking-[0.15em] text-foreground">
           {isClientMode ? <><StudioBrand studio={currentStudio} /> <span className="ml-3">{project.name}</span></> : titleLine}
        </h1>
      </div>

      {rolesLoaded && isAdmin && !isClientMode && <Tabs value={studioTab} onValueChange={value => { setSearchParams(previous => { previous.set("tab", value); return previous; }, { replace: true }); setIsAiPanelOpen(false); setIsSpecPanelOpen(false); }} className="shrink-0 border-b border-border px-4 py-2 md:px-8 lg:px-12">
        <TabsList><TabsTrigger value="canvas" className="cursor-pointer"><FrenchText text={"Project Studio"} /></TabsTrigger><TabsTrigger value="admin" className="cursor-pointer"><FrenchText text={"Admin"} /></TabsTrigger></TabsList>
      </Tabs>}
      <AlertDialog open={unsavedAdminBlocker.status === "blocked"} onOpenChange={open => { if (!open) unsavedAdminBlocker.reset?.(); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle><FrenchText text={"Unsaved viewing room changes"} /></AlertDialogTitle>
            <AlertDialogDescription><FrenchText text={"You have changes in the Developer Viewing Room Manager that haven’t been saved. Switching to another project will discard them."} /></AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel><FrenchText text={"Keep editing"} /></AlertDialogCancel>
            <AlertDialogAction onClick={() => { try { if (user && id) localStorage.removeItem(adminRecoveryKey(user.id, id)); } catch {} unsavedAdminBlocker.proceed?.(); }}><FrenchText text={"Discard and switch"} /></AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {studioTab === "admin" && rolesLoaded && isAdmin && !isClientMode ? <div className="min-h-0 flex-1"><DeveloperViewingRoomAdmin key={project.id} projectId={project.id} /></div> : <>
      <div className="flex shrink-0 flex-wrap justify-start gap-2 border-b border-border px-4 py-3 md:px-6">
        <Select value={selectedBoardId ?? (boards.length === 1 ? boards[0]?.id : undefined)} onValueChange={board => { setItems([]); setLoadedBoardId(null); setLoadingItems(true); setSearchParams(previous => { previous.set("board", board); return previous; }); }}>
          <SelectTrigger aria-label={frenchCopy("Selected mood board")} className="h-10 w-full cursor-pointer sm:w-80"><SelectValue placeholder={frenchCopy("Select a mood board")} /></SelectTrigger>
          <SelectContent>{boards.map((board, index) => <SelectItem key={board.id} value={board.id}>{board.title} <FrenchText text={" · Folder "} />{index + 1}{typeof board.item_count === "number" ? frenchTemplate(" · __MA_VALUE_0__ item__MA_VALUE_1__", [board.item_count, board.item_count === 1 ? "" : "s"]) : ""}</SelectItem>)}</SelectContent>
        </Select>
        {hiddenCount > 0 && loadedBoardId && <p className="self-center font-body text-xs text-muted-foreground">{hiddenCount} <FrenchText text={" piece"} />{hiddenCount === 1 ? "" : "s"} <FrenchText text={" removed from Project Studio · still saved in this mood board"} /></p>}
        <Button variant="studio-utility" aria-controls="studio-spec-panel" aria-expanded={isSpecPanelOpen} onClick={() => setIsSpecPanelOpen(!isSpecPanelOpen)} className="h-10 cursor-pointer rounded-none px-4 py-2 font-body text-[10px] uppercase tracking-[0.15em] transition-colors duration-200 motion-reduce:transition-none"><FrenchText text={"Specsheet ("} />{items.length})</Button>
        <Button variant="outline" aria-haspopup="dialog" disabled={!items.length} onClick={openVisualStudio} className="felix-surface h-10 cursor-pointer rounded-none px-4 py-2 font-body text-[10px] uppercase tracking-[0.15em] transition-colors duration-200 motion-reduce:transition-none [&_svg]:size-3.5"><Sparkles aria-hidden="true" strokeWidth={1.5} /><FrenchText text={"AI Co-Designer"} /></Button>
        {!isClientMode && <Button variant="studio-primary" disabled={loadingItems || !items.length || savingFinishes || !canEdit} onClick={openInVisualiser} className="h-10 cursor-pointer rounded-none px-4 font-body text-[10px] uppercase"><Box className="size-3.5" /><FrenchText text={"Open in Visualiser Sandbox"} /></Button>}
      </div>
      <div className="relative min-h-[70dvh] overflow-hidden lg:min-h-0 lg:flex-1">
        {/* Canvas expands into the space released by either independent drawer. */}
        <section aria-label={frenchCopy("Visual canvas")} className={`relative flex h-full flex-col bg-background transition-[margin] duration-500 ease-in-out motion-reduce:transition-none ${isSpecPanelOpen ? "lg:ml-[40%]" : "lg:ml-0"}`}>
          {/* Upper zone — visual canvas */}
          <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <div className="px-4 py-6 md:px-8 lg:px-12 lg:py-5">
            <p className="trade-micro-label text-muted-foreground"><FrenchText text={"Visual canvas"} /></p>
          </div>
          {loadingItems ? (
            <div role="status" aria-live="polite" aria-busy="true" data-trade-page-loading className="flex min-h-64 flex-col items-center justify-center gap-4 px-4 text-center">
              <DotCircleLoader />
              <p className="font-body text-sm text-muted-foreground">{loadPhase}</p>
            </div>
          ) : loadError ? (
            <div role="alert" className="flex min-h-64 flex-col items-center justify-center gap-4 px-4 text-center md:px-8">
              <h2 className="font-display text-xl text-foreground"><FrenchText text={"Project Studio couldn’t load"} /></h2>
              <p className="max-w-md font-body text-sm text-muted-foreground">{loadError}</p>
              <Button variant="outline" className="cursor-pointer" onClick={() => { setLoadingItems(true); setLoadError(null); setItemsVersion(version => version + 1); }}><RotateCw className="size-4" /><FrenchText text={"Retry selected board"} /></Button>
            </div>
          ) : items.length === 0 ? (
            <div role="status" className="flex min-h-64 flex-col items-center justify-center gap-3 px-4 pb-16 text-center md:px-8 lg:px-12">
              <h2 className="font-display text-xl text-foreground">{loadedBoardId ? frenchCopy("No pieces to display") : boards.length ? frenchCopy("Select a mood board") : frenchCopy("No mood boards yet")}</h2>
              <p className="max-w-md font-body text-sm text-muted-foreground">
                {loadedBoardId ? frenchCopy("This mood board has no visible pieces, so there are no furniture hotspots to load.") : boards.length ? frenchCopy("Choose a mood board above to load its pieces and finishes.") : frenchCopy("This project has no saved mood boards.")}
              </p>
              {loadedBoardId && <Button variant="outline" className="cursor-pointer" onClick={() => { setLoadingItems(true); setItemsVersion(version => version + 1); }}><RotateCw className="size-4" /><FrenchText text={"Reload selected board"} /></Button>}
            </div>
          ) : (
            <div className={`grid grid-cols-2 items-start pb-10 transition-all duration-300 ease-in-out motion-reduce:transition-none ${isSpecPanelOpen ? "lg:grid-cols-3 gap-6 px-4 md:px-8 lg:px-12" : "lg:grid-cols-4 gap-4 px-4"}`}>
              {items.map((item, idx) => {
                const dims = dimsLabel(item);
                const isCuratorialActive = curatorialItemId === item.product_id;
                const activate = () => {
                  setCuratorialInstanceId(item.id);
                  setCuratorialItemId(item.product_id);
                  setIsAiPanelOpen(true);
                  setIsSpecPanelOpen(false);
                };
                return (
                  <div key={item.id} className="relative min-w-0">
                  {!isClientMode && canEdit && <Tooltip>
                    <TooltipTrigger asChild>
                      <Button type="button" variant="outline" size="icon" aria-label={frenchTemplate("Remove __MA_VALUE_0__ from Visual Canvas", [item.name])} disabled={savingFinishes || removingItem} className="absolute right-1 top-1 z-10 size-8 cursor-pointer bg-background text-muted-foreground hover:text-destructive" onClick={() => { setRemovalError(null); setRemoveItem(item); }}>
                        <Trash2 className="size-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent><FrenchText text={"Remove from Project Studio"} /></TooltipContent>
                  </Tooltip>}
                  <figure
                    key={item.product_id}
                    data-curatorial-source={item.product_id}
                    className="group relative min-w-0 cursor-pointer"
                    onClick={activate}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        activate();
                      }
                    }}
                    aria-label={frenchTemplate("Open AI curatorial guide for __MA_VALUE_0__", [item.name])}
                  >
                    <div data-curatorial-focus={isCuratorialActive && isAiPanelOpen ? "true" : undefined} className={`relative transition-shadow duration-300 ${isCuratorialActive && isAiPanelOpen ? "ring-1 ring-foreground ring-offset-4 ring-offset-background" : ""}`}>
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                           alt={isClientMode ? item.name : frenchTemplate("__MA_VALUE_0__ by __MA_VALUE_1__", [item.name, item.designer])}
                          loading={idx < 4 ? "eager" : "lazy"}
                          className="w-full object-contain mix-blend-multiply transition-transform duration-700 group-hover:scale-[1.01] lg:max-h-[24dvh]"
                        />
                      ) : (
                        <div className="aspect-[4/5] w-full" />
                      )}
                      {isCuratorialActive && isRecommendationHovered && (
                        <span className="pointer-events-none absolute inset-x-0 top-0 font-body text-[8px] uppercase leading-relaxed tracking-[0.15em] text-muted-foreground/70">
                          <FrenchText text={"Anchor target for material match"} /></span>
                      )}
                    </div>

                    <figcaption
                      className="mt-4 space-y-1 text-center"
                    >
                      <span className="block font-body text-[10px] uppercase leading-relaxed tracking-[0.15em] text-muted-foreground">
                        {item.name}
                      </span>
                      <span className="block font-body text-[9px] uppercase leading-relaxed tracking-[0.15em] text-muted-foreground/60">
                        {dims || "\u00a0"}
                      </span>
                    </figcaption>
                  </figure>
                  <div className="mt-1 text-center">
                    {item.placements.length > 0 && <p className="font-body text-[9px] leading-relaxed text-muted-foreground">{[...new Set(item.placements.map(placement => placement.folderTitle))].join(" · ")}</p>}
                    {!isClientMode && <StudioPieceMovePicker projectId={project.id} productId={item.product_id} productName={item.name} placements={item.placements} onMoved={() => setItemsVersion(version => version + 1)} />}
                  </div>
                  {finishControls(item, true)}
                  </div>
                );
              })}
            </div>
          )}
          </div>

        </section>

        <AlertDialog open={removeItem !== null} onOpenChange={open => { if (!open && !removingItem) setRemoveItem(null); }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle><FrenchText text={"Remove "} />{removeItem?.name}?</AlertDialogTitle>
              <AlertDialogDescription><FrenchText text={"This removes the piece from Project Studio, its Specsheet and future Sandbox exports. Your source boards, quotes and orders stay unchanged."} /></AlertDialogDescription>
            </AlertDialogHeader>
            {removalError && <p role="alert" className="text-sm text-destructive">{removalError}</p>}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={removingItem}><FrenchText text={"Cancel"} /></AlertDialogCancel>
              <Button variant="destructive" disabled={removingItem || savingFinishes} onClick={() => void confirmRemoval()}>{removingItem ? frenchCopy("Removing…") : frenchCopy("Remove piece")}</Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <StudioFocusOverlay open={isAiPanelOpen} onOpenChange={setIsAiPanelOpen} item={curatorialItem} dimensions={curatorialItem ? dimsLabel(curatorialItem) : ""} finishControls={curatorialItem ? finishControls(curatorialItem) : null}>
          <ProjectCuratorialGuide
            docked focused open={isAiPanelOpen} onOpenChange={setIsAiPanelOpen}
            projectId={project.id} projectName={project.name} items={items}
            activeItemId={curatorialItemId} isClientMode={isClientMode}
            onActiveItemChange={productId => { setCuratorialItemId(productId); setCuratorialInstanceId(null); }}
            onCompositionChanged={() => setItemsVersion((version) => version + 1)}
            onRecommendationHover={setIsRecommendationHovered}
          />
        </StudioFocusOverlay>
        <StudioSidePanel id="studio-spec-panel" title={frenchCopy("Specsheet")} side="left" size="wide" open={isSpecPanelOpen} onClose={() => setIsSpecPanelOpen(false)}>
        <div className="flex min-h-0 flex-1 flex-col px-6 py-6 md:px-8">
          {/* Header — fixed at the top of the left pane */}
          <div className="shrink-0 border-b border-border pb-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="trade-micro-label text-muted-foreground"><FrenchText text={"Client"} /></p>
                <p className="mt-2 font-display text-2xl leading-none text-foreground">
                  {project.client_name || frenchCopy("Unassigned")}
                </p>
                <p className="mt-2 font-body text-[11px] uppercase tracking-[0.15em] text-muted-foreground">
                  {project.location || frenchCopy("Location TBC")} · {project.status}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 md:justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={openProposalPreview}
                  data-proposal-preview-trigger
                  className="inline-flex h-auto items-center gap-1.5 p-0 font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <FrenchText text={"[ ⎙ Generate Proposal ]"} /></Button>
                <Link
                  to={`/trade/projects/${project.id}?tab=ffe`}
                  className="inline-flex items-center gap-1.5 font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground hover:text-foreground"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  <FrenchText text={"[ ↓ Export Spec Sheets ]"} /></Link>
                <div className="flex items-center gap-2">
                  <span className="font-body text-[10px] uppercase tracking-[0.15em] text-foreground">
                    <FrenchText text={"Client view"} /></span>
                  <Switch
                    checked={isClientMode}
                    onCheckedChange={(checked) => setShowTradePrice(!checked)}
                    aria-label={frenchCopy("Client view")}
                  />
                </div>
              </div>
            </div>

            <p className="mt-4 font-body text-xs text-foreground">{roomLabel}</p>
               <div className="mt-6" aria-label={frenchCopy("Studio room budget")}>
                <div className="flex items-baseline justify-between font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                  <span><FrenchText text={"Budget allocated"} /></span>
                  <span className="text-foreground">
                    {formatPdfMoney(totals.msrp, baseCurrency)} / {formatPdfMoney(budgetCents, baseCurrency, currentStudio?.pdf_locale, "Target not set")}
                  </span>
                </div>
                <div className="mt-2 h-px w-full bg-border">
                  <div className="h-px bg-foreground" style={{ width: `${budgetPct}%` }} />
                </div>
                <p className="mt-2 font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground/72">
                  {unpriced ? frenchTemplate("__MA_VALUE_0__ pieces awaiting pricing · budget incomplete", [unpriced]) : budgetCents == null ? frenchCopy("Target not set") : frenchTemplate("__MA_VALUE_0__% committed", [budgetPct])}
                </p>
              </div>
             {!isClientMode && <div data-client-placeholder aria-hidden="true" className="mt-6 h-3 w-40 animate-pulse bg-muted/60" />}
          </div>

          {/* Scrollable ledger body */}
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mt-8 px-1 md:px-2">
              <div className="grid grid-cols-[44px_minmax(0,1fr)_auto] gap-3 border-b border-border pb-4 font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                <span><FrenchText text={"Spec"} /></span>
                <span><FrenchText text={"Item"} /></span>
                <span className="text-right"><FrenchText text={"Status"} /></span>
              </div>

              {loadingItems ? (
                <div className="py-10 text-center">
                  <DotCircleLoader size="sm" className="text-muted-foreground" />
                </div>
              ) : items.length === 0 ? (
                <p className="py-8 font-body text-xs text-muted-foreground"><FrenchText text={"No line items yet."} /></p>
              ) : (
                items.map((item, idx) => {
                  const msrp = toBase(item.rrp_cents, item.currency) * item.quantity;
                   const trade = (tradePriceCents(toBase(item.rrp_cents, item.currency), discountPct) || 0) * item.quantity;
                   const client = (clientUnitCents(toBase(item.rrp_cents, item.currency), discountPct, multiplier) || 0) * item.quantity;
                  const expanded = expandedId === item.product_id;
                  return (
                    <div key={item.id} className="border-b border-border">
                      <div
                        className="grid cursor-pointer grid-cols-[44px_minmax(0,1fr)_auto] items-start gap-3 py-9"
                        onClick={() => setExpandedId(expanded ? null : item.product_id)}
                        role="button"
                        aria-expanded={expanded}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setExpandedId(expanded ? null : item.product_id);
                          }
                        }}
                        aria-label={frenchTemplate("Toggle details for __MA_VALUE_0__", [item.name])}
                      >
                        <span className="font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70">
                          {String(idx + 1).padStart(2, "0")}
                          {item.image_url && <img src={item.image_url} alt={item.name} className="mt-2 h-14 w-11 object-contain" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-display text-base text-foreground">
                            {item.name}
                          </span>
                           <span data-trade-sensitive={!isClientMode ? "" : undefined} className="mt-1.5 block font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground/60">
                             {isClientMode ? frenchCopy("Curated Collection") : item.designer}
                            {item.quantity > 1 ? ` · ×${item.quantity}` : ""}
                          </span>
                           {!isClientMode && <span data-client-placeholder aria-hidden="true" className="h-3 w-24 bg-muted/60 animate-pulse" />}
                        </span>
                        <span className="whitespace-nowrap pt-1 text-right">
                           <span data-trade-sensitive={!isClientMode ? "" : undefined} className="block font-body text-[11px] tracking-[0.05em] text-foreground">
                            {isClientMode
                               ? money(client) || frenchCopy("Price upon Request")
                              : msrp
                                ? money(trade)
                                : frenchCopy("Price upon Request")}
                          </span>
                           {!isClientMode && <span data-client-placeholder aria-hidden="true" className="h-3 w-20 animate-pulse bg-muted/60" />}
                           {!isClientMode && msrp > 0 && (
                             <span data-trade-sensitive className="mt-0.5 block font-body text-[10px] tracking-[0.05em] text-muted-foreground/60 line-through">
                              {money(msrp)}
                            </span>
                          )}
                          <span className="mt-1.5 block font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground/60">
                            <FrenchText text={"Specified"} /></span>
                        </span>
                      </div>

                      {item.placements.length > 0 && <div className="flex flex-wrap items-center justify-between gap-2 pb-3"><p className="min-w-0 flex-1 font-body text-[9px] leading-relaxed text-muted-foreground">{[...new Set(item.placements.map(placement => placement.folderTitle))].join(" · ")}</p>{!isClientMode && <StudioPieceMovePicker projectId={project.id} productId={item.product_id} productName={item.name} placements={item.placements} onMoved={() => setItemsVersion(version => version + 1)} />}</div>}
                      <div className="pb-4">{finishControls(item)}</div>
                      {expanded && (
                        <div className="pb-9">
                          <dl className="space-y-3">
                              {!isClientMode && <div data-trade-sensitive className="flex items-baseline justify-between gap-4 font-body text-[10px] uppercase tracking-[0.15em]">
                              <dt className="text-muted-foreground/60"><FrenchText text={"Spec"} /></dt>
                              <dd className="text-foreground">{item.sku || "—"}</dd>
                             </div>}
                              <div className="flex items-baseline justify-between gap-4 font-body text-[10px] uppercase tracking-[0.15em]">
                              <dt className="text-muted-foreground/60"><FrenchText text={"Lead"} /></dt>
                              <dd className="text-foreground">{leadLabel(item)}</dd>
                            </div>
                             <div data-trade-sensitive={!isClientMode ? "" : undefined} className="flex items-baseline justify-between gap-4 font-body text-[10px] uppercase tracking-[0.15em]">
                               <dt className="text-muted-foreground/60">{isClientMode ? frenchCopy("Client Price") : frenchCopy("Trade")}</dt>
                              <dd className="tracking-[0.05em] text-foreground">
                                {isClientMode ? (
                                   money(client) || frenchCopy("Price upon Request")
                                ) : msrp ? (
                                  <>
                                    {money(trade)}
                                    <span className="ml-2 text-muted-foreground/60 line-through">
                                      {money(msrp)}
                                    </span>
                                  </>
                                ) : (
                                  frenchCopy("Price upon Request")
                                )}
                              </dd>
                            </div>
                             {!isClientMode && <div data-client-placeholder aria-hidden="true" className="h-3 w-24 animate-pulse bg-muted/60" />}
                          </dl>
                          <button
                            type="button"
                            onClick={() => setSpecItemId(item.product_id)}
                            className="mt-4 font-body text-[10px] uppercase tracking-[0.15em] text-foreground underline underline-offset-4 hover:no-underline"
                          >
                            <FrenchText text={"Open full specification"} /></button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {/* Totals */}
              {items.length > 0 && (
                 <div data-trade-sensitive={!isClientMode ? "" : undefined} className="flex items-baseline justify-between gap-4 border-b border-foreground py-9">
                  <span className="font-body text-[10px] uppercase tracking-[0.15em] text-foreground">
                    {isClientMode ? frenchCopy("Total Estimate") : frenchCopy("Total (Trade)")}
                  </span>
                  <span className="font-body text-[11px] tracking-[0.05em] text-foreground">
                  {isClientMode ? money(totals.clientEstimateCents) || "—" : money(totals.trade) || "—"}
                  </span>
                </div>
              )}
               {!isClientMode && items.length > 0 && <div data-client-placeholder aria-hidden="true" className="h-4 w-32 my-9 bg-muted/60 animate-pulse" />}
            </div>
          </div>
        </div>
        </StudioSidePanel>

      </div>

       <ProjectSpecDrawer item={specItem} clientMode={isClientMode} onClose={() => setSpecItemId(null)} />
      <ProjectProposalPreview
        key={`${id}:${loadedBoardId}`}
        open={isProposalPreviewOpen}
        onOpenChange={setIsProposalPreviewOpen}
        projectName={project.name}
        clientName={project.client_name}
        location={project.location}
        items={items.map((i) => ({
          ...i,
          rrp_cents: toBase(i.rrp_cents, i.currency) || null,
          materials: i.catalog.materials,
          finish_swatches: proposalFinishSwatches(i.catalog, i.selection),
          finish_details: proposalFinishDetails(i.catalog, i.selection) || i.original_finish,
        }))}
        isClientMode={true}
         tradeDiscount={discountPct}
         markupMultiplier={multiplier}
         studio={currentStudio}
        currency={baseCurrency}
        roomLabel={roomLabel}
        budget={{ allocated: totals.msrp, target: budgetCents, unpriced }}
        pdfLocale={currentStudio?.pdf_locale}
        heroImage={project.cover_image_url}
        floorPlanImage={proposalFloorPlan}
      />
      </>}
    </div>
  );
}
