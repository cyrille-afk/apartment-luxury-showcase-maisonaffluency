import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { createPortal } from "react-dom";
import { Helmet } from "react-helmet-async";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { ArrowDown, ArrowUp, Camera, Clapperboard, Copy, Film, Fullscreen, Link2, Loader2, Maximize2, Minimize2, Pause, Play, Plus, RefreshCw, Repeat, RotateCcw, Save, Sparkles, Square, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { CINEMATIC_PRESETS, useCinematicPath, type CinematicPreset } from "@/hooks/useCinematicPath";
import CinematicCameraRig from "@/components/trade/visualiser/CinematicCameraRig";
import { CustomPathBuilderModal, PathStoragePreferencesModal } from "@/components/trade/visualiser/CustomPathModals";
import { CameraSamplerBridge, FloorPlanDrawLayer, PathNodesGuide, type CameraSampler } from "@/components/trade/visualiser/PathAuthoringTools";
import { buildCustomCinematicPath, checkPathClearance, type ClearanceConflict, clusterCentre, listAccountPaths, listLayoutPaths, nodesFromDescription, persistCustomPath, readLocalPaths, readPathSyncStatus, readPathSyncHistory, type PathSyncHistoryEntry, type CustomCameraPath, type CustomPathNode, type PathMode, type PathSyncStatus, type StorageMode, syncLocalPathsToAccount, autoRaiseFlaggedNodes, autoShiftFlaggedNodes, type ShiftDirection } from "@/lib/customCameraPaths";
import { CINEMATIC_ENTRY_SECONDS, playbackTimeLabel, readCustomPathPreference, readWalkthroughPreferences, saveCustomPathPreference, saveWalkthroughPreferences, steppedPlaybackSpeed, WALKTHROUGH_SPEEDS, walkthroughShortcut } from "@/lib/cinematicPlayback";
import { fetchRemoteWalkthroughPreferences, pushRemoteWalkthroughPreferences } from "@/lib/walkthroughPreferenceSync";
import { Slider } from "@/components/ui/slider";
import { buildSceneVideoPayload } from "@/lib/sceneVideoExport";
import VideoUnlockModal from "@/components/trade/visualiser/VideoUnlockModal";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { deleteLayout, listLayouts, saveLayout, setShared, shareUrl, snapshotProducts, type SavedLayout, latestProjectLayout } from "@/lib/aiLayoutStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import AICuratedEnvironment from "@/components/trade/visualiser/AICuratedEnvironment";
import { fetchLiveCatalogue, repriceScene, summarise, toAsset, type LayoutBrief, type LiveCatalogueItem } from "@/lib/mockAiLayoutService";
import type { AICuratedSceneSchema, Vec3 } from "@/types/aiCuratedScene";
import { Textarea } from "@/components/ui/textarea";
import { curate, sceneFromCuration, type CurationResult } from "@/lib/curationEngine";
import { criteriaBrief, syncCriteriaBrief } from "@/lib/curatedBrief";
import { filterVideoRendersByMonth, formatSecondsDelta, formatUsdCents, formatUsdCentsDelta, monthlyCostBreakdown, renderExceedsEstimate, summarizeVideoRenders, videoRenderChartSeries, videoRenderDelta, videoRenderMonthComparison, videoRenderMonthLabel, videoRenderMonthOptions, VIDEO_RENDER_MONTH_ALL } from "@/lib/videoRenderSummary";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/utils";
import { generateRoomLayoutMatrix, selectLayoutCandidates } from "@/lib/roomLayoutMatrix";
import { readSharedRoomLayout, sceneToSharedItems, sharedToScene, writeSharedRoomLayout, type SharedRoomLayout } from "@/lib/sharedRoomLayout";
import { useNavigate, useSearchParams } from "@/lib/router-compat";
import { Box as BoxIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAiLayoutForm } from "@/hooks/useAiLayoutForm";
import { anchorsForPrompt, buildArchitectCatalog, validateArchitectLayout, type ArchitectOutput } from "@/lib/aiArchitectLayout";
import { canUseAiLayout } from "@/lib/aiLayoutAccess";
import { useTradePriceMode } from "@/components/trade/TradePriceToggle";
import { supabase } from "@/integrations/supabase/client";
import RoomOverviewCamera from "@/components/trade/visualiser/RoomOverviewCamera";
import { useActiveProject } from "@/contexts/ActiveProjectContext";
import { useAuth } from "@/hooks/useAuth";
import { publishVisualiserToProposal } from "@/lib/viewingRoomVisualiser.functions";
import RoomCameraPresets from "@/components/trade/visualiser/RoomCameraPresets";
import SelectedPieceDetails from "@/components/trade/visualiser/SelectedPieceDetails";
import LayoutPieceCompare from "@/components/trade/visualiser/LayoutPieceCompare";
import VideoDiffOverlay from "@/components/trade/visualiser/VideoDiffOverlay";
import { buildFurnishingSchedulePdf, downloadBlob } from "@/lib/furnishingSchedulePdf";
import ClientSchedulePreview from "@/components/trade/visualiser/ClientSchedulePreview";
import InteractiveRoomWalkthrough from "@/components/trade/visualiser/InteractiveRoomWalkthrough";
import RoomWalkthroughControls from "@/components/trade/visualiser/RoomWalkthroughControls";
import { walkViewpoint, type WalkInput } from "@/lib/roomWalkthrough";
import { Footprints } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const micro = "text-[10px] uppercase tracking-[0.15em] text-muted-foreground";

/** "just now" / "5 min ago" / "2 h ago" / "3 d ago" for the camera-path sync indicator. */
function syncTimeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "just now";
  const min = Math.floor(ms / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}
const stockLabel = (s: string | null) => (s ? s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : "Available");
const eur = (n: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
const FurniturePlaceholders = ({ count }: { count: number }) => (
  <div role="status" aria-label="Loading furniture details" aria-live="polite" className="space-y-3 py-2">
    <p className="text-xs text-muted-foreground"><FrenchText text={"Loading furniture details…"} /></p>
    {Array.from({ length: count }, (_, i) => <div key={i} className="flex items-start justify-between gap-3 py-1">
      <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-3 w-4/5" /><Skeleton className="h-2 w-1/2" /></div>
      <Skeleton className="h-3 w-14 shrink-0" />
    </div>)}
  </div>
);
const ClearanceWarning = ({ conflicts }: { conflicts: ClearanceConflict[] }) => (
  <div role="alert" className="border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive">
    <p className="font-medium"><FrenchText text={"May pass through "} />{conflicts.length === 1 ? "1 object" : `${conflicts.length} objects`}:</p>
    <ul className="mt-1 space-y-0.5">
      {conflicts.slice(0, 5).map((c, i) => <li key={i}>{c.label} · {c.fromPct === c.toPct ? `${c.fromPct}%` : `${c.fromPct}–${c.toPct}%`} <FrenchText text={" along the path"} /></li>)}
    </ul>
    <p className="mt-1 text-muted-foreground"><FrenchText text={"Raise or move nearby points to clear it."} /></p>
  </div>
);

/** `embedded` = Walkthrough & Video tab inside the Visualiser Sandbox workspace: mirrors the live Sandbox room. */
const TradeAILayoutStudio = ({ embedded = false }: { embedded?: boolean } = {}) => {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const activeProject = useActiveProject();
  const { isAdmin } = useAuth();
  const publishToProposal = useServerFn(publishVisualiserToProposal);
  const [publishingProposal, setPublishingProposal] = useState(false);
  const { brief, setBrief, setDimension } = useAiLayoutForm();
  const [scene, setScene] = useState<AICuratedSceneSchema | null>(null);
  // Keep the working layout across reloads (dev refreshes, tab restores).
  const sceneKey = embedded ? "ma-ai-layout-walkthrough-scene-v1" : "ma-ai-layout-working-scene-v1";
  const sceneRestored = useRef(false);
  useEffect(() => {
    if (sceneRestored.current) return;
    sceneRestored.current = true;
    try {
      const raw = sessionStorage.getItem(sceneKey);
      if (raw) setScene((s) => s ?? (JSON.parse(raw) as AICuratedSceneSchema));
    } catch { /* ignore corrupt draft */ }
  }, []);
  useEffect(() => {
    if (!sceneRestored.current) return;
    try {
      if (scene) sessionStorage.setItem(sceneKey, JSON.stringify(scene));
    } catch { /* storage full */ }
  }, [scene]);
  const [overviewRevision, setOverviewRevision] = useState(0);
  const [cameraView, setCameraView] = useState("overview");
  useEffect(() => { setCameraView("overview"); }, [overviewRevision]);
  const [loading, setLoading] = useState(false);
  const [curating, setCurating] = useState(false);
  const [layoutError, setLayoutError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showLabels, setShowLabels] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [clientPreviewRows, setClientPreviewRows] = useState<import("@/lib/furnishingSchedulePdf").ScheduleRow[] | null>(null);
  const [dragging, setDragging] = useState(false);
  const [catalogue, setCatalogue] = useState<LiveCatalogueItem[]>([]);
  const [catLoading, setCatLoading] = useState(true);
  const [catError, setCatError] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const { discountPct } = useTradePriceMode();
  const [title, setTitle] = useState("Living room proposal");
  const [current, setCurrent] = useState<SavedLayout | null>(null);
  const [saved, setSaved] = useState<SavedLayout[]>([]);
  const [saving, setSaving] = useState(false);
  const generatedBrief = criteriaBrief(brief);
  const previousGeneratedBrief = useRef(generatedBrief);
  const [briefText, setBriefText] = useState(() => generatedBrief);
  useEffect(() => {
    const previous = previousGeneratedBrief.current;
    setBriefText(text => syncCriteriaBrief(text, previous, generatedBrief));
    previousGeneratedBrief.current = generatedBrief;
  }, [generatedBrief]);
  const [curation, setCuration] = useState<CurationResult | null>(null);

  const refreshSaved = useCallback(async () => {
    try { setSaved(await listLayouts()); } catch { /* list stays empty */ }
  }, []);
  useEffect(() => { void refreshSaved(); }, [refreshSaved]);

  const save = async (asNew = false) => {
    if (!scene) return;
    setSaving(true);
    try {
      const row = await saveLayout({ id: asNew ? undefined : current?.id, title, brief, scene, products: snapshotProducts(scene, catalogue), projectId: sharedProjectId });
      setCurrent(row);
      toast.success(frenchCopy("Layout saved"));
      void markLayoutStage();
      void refreshSaved();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save layout");
    } finally {
      setSaving(false);
    }
  };

  const saveAndPublishToProposal = async () => {
    const linked = activeProject?.linkedProposal;
    if (!scene || !linked || !isAdmin) return;
    setPublishingProposal(true);
    try {
      const resolvedTitle = title.trim() || `${linked.residenceName} · ${linked.tierName} Walkthrough`;
      const row = await saveLayout({
        id: current?.id ?? linked.walkthroughLayoutId ?? undefined,
        title: resolvedTitle,
        brief,
        scene,
        products: snapshotProducts(scene, catalogue),
        projectId: linked.projectId,
      });
      await setShared(row.id, true);
      const link = shareUrl(row.share_token);
      const published = await publishToProposal({
        data: { proposalId: linked.proposalId, walkthroughUrl: link, walkthroughLayoutId: row.id },
      });
      setCurrent({ ...row, is_shared: true });
      activeProject?.setLinkedProposal((prev) => prev ? {
        ...prev,
        axonometricRenderUrl: published.axonometricRenderUrl,
        walkthroughUrl: published.walkthroughUrl,
        walkthroughLayoutId: published.walkthroughLayoutId,
        visualiserPublishedAt: published.visualiserPublishedAt,
      } : prev);
      void markLayoutStage();
      void refreshSaved();
      toast.success(`Walkthrough published to Page 2 (Spatial Context) of ${linked.residenceName}.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not publish walkthrough to proposal");
    } finally {
      setPublishingProposal(false);
    }
  };

  const toggleShare = async (on: boolean) => {
    if (!current) return;
    try {
      // Re-save first so the client sees the latest pieces and budget.
      if (on && scene) await saveLayout({ id: current.id, title, brief, scene, products: snapshotProducts(scene, catalogue) });
      await setShared(current.id, on);
      setCurrent({ ...current, is_shared: on });
      void refreshSaved();
      if (on) { await navigator.clipboard?.writeText(shareUrl(current.share_token)).catch(() => {}); toast.success(frenchCopy("Share link copied")); }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update sharing");
    }
  };

  const openSaved = (l: SavedLayout) => {
    setCurrent(l);
    setTitle(l.title);
    setBrief(l.brief);
    setSelectedId(null);
    setCompareIds([]);
    setCompareOpen(false);
    setSkipped([]);
    setScene(catalogue.length ? repriceScene(l.scene, catalogue) : l.scene);
    setOverviewRevision((r) => r + 1);
  };

  const removeSaved = async (l: SavedLayout) => {
    try {
      await deleteLayout(l.id);
      if (current?.id === l.id) setCurrent(null);
      void refreshSaved();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete layout");
    }
  };

  const [extraItems, setExtraItems] = useState<LiveCatalogueItem[]>([]);
  const byId = useMemo(() => new Map([...extraItems, ...catalogue].map((c) => [c.componentId, c])), [catalogue, extraItems]);
  const navigate = useNavigate();
  const queryClientRef = useQueryClient();
  const [searchParams] = useSearchParams();
  const sharedProjectId = activeProject?.linkedProposal?.projectId ?? searchParams.get("project") ?? null;
  useEffect(() => {
    const linked = activeProject?.linkedProposal;
    if (linked && title === "Living room proposal") {
      setTitle(`${linked.residenceName} · ${linked.tierName} Walkthrough`);
    }
  }, [activeProject?.linkedProposal, title]);

  // Visualiser → Curated: render the sandbox arrangement on the grid with live prices.
  const handoffDone = useRef(false);
  const loadSharedLayout = (shared: SharedRoomLayout, quiet = false) => {
    void (async () => {
      let priced = shared.items;
      try {
        const live = await fetchLiveCatalogue([...new Set(shared.items.map((i) => i.productId))]);
        setExtraItems(live);
        const byLive = new Map(live.map((l) => [l.componentId, l]));
        priced = shared.items.map((i) => ({ ...i, priceEur: byLive.get(i.productId)?.price ?? i.priceEur, glbUrl: i.glbUrl ?? byLive.get(i.productId)?.glbUrl ?? null }));
      } catch { /* keep the prices sent from the Visualiser */ }
      const budget = shared.budgetEur && shared.budgetEur > 0 ? shared.budgetEur : brief.totalBudget;
      setBrief((b) => ({ ...b, roomDimensions: shared.room, totalBudget: budget }));
      setSelectedId(null); setCurrent(null);
      setScene(sharedToScene({ ...shared, items: priced }, budget));
      setOverviewRevision((r) => r + 1);
      const missing = shared.items.filter((i) => !i.glbUrl).length;
      if (!quiet || missing) toast.success(`${priced.length - missing} piece${priced.length - missing === 1 ? "" : "s"} loaded from the Visualiser${missing ? ` · ${missing} without a 3D model skipped` : ""}.`);
    })();
  };
  useEffect(() => {
    if (embedded || handoffDone.current || searchParams.get("handoff") !== "visualiser") return;
    handoffDone.current = true;
    const shared = readSharedRoomLayout(sharedProjectId);
    if (shared) loadSharedLayout(shared);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);
  // Embedded walkthrough: always mirror the live Sandbox arrangement when the tab opens.
  useEffect(() => {
    if (!embedded) return;
    let lastSig = "";
    const sig = (l: SharedRoomLayout) => JSON.stringify([l.room, l.wallFinish, l.floorFinish, l.items.map((i) => [i.productId, i.glbUrl, i.x, i.z, i.rotationY, i.appearance])]);
    const apply = (l: SharedRoomLayout) => { const s = sig(l); if (s === lastSig) return; lastSig = s; loadSharedLayout(l, true); };
    const initial = readSharedRoomLayout(sharedProjectId);
    if (initial?.source === "visualiser") apply(initial);
    const onLive = (e: Event) => { const layout = (e as CustomEvent<SharedRoomLayout>).detail; if (layout) apply(layout); };
    window.addEventListener("ma-live-room-layout", onLive);
    return () => window.removeEventListener("ma-live-room-layout", onLive);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [embedded, sharedProjectId]);

  // Project progress milestone → open this project's newest saved layout.
  const openDone = useRef(false);
  useEffect(() => {
    if (openDone.current || !sharedProjectId || searchParams.get("open") !== "saved" || catLoading) return;
    openDone.current = true;
    void latestProjectLayout(sharedProjectId).then((l) => {
      if (l) { openSaved(l); toast.success(`Opened "${l.title}"`); }
      else toast.message(frenchCopy("No saved layout for this project yet — generate one and save it."));
    }).catch(() => toast.error(frenchCopy("Could not open the saved layout")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, sharedProjectId, catLoading]);

  // Generating or saving a layout for the active project completes its Curated Room Layout stage.
  const markLayoutStage = async () => {
    if (!sharedProjectId) return;
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    const { error } = await supabase.from("project_specification_progress")
      .upsert({ project_id: sharedProjectId, stage: "curated-layout", completed_by: auth.user.id }, { onConflict: "project_id,stage", ignoreDuplicates: true });
    if (!error) void queryClientRef.invalidateQueries({ queryKey: ["specification-progress"] });
  };

  const openInVisualiser = () => {
    if (!scene) return;
    const prev = readSharedRoomLayout(sharedProjectId);
    const stamp = Date.now();
    writeSharedRoomLayout({
      projectId: sharedProjectId, room: scene.roomDimensions, source: "curated", updatedAt: stamp,
      wallFinish: prev?.wallFinish ?? null, floorFinish: prev?.floorFinish ?? null,
      items: sceneToSharedItems(scene, (id) => byId.get(id)?.name ?? "Piece", (id, fallback) => byId.get(id)?.price ?? fallback),
    });
    navigate(`/trade/visualiser?handoff=curated&stamp=${stamp}${sharedProjectId ? `&project=${encodeURIComponent(sharedProjectId)}` : ""}`);
  };
  const selectedAsset = scene?.curatedAssets.find((a, i) => `ai-${i}-${a.sku}` === selectedId);
  const selectedPiece = selectedAsset ? byId.get(selectedAsset.componentId) : undefined;

  const loadCatalogue = useCallback(async () => {
    setCatLoading(true);
    setCatError(null);
    try {
      const live = await fetchLiveCatalogue(undefined, sharedProjectId);
      setCatalogue(live);
      // Products changed upstream → re-price the current layout.
      setScene((s) => (s ? repriceScene(s, live) : s));
      return live;
    } catch (e) {
      setCatError(e instanceof Error ? e.message : "Could not load catalogue prices");
      return null;
    } finally {
      setCatLoading(false);
    }
  }, [sharedProjectId]);

  useEffect(() => { void loadCatalogue(); }, [loadCatalogue]);

  const generate = async () => {
    if (loading || aiLoading || curating) return;
    setLoading(true);
    setLayoutError(null);
    setSelectedId(null);
    setCompareIds([]);
    setCompareOpen(false);
    setCurrent(null);
    try {
      const live = (await loadCatalogue()) ?? catalogue;
      const { scene: next, skipped: miss } = generateRoomLayoutMatrix(brief, live);
      setScene(next);
      setOverviewRevision((r) => r + 1);
      setSkipped(miss);
      if (next.curatedAssets.length) void markLayoutStage();
    } catch {
      setLayoutError("Your room could not be prepared. Please try again; your previous layout is unchanged.");
    } finally {
      setLoading(false);
    }
  };

  // AI architect: the model proposes, validateArchitectLayout decides. Any rule break → deterministic layout.
  const generateWithAI = async () => {
    if (loading || aiLoading || curating) return;
    setAiLoading(true);
    setLayoutError(null);
    setSelectedId(null); setCompareIds([]); setCompareOpen(false); setCurrent(null);
    try {
      const live = (await loadCatalogue()) ?? catalogue;
      const fallback = generateRoomLayoutMatrix(brief, live);
      const anchors = fallback.scene.architecturalAnchors;
      const { width: W, length: L, height: H } = brief.roomDimensions;
      const candidates = selectLayoutCandidates(brief, live);
      const rows = buildArchitectCatalog(candidates, discountPct);
      const { data, error } = await supabase.functions.invoke("ai-architect-layout", {
        body: {
          room_dimensions: { width_m: W, length_m: L, height_m: H },
          architectural_anchors: anchorsForPrompt(anchors, W, L),
          client_brief: { room_type: brief.roomType, design_aesthetic: brief.style, budget_eur: brief.totalBudget },
          // POR / unavailable pieces never reach the model; validation still uses the full rows.
          available_catalog: rows.filter((r) => typeof r.trade_cost === "number" && r.trade_cost > 0),
        },
      });
      const out = (data as { layout?: ArchitectOutput } | null)?.layout;
      const result = out ? validateArchitectLayout(out, brief, live, rows, anchors) : null;
      const makerCount = (s: AICuratedSceneSchema) => new Set(s.curatedAssets.map((a) => live.find((c) => c.componentId === a.componentId)?.manufacturer).filter(Boolean)).size;
      if (result?.ok && result.scene && result.scene.curatedAssets.length >= Math.min(3, fallback.scene.curatedAssets.length) && makerCount(result.scene) >= Math.min(3, makerCount(fallback.scene))) {
        setScene(result.scene);
        setSkipped([]);
        setCuration(null);
        toast.success(frenchCopy("AI layout placed and checked"));
      } else {
        setScene(fallback.scene);
        setSkipped(fallback.skipped);
        setCuration(null);
        toast.message(fallback.scene.curatedAssets.length ? "Room arranged using the available pieces and checked clearances" : "No priced pieces fit this room and budget");
      }
      if ((result?.ok && result.scene?.curatedAssets.length) || fallback.scene.curatedAssets.length) void markLayoutStage();
      setOverviewRevision((r) => r + 1);
    } catch {
      setLayoutError("Your room could not be prepared. Please try again; your previous layout is unchanged.");
    } finally {
      setAiLoading(false);
    }
  };

  const runCuration = async () => {
    if (loading || aiLoading || curating) return;
    setCurating(true);
    setLayoutError(null);
    // Give the pending state a paint before synchronous catalogue selection.
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    try {
    const live = await fetchLiveCatalogue(undefined, sharedProjectId);
    setCatalogue(live);
    const result = curate(briefText, live, brief.totalBudget);
    setCuration(result);
    setSelectedId(null);
    setCompareIds([]);
    setCompareOpen(false);
    setCurrent(null);
    setSkipped(result.matrix.filter((r) => !r.eligible).map((r) => `${r.item.name} (${r.reason})`));
    const next = sceneFromCuration(result, brief);
    next.financialSummary = summarise({ ...next, financialSummary: { ...next.financialSummary, totalBudget: brief.totalBudget } });
    const placed = new Set(next.curatedAssets.map((a) => a.componentId));
    const selected = result.selected.filter((r) => placed.has(r.item.componentId));
    setCuration({ ...result, selected, total: next.financialSummary.allocatedSpend, utilisation: result.budget ? next.financialSummary.allocatedSpend / result.budget : 0 });
    setScene(next);
    setOverviewRevision((r) => r + 1);
    } catch {
      setLayoutError("Your selection could not be prepared. Please try again; your previous layout is unchanged.");
    } finally {
      setCurating(false);
    }
  };

  const withLedger = (next: AICuratedSceneSchema) => ({ ...next, financialSummary: summarise(next) });

  const swapAsset = (index: number, componentId: string) => {
    const item = byId.get(componentId);
    if (!item) return;
    setScene((s) => s && withLedger({
      ...s,
      curatedAssets: s.curatedAssets.map((a, i) => (i === index ? toAsset(item, a.position, a.rotation, a.scale) : a)),
    }));
  };

  const removeAsset = (index: number) => {
    setSelectedId(null);
    // Instance ids are index-based, so removing a piece invalidates the compare selection.
    setCompareIds([]);
    setCompareOpen(false);
    setScene((s) => s && withLedger({ ...s, curatedAssets: s.curatedAssets.filter((_, i) => i !== index) }));
  };

  // Budget edits apply to the live ledger immediately.
  useEffect(() => {
    setScene((s) => s && s.financialSummary.totalBudget !== brief.totalBudget
      ? withLedger({ ...s, financialSummary: { ...s.financialSummary, totalBudget: brief.totalBudget } })
      : s);
  }, [brief.totalBudget]);

  const onAssetTransform = useCallback((index: number, position: Vec3, rotation: Vec3) => {
    setScene((s) => {
      if (!s) return s;
      const curatedAssets = s.curatedAssets.map((a, i) => (i === index ? { ...a, position, rotation } : a));
      const next = { ...s, curatedAssets };
      return { ...next, financialSummary: summarise(next) };
    });
  }, []);

  const [walking, setWalking] = useState(false);
  const [exploring, setExploring] = useState(false);
  const exploreInput = useRef<WalkInput>({ forward: 0, right: 0, turn: 0 });
  const [exploreView, setExploreView] = useState<{ id: number; view: "entrance" | "left" | "right" }>({ id: 0, view: "entrance" });
  const exitExplore = useCallback(() => setExploring(false), []);
  useEffect(() => { setExploring(false); }, [overviewRevision]);
  const [walkPreferences] = useState(readWalkthroughPreferences);
  const [walkActive, setWalkActive] = useState(false);
  const [walkTime, setWalkTime] = useState(0);
  const [walkSpeed, setWalkSpeed] = useState(walkPreferences.speed);
  const [walkSeek, setWalkSeek] = useState({ id: 0, time: 0, restart: false });
  const [walkLoop, setWalkLoop] = useState(walkPreferences.loop);
  const [exporting, setExporting] = useState(false);
  const [walkPreset, setWalkPreset] = useState<CinematicPreset>(walkPreferences.preset);
  useEffect(() => {
    saveWalkthroughPreferences({ preset: walkPreset, speed: walkSpeed, loop: walkLoop });
  }, [walkPreset, walkSpeed, walkLoop]);
  const presetCinematic = useCinematicPath(scene, 24, walkPreset);
  // Custom path authoring
  const [builderOpen, setBuilderOpen] = useState(false);
  const [storageOpen, setStorageOpen] = useState(false);
  const [authorMode, setAuthorMode] = useState<PathMode | null>(null);
  const [authorNodes, setAuthorNodes] = useState<CustomPathNode[]>([]);
  const [authorText, setAuthorText] = useState<string | undefined>();
  const [drawHeight, setDrawHeight] = useState(1.8);
  const [pathName, setPathName] = useState("My walkthrough");
  const [shiftDirection, setShiftDirection] = useState<ShiftDirection>("auto");
  const [customPaths, setCustomPaths] = useState<Array<CustomCameraPath & { source: "layout" | "account" | "local" }>>([]);
  const [pathSyncStatus, setPathSyncStatus] = useState<PathSyncStatus>(readPathSyncStatus);
  const [pathSyncHistory, setPathSyncHistory] = useState<PathSyncHistoryEntry[]>(readPathSyncHistory);
  const [syncHistoryOpen, setSyncHistoryOpen] = useState(false);
  const [syncHistoryFilter, setSyncHistoryFilter] = useState<"all" | "failed" | "ok">("all");
  const [activeCustomId, setActiveCustomId] = useState<string | null>(readCustomPathPreference);
  // Cross-device sync: account row wins on load; local stays the offline fallback.
  const prefsHydrated = useRef(false);
  useEffect(() => {
    let cancelled = false;
    fetchRemoteWalkthroughPreferences().then((remote) => {
      if (cancelled) return;
      if (remote) { setWalkPreset(remote.preset); setWalkSpeed(remote.speed); setWalkLoop(remote.loop); setActiveCustomId(remote.customPathId); }
    }).catch(() => { /* offline: keep local */ }).finally(() => { if (!cancelled) prefsHydrated.current = true; });
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    saveCustomPathPreference(activeCustomId);
    if (!prefsHydrated.current) return;
    const t = window.setTimeout(() => {
      pushRemoteWalkthroughPreferences({ preset: walkPreset, speed: walkSpeed, loop: walkLoop, customPathId: activeCustomId }).catch(() => { /* retried on next change */ });
    }, 600);
    return () => window.clearTimeout(t);
  }, [walkPreset, walkSpeed, walkLoop, activeCustomId]);
  const samplerRef = useRef<CameraSampler | null>(null);
  const layoutKey = current?.id ?? null;
  const loadCustomPaths = useCallback(async () => {
    const moved = await syncLocalPathsToAccount().catch(() => new Map<string, string>());
    if (moved.size) {
      setActiveCustomId((id) => (id && moved.has(id) ? moved.get(id)! : id));
      toast.success(`${moved.size} browser-only camera path${moved.size > 1 ? "s" : ""} synced to your account`);
    }
    const local = readLocalPaths(layoutKey ?? "unsaved").map((p) => ({ ...p, source: "local" as const }));
    const [layout, account] = await Promise.all([
      layoutKey ? listLayoutPaths(layoutKey).catch(() => []) : Promise.resolve([]),
      listAccountPaths().catch(() => []),
    ]);
    setCustomPaths([...layout.map((p) => ({ ...p, source: "layout" as const })), ...account.map((p) => ({ ...p, source: "account" as const })), ...local]);
    setPathSyncStatus(readPathSyncStatus());
    setPathSyncHistory(readPathSyncHistory());
  }, [layoutKey]);
  useEffect(() => { void loadCustomPaths(); }, [loadCustomPaths]);
  const activeCustom = customPaths.find((p) => p.id === activeCustomId) ?? null;
  const customCinematic = useMemo(() => (scene && activeCustom ? buildCustomCinematicPath(scene, activeCustom.nodes) : null), [scene, activeCustom]);
  const cinematic = activeCustom ? customCinematic : presetCinematic;
  const walkDuration = cinematic ? cinematic.durationSec + CINEMATIC_ENTRY_SECONDS : 0;
  const onPathModeSelect = (mode: PathMode, customText?: string) => {
    setBuilderOpen(false);
    setWalking(false); setWalkActive(false);
    setAuthorText(customText);
    if (mode === "text" && scene) {
      const nodes = nodesFromDescription(scene, customText ?? "");
      setAuthorNodes(nodes);
      if (nodes.length < 2) { toast.error(frenchCopy("Couldn't build a safe path from that description")); return; }
      setAuthorMode("capture"); // review/refine the generated nodes in the capture panel
      toast.success(`Built ${nodes.length} viewpoints from your description — adjust, then save`);
      return;
    }
    setAuthorNodes([]);
    setAuthorMode(mode);
  };
  const addViewpoint = () => {
    const node = samplerRef.current?.();
    if (node) setAuthorNodes((n) => [...n, node]);
  };
  const moveNode = (i: number, d: number) => setAuthorNodes((n) => {
    const j = i + d; if (j < 0 || j >= n.length) return n;
    const next = [...n]; const a = next[i]; const b = next[j];
    if (a && b) { next[i] = b; next[j] = a; }
    return next;
  });
  const onStoragePreferenceSubmit = async (mode: StorageMode, customText?: string) => {
    if (!scene) return;
    const path: CustomCameraPath = { id: crypto.randomUUID(), name: pathName, mode: authorText ? "text" : authorMode ?? "capture", nodes: authorNodes, description: authorText };
    try {
      const saved = await persistCustomPath(mode, path, layoutKey, customText);
      toast.success(mode === "layout" ? "Path saved with this layout" : mode === "account" ? "Path saved to your library" : "Path saved in this browser");
      setStorageOpen(false); setAuthorMode(null); setAuthorNodes([]);
      await loadCustomPaths();
      if (mode !== "account") setActiveCustomId(saved.id);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save path"); }
  };
  const authorPreview = useMemo(() => (scene && authorNodes.length > 1 ? buildCustomCinematicPath(scene, authorNodes) : null), [scene, authorNodes]);
  const authorConflicts = useMemo(() => (scene ? checkPathClearance(scene, authorPreview) : []), [scene, authorPreview]);
  const activeConflicts = useMemo(() => (scene && activeCustom ? checkPathClearance(scene, customCinematic) : []), [scene, activeCustom, customCinematic]);
  useEffect(() => {
    if (activeCustom && activeConflicts.length) toast.warning(`"${activeCustom.name}" may pass through ${activeConflicts.length === 1 ? activeConflicts[0]?.label : `${activeConflicts.length} objects`}`);
  }, [activeCustom, activeConflicts]);
  useEffect(() => { setWalking(false); setWalkActive(false); setWalkTime(0); }, [scene]);
  useEffect(() => {
    if (!cinematic) { setWalking(false); setWalkActive(false); setWalkTime(0); }
  }, [cinematic]);
  const seekWalk = useCallback((time: number, restart = false) => {
    setWalkTime(time);
    setWalkSeek((s) => ({ id: s.id + 1, time, restart }));
  }, []);
  const startWalk = () => {
    setSelectedId(null);
    seekWalk(0, true);
    setWalkActive(true);
    setWalking(true);
  };
  const stopWalk = () => { setWalking(false); setWalkActive(false); setWalkTime(0); };
  const restartWalk = useCallback(() => { seekWalk(0, true); setWalking(true); }, [seekWalk]);
  const toggleWalk = useCallback(() => {
    if (!walking && walkTime >= walkDuration - 0.1) seekWalk(0, true);
    setWalking((w) => !w);
  }, [walking, walkTime, walkDuration, seekWalk]);
  const finishWalk = useCallback(() => {
    if (walkLoop) restartWalk();
    else setWalking(false);
  }, [walkLoop, restartWalk]);
  useEffect(() => {
    if (!walkActive) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const action = walkthroughShortcut(event);
      if (!action) return;
      event.preventDefault();
      if (action === "toggle") toggleWalk();
      else if (action === "restart") restartWalk();
      else setWalkSpeed((speed) => steppedPlaybackSpeed(speed, action === "faster" ? 1 : -1));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [walkActive, toggleWalk, restartWalk]);
  type VideoStatus = { tier: string; isAdmin: boolean; balance: number; goldIncludedLeft: number; unlimited: boolean; allowed: boolean };
  const [videoStatus, setVideoStatus] = useState<VideoStatus | null>(null);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const refreshVideoStatus = useCallback(async () => {
    const { data } = await supabase.functions.invoke("video-generate", { body: { mode: "status" } });
    if (data && typeof data.allowed === "boolean") setVideoStatus(data as VideoStatus);
  }, []);
  useEffect(() => {
    const sid = new URLSearchParams(window.location.search).get("video_pass");
    if (!sid) {
      void refreshVideoStatus();
      return;
    }
    let cancelled = false;
    (async () => {
      let granted = false;
      for (let attempt = 0; attempt < 15 && !cancelled; attempt += 1) {
        const { data } = await supabase
          .from("video_pass_purchases")
          .select("credits")
          .eq("stripe_session_id", sid)
          .maybeSingle();
        if (data) {
          granted = true;
          break;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 2000));
      }
      if (cancelled) return;
      window.history.replaceState(null, "", window.location.pathname);
      if (granted) toast.success(frenchCopy("Video Pass added — 1 credit ready"));
      else toast.info(frenchCopy("Video Pass confirmation is pending. Your credit will appear when payment confirmation completes."));
      await refreshVideoStatus();
    })();
    return () => { cancelled = true; };
  }, [refreshVideoStatus]);
  const videoLocked = !!videoStatus && !videoStatus.allowed;
  const [videoJob, setVideoJob] = useState<{ id: string; token?: string; state: string; url?: string; failure?: string } | null>(null);
  const [videoWide, setVideoWide] = useState(false);
  const [videoFullscreen, setVideoFullscreen] = useState(false);
  const videoContainerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const enterVideoFullscreen = async () => {
    const container = videoContainerRef.current;
    const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    try {
      if (container?.requestFullscreen && document.fullscreenEnabled) {
        await container.requestFullscreen();
      } else if (video?.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      } else {
        toast.error(frenchCopy("Fullscreen is unavailable in this browser. Open the page in a separate tab to try again."));
      }
    } catch {
      toast.error(frenchCopy("Fullscreen was blocked. Open the page in a separate tab to try again."));
    }
  };
  const exitVideoFullscreen = async () => {
    if (document.fullscreenElement !== videoContainerRef.current) return;
    try { await document.exitFullscreen(); }
    catch { toast.error(frenchCopy("Could not exit fullscreen. Press Escape to return to the page.")); }
  };
  useEffect(() => {
    const onFullscreenChange = () => setVideoFullscreen(!!document.fullscreenElement && document.fullscreenElement === videoContainerRef.current);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);
  const resumeRef = useRef<{ t: number; playing: boolean } | null>(null);
  const swapVideoSize = () => {
    const v = videoRef.current;
    if (v) resumeRef.current = { t: v.currentTime, playing: !v.paused };
    setVideoWide((w) => !w);
  };
  const restoreVideoPosition = (el: HTMLVideoElement) => {
    const r = resumeRef.current;
    if (!r) return;
    resumeRef.current = null;
    el.currentTime = r.t;
    if (r.playing) void el.play().catch(() => { /* autoplay blocked — user can press play */ });
  };
  useEffect(() => {
    if (!videoWide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.fullscreenElement) swapVideoSize();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [videoWide]);
  type VideoHistoryItem = { job_id: string; state: string; video_url: string | null; failure: string | null; created_at: string; quality?: string | null; render_seconds?: number | null; cost_usd?: number | null };
  const [videoHistory, setVideoHistory] = useState<VideoHistoryItem[]>([]);
  // % over estimate that triggers an overrun warning; persisted per browser.
  const [overrunThresholdPct, setOverrunThresholdPct] = useState<number>(() => {
    try {
      const raw = window.localStorage.getItem("ma-video-overrun-threshold-pct");
      const parsed = raw === null ? NaN : Number(raw);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 20;
    } catch {
      return 20;
    }
  });
  const updateOverrunThreshold = (value: number) => {
    const next = Number.isFinite(value) && value >= 0 ? Math.round(value) : 20;
    setOverrunThresholdPct(next);
    try {
      window.localStorage.setItem("ma-video-overrun-threshold-pct", String(next));
    } catch {
      /* storage unavailable */
    }
  };
  // Month filter for the render history; persisted per browser.
  const [videoHistoryMonth, setVideoHistoryMonth] = useState<string>(() => {
    try {
      return window.localStorage.getItem("ma-video-history-month") ?? VIDEO_RENDER_MONTH_ALL;
    } catch {
      return VIDEO_RENDER_MONTH_ALL;
    }
  });
  const updateVideoHistoryMonth = (value: string) => {
    const next = value || VIDEO_RENDER_MONTH_ALL;
    setVideoHistoryMonth(next);
    try {
      window.localStorage.setItem("ma-video-history-month", next);
    } catch {
      /* storage unavailable */
    }
  };
  const videoHistoryMonthOptions = useMemo(() => videoRenderMonthOptions(videoHistory), [videoHistory]);
  // A month stored from an earlier visit may no longer be in the history.
  const activeVideoHistoryMonth =
    videoHistoryMonth === VIDEO_RENDER_MONTH_ALL || videoHistoryMonthOptions.some((m) => m.monthKey === videoHistoryMonth)
      ? videoHistoryMonth
      : VIDEO_RENDER_MONTH_ALL;
  const activeVideoHistoryLabel =
    activeVideoHistoryMonth === VIDEO_RENDER_MONTH_ALL ? null : videoRenderMonthLabel(activeVideoHistoryMonth);
  const videoHistoryFiltered = useMemo(
    () => filterVideoRendersByMonth(videoHistory, activeVideoHistoryMonth),
    [videoHistory, activeVideoHistoryMonth],
  );
  const videoRenderSummary = useMemo(() => summarizeVideoRenders(videoHistoryFiltered), [videoHistoryFiltered]);
  const videoMonthlyBreakdown = useMemo(() => monthlyCostBreakdown(videoHistory), [videoHistory]);
  const videoChartSeries = useMemo(
    () => videoRenderChartSeries(videoHistory).map((p) => ({ ...p, costUsd: p.totalCostCents / 100 })),
    [videoHistory],
  );
  const videoMonthComparison = useMemo(
    () => videoRenderMonthComparison(videoHistory, activeVideoHistoryMonth),
    [videoHistory, activeVideoHistoryMonth],
  );
  const [videoCompareIds, setVideoCompareIds] = useState<string[]>([]);
  // Which completed render the dashboard card previews (localStorage-backed).
  const [dashboardPreviewId, setDashboardPreviewId] = useState<string | null>(() => {
    try { return localStorage.getItem("ma-dashboard-walkthrough-preview"); } catch { return null; }
  });
  const chooseDashboardPreview = (jobId: string) => {
    setDashboardPreviewId(jobId);
    try { localStorage.setItem("ma-dashboard-walkthrough-preview", jobId); } catch { /* ignore */ }
  };
  const toggleVideoCompare = (jobId: string) =>
    setVideoCompareIds((ids) => ids.includes(jobId) ? ids.filter((i) => i !== jobId) : ids.length >= 2 ? [ids[1], jobId] : [...ids, jobId]);
  const compareItems = videoCompareIds.map((id) => videoHistory.find((h) => h.job_id === id)).filter((h): h is VideoHistoryItem => !!h?.video_url);
  // Synchronized side-by-side playback: play/pause/seek/rate on either video mirrors to the other.
  const compareVideoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const compareWrapRefs = useRef<(HTMLDivElement | null)[]>([]);
  const compareSyncing = useRef(false);
  // Per-video mute state for the side-by-side comparison (independent of sync).
  const [compareMuted, setCompareMuted] = useState<boolean[]>([true, true]);
  const [diffOn, setDiffOn] = useState(false);
  const [diffThreshold, setDiffThreshold] = useState(30);
  const getCompareVideos = useCallback(() => compareVideoRefs.current, []);
  const toggleCompareMute = (i: number) => {
    const v = compareVideoRefs.current[i];
    const next = !compareMuted[i];
    if (v) v.muted = next;
    setCompareMuted((m) => m.map((x, j) => (j === i ? next : x)));
  };
  const toggleCompareFullscreen = (i: number) => {
    const el = compareWrapRefs.current[i];
    if (!el) return;
    if (document.fullscreenElement === el) void document.exitFullscreen().catch(() => {});
    else void el.requestFullscreen?.().catch(() => {});
  };
  useEffect(() => {
    if (compareItems.length !== 2) return;
    const vids = compareVideoRefs.current.filter((v): v is HTMLVideoElement => !!v);
    if (vids.length !== 2) return;
    const cleanups: (() => void)[] = [];
    vids.forEach((src, i) => {
      const dst = vids[1 - i];
      const mirror = (fn: () => void) => {
        if (compareSyncing.current) return;
        compareSyncing.current = true;
        try { fn(); } finally { compareSyncing.current = false; }
      };
      const onPlay = () => mirror(() => { if (Math.abs(dst.currentTime - src.currentTime) > 0.15) dst.currentTime = src.currentTime; void dst.play().catch(() => {}); });
      const onPause = () => mirror(() => dst.pause());
      const onSeeked = () => mirror(() => { dst.currentTime = src.currentTime; });
      const onRate = () => mirror(() => { dst.playbackRate = src.playbackRate; });
      // Correct drift while both are playing (one may buffer later than the other).
      const onTime = () => mirror(() => {
        if (!src.paused && !dst.paused && Math.abs(dst.currentTime - src.currentTime) > 0.3) dst.currentTime = src.currentTime;
      });
      src.addEventListener("play", onPlay);
      src.addEventListener("pause", onPause);
      src.addEventListener("seeked", onSeeked);
      src.addEventListener("ratechange", onRate);
      src.addEventListener("timeupdate", onTime);
      cleanups.push(() => {
        src.removeEventListener("play", onPlay);
        src.removeEventListener("pause", onPause);
        src.removeEventListener("seeked", onSeeked);
        src.removeEventListener("ratechange", onRate);
        src.removeEventListener("timeupdate", onTime);
      });
    });
    return () => cleanups.forEach((c) => c());
  }, [compareItems.length === 2 ? compareItems.map((h) => h.job_id).join("|") : ""]);
  const [videoQuality, setVideoQuality] = useState<"540p" | "720p" | "1080p">(() => {
    const q = localStorage.getItem("ma_video_quality");
    return q === "540p" || q === "1080p" ? q : "720p";
  });
  // Rough Luma render estimates for a 5s 16:9 walkthrough — shown as guidance only,
  // actual time/cost vary with Luma load and billing.
  const VIDEO_QUALITY_OPTIONS = [
    { value: "540p", label: "Draft · 540p", eta: "~15s", cost: "~$0.35" },
    { value: "720p", label: "HD · 720p", eta: "~25s", cost: "~$0.60" },
    { value: "1080p", label: "Full HD · 1080p", eta: "~45s", cost: "~$1.20" },
  ] as const;
  const refreshVideoHistory = useCallback(async () => {
    const { data } = await supabase.functions.invoke("video-generate", { body: { mode: "history" } });
    if (Array.isArray(data?.jobs)) setVideoHistory(data.jobs as VideoHistoryItem[]);
  }, []);
  useEffect(() => { void refreshVideoHistory(); }, [refreshVideoHistory]);
  useEffect(() => {
    if (!videoJob || videoJob.url || videoJob.failure || videoJob.id.startsWith("mock_")) return;
    let stop = false;
    const tick = async () => {
      const { data } = await supabase.functions.invoke("video-generate", { body: { mode: "poll", job_id: videoJob.id, poll_token: videoJob.token } });
      if (stop || !data) return;
      const url = (data.outputs as (string | null)[] | null)?.find(Boolean) ?? undefined;
      const failure = data.state === "failed" ? (data.failure || "Render failed") : data.error;
      setVideoJob((j) => j && j.id === videoJob.id ? { ...j, state: data.state ?? j.state, url, failure } : j);
      if (data.refunded) toast.error(frenchCopy("Luma could not finish this render — your video credit has been refunded."));
      if (url || failure) void refreshVideoHistory();
    };
    const t = setInterval(tick, 5000); void tick();
    return () => { stop = true; clearInterval(t); };
  }, [videoJob?.id, videoJob?.url, videoJob?.failure]);
  // Look of the room at the last render, so a changed fabric/finish offers a fresh video.
  const lookKey = `ma-walkthrough-rendered-look-v1:${sharedProjectId ?? "standalone"}`;
  const lookSig = scene ? JSON.stringify(scene.curatedAssets.map((a) => [a.componentId, a.appearance ?? null])) : "";
  const [renderedLook, setRenderedLook] = useState<string | null>(null);
  useEffect(() => { try { setRenderedLook(localStorage.getItem(lookKey)); } catch { /* storage unavailable */ } }, [lookKey]);
  const looksChanged = !!scene && renderedLook != null && renderedLook !== lookSig;
  const runVideo = async () => {
    if (!scene || !cinematic) return;
    const renderingLook = lookSig;
    setUnlockOpen(false);
    setExporting(true);
    try {
      const payload = buildSceneVideoPayload(scene, cinematic, briefText);
      const { data, error } = await supabase.functions.invoke("video-generate", { body: { mode: "render", payload, snapshot: captureSnapshot(), quality: videoQuality } });
      if (data?.error === "purchase_required") { await refreshVideoStatus(); setUnlockOpen(true); return; }
      if (error || data?.error) throw new Error(data?.error || error?.message);
      if (data?.mock) toast.success(`Render queued (test service, job ${data.response?.job_id ?? ""})${data.charged ? " — 1 credit used" : ""}`);
      const jid = data?.response?.job_id as string | undefined;
      if (jid) setVideoJob({ id: jid, token: data?.poll_token, state: data?.mock ? "test" : "queued" });
      if (jid) { setRenderedLook(renderingLook); try { localStorage.setItem(lookKey, renderingLook); } catch { /* storage unavailable */ } }
      if (!data?.mock) toast.success(`Render started${data?.response?.job_id ? ` (job ${data.response.job_id})` : ""}${data?.charged ? " — 1 credit used" : ""}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Render request failed");
    } finally { setExporting(false); void refreshVideoStatus(); }
  };
  const captureSnapshot = (): string | undefined => {
    const c = document.querySelector<HTMLCanvasElement>('canvas[data-engine]:not([aria-label])') ?? document.querySelector<HTMLCanvasElement>("canvas");
    try { return c?.toDataURL("image/jpeg", 0.85); } catch { return undefined; }
  };
  const exportVideo = () => { if (videoLocked) setUnlockOpen(true); else void runVideo(); };

  const detailsPending = catLoading || !!catError;
  const roomPending = loading || aiLoading || curating || catLoading;
  const fin = scene?.financialSummary;
  const pct = fin ? Math.min(100, (fin.allocatedSpend / fin.totalBudget) * 100) : 0;
  const dim = setDimension;

  return (
    <div className={cn("mx-auto grid max-w-[1500px] gap-6 px-6 lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)_320px]", embedded ? "py-4" : "py-8")}>
      {!embedded && <Helmet>
        <title>AI Layout Studio | Maison Affluency Trade</title>
        <meta name="robots" content="noindex" />
      </Helmet>}

      <aside className={cn("space-y-6 border border-border bg-card p-6", exploring && "hidden")}>
        <div>
          <p className={micro}><FrenchText text={"AI Ingestion"} /></p>
          <h1 className="mt-1 font-serif text-2xl">{embedded ? frenchCopy("Walkthrough & Video") : frenchCopy("Curated Room Layout")}</h1>{embedded && <p className="mt-1 text-xs text-muted-foreground"><FrenchText text={"Live Sandbox room — pieces, positions and finishes as arranged."} /></p>}
          <p className="mt-1 text-xs text-muted-foreground">
            {catLoading ? frenchCopy("Loading live catalogue prices…") : catError ? frenchTemplate("Prices unavailable: __MA_VALUE_0__", [catError]) : frenchTemplate("Live RRPs · __MA_VALUE_0__ 3D-ready pieces across all makers", [catalogue.filter((c) => c.glbUrl).length])}
          </p>
          <Button variant="ghost" size="sm" className="mt-1 h-7 px-2 text-xs" onClick={() => void loadCatalogue()} disabled={catLoading}>
            <RefreshCw className={`mr-1 h-3 w-3 ${catLoading ? "animate-spin" : ""}`} /> <FrenchText text={" Refresh prices"} /></Button>
        </div>

        <section className="space-y-3">
          <p className={micro}><FrenchText text={"Brief criteria"} /></p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs"><FrenchText text={"Room"} /></Label>
              <Select value={brief.roomType} onValueChange={(v) => setBrief((b) => ({ ...b, roomType: v as LayoutBrief["roomType"] }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="living"><FrenchText text={"Living"} /></SelectItem>
                  <SelectItem value="lounge"><FrenchText text={"Lounge"} /></SelectItem>
                  <SelectItem value="salon"><FrenchText text={"Salon"} /></SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs"><FrenchText text={"Style"} /></Label>
              <Select value={brief.style} onValueChange={(v) => setBrief((b) => ({ ...b, style: v as LayoutBrief["style"] }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="quiet-luxury"><FrenchText text={"Quiet luxury"} /></SelectItem>
                  <SelectItem value="sculptural"><FrenchText text={"Sculptural"} /></SelectItem>
                  <SelectItem value="warm-minimal"><FrenchText text={"Warm minimal"} /></SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs"><FrenchText text={"Total budget (EUR)"} /></Label>
            <Input type="number" min={5000} step={1000} value={brief.totalBudget}
              onChange={(e) => setBrief((b) => ({ ...b, totalBudget: Math.max(0, Number(e.target.value) || 0) }))} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(["width", "length", "height"] as const).map((k) => (
              <div key={k}>
                <Label className="text-xs capitalize">{k} (m)</Label>
                <Input type="number" step={0.1} value={brief.roomDimensions[k]} onChange={(e) => dim(k, e.target.value)} />
              </div>
            ))}
          </div>
          <Button className="w-full" onClick={canUseAiLayout(videoStatus) ? generateWithAI : generate} disabled={loading || aiLoading || curating || catLoading || !!catError}>
            {loading || aiLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            {loading || aiLoading ? frenchCopy("Generating layout...") : frenchCopy("Generate Room Layout with AI")}
          </Button>
          {!embedded && <Button variant="outline" className="w-full" onClick={openInVisualiser} disabled={detailsPending || !scene?.curatedAssets.length}>
            <BoxIcon className="mr-2 h-4 w-4" /><FrenchText text={"Open in Visualiser Sandbox"} /></Button>}
        </section>

        <section className="space-y-2">
          <p className={micro}><FrenchText text={"Budget status"} /></p>
          <Progress value={detailsPending ? 0 : pct} />
          <dl className="grid grid-cols-3 gap-2 text-xs">
            <div><dt className="text-muted-foreground"><FrenchText text={"Budget"} /></dt><dd>{eur(fin?.totalBudget ?? brief.totalBudget)}</dd></div>
            <div><dt className="text-muted-foreground"><FrenchText text={"Allocated"} /></dt><dd>{detailsPending ? <Skeleton aria-label={frenchCopy("Allocation pending")} className="mt-1 h-3 w-14" /> : eur(fin?.allocatedSpend ?? 0)}</dd></div>
            <div><dt className="text-muted-foreground"><FrenchText text={"Buffer"} /></dt><dd className={fin && fin.remainingBuffer < 0 ? "text-destructive" : ""}>{detailsPending ? <Skeleton aria-label={frenchCopy("Buffer pending")} className="mt-1 h-3 w-14" /> : eur(fin?.remainingBuffer ?? brief.totalBudget)}</dd></div>
          </dl>
        </section>

        {scene && (
          <section className="space-y-2">
            <p className={micro}><FrenchText text={"Save & share"} /></p>
            <Input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder={frenchCopy("Layout title")} />
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => save()} disabled={saving || publishingProposal}>
                {saving ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1 h-3.5 w-3.5" />}{current ? frenchCopy("Save changes") : frenchCopy("Save layout")}
              </Button>
              {current && <Button size="sm" variant="ghost" onClick={() => save(true)} disabled={saving || publishingProposal}><FrenchText text={"Save as new"} /></Button>}
            </div>
            {activeProject?.linkedProposal && isAdmin && (
              <div className="space-y-1.5 border border-border bg-muted/30 p-3">
                <Button size="sm" className="w-full" onClick={() => void saveAndPublishToProposal()} disabled={saving || publishingProposal}>
                  {publishingProposal ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
                  <FrenchText text={"Save & Publish"} /></Button>
                <p className="text-[11px] text-muted-foreground">
                  <FrenchText text={"Attaches the interactive 3D walkthrough link to Page 2 (Spatial Context) of "} />{activeProject.linkedProposal.residenceName} ({activeProject.linkedProposal.tierName}).
                </p>
              </div>
            )}
            {current && (
              <div className="space-y-2 border border-border p-3">
                <label className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5"><Link2 className="h-3.5 w-3.5" /> <FrenchText text={" Read-only client link"} /></span>
                  <Switch checked={current.is_shared} onCheckedChange={toggleShare} aria-label={frenchCopy("Share with client")} />
                </label>
                {current.is_shared && (
                  <div className="flex items-center gap-2">
                    <Input readOnly value={shareUrl(current.share_token)} className="h-8 text-xs" />
                    <Button size="icon" variant="ghost" className="h-8 w-8" aria-label={frenchCopy("Copy link")}
                      onClick={() => navigator.clipboard?.writeText(shareUrl(current.share_token)).then(() => toast.success(frenchCopy("Link copied")))}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {saved.length > 0 && (
          <section className="space-y-1">
            <p className={micro}><FrenchText text={"Saved layouts ("} />{saved.length})</p>
            <ul className="divide-y divide-border text-xs">
              {saved.map((l) => (
                <li key={l.id} className="flex items-center gap-2 py-1.5">
                  <button className="flex-1 truncate text-left hover:underline" onClick={() => openSaved(l)}>
                    {l.title}{current?.id === l.id ? " ·" : ""}
                  </button>
                  {l.is_shared && <Link2 className="h-3 w-3 text-muted-foreground" aria-label={frenchCopy("Shared")} />}
                  <button aria-label={frenchCopy("Delete layout")} onClick={() => removeSaved(l)} className="text-muted-foreground hover:text-foreground"><Trash2 className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {scene && (
          <section className="space-y-1">
            <div className="flex items-center justify-between">
              <p className={micro}><FrenchText text={"Curated pieces ("} />{scene.curatedAssets.length})</p>
              <div className="flex items-center gap-3">
                <button type="button" disabled={detailsPending || compareIds.length < 2} className="text-xs underline underline-offset-2 text-muted-foreground hover:text-foreground disabled:opacity-50"
                  onClick={() => setCompareOpen(true)}><FrenchText text={"Compare selected ("} />{compareIds.length})</button>
                <button type="button" disabled={detailsPending || !scene.curatedAssets.length} className="text-xs underline underline-offset-2 text-muted-foreground hover:text-foreground disabled:opacity-50"
                  onClick={() => {
                    const rows = scene.curatedAssets.map((a) => {
                      const item = byId.get(a.componentId);
                      return { name: item?.name ?? a.sku, manufacturer: item?.manufacturer ?? null, dimensions: item?.dimensions ?? null, priceEur: item?.price != null ? a.priceAtCuration : null, productUrl: item?.productUrl ? `https://www.maisonaffluency.com${item.productUrl}` : null };
                    });
                    downloadBlob(buildFurnishingSchedulePdf(rows, "Curated Room Layout"), "furnishing-schedule.pdf");
                  }}><FrenchText text={"Export schedule PDF"} /></button>
                <button type="button" disabled={detailsPending || !scene.curatedAssets.length} className="text-xs underline underline-offset-2 text-muted-foreground hover:text-foreground disabled:opacity-50"
                  onClick={() => {
                    const rows = scene.curatedAssets.map((a) => {
                      const item = byId.get(a.componentId);
                      return { name: item?.name ?? a.sku, manufacturer: item?.manufacturer ?? null, dimensions: item?.dimensions ?? null, priceEur: item?.price != null ? a.priceAtCuration : null, productUrl: item?.publicProductUrl ? `https://www.maisonaffluency.com${item.publicProductUrl}` : null };
                    });
                    setClientPreviewRows(rows);
                  }}><FrenchText text={"Preview client PDF"} /></button>
                <ClientSchedulePreview rows={clientPreviewRows} title={frenchCopy("Curated Room Layout")} open={!!clientPreviewRows} onOpenChange={(v) => { if (!v) setClientPreviewRows(null); }} />
              </div>
            </div>
            {detailsPending ? <FurniturePlaceholders count={scene.curatedAssets.length} /> : <ul className="divide-y divide-border text-xs">
              {scene.curatedAssets.map((a, i) => {
                const item = byId.get(a.componentId);
                const options = catalogue.filter((c) => c.role === item?.role && c.available && c.price != null);
                if (!item?.name) return <li key={`${a.componentId}-${i}`} className="py-2 text-muted-foreground"><FrenchText text={"Furniture details unavailable"} /></li>;
                return (
                  <li key={`${a.componentId}-${i}`} className="py-2">
                    <div className="flex items-center gap-2">
                      <input type="checkbox" aria-label={frenchTemplate("Compare __MA_VALUE_0__", [item?.name ?? a.sku])} className="h-3.5 w-3.5 shrink-0 accent-primary"
                        checked={compareIds.includes(`ai-${i}-${a.sku}`)}
                        onChange={(e) => setCompareIds((ids) => e.target.checked ? [...ids, `ai-${i}-${a.sku}`] : ids.filter((id) => id !== `ai-${i}-${a.sku}`))} />
                      <Select value={a.componentId} onValueChange={(v) => swapAsset(i, v)}>
                        <SelectTrigger className="h-8 flex-1 text-xs"><SelectValue placeholder={a.sku} /></SelectTrigger>
                        <SelectContent>
                          {options.map((c) => (
                            <SelectItem key={c.componentId} value={c.componentId} className="text-xs">{c.name} · {eur(c.price ?? 0)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <span className="w-20 text-right">{item?.price != null ? eur(a.priceAtCuration) : frenchCopy("Price upon Request")}</span>
                      <button aria-label={frenchCopy("Remove piece")} onClick={() => removeAsset(i)} className="text-muted-foreground hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
                    </div>
                    <p className={`mt-0.5 ${item && !item.available ? "text-destructive" : "text-muted-foreground"}`}>
                      {!item ? frenchCopy("Not in live catalogue") : !item.available ? frenchCopy("No longer available") : item.leadWeeks ? frenchTemplate("__MA_VALUE_0__ · __MA_VALUE_1__–__MA_VALUE_2__ weeks", [stockLabel(item.stockStatus), item.leadWeeks[0], item.leadWeeks[1]]) : stockLabel(item.stockStatus)}
                    </p>
                  </li>
                );
              })}
            </ul>}
            {skipped.length > 0 && <p className="pt-1 text-xs text-muted-foreground"><FrenchText text={"Skipped: "} />{skipped.join(", ")}</p>}
          </section>
        )}
      </aside>

      <div className={cn("relative min-w-0 border border-border bg-muted/30", exploring ? "h-[60vh] min-h-[440px] sm:h-[70vh] sm:min-h-[520px] lg:col-span-2 xl:col-span-3" : "h-[70vh] min-h-[520px]")}>
        {roomPending && (
          <div role="status" aria-live="polite" className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-background text-foreground">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden="true" />
            <p className="font-display text-lg">{aiLoading ? frenchCopy("Arranging your room…") : curating ? frenchCopy("Curating your selection…") : loading ? frenchCopy("Preparing your room…") : frenchCopy("Loading your catalogue…")}</p>
          </div>
        )}
        {layoutError && <div role="alert" className="absolute left-4 right-4 top-4 z-30 border border-destructive/40 bg-background p-4 text-sm text-destructive">{layoutError}</div>}
        {!detailsPending && selectedAsset && selectedPiece?.name && <SelectedPieceDetails name={selectedPiece?.name ?? selectedAsset.sku} price={selectedPiece?.price ?? null} dimensions={selectedPiece?.dimensions ?? null} manufacturer={selectedPiece?.manufacturer} productUrl={selectedPiece?.productUrl} onClose={() => setSelectedId(null)} />}
        {!detailsPending && compareOpen && scene && (
          <LayoutPieceCompare
            pieces={compareIds.flatMap((id) => {
              const idx = scene.curatedAssets.findIndex((a, i) => `ai-${i}-${a.sku}` === id);
              if (idx < 0) return [];
              const a = scene.curatedAssets[idx];
              const item = byId.get(a.componentId);
              return [{ id, name: item?.name ?? a.sku, manufacturer: item?.manufacturer ?? null, dimensions: item?.dimensions ?? null, priceEur: item?.price != null ? a.priceAtCuration : null }];
            })}
            onRemove={(id) => setCompareIds((ids) => ids.filter((x) => x !== id))}
            onClose={() => setCompareOpen(false)}
          />
        )}
        {scene && (
          <div className={cn("absolute inset-x-3 top-3 z-10 flex flex-wrap justify-end gap-2", (exploring || roomPending) && "hidden")}>
            <Button size="sm" variant="outline" disabled={!scene.curatedAssets.length || !!authorMode || dragging || loading || aiLoading || curating || catLoading}
              onClick={() => {
                if (!walkViewpoint(scene, "entrance")) { toast.message(frenchCopy("There is no clear standing space in this room.")); return; }
                stopWalk(); setSelectedId(null); setCompareOpen(false);
                setExploreView(v => ({ id: v.id + 1, view: "entrance" })); setExploring(true);
              }}><Footprints className="mr-1.5 h-3.5 w-3.5" /><FrenchText text={"Explore in 3D"} /></Button>
            <RoomCameraPresets value={cameraView} onChange={setCameraView} disabled={walkActive || !!authorMode || dragging}
              pieces={scene.curatedAssets.map((a, i) => ({ id: `ai-${i}-${a.sku}`, name: byId.get(a.componentId)?.name ?? "Furniture details unavailable" }))} />
            <Select value={activeCustomId ? `custom:${activeCustomId}` : walkPreset} onValueChange={(value) => {
              if (value.startsWith("custom:")) { setActiveCustomId(value.slice(7)); return; }
              const preset = CINEMATIC_PRESETS.find((p) => p.value === value);
              if (preset) { setActiveCustomId(null); setWalkPreset(preset.value); }
            }}>
              <SelectTrigger aria-label={frenchCopy("Camera path preset")} className="h-9 w-[200px] bg-background text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CINEMATIC_PRESETS.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
                {customPaths.map((p) => <SelectItem key={`${p.source}-${p.id}`} value={`custom:${p.id}`}>{p.name} · {p.source === "layout" ? frenchCopy("layout") : p.source === "account" ? frenchCopy("library") : frenchCopy("browser")}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button size="sm" variant="secondary" onClick={() => setBuilderOpen(true)} disabled={walkActive || !!authorMode}>
              <Plus className="mr-1.5 h-3.5 w-3.5" /><FrenchText text={"Custom path"} /></Button>
            <Button size="sm" variant="secondary" onClick={walkActive ? stopWalk : startWalk} disabled={!cinematic || !!authorMode}>
              <Film className="mr-1.5 h-3.5 w-3.5" />{walkActive ? frenchCopy("Stop walkthrough") : frenchCopy("Preview Walkthrough Animation")}
            </Button>
            <Select value={videoQuality} onValueChange={(v) => { const q = v === "540p" || v === "1080p" ? v : "720p"; setVideoQuality(q); localStorage.setItem("ma_video_quality", q); }}>
              <SelectTrigger aria-label={frenchCopy("Video quality")} className="h-9 w-[190px] bg-background text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {VIDEO_QUALITY_OPTIONS.map((q) => (
                  <SelectItem key={q.value} value={q.value}>
                    <span className="flex w-full items-center justify-between gap-3">
                      <span>{q.label}</span>
                      <span className="text-[10px] text-muted-foreground"><FrenchText text={"est. "} />{q.eta} · {q.cost}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" variant="secondary" onClick={exportVideo} disabled={!cinematic || exporting}>
              {exporting ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : videoLocked ? <Lock className="mr-1.5 h-3.5 w-3.5" /> : <Clapperboard className="mr-1.5 h-3.5 w-3.5" />}<FrenchText text={"Generate Walkthrough Video"} />{videoStatus?.unlimited && <span className="ml-2 border border-border px-1.5 py-0.5 text-[9px] uppercase tracking-[0.14em]"><FrenchText text={"Cinematic HD Render"} /></span>}
              {videoStatus && !videoStatus.unlimited && videoStatus.allowed && <span className="ml-2 text-[10px] text-muted-foreground">{videoStatus.goldIncludedLeft > 0 ? frenchCopy("1 included this month") : frenchTemplate("__MA_VALUE_0__ credit__MA_VALUE_1__", [videoStatus.balance, videoStatus.balance === 1 ? "" : "s"])}</span>}
            </Button>
            {looksChanged && <div role="status" className="flex w-full flex-wrap items-center justify-between gap-2 border border-border bg-muted/40 px-3 py-2 text-xs">
              <span className="text-muted-foreground"><FrenchText text={"Fabrics or finishes have changed since your last video."} /></span>
              <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={exportVideo} disabled={!cinematic || exporting}>
                <RefreshCw className="mr-1.5 h-3 w-3" /><FrenchText text={"Regenerate with latest finishes"} /></Button>
            </div>}
            <VideoUnlockModal open={unlockOpen} onOpenChange={setUnlockOpen} balance={videoStatus?.balance ?? 0} onUseCredit={() => void runVideo()} />
            {videoJob && (() => {
              const wide = videoWide && !!videoJob.url;
              const inner = (
                <>
                  {videoJob.url && (
                    <div className="flex w-full flex-wrap items-center justify-end gap-2">
                      {!videoFullscreen && <Button size="sm" variant="outline" aria-pressed={wide} onClick={swapVideoSize}>
                        {wide ? <Minimize2 className="mr-1.5 h-3.5 w-3.5" /> : <Maximize2 className="mr-1.5 h-3.5 w-3.5" />}
                        {wide ? frenchCopy("Return to panel size") : frenchCopy("Expand to full width")}
                      </Button>}
                      <Button size="sm" variant="outline" aria-pressed={videoFullscreen} onClick={() => void (videoFullscreen ? exitVideoFullscreen() : enterVideoFullscreen())}>
                        {videoFullscreen ? <X className="mr-1.5 h-3.5 w-3.5" /> : <Fullscreen className="mr-1.5 h-3.5 w-3.5" />}
                        {videoFullscreen ? frenchCopy("Return to page") : frenchCopy("Enter fullscreen")}
                      </Button>
                    </div>
                  )}
                  {videoJob.url ? (
                    <>
                      <video ref={videoRef} src={videoJob.url} controls playsInline
                        onLoadedMetadata={(e) => restoreVideoPosition(e.currentTarget)}
                        className={videoFullscreen ? "min-h-0 w-full flex-1 object-contain" : wide ? "h-auto max-h-[80vh] w-full bg-background" : "h-auto w-full"} />
                      <a href={videoJob.url} target="_blank" rel="noreferrer" className="mt-2 inline-block underline"><FrenchText text={"Download video"} /></a>
                    </>
                  ) : videoJob.failure ? (
                    <p className="text-destructive"><FrenchText text={"Render failed: "} />{videoJob.failure}</p>
                  ) : videoJob.state === "test" ? (
                    <p className="text-muted-foreground"><FrenchText text={"Test render queued — no real video is produced by the test service."} /></p>
                  ) : (
                    <p className="flex items-center text-muted-foreground"><Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /><FrenchText text={"Rendering walkthrough ("} />{videoJob.state}<FrenchText text={")… usually under a minute."} /></p>
                  )}
                </>
              );
              return wide
                ? createPortal(
                  <div ref={videoContainerRef} className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-background/95 p-4 [&:fullscreen]:h-screen [&:fullscreen]:w-screen [&:fullscreen]:bg-background" aria-label={frenchCopy("Walkthrough video")}>
                    {inner}
                  </div>, document.body)
                : <div ref={videoContainerRef} className="w-full basis-full border border-border p-3 text-xs [&:fullscreen]:flex [&:fullscreen]:h-screen [&:fullscreen]:w-screen [&:fullscreen]:flex-col [&:fullscreen]:gap-3 [&:fullscreen]:border-0 [&:fullscreen]:bg-background" aria-label={frenchCopy("Walkthrough video")}>{inner}</div>;
            })()}
            {videoHistory.length > 0 && (
              <div className="w-full basis-full border border-border p-3 text-xs" aria-label={frenchCopy("Walkthrough video history")}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium"><FrenchText text={"Previous walkthrough videos"} /></p>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-muted-foreground" aria-label={frenchCopy("Filter renders by month")}>
                      <FrenchText text={"Month"} /><select
                        className="border border-border bg-background px-1 py-0.5 text-foreground"
                        value={activeVideoHistoryMonth}
                        onChange={(e) => updateVideoHistoryMonth(e.target.value)}
                      >
                        <option value={VIDEO_RENDER_MONTH_ALL}><FrenchText text={"All months"} /></option>
                        {videoHistoryMonthOptions.map((m) => (
                          <option key={m.monthKey} value={m.monthKey}>{m.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="flex items-center gap-1.5 text-muted-foreground" aria-label={frenchCopy("Overrun warning threshold")}>
                      <FrenchText text={"Warn when over estimate by"} /><input
                        type="number"
                        min={0}
                        step={5}
                        className="w-14 border border-border bg-background px-1 py-0.5 text-foreground"
                        value={overrunThresholdPct}
                        onChange={(e) => updateOverrunThreshold(Number(e.target.value))}
                      />
                      %
                    </label>
                  </div>
                </div>
                {videoRenderSummary.billedCount > 0 && (
                  <p className="mb-2 text-muted-foreground" aria-label={frenchCopy("Walkthrough render cost summary")}>
                    {activeVideoHistoryLabel && (
                      <>
                        <span className="text-foreground">{activeVideoHistoryLabel}</span>
                        {" · "}
                      </>
                    )}
                    {videoRenderSummary.billedCount} <FrenchText text={" billed render"} />{videoRenderSummary.billedCount === 1 ? "" : "s"}
                    {frenchCopy(" · total ")}
                    <span className="text-foreground">{formatUsdCents(videoRenderSummary.totalCostCents)}</span>
                    {frenchCopy(" · average ")}
                    <span className="text-foreground">{formatUsdCents(videoRenderSummary.averageCostCents ?? 0)}</span>
                    {frenchCopy(" per render")}
                    {videoRenderSummary.unbilledCount > 0
                      ? frenchTemplate(" · __MA_VALUE_0__ render__MA_VALUE_1__ with no recorded cost", [videoRenderSummary.unbilledCount, videoRenderSummary.unbilledCount === 1 ? "" : "s"])
                      : ""}
                  </p>
                )}
                {activeVideoHistoryMonth === VIDEO_RENDER_MONTH_ALL && videoChartSeries.length > 0 && (
                  <div className="mb-2 h-44 w-full" aria-label={frenchCopy("Monthly render counts and billed costs chart")}>
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={videoChartSeries} margin={{ top: 4, right: 4, bottom: 0, left: -18 }}>
                        <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} />
                        <YAxis yAxisId="renders" allowDecimals={false} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} width={34} />
                        <YAxis yAxisId="cost" orientation="right" tickFormatter={(v: number) => `$${v}`} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} width={44} />
                        <Tooltip
                          cursor={{ fill: "hsl(var(--muted))" }}
                          contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", fontSize: 11, color: "hsl(var(--popover-foreground))" }}
                          formatter={(value: number, name: string) => (name === "costUsd" ? [`$${value.toFixed(2)}`, "Billed"] : [value, "Renders"])}
                        />
                        <Bar yAxisId="renders" dataKey="renderCount" fill="hsl(var(--primary))" radius={[2, 2, 0, 0]} maxBarSize={36} />
                        <Line yAxisId="cost" type="monotone" dataKey="costUsd" stroke="hsl(var(--muted-foreground))" strokeWidth={1.5} dot={{ r: 2.5, fill: "hsl(var(--muted-foreground))" }} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                )}
                {activeVideoHistoryMonth === VIDEO_RENDER_MONTH_ALL && videoMonthlyBreakdown.length > 0 && (
                  <ul className="mb-2 space-y-0.5 text-muted-foreground" aria-label={frenchCopy("Monthly billed render costs")}>
                    {videoMonthlyBreakdown.map((m) => (
                      <li key={m.monthKey}>
                        {m.label}
                        {" — "}
                        <span className="text-foreground">{formatUsdCents(m.totalCostCents)}</span>
                        {frenchTemplate(" across __MA_VALUE_0__ render__MA_VALUE_1__", [m.billedCount, m.billedCount === 1 ? "" : "s"])}
                      </li>
                    ))}
                  </ul>
                )}
                {videoMonthComparison && (
                  <p className="mb-2 text-muted-foreground" aria-label={frenchCopy("Month-over-month render comparison")}>
                    <FrenchText text={"vs "} />{videoMonthComparison.previousLabel}
                    {": "}
                    {videoMonthComparison.renderCount} <FrenchText text={" render"} />{videoMonthComparison.renderCount === 1 ? "" : "s"}
                    {" ("}
                    <span className={videoMonthComparison.renderCountDelta > 0 ? "text-emerald-400" : videoMonthComparison.renderCountDelta < 0 ? "text-amber-400" : "text-foreground"}>
                      {videoMonthComparison.renderCountDelta > 0 ? "+" : videoMonthComparison.renderCountDelta < 0 ? "−" : "±"}
                      {Math.abs(videoMonthComparison.renderCountDelta)}
                    </span>
                    {frenchCopy(") · billed ")}
                    <span className="text-foreground">{formatUsdCents(videoMonthComparison.totalCostCents)}</span>
                    {videoMonthComparison.costCentsDelta !== null ? (
                      <>
                        {" ("}
                        <span className={videoMonthComparison.costCentsDelta > 0 ? "text-amber-400" : videoMonthComparison.costCentsDelta < 0 ? "text-emerald-400" : "text-foreground"}>
                          {formatUsdCentsDelta(videoMonthComparison.costCentsDelta)}
                        </span>
                        {frenchCopy(" vs ")}
                        {formatUsdCents(videoMonthComparison.previousTotalCostCents)}
                        {")"}
                      </>
                    ) : (
                      frenchCopy(" · no renders in the previous month")
                    )}
                  </p>
                )}
                {videoHistoryFiltered.length === 0 ? (
                  <p className="text-muted-foreground"><FrenchText text={"No renders in "} />{activeVideoHistoryLabel}.</p>
                ) : (
                <ul className="space-y-1.5">
                  {videoHistoryFiltered.map((h) => (
                    <li key={h.job_id} className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">
                        {new Date(h.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                        {h.quality ? ` · ${h.quality}` : ""}
                        {h.render_seconds != null ? ` · ${h.render_seconds}s` : ""}
                        {videoRenderDelta(h).secondsDelta != null ? frenchTemplate(" (__MA_VALUE_0__ vs est.)", [formatSecondsDelta(videoRenderDelta(h).secondsDelta!)]) : ""}
                        {h.cost_usd != null ? ` · $${Number(h.cost_usd).toFixed(2)}` : ""}
                        {videoRenderDelta(h).costCentsDelta != null ? frenchTemplate(" (__MA_VALUE_0__ vs est.)", [formatUsdCentsDelta(videoRenderDelta(h).costCentsDelta!)]) : ""}
                        {" — "}
                        {h.video_url ? frenchCopy("Ready") : h.failure ? frenchTemplate("Failed: __MA_VALUE_0__", [h.failure]) : h.state}
                        {renderExceedsEstimate(h, overrunThresholdPct) && (
                          <span className="ml-1.5 border border-amber-500/40 bg-amber-500/10 px-1 py-0.5 text-amber-600 dark:text-amber-400" aria-label={frenchCopy("Overrun warning")}>
                            <FrenchText text={"⚠ over estimate"} /></span>
                        )}
                      </span>
                      {h.video_url && (
                        <span className="flex shrink-0 items-center gap-3">
                          <button
                            type="button"
                            className="underline underline-offset-2 hover:text-foreground"
                            onClick={() => setVideoJob({ id: h.job_id, state: "completed", url: h.video_url ?? undefined })}
                          >
                            <FrenchText text={"Replay"} /></button>
                          <button
                            type="button"
                            aria-pressed={videoCompareIds.includes(h.job_id)}
                            aria-label={frenchTemplate("Compare render from __MA_VALUE_0__", [new Date(h.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })])}
                            className={`underline underline-offset-2 hover:text-foreground ${videoCompareIds.includes(h.job_id) ? "font-medium text-foreground" : ""}`}
                            onClick={() => toggleVideoCompare(h.job_id)}
                          >
                            {videoCompareIds.includes(h.job_id) ? frenchCopy("Selected") : frenchCopy("Compare")}
                          </button>
                          {dashboardPreviewId === h.job_id ? (
                            <span className="text-muted-foreground" aria-label={frenchCopy("This render is shown in your dashboard card preview")}><FrenchText text={"Card preview"} /></span>
                          ) : (
                            <button
                              type="button"
                              aria-label={frenchTemplate("Show render from __MA_VALUE_0__ in your dashboard card preview", [new Date(h.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })])}
                              className="underline underline-offset-2 hover:text-foreground"
                              onClick={() => chooseDashboardPreview(h.job_id)}
                            >
                              <FrenchText text={"Set as card preview"} /></button>
                          )}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                )}
                {compareItems.length === 2 && (
                  <div className="mt-3 border-t border-border pt-3" aria-label={frenchCopy("Walkthrough quality comparison")}>
                    <div className="mb-2 flex items-center justify-between">
                      <p className="font-medium"><FrenchText text={"Side-by-side comparison "} /><span className="font-normal text-muted-foreground"><FrenchText text={"— playback and seeking stay in sync"} /></span></p>
                      <span className="flex items-center gap-3">
                        <button
                          type="button"
                          className="underline underline-offset-2 hover:text-foreground"
                          onClick={() => compareVideoRefs.current.forEach((v) => { if (v) { v.currentTime = 0; void v.play().catch(() => {}); } })}
                        >
                          <FrenchText text={"Restart both"} /></button>
                        <button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={() => setVideoCompareIds([])}>
                          <FrenchText text={"Close comparison"} /></button>
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {compareItems.map((h, i) => {
                        const q = VIDEO_QUALITY_OPTIONS.find((o) => o.value === (h.quality ?? "720p")) ?? VIDEO_QUALITY_OPTIONS[1];
                        return (
                          <figure key={h.job_id} className="space-y-1">
                            <div ref={(el) => { compareWrapRefs.current[i] = el; }} className="relative bg-background [&:fullscreen]:flex [&:fullscreen]:items-center [&:fullscreen]:justify-center">
                              <video ref={(el) => { compareVideoRefs.current[i] = el; }} src={h.video_url ?? undefined} crossOrigin="anonymous" controls playsInline preload="metadata" muted={compareMuted[i]} className="h-auto w-full bg-background [&:fullscreen]:h-full [&:fullscreen]:object-contain" />
                              <span className="absolute right-1 top-1 flex gap-1">
                                <button
                                  type="button"
                                  aria-label={compareMuted[i] ? frenchTemplate("Unmute __MA_VALUE_0__ video", [q.label]) : frenchTemplate("Mute __MA_VALUE_0__ video", [q.label])}
                                  className="border border-border bg-background/90 p-1.5 hover:bg-accent"
                                  onClick={() => toggleCompareMute(i)}
                                >
                                  {compareMuted[i] ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                                </button>
                                <button
                                  type="button"
                                  aria-label={frenchTemplate("Fullscreen __MA_VALUE_0__ video", [q.label])}
                                  className="border border-border bg-background/90 p-1.5 hover:bg-accent"
                                  onClick={() => toggleCompareFullscreen(i)}
                                >
                                  <Fullscreen className="h-3.5 w-3.5" />
                                </button>
                              </span>
                            </div>
                            <figcaption className="text-muted-foreground">
                              {q.label} <FrenchText text={" · est. "} />{q.eta} · {q.cost}
                              {h.render_seconds != null ? frenchTemplate(" · actual __MA_VALUE_0__s", [h.render_seconds]) : ""}
                              {videoRenderDelta(h).secondsDelta != null ? frenchTemplate(" (__MA_VALUE_0__ vs est.)", [formatSecondsDelta(videoRenderDelta(h).secondsDelta!)]) : ""}
                              {h.cost_usd != null ? frenchTemplate(" · billed $__MA_VALUE_0__", [Number(h.cost_usd).toFixed(2)]) : ""}
                              {videoRenderDelta(h).costCentsDelta != null ? frenchTemplate(" (__MA_VALUE_0__ vs est.)", [formatUsdCentsDelta(videoRenderDelta(h).costCentsDelta!)]) : ""}
                              {" · "}{new Date(h.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                              {renderExceedsEstimate(h, overrunThresholdPct) && (
                                <span className="ml-1.5 border border-amber-500/40 bg-amber-500/10 px-1 py-0.5 text-amber-600 dark:text-amber-400" aria-label={frenchCopy("Overrun warning")}>
                                  <FrenchText text={"⚠ over estimate"} /></span>
                              )}
                            </figcaption>
                          </figure>
                        );
                      })}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-1.5">
                        <input type="checkbox" className="h-3.5 w-3.5 accent-primary" checked={diffOn} onChange={(e) => setDiffOn(e.target.checked)} />
                        <FrenchText text={"Show difference overlay"} /></label>
                      {diffOn && (
                        <label className="flex items-center gap-1.5 text-muted-foreground">
                          <FrenchText text={"Sensitivity"} /><input type="range" min={5} max={80} value={85 - diffThreshold} onChange={(e) => setDiffThreshold(85 - Number(e.target.value))} aria-label={frenchCopy("Difference sensitivity")} />
                        </label>
                      )}
                    </div>
                    {diffOn && <div className="mt-2"><VideoDiffOverlay getVideos={getCompareVideos} threshold={diffThreshold} /></div>}
                  </div>
                )}
                {compareItems.length === 1 && (
                  <p className="mt-2 text-muted-foreground"><FrenchText text={"Select one more ready render to compare side by side."} /></p>
                )}
              </div>
            )}
            {(pathSyncStatus.lastSyncAt || pathSyncStatus.pendingRetry.length > 0) && (
              <div className="w-full space-y-1">
                <p role="status" aria-label={frenchCopy("Camera path sync status")} className="flex w-full items-center justify-end gap-2 text-[11px] text-muted-foreground">
                  {pathSyncStatus.pendingRetry.length > 0 ? (
                    <>
                      <span className="text-amber-600">{pathSyncStatus.pendingRetry.length} <FrenchText text={" path"} />{pathSyncStatus.pendingRetry.length > 1 ? "s" : ""} <FrenchText text={" still need"} />{pathSyncStatus.pendingRetry.length > 1 ? "" : "s"} <FrenchText text={" syncing ("} />{pathSyncStatus.pendingRetry.join(", ")})</span>
                      <button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={() => void loadCustomPaths()}><FrenchText text={"Retry now"} /></button>
                    </>
                  ) : (
                    <span><FrenchText text={"Camera paths synced "} />{pathSyncStatus.lastSyncAt ? syncTimeAgo(pathSyncStatus.lastSyncAt) : ""}{pathSyncStatus.lastMoved > 0 ? frenchTemplate(" · __MA_VALUE_0__ uploaded", [pathSyncStatus.lastMoved]) : ""}</span>
                  )}
                  {pathSyncHistory.length > 0 && (
                    <button type="button" aria-expanded={syncHistoryOpen} aria-label={frenchCopy("Camera path sync history")}
                      className="underline underline-offset-2 hover:text-foreground"
                      onClick={() => setSyncHistoryOpen((v) => !v)}>
                      {syncHistoryOpen ? frenchCopy("Hide history") : frenchCopy("History")}
                    </button>
                  )}
                </p>
                {syncHistoryOpen && pathSyncHistory.length > 0 && (() => {
                  const failed = pathSyncHistory.filter((e) => e.failed.length > 0);
                  const ok = pathSyncHistory.filter((e) => e.failed.length === 0);
                  const shown = syncHistoryFilter === "failed" ? failed : syncHistoryFilter === "ok" ? ok : pathSyncHistory;
                  const opt = (v: "all" | "failed" | "ok", label: string, count: number) => (
                    <button type="button" aria-pressed={syncHistoryFilter === v}
                      className={cn("underline underline-offset-2", syncHistoryFilter === v ? "text-foreground" : "hover:text-foreground")}
                      onClick={() => setSyncHistoryFilter(v)}>{label} ({count})</button>
                  );
                  return (
                    <div className="ml-auto w-fit space-y-1 text-right">
                      <div role="group" aria-label={frenchCopy("Filter sync history")} className="flex items-center justify-end gap-2 text-[11px] text-muted-foreground">
                        {opt("all", "All", pathSyncHistory.length)}
                        {opt("failed", "Failed", failed.length)}
                        {opt("ok", "Successful", ok.length)}
                      </div>
                      {shown.length > 0 ? (
                        <ul aria-label={frenchCopy("Recent camera path syncs")} className="space-y-0.5 text-[11px] text-muted-foreground">
                          {shown.map((e) => (
                            <li key={e.at}>
                              {syncTimeAgo(e.at)} — {e.failed.length > 0
                                ? <span className="text-amber-600">{e.moved} <FrenchText text={" synced, "} />{e.failed.length} <FrenchText text={" failed ("} />{e.failed.join(", ")})</span>
                                : <span>{e.moved > 0 ? frenchTemplate("__MA_VALUE_0__ path__MA_VALUE_1__ synced", [e.moved, e.moved > 1 ? "s" : ""]) : frenchCopy("Up to date")}</span>}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-[11px] text-muted-foreground"><FrenchText text={"No "} />{syncHistoryFilter === "failed" ? frenchCopy("failed") : frenchCopy("successful")} <FrenchText text={" syncs yet."} /></p>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}
        {!scene && !loading && (
          <Canvas frameloop="demand" dpr={[1, 1.5]} aria-label={frenchCopy("Empty room grid")}>
            <PerspectiveCamera makeDefault fov={45} position={[brief.roomDimensions.width * 1.1, Math.max(brief.roomDimensions.width, brief.roomDimensions.length) * 1.1, brief.roomDimensions.length * 1.3]} />
            <OrbitControls makeDefault maxPolarAngle={Math.PI / 2.05} />
            <ambientLight intensity={0.8} />
            <gridHelper args={[10, 10]} scale={[brief.roomDimensions.width / 10, 1, brief.roomDimensions.length / 10]} />
          </Canvas>
        )}
        {scene && !exploring && !roomPending && (
          <div className="absolute bottom-3 left-3 z-10 flex items-center gap-2 border border-border bg-background/95 px-3 py-2">
            <Switch id="curated-show-labels" checked={showLabels} onCheckedChange={setShowLabels} />
            <Label htmlFor="curated-show-labels" className="text-xs"><FrenchText text={"Show Labels"} /></Label>
          </div>
        )}
        {scene && (
          <Canvas frameloop={walking || dragging || exploring ? "always" : "demand"} shadows dpr={[1, 1.5]} gl={{ preserveDrawingBuffer: true }} onPointerMissed={() => setSelectedId(null)}>
            {authorMode === "draw"
              ? <FloorPlanDrawLayer width={scene.roomDimensions.width} length={scene.roomDimensions.length}
                  onPick={(x, z) => setAuthorNodes((n) => [...n, { position: [x, drawHeight, z], target: clusterCentre(scene) }])} />
              : <PerspectiveCamera makeDefault fov={45} near={0.05} position={[scene.roomDimensions.width * 1.3, scene.roomDimensions.height * 2.2, scene.roomDimensions.length * 1.6]} />}
            <OrbitControls makeDefault enabled={!dragging && !walkActive && !exploring} enableRotate={authorMode !== "draw"} maxPolarAngle={Math.PI / 2.05} target={[0, 0.5, 0]} />
            <ambientLight intensity={0.5} />
            <directionalLight position={[5, 10, 5]} intensity={1.1} castShadow />
            <Suspense fallback={null}><Environment preset="apartment" /></Suspense>
            <ContactShadows position={[0, 0.002, 0]} scale={20} opacity={0.3} blur={1.2} far={8} />
            <AICuratedEnvironment schema={scene} selectedId={selectedId} onSelect={exploring || detailsPending ? () => {} : setSelectedId}
              showLabels={showLabels && !walkActive && !exploring && !detailsPending}
              pieceNames={new Map(scene.curatedAssets.map(a => [a.componentId, detailsPending ? "Loading furniture details…" : byId.get(a.componentId)?.name ?? "Furniture details unavailable"]))}
              onAssetTransform={onAssetTransform} onDragStateChange={setDragging} isEditable={!walkActive && !authorMode && !exploring && !detailsPending}>
              <RoomOverviewCamera revision={overviewRevision} view={cameraView} enabled={!walkActive && !authorMode && !dragging && !exploring} />
            </AICuratedEnvironment>
            {exploring && <InteractiveRoomWalkthrough scene={scene} input={exploreInput} viewpoint={exploreView} onExit={exitExplore} />}
            <CinematicCameraRig path={cinematic} enabled={walkActive} playing={walking} speed={walkSpeed}
              seek={walkSeek} onTimeChange={setWalkTime} onDone={finishWalk} />
            <CameraSamplerBridge samplerRef={samplerRef} />
            {authorMode && <PathNodesGuide nodes={authorNodes} />}
          </Canvas>
        )}
        {exploring && <RoomWalkthroughControls input={exploreInput} view={exploreView.view}
          onView={view => setExploreView(v => ({ id: v.id + 1, view }))} onExit={exitExplore} />}
        {authorMode && scene && (
          <div role="group" aria-label={frenchCopy("Custom path builder")} className="absolute bottom-3 left-3 z-10 w-[300px] space-y-3 border border-border bg-background/95 p-3 text-xs shadow-sm">
            <p className={micro}>{authorMode === "draw" ? frenchCopy("Draw on floor plan") : frenchCopy("Capture viewpoints")}</p>
            <p className="text-muted-foreground">{authorMode === "draw" ? frenchCopy("Click the floor to drop points. Each new point uses the height below.") : frenchCopy("Frame the view, then add it. The camera glides through points in order.")}</p>
            <Input aria-label={frenchCopy("Path name")} value={pathName} maxLength={120} onChange={(e) => setPathName(e.target.value)} className="h-8 text-xs" />
            {authorMode === "draw" && (
              <Label className="flex items-center gap-2"><FrenchText text={"Height (m)"} /><Input type="number" step={0.1} min={0.5} max={scene.roomDimensions.height - 0.2} value={drawHeight} className="h-8 w-20 text-xs"
                  onChange={(e) => setDrawHeight(Math.max(0.5, Math.min(scene.roomDimensions.height - 0.2, Number(e.target.value) || 1.8)))} />
              </Label>
            )}
            {authorMode === "capture" && <Button size="sm" className="w-full" onClick={addViewpoint}><Camera className="mr-1.5 h-3.5 w-3.5" /><FrenchText text={"Add Viewpoint"} /></Button>}
            <ol className="max-h-40 space-y-1 overflow-auto">
              {authorNodes.map((n, i) => (
                <li key={i} className="flex items-center gap-1">
                  <span className="w-5 tabular-nums text-muted-foreground">{i + 1}</span>
                  <span className="flex-1 tabular-nums">{n.position.map((v) => v.toFixed(1)).join(", ")}</span>
                  {authorMode === "draw" && <Input aria-label={frenchTemplate("Point __MA_VALUE_0__ height", [i + 1])} type="number" step={0.1} value={n.position[1]} className="h-6 w-14 px-1 text-xs"
                    onChange={(e) => { const y = Math.max(0.5, Math.min(scene.roomDimensions.height - 0.2, Number(e.target.value) || 1.8)); setAuthorNodes((all) => all.map((m, j) => j === i ? { ...m, position: [m.position[0], y, m.position[2]] } : m)); }} />}
                  <Button size="icon" variant="ghost" className="h-6 w-6" aria-label={frenchTemplate("Move point __MA_VALUE_0__ up", [i + 1])} onClick={() => moveNode(i, -1)}><ArrowUp className="h-3 w-3" /></Button>
                  <Button size="icon" variant="ghost" className="h-6 w-6" aria-label={frenchTemplate("Move point __MA_VALUE_0__ down", [i + 1])} onClick={() => moveNode(i, 1)}><ArrowDown className="h-3 w-3" /></Button>
                  <Button size="icon" variant="ghost" className="h-6 w-6" aria-label={frenchTemplate("Delete point __MA_VALUE_0__", [i + 1])} onClick={() => setAuthorNodes((all) => all.filter((_, j) => j !== i))}><Trash2 className="h-3 w-3" /></Button>
                </li>
              ))}
            </ol>
            <p className="text-muted-foreground">{authorNodes.length < 2 ? frenchCopy("Add at least 2 points.") : authorPreview ? frenchTemplate("__MA_VALUE_0__ points · __MA_VALUE_1__s", [authorNodes.length, Math.round(authorPreview.durationSec)]) : frenchCopy("Points too close together.")}</p>
            {authorPreview && (authorConflicts.length ? <>
              <ClearanceWarning conflicts={authorConflicts} />
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="flex-1" onClick={() => {
                  const r = autoRaiseFlaggedNodes(scene, authorNodes);
                  setAuthorNodes(r.nodes);
                  if (r.conflicts.length) toast.warning(`Raised to the ceiling limit — ${r.conflicts.length} spot${r.conflicts.length > 1 ? "s" : ""} still flagged; try shifting them sideways`);
                  else toast.success(frenchCopy("Flagged viewpoints raised — path is now clear"));
                }}><FrenchText text={"Raise flagged viewpoints"} /></Button>
                <Button size="sm" variant="outline" className="flex-1" onClick={() => {
                  const r = autoShiftFlaggedNodes(scene, authorNodes, 0.15, 30, shiftDirection);
                  setAuthorNodes(r.nodes);
                  if (r.conflicts.length) toast.warning(`Shifted as far as the room allows — ${r.conflicts.length} spot${r.conflicts.length > 1 ? "s" : ""} still flagged; move those points by hand`);
                  else toast.success(frenchCopy("Flagged viewpoints shifted sideways — path is now clear"));
                }}><FrenchText text={"Shift sideways"} /></Button>
              </div>
              <Label className="flex items-center gap-2"><FrenchText text={"Shift direction"} /><Select value={shiftDirection} onValueChange={(v) => setShiftDirection(v as ShiftDirection)}>
                  <SelectTrigger aria-label={frenchCopy("Shift direction")} className="h-8 flex-1 bg-background text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto"><FrenchText text={"Auto (try both sides)"} /></SelectItem>
                    <SelectItem value="left"><FrenchText text={"Left of path"} /></SelectItem>
                    <SelectItem value="right"><FrenchText text={"Right of path"} /></SelectItem>
                  </SelectContent>
                </Select>
              </Label>
            </> : <p className="text-muted-foreground"><FrenchText text={"✓ Clear of furniture and room openings"} /></p>)}
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => { setAuthorMode(null); setAuthorNodes([]); }}><FrenchText text={"Cancel"} /></Button>
              <Button size="sm" className="ml-auto" disabled={!authorPreview} onClick={() => setStorageOpen(true)}><Save className="mr-1.5 h-3.5 w-3.5" /><FrenchText text={"Save path"} /></Button>
            </div>
          </div>
        )}
        <CustomPathBuilderModal open={builderOpen} onOpenChange={setBuilderOpen} onPathModeSelect={onPathModeSelect} />
        <PathStoragePreferencesModal open={storageOpen} onOpenChange={setStorageOpen} layoutSaved={!!current?.id}
          onBack={() => setStorageOpen(false)} onStoragePreferenceSubmit={(m, t) => void onStoragePreferenceSubmit(m, t)} />
        {walkActive && cinematic && (
          <div role="group" aria-label={frenchCopy("Walkthrough playback controls")} className="absolute inset-x-3 bottom-3 z-10 space-y-3 border border-border bg-background/95 p-3 shadow-sm">
            {activeCustom && activeConflicts.length > 0 && <ClearanceWarning conflicts={activeConflicts} />}
            <Slider thumbLabel="Walkthrough timeline" min={0} max={walkDuration} step={0.1} value={[walkTime]}
              onValueChange={([time]) => { if (time !== undefined) { setWalking(false); seekWalk(time); } }} />
            <div className="flex flex-wrap items-center gap-2">
              <Button size="icon" variant="ghost" aria-label={walking ? frenchCopy("Pause walkthrough") : frenchCopy("Resume walkthrough")}
                aria-keyshortcuts="Space" title={walking ? frenchCopy("Pause walkthrough (Space)") : frenchCopy("Resume walkthrough (Space)")}
                onClick={toggleWalk}>
                {walking ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </Button>
              <Button size="icon" variant="ghost" aria-label={frenchCopy("Restart walkthrough")} aria-keyshortcuts="R" title={frenchCopy("Restart walkthrough (R)")} onClick={restartWalk}><RotateCcw className="h-4 w-4" /></Button>
              <Button size="icon" variant={walkLoop ? "secondary" : "ghost"} aria-label={frenchCopy("Loop walkthrough")} aria-pressed={walkLoop} title={frenchCopy("Continuous replay")} onClick={() => setWalkLoop((loop) => !loop)}><Repeat className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" aria-label={frenchCopy("Stop walkthrough")} title={frenchCopy("Stop walkthrough")} onClick={stopWalk}><Square className="h-3.5 w-3.5" /></Button>
              <output aria-label={frenchCopy("Walkthrough time")} className="text-xs tabular-nums text-muted-foreground">{playbackTimeLabel(walkTime)} / {playbackTimeLabel(walkDuration)}</output>
              <Select value={String(walkSpeed)} onValueChange={(value) => setWalkSpeed(Number(value))}>
                <SelectTrigger aria-label={frenchCopy("Playback speed")} title={frenchCopy("Playback speed (− / + or [ / ])")} className="ml-auto h-8 w-[88px]"><SelectValue /></SelectTrigger>
                <SelectContent>{WALKTHROUGH_SPEEDS.map((speed) => <SelectItem key={speed} value={String(speed)}>{speed}×</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>

      <aside className={cn("space-y-5 border border-border bg-card p-6", exploring && "hidden")} aria-label={frenchCopy("Curation Breakdown")}>
        <div>
          <p className={micro}><FrenchText text={"Curation matrix"} /></p>
          <h2 className="mt-1 font-serif text-xl"><FrenchText text={"Curation Breakdown"} /></h2>
        </div>
        {scene && scene.curatedAssets.length > 0 && (
          <div className="space-y-1">
            <p className={micro}><FrenchText text={"Placed in room ("} />{scene.curatedAssets.length})</p>
            {detailsPending ? <FurniturePlaceholders count={scene.curatedAssets.length} /> : <ul className="divide-y divide-border text-xs">
              {scene.curatedAssets.map((a, i) => {
                const item = byId.get(a.componentId);
                return <li key={`${a.componentId}-${i}`} className="flex items-start justify-between gap-3 py-2">
                  <div className="min-w-0"><p className="truncate font-medium">{item?.name ?? frenchCopy("Furniture details unavailable")}</p><p className="mt-0.5 truncate text-muted-foreground">{item?.manufacturer}</p></div>
                  {item?.name && <span className="shrink-0 tabular-nums">{item.price == null ? frenchCopy("Price upon Request") : eur(a.priceAtCuration)}</span>}
                </li>;
              })}
            </ul>}
          </div>
        )}
        <div className="space-y-2">
          <Textarea aria-label={frenchCopy("Curate from brief")} value={briefText} onChange={(e) => setBriefText(e.target.value || generatedBrief)} rows={3} maxLength={2000}
            className="resize-none text-xs" placeholder={frenchCopy("e.g. Warm minimalism, neutral tones, budget €50,000")} />
          <Button className="w-full" variant="outline" onClick={runCuration} disabled={loading || aiLoading || curating || catLoading || !!catError || !briefText.trim()}>
            {curating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />} {curating ? frenchCopy("Curating…") : frenchCopy("Curate from brief")}
          </Button>
        </div>
        {curation && !detailsPending && (() => {
          const util = curation.utilisation * 100;
          return (
            <>
              <div className="flex flex-wrap gap-1">
                {(curation.parsed.styleTokens.length ? curation.parsed.styleTokens : ["No style detected"]).map((t) => (
                  <span key={t} className="border border-border px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{t}</span>
                ))}
              </div>
              <ul className="divide-y divide-border text-xs">
                {curation.selected.map((r, i) => (
                  <li key={`${r.item.componentId}-${i}`} className="flex items-start justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{r.item.name}</p>
                      <p className="mt-0.5 truncate text-muted-foreground">{r.item.manufacturer}</p>
                    </div>
                    <span className="shrink-0 tabular-nums">{eur(r.item.price ?? 0)}</span>
                  </li>
                ))}
              </ul>
              <div className="space-y-2 border-t border-border pt-3">
                <div className="flex items-baseline justify-between">
                  <span className={micro}><FrenchText text={"Allocation"} /></span>
                  <span className="font-serif text-lg tabular-nums">{eur(curation.total)}</span>
                </div>
                <Progress value={Math.min(100, util)} />
                <p className="text-xs text-muted-foreground">
                  {util.toFixed(1)}<FrenchText text={"% of the "} />{eur(curation.budget)} <FrenchText text={" threshold · "} />{eur(curation.budget - curation.total)} <FrenchText text={" remaining"} /></p>
                {curation.unmet.length > 0 && <p className="text-xs text-destructive"><FrenchText text={"No eligible piece for: "} />{curation.unmet.join(", ")}</p>}
                {curation.parsed.budget == null && <p className="text-xs text-muted-foreground"><FrenchText text={"No budget in brief — using the panel budget."} /></p>}
              </div>
            </>
          );
        })()}
      </aside>
    </div>
  );
};

export default TradeAILayoutStudio;
