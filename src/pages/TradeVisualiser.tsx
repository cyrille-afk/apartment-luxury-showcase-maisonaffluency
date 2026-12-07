import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { clampFloorExtension, clampFloorPatternScale, FLOOR_EXTENSION_MIN, FLOOR_EXTENSION_MAX } from "@/lib/visualiserFloorView";
import { clampPtQuality, loadPtQuality, PT_QUALITY_KEY, type PathTraceQuality, detectGpuTier, matchPhotorealPreset, photorealPreset, GPU_TIER_LABEL, PHOTOREAL_PRESET_LABEL, photorealPresetSettings, photorealQualitySummary, previewScaleLabel, renderScaleLabel, sampleCountLabel, type GpuTier, type PhotorealPresetName } from "@/lib/visualiserPathTracing";
import { adaptiveSummary, type AdaptiveSamplingState } from "@/lib/visualiserAdaptiveSampling";
import { loadPhotorealGhostPreference, PHOTOREAL_GHOST_KEY, type PhotorealFrameCaptureRef } from "@/lib/visualiserPhotorealGhost";
import { VISUALISER_ENVIRONMENTS, clampAdvancedRendering, environmentSourcePref, type AdvancedRenderingSettings, type EnvironmentSourcePref } from "@/lib/visualiserAdvancedRendering";
import RugLayoutControls from "@/components/trade/visualiser/RugLayoutControls";
import type { FurnitureLoadingProgress } from "@/components/trade/visualiser/SequentialFurniture";
import VisualiserClientShare from "@/components/trade/visualiser/VisualiserClientShare";
import { clampRugRotation } from "@/lib/visualiserRugRotation";
import FeatureWallControls from "@/components/trade/visualiser/FeatureWallControls";
import { featureWallFinish as toFeatureWallFinish, type FeatureWallFinish } from "@/lib/visualiserFeatureWall";
import MarbleSurfaceControls from "@/components/trade/visualiser/MarbleSurfaceControls";
import { isCoffeeTable } from "@/lib/visualiserMarbleSettings";
import { architecturalDofSettings } from "@/lib/visualiserDepthOfField";
import AdvancedRenderingOptions from "@/components/trade/visualiser/AdvancedRenderingOptions";
import { CEILING_CONTROLS, clampCeilingHeight, clampCeilingThickness, clampCeilingOpening, type CeilingSettings } from "@/lib/visualiserCeilingSettings";
import { parseDimensionString } from "@/lib/productDimensions";
import { layoutSpatialItems } from "@/lib/spatialLayoutEngine";
import CuratedAlternativesDrawer, { type PricedVisualiserAlternative } from "@/components/trade/visualiser/CuratedAlternativesDrawer";
import { curatedVisualiserAlternatives } from "@/lib/visualiserAlternatives";
import { buildVisualiserSwap, restoreVisualiserSwap, snapshotVisualiserPiece, SWAP_UNDO_DURATION_MS } from "@/lib/visualiserSwap";
import type { Json } from "@/integrations/supabase/types";
import { resolveVisualiserDefaultAppearance } from "@/lib/visualiserDefaultFinishes";
import { moodRetailEur } from "@/lib/moodBoardDetails";
import { resetModelOrientation } from "@/lib/resetModelOrientation";
import { SceneErrorBoundary } from "@/components/trade/visualiser/SceneErrorBoundary";
import { LAST_GOOD_KEY, STABLE_AFTER_MS, preserveSceneBackup, takeRecoveryNotice } from "@/lib/visualiserSceneRecovery";
import { LocalExrButton } from "@/components/trade/visualiser/LocalExrButton";
import { clearLocalExr } from "@/lib/localEnvironmentExr";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useActiveProject } from "@/contexts/ActiveProjectContext";
import { DEFAULT_LAYOUT_BOUNDS, layoutCamera, patchLayoutItem } from "@/lib/activeProjectLayout";
import { formatGap, nearestClearance } from "@/lib/layoutGuides";
import { createPlacedObject, inventoryItemToPlaceable, type PlaceableProduct } from "@/lib/placedObjectFactory";
import ProjectLayoutOverview from "@/components/trade/visualiser/ProjectLayoutOverview";
import { Helmet } from "react-helmet-async";
import { useNavigate, useSearchParams } from "@/lib/router-compat";
import { readSharedRoomLayout, writeSharedRoomLayout } from "@/lib/sharedRoomLayout";
import { withoutVisualiserHandoff } from "@/lib/visualiserHandoffScope";

import ToolsBreadcrumb from "@/components/trade/ToolsBreadcrumb";
import { finishTargetsFromParts, getPartMaterial, hasAnyFinish, isNamedFinishTarget, materialFitsTarget, targetLabel, withPartMaterial, type FinishPart, type FinishTarget } from "@/lib/visualiserFinishTargets";
import { findProductSchema, schemaFits, schemaLabels, schemaTargets } from "@/lib/visualiserProductSchema";
import PartMappingControl from "@/components/trade/visualiser/PartMappingControl";
import { usePartGroupLabels } from "@/lib/visualiserPartMapping";
import {
  pickFootprintSlot,
  SPAWN_STAGGER_X,
  footprintRadius,
  respaceObjects,
  DEFAULT_SLOT_SPACING,
  MIN_SLOT_SPACING,
  MAX_SLOT_SPACING,
  SLOT_SPACING_STEP,
} from "@/lib/visualiserPlacement";
import FinishPresets from "@/components/trade/visualiser/FinishPresets";
import { ChevronDown, LayoutGrid, Download, Grid2X2, Layers, MoveHorizontal, SlidersHorizontal, Tags, Box, Ghost, ImageUp, Loader2, Lock, Plus, RotateCcw, Search, Unlock, X } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { checkpointStatusText, type CheckpointEvent } from "@/lib/visualiserRenderCheckpoint";
import type { SceneCaptureHandle } from "@/components/trade/visualiser/InitialRoomReveal";
import { captureCanvasPng, MOCKUP_BACKGROUND, downloadDataUrl, mockupCapturePrep, mockupFilename, nextPaintedFrame } from "@/lib/visualiserExport";
import { uploadPrivateTradeAsset } from "@/lib/privateTradeUpload";
import { emptyShellObjects } from "@/lib/eyeLevelShellCapture";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuCheckboxItem } from "@/components/ui/dropdown-menu";

/** localStorage key for the adaptive Photoreal sampling preference (default on). */
const PT_ADAPTIVE_KEY = "trade-visualiser-pt-adaptive-v1";
import { BACKDROP_SWATCHES, WALL_COLORS, WALL_FINISHES, WALL_FULL_HEIGHT_M, clampBackdropBrightness, clampFloorGlare, clampWallFinishIntensity, clampWallHeight, RUG_COLORS, RUG_WEAVES, clampRugPile, clampRugSize, clampRugOffset, rugVisible, rugColor as toRugColor, rugBorderColor as toRugBorderColor, clampRugBorderThicknessMm, clampRugBorderTwistMm, clampRugBorderRoughness, rugWeave as toRugWeave, type RugColor, type RugBorderColor, type RugWeave, normalizeHexColor, roomFloorFinish, roomWallColor, roomWallFinish, wallColorHex, type RoomFloorFinish, type RoomWallColor, type RoomWallFinish } from "@/lib/visualiserRoomSurfaces";
import { visualiserDimensions } from "@/lib/visualiserProductMetadata";
import { optimizeImageUrl } from "@/lib/cloudinary-optimize";
import type { PlacedObject } from "@/components/trade/visualiser/SceneObject";
import { VisualiserSelectionProvider } from "@/components/trade/visualiser/VisualiserSelectionContext";
import VisualiserInspector from "@/components/trade/visualiser/VisualiserInspector";
import FinishComparison from "@/components/trade/visualiser/FinishComparison";
import { applyComparedFinish } from "@/lib/visualiserFinishComparison";
import ProjectSnapshots from "@/components/trade/visualiser/ProjectSnapshots";
import CatalogDrawer from "@/components/trade/visualiser/CatalogDrawer";
import ProjectAssetsDrawer, { PROJECT_ASSET_DRAG_TYPE } from "@/components/trade/visualiser/ProjectAssetsDrawer";
import { useProjectInventory, type ProjectInventoryItem } from "@/contexts/ProjectInventoryContext";
import "@/components/trade/visualiser/visualiserToolbar.css";
import { lazyImportWithRetry } from "@/lib/lazyWithRetry";
import PhotoPerspectiveOverlay from "@/components/trade/visualiser/PhotoPerspectiveOverlay";
import { defaultPhotoCalibration, photoFloorPoint, validPhotoCorners, type PhotoCalibration } from "@/lib/photoPerspective";

// three.js / @react-three/* live behind this boundary so they are never part
// of the main bundle — they download only when the Visualiser route mounts.
const VisualiserCanvas = lazy(
  lazyImportWithRetry(() => import("@/components/trade/visualiser/VisualiserCanvas")),
);
const ModelOrientationControls = lazy(
  lazyImportWithRetry(() => import("@/components/trade/visualiser/ModelOrientationControls")),
);
const PieceAngleControls = lazy(
  lazyImportWithRetry(() => import("@/components/trade/visualiser/PieceAngleControls")),
);
import { toast } from "sonner";
import { useConciergeSession } from "@/hooks/useConciergeSession";
import { useAuth } from "@/hooks/useAuth";
import { useVisualiserMaterial, type VisualiserMaterial } from "@/contexts/VisualiserMaterialContext";
import {
  BOND_STREET_BASE_FINISH,
  BOND_STREET_BASE_FINISHES,
  BOND_STREET_UPHOLSTERY_FINISHES,
  isBondStreetStool,
} from "@/lib/visualiserProductFinishes";

type CatalogueProduct = {
  id: string;
  product_name: string;
  brand_name: string;
  image_url: string | null;
  category: string;
  subcategory?: string | null;
  dimensions: string | null;
  width_mm?: number | null;
  depth_mm?: number | null;
  height_mm?: number | null;
  size_variants?: PlacedObject["size_variants"];
  glb_url: string | null;
  source_pick_id: string | null;
  materials?: string | null;
  base_axis_label?: string | null;
  top_axis_label?: string | null;
  default_variant_label?: string | null;
  trade_price_cents?: number | null;
  rrp_price_cents?: number | null;
  currency?: string | null;
  retailEurCents?: number | null;
};

type SwapSnapshot = {
  previous: PlacedObject;
  replacementId: string;
  replacementKey: number;
  projectId: string | null;
  specification: Json | null;
  toastId: string;
};

type PersistedSandbox = CeilingSettings & {
  photoCalibration?: PhotoCalibration | null;
  backdropDataUrl: string | null;
  backdrop: string | null;
  objects: PlacedObject[];
  projectId?: string | null;
  selectedId?: string | null;
  spacing?: number;
  snapToGrid?: boolean;
  showGrid?: boolean;
  showLabels?: boolean;
  showHotspots?: boolean;
  depthOfField?: boolean;
  dofRenderVersion?: number;
  dofStrength?: number;
  dofFocusSelected?: boolean;
  environmentSource?: EnvironmentSourcePref;
  advancedRendering?: AdvancedRenderingSettings;
  floorFinish?: RoomFloorFinish;
  showRearWall?: boolean;
  wallHeight?: number;
  floorGlare?: number;
  floorExtension?: number;
  floorPatternScale?: number;
  wallColor?: RoomWallColor;
  wallFinish?: RoomWallFinish;
  wallCustomHex?: string | null;
  wallFinishIntensity?: number;
  rugColor?: string;
  rugSurfaceVersion?: number;
  rugBorderColor?: string;
  rugBorderThicknessMm?: number;
  rugBorderTwistMm?: number;
  rugBorderRoughness?: number;
  rugWeave?: string;
  rugPile?: number;
  rugWidth?: number | null;
  rugDepth?: number | null;
  rugOffsetX?: number;
  rugOffsetZ?: number;
  rugRotation?: number;
  /** Hide the rug while arranging furniture (default shown). */
  showRug?: boolean;
  /** Surface of the three-slab feature wall behind the furniture. */
  featureWallFinish?: FeatureWallFinish;
  /** Seamless studio stage colour (hex) when no room photo is loaded. */
  backdropColor?: string | null;
  /** Stage brightness, 0–100 (50 = the colour as chosen). */
  backdropBrightness?: number;
};

const STORAGE_KEY = "trade-visualiser-sandbox-v3";
const MAX_OBJECTS = 15;
const MIN_SCALE = 0.3;
const MAX_SCALE = 3;
const CUTOUT_TRANSFORMS = "f_png,q_100,w_1200,dpr_auto,c_limit,e_make_transparent:10";

const microLabel = "text-[10px] uppercase tracking-[0.15em]";

const readSandbox = (storageKey = STORAGE_KEY, projectId?: string): PersistedSandbox => {
  try {
    let raw = sessionStorage.getItem(storageKey);
    if (!raw && storageKey !== STORAGE_KEY) {
      const legacy = sessionStorage.getItem(STORAGE_KEY);
      if (legacy && (JSON.parse(legacy).projectId || "sandbox") === projectId) raw = legacy;
    }
    if (!raw) return { backdrop: null, backdropDataUrl: null, objects: [] };
    const parsed = JSON.parse(raw) as PersistedSandbox;
    return {
      backdrop: parsed.backdrop ?? null,
      photoCalibration: parsed.photoCalibration && validPhotoCorners(parsed.photoCalibration.corners) && parsed.photoCalibration.aspect > 0 ? parsed.photoCalibration : null,
      backdropDataUrl: parsed.backdropDataUrl ?? null,
      objects: Array.isArray(parsed.objects) ? parsed.objects.map((object) => ({ ...object, positionLocked: object.positionLocked ?? object.finishesLocked ?? false, finishesLocked: false })) : [],
      projectId: parsed.projectId ?? null,
      selectedId: parsed.selectedId ?? null,
      spacing: typeof parsed.spacing === "number" && Number.isFinite(parsed.spacing) ? parsed.spacing : undefined,
      snapToGrid: parsed.snapToGrid === true,
      showGrid: parsed.showGrid !== false,
      showLabels: parsed.showLabels !== false,
      showHotspots: parsed.showHotspots !== false,
      ...architecturalDofSettings(parsed),
      dofFocusSelected: parsed.dofFocusSelected !== false,
      environmentSource: environmentSourcePref(parsed.environmentSource),
      advancedRendering: clampAdvancedRendering(parsed.advancedRendering),
      floorFinish: roomFloorFinish(parsed.floorFinish),
      showRearWall: parsed.showRearWall !== false,
      wallHeight: clampWallHeight(parsed.wallHeight),
      ceilingHeight: clampCeilingHeight(parsed.ceilingHeight),
      ceilingThickness: clampCeilingThickness(parsed.ceilingThickness),
      ceilingOpening: clampCeilingOpening(parsed.ceilingOpening),
      floorGlare: clampFloorGlare(parsed.floorGlare),
      floorExtension: clampFloorExtension(parsed.floorExtension),
      floorPatternScale: clampFloorPatternScale(parsed.floorPatternScale),
      wallColor: roomWallColor(parsed.wallColor),
      wallFinish: roomWallFinish(parsed.wallFinish),
      wallCustomHex: normalizeHexColor(parsed.wallCustomHex) ?? null,
      wallFinishIntensity: clampWallFinishIntensity(parsed.wallFinishIntensity),
      rugColor: parsed.rugSurfaceVersion === 2 ? toRugColor(parsed.rugColor) : "cream",
      rugBorderColor: toRugBorderColor(parsed.rugBorderColor),
      rugBorderThicknessMm: clampRugBorderThicknessMm(parsed.rugBorderThicknessMm),
      rugBorderTwistMm: clampRugBorderTwistMm(parsed.rugBorderTwistMm),
      rugBorderRoughness: clampRugBorderRoughness(parsed.rugBorderRoughness),
      rugWeave: toRugWeave(parsed.rugWeave),
      rugPile: clampRugPile(parsed.rugPile),
      rugWidth: clampRugSize(parsed.rugWidth),
      rugDepth: clampRugSize(parsed.rugDepth),
      rugOffsetX: clampRugOffset(parsed.rugOffsetX),
      rugOffsetZ: clampRugOffset(parsed.rugOffsetZ),
      rugRotation: clampRugRotation(parsed.rugRotation),
      showRug: rugVisible(parsed.showRug),
      featureWallFinish: toFeatureWallFinish(parsed.featureWallFinish),
      backdropColor: normalizeHexColor(parsed.backdropColor) ?? null,
      backdropBrightness: clampBackdropBrightness(parsed.backdropBrightness),
    };
  } catch {
    return { backdrop: null, backdropDataUrl: null, objects: [], projectId: null };
  }
};

async function hydrateCatalogueDimensions(catalogue: CatalogueProduct[]): Promise<CatalogueProduct[]> {
  const pickIds = [...new Set(catalogue.filter(product => !visualiserDimensions(product)).map(product => product.source_pick_id).filter((id): id is string => Boolean(id)))];
  const { data } = pickIds.length
    ? await supabase.from("designer_curator_picks").select("id, dimensions, width_mm, depth_mm, height_mm, size_variants").in("id", pickIds)
    : { data: [] };
  const picks = new Map((data ?? []).map(pick => [pick.id, { ...pick, size_variants: Array.isArray(pick.size_variants) ? pick.size_variants as PlacedObject["size_variants"] : null }]));
  return catalogue.map(product => ({ ...product, dimensions: visualiserDimensions(product, picks.get(product.source_pick_id ?? "")) ?? product.dimensions }));
}

const CanvasLoader = () => (
  <div className="absolute inset-0 flex items-center justify-center">
    <span className={cn(microLabel, "text-muted-foreground")}><FrenchText text={"Preparing 3D workspace…"} /></span>
  </div>
);

const TradeVisualiser = ({ captureOnly = false, onShellCapture }: { captureOnly?: boolean; onShellCapture?: (url: string) => void } = {}) => {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { user } = useAuth();
  const activeProject = useActiveProject();
  const workspaceCamera = useMemo(() => activeProject && activeProject.view !== "plan" ? layoutCamera(activeProject.state.bounds, activeProject.view, activeProject.objects.map(o => o.position)) : undefined, [activeProject?.view, activeProject?.state.bounds]);
  const sandboxStorageKey = activeProject?.sandboxStorageKey ?? STORAGE_KEY;
  const initial = useMemo(() => readSandbox(sandboxStorageKey, activeProject?.state.projectId), [sandboxStorageKey]);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [canvasEpoch, setCanvasEpoch] = useState(0);
  const [contextState, setContextState] = useState<"ready" | "restoring" | "failed">("ready");
  const roomLoadStarted = useRef<number | null>(null);
  const monitoringCounts = useRef({ piece_count: 0, hotspots_enabled: true });
  useEffect(() => { roomLoadStarted.current = performance.now(); }, []);
  const handleSceneCrash = useCallback((error: unknown) => {
    window.__lovableEvents?.track?.("project.studio_loading", { phase: "render_error", status: "error", duration_ms: roomLoadStarted.current === null ? 0 : performance.now() - roomLoadStarted.current, ...monitoringCounts.current });
    window.__lovableEvents?.captureException?.(error, { source: "visualiser_canvas", ...monitoringCounts.current }, { mechanism: "react_error_boundary", handled: true, severity: "error" });
    // A renderer failure is not permission to edit the designer's composition.
    // Stop automatic retries; an explicit retry remounts only the renderer.
    try { preserveSceneBackup(STORAGE_KEY); } catch { /* composition remains in memory */ }
    setSceneFailed(true);
    toast.error(frenchCopy("The 3D view stopped. Your furniture layout is unchanged."));
  }, []);
  useEffect(() => {
    const notice = takeRecoveryNotice();
    if (notice === "restored") toast.warning(frenchCopy("A display error occurred — your last working room scene was restored."));
    else if (notice === "reset") toast.warning(frenchCopy("A display error occurred again — your scene was kept as is and reloaded."));
  }, []);
  const [searchParams, setSearchParams] = useSearchParams();
  const shellCaptureMode = captureOnly;
  const [handoffStatus, setHandoffStatus] = useState<"idle" | "loading" | "ready" | "error" | "missing">("idle");
  const [handoffVersion, setHandoffVersion] = useState(0);
  // Let the successful composition reach the existing session writers before
  // consuming the transfer URL. The workspace key stays stable during cleanup.
  useEffect(() => {
    if (handoffStatus !== "ready" || searchParams.get("handoff") !== "curated") return;
    const timer = window.setTimeout(() => setSearchParams(withoutVisualiserHandoff, { replace: true }), 0);
    return () => window.clearTimeout(timer);
  }, [handoffStatus, searchParams, setSearchParams]);
  const fileRef = useRef<HTMLInputElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const captureHandle = useRef<SceneCaptureHandle | null>(null);

  const [products, setProducts] = useState<CatalogueProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [localObjects, setLocalObjects] = useState<PlacedObject[]>(initial.objects);
  const objects = activeProject?.objects ?? localObjects;
  const setObjects = activeProject?.setObjects ?? setLocalObjects;
  const [selectedId, setSelectedId] = useState<string | null>(initial.selectedId ?? null);
  useEffect(() => {
    setSelectedId(current => current && !objects.some(object => object.instanceId === current) ? null : current);
  }, [objects]);
  const [trayOpen, setTrayOpen] = useState(false);
  const [backdrop, setBackdrop] = useState<string | null>(initial.backdrop);
  const [backdropDataUrl, setBackdropDataUrl] = useState<string | null>(initial.backdropDataUrl);
  const [photoCalibration, setPhotoCalibration] = useState<PhotoCalibration | null>(initial.photoCalibration ?? null);
  const roomPhotoRef = useRef<HTMLInputElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const [mediaSize, setMediaSize] = useState({ width: 0, height: 0 });
  const photoMode = Boolean(photoCalibration) && (!activeProject || activeProject.view === "sandbox");
  useEffect(() => {
    const el = mediaRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setMediaSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const photoWidth = photoMode && photoCalibration ? Math.min(mediaSize.width, mediaSize.height * photoCalibration.aspect) : mediaSize.width;
  const photoHeight = photoMode && photoCalibration ? photoWidth / photoCalibration.aspect : mediaSize.height;
  const photoFit = photoMode ? { width: photoWidth, height: photoHeight, left: (mediaSize.width - photoWidth) / 2, top: (mediaSize.height - photoHeight) / 2 } : undefined;
  const [orbitEnabled, setOrbitEnabled] = useState(true);
  const [spacing, setSpacing] = useState<number>(initial.spacing ?? DEFAULT_SLOT_SPACING);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(initial.snapToGrid ?? false);
  const [showGrid, setShowGrid] = useState<boolean>(initial.showGrid ?? true);
  const [showLabels, setShowLabels] = useState<boolean>(initial.showLabels ?? true);
  const [showHotspots, setShowHotspots] = useState<boolean>(initial.showHotspots ?? true);
  const [hotspotStatus, setHotspotStatus] = useState<"loading" | "ready" | "error">("loading");
  const [hotspotEpoch, setHotspotEpoch] = useState(0);
  const handleHotspotStatus = useCallback((status: "ready" | "error") => setHotspotStatus(status), []);
  useEffect(() => { setHotspotStatus("loading"); }, [showHotspots, objects.length]);
  monitoringCounts.current = { piece_count: objects.length, hotspots_enabled: showHotspots };
  const [alternativesId, setAlternativesId] = useState<string | null>(null);
  const [swappingId, setSwappingId] = useState<string | null>(null);
  const [swapSnapshot, setSwapSnapshot] = useState<SwapSnapshot | null>(null);
  const swapSnapshotRef = useRef<SwapSnapshot | null>(null);
  const swapBusy = useRef(false);
  const objectsRef = useRef(objects);
  objectsRef.current = objects;
  useEffect(() => {
    if (!swapSnapshot) return;
    return () => { toast.dismiss(swapSnapshot.toastId); };
  }, [swapSnapshot]);
  const [pathTrace, setPathTrace] = useState(false);
  const [initialRoomReady, setInitialRoomReady] = useState(false);
  const [furnitureProgress, setFurnitureProgress] = useState<FurnitureLoadingProgress | null>(null);
  useEffect(() => {
    if (!showHotspots || !objects.length || !initialRoomReady || hotspotStatus !== "loading") return;
    const timeout = window.setTimeout(() => setHotspotStatus("error"), 30000);
    return () => window.clearTimeout(timeout);
  }, [showHotspots, objects.length, initialRoomReady, hotspotStatus, hotspotEpoch]);
  const revealInitialRoom = useCallback(() => {
    setInitialRoomReady(true);
    window.__lovableEvents?.track?.("project.studio_loading", { phase: "room_ready", status: "ok", duration_ms: roomLoadStarted.current === null ? 0 : performance.now() - roomLoadStarted.current, ...monitoringCounts.current });
  }, []);
  const [keepPhotorealGhost, setKeepPhotorealGhost] = useState(loadPhotorealGhostPreference);
  const [photorealGhost, setPhotorealGhost] = useState<string | null>(null);
  const frameCaptureRef = useRef<PhotorealFrameCaptureRef["current"]>(null);
  const showPhotorealGhost = keepPhotorealGhost && !pathTrace && Boolean(photorealGhost);
  const togglePhotoreal = () => {
    if (pathTrace && keepPhotorealGhost) {
      const frame = frameCaptureRef.current?.();
      if (frame) setPhotorealGhost(frame);
      else toast.info(frenchCopy("No settled photoreal frame yet — let the image refine before switching off."));
    }
    setPtSamples(0);
    setPathTrace((value) => !value);
  };
  const [ptSamples, setPtSamples] = useState(0);
  const [checkpointStatus, setCheckpointStatus] = useState<CheckpointEvent | null>(null);
  const [restoredInfo, setRestoredInfo] = useState<{ samples: number; savedAt: number } | null>(null);
  // A fresh accumulation (scene/camera change) makes the restored line stale.
  useEffect(() => { if (ptSamples === 0) setRestoredInfo(null); }, [ptSamples]);
  useEffect(() => { if (checkpointStatus?.kind === "restored") setRestoredInfo({ samples: checkpointStatus.samples, savedAt: checkpointStatus.savedAt }); }, [checkpointStatus]);
  const [ptQuality, setPtQualityState] = useState<PathTraceQuality>(() => loadPtQuality());
  const [gpuTier] = useState<GpuTier>(() => detectGpuTier());
  // Adaptive sampling (default on): measures real per-sample cost and steps
  // resolution/samples down on slow GPUs and back up on fast ones.
  const [ptAdaptive, setPtAdaptiveState] = useState<boolean>(() => {
    try { return localStorage.getItem(PT_ADAPTIVE_KEY) !== "off"; } catch { return true; }
  });
  const [ptAdaptiveInfo, setPtAdaptiveInfo] = useState<AdaptiveSamplingState | null>(null);
  const setPtAdaptive = (on: boolean) => {
    setPtAdaptiveState(on);
    if (!on) setPtAdaptiveInfo(null);
    try { localStorage.setItem(PT_ADAPTIVE_KEY, on ? "on" : "off"); } catch { /* storage unavailable */ }
  };
  const setPtQuality = (patch: Partial<PathTraceQuality>) => setPtQualityState((q) => {
    const next = clampPtQuality({ ...q, ...patch });
    try { localStorage.setItem(PT_QUALITY_KEY, JSON.stringify({ ...next, qualityVersion: 2 })); } catch { /* storage full */ }
    return next;
  });
  const [depthOfField, setDepthOfField] = useState<boolean>(initial.depthOfField ?? true);
  const [dofStrength, setDofStrength] = useState<number>(initial.dofStrength ?? 1);
  const [dofFocusSelected, setDofFocusSelected] = useState<boolean>(initial.dofFocusSelected ?? true);
  const [environmentSource, setEnvironmentSource] = useState<EnvironmentSourcePref>(initial.environmentSource ?? "apartment-hdr");
  const [advancedRendering, setAdvancedRendering] = useState(() => clampAdvancedRendering(initial.advancedRendering));
  const [floorFinish, setFloorFinish] = useState<RoomFloorFinish>(roomFloorFinish(initial.floorFinish));
  const [showRearWall, setShowRearWall] = useState(initial.showRearWall !== false);
  const [wallHeight, setWallHeight] = useState<number>(clampWallHeight(initial.wallHeight));
  const [ceilingHeight, setCeilingHeight] = useState(clampCeilingHeight(initial.ceilingHeight));
  const [ceilingThickness, setCeilingThickness] = useState(clampCeilingThickness(initial.ceilingThickness));
  const [ceilingOpening, setCeilingOpening] = useState(clampCeilingOpening(initial.ceilingOpening));
  const [floorGlare, setFloorGlare] = useState<number>(clampFloorGlare(initial.floorGlare));
  const [floorExtension, setFloorExtension] = useState<number>(clampFloorExtension(initial.floorExtension));
  const [floorPatternScale, setFloorPatternScale] = useState<number>(clampFloorPatternScale(initial.floorPatternScale));
  const [wallColor, setWallColor] = useState<RoomWallColor>(roomWallColor(initial.wallColor));
  const [wallFinish, setWallFinish] = useState<RoomWallFinish>(roomWallFinish(initial.wallFinish));
  const [wallCustomHex, setWallCustomHex] = useState<string | null>(normalizeHexColor(initial.wallCustomHex) ?? null);
  const [wallFinishIntensity, setWallFinishIntensity] = useState<number>(clampWallFinishIntensity(initial.wallFinishIntensity));
  const [rugColorKey, setRugColorKey] = useState<RugColor>(toRugColor(initial.rugColor));
  const [rugBorderColorKey, setRugBorderColorKey] = useState<RugBorderColor>(toRugBorderColor(initial.rugBorderColor));
  const [rugBorderThicknessMm, setRugBorderThicknessMm] = useState<number>(clampRugBorderThicknessMm(initial.rugBorderThicknessMm));
  const [rugBorderTwistMm, setRugBorderTwistMm] = useState<number>(clampRugBorderTwistMm(initial.rugBorderTwistMm));
  const [rugBorderRoughness, setRugBorderRoughness] = useState<number>(clampRugBorderRoughness(initial.rugBorderRoughness));
  const [rugWeaveKey, setRugWeaveKey] = useState<RugWeave>(toRugWeave(initial.rugWeave));
  const [rugPile, setRugPile] = useState<number>(clampRugPile(initial.rugPile));
  const [rugWidth, setRugWidth] = useState<number | null>(clampRugSize(initial.rugWidth));
  const [rugDepth, setRugDepth] = useState<number | null>(clampRugSize(initial.rugDepth));
  const [rugOffsetX, setRugOffsetX] = useState<number>(clampRugOffset(initial.rugOffsetX));
  const [rugOffsetZ, setRugOffsetZ] = useState<number>(clampRugOffset(initial.rugOffsetZ));
  const [rugRotation, setRugRotation] = useState(() => clampRugRotation(initial.rugRotation));
  const [showRug, setShowRug] = useState<boolean>(rugVisible(initial.showRug));
  const [featureWallFinishKey, setFeatureWallFinishKey] = useState<FeatureWallFinish>(toFeatureWallFinish(initial.featureWallFinish));
  const [backdropColor, setBackdropColor] = useState<string | null>(normalizeHexColor(initial.backdropColor) ?? null);
  const [backdropBrightness, setBackdropBrightness] = useState<number>(clampBackdropBrightness(initial.backdropBrightness));
  const rugLayout = useMemo(() => ({ width: rugWidth, depth: rugDepth, offsetX: rugOffsetX, offsetZ: rugOffsetZ, rotation: rugRotation }), [rugWidth, rugDepth, rugOffsetX, rugOffsetZ, rugRotation]);
  const [customHexDraft, setCustomHexDraft] = useState<string>(normalizeHexColor(initial.wallCustomHex) ?? "#f4efe7");
  const applyCustomHex = (raw: string) => {
    setCustomHexDraft(raw);
    const hex = normalizeHexColor(raw);
    if (hex) {
      setCustomHexDraft(hex);
      setWallCustomHex(hex);
      setWallColor("custom");
    }
  };
  const [projectId, setProjectId] = useState<string | null>(initial.projectId ?? null);
  const [projectName, setProjectName] = useState<string | null>(null);
  const [loadingProject, setLoadingProject] = useState(false);
  const intakeRef = useRef<string | null>(null);
  const [materials, setMaterials] = useState<VisualiserMaterial[]>([]);
  // Finishes linked to the selected product (product_fabrics → fabrics).
  // null = no selection or none linked → show the global library.
  const [linkedMaterials, setLinkedMaterials] = useState<VisualiserMaterial[] | null>(null);
  const [finishCategory, setFinishCategory] = useState<string>("all");
  // Temporary finish shown on the selected piece while hovering/focusing a swatch; never saved.
  const [previewMaterial, setPreviewMaterial] = useState<VisualiserMaterial | null>(null);
  const [materialSearch, setMaterialSearch] = useState("");
  const [finishTarget, setFinishTarget] = useState<FinishTarget>("all");
  const [textureParts, setTextureParts] = useState<Record<string, FinishPart[]>>({});
  const handleTextureParts = useCallback((instanceId: string, parts: FinishPart[]) => {
    setTextureParts((current) => (current[instanceId]?.join() === parts.join() ? current : { ...current, [instanceId]: parts }));
  }, []);
  const { activeMaterial, setActiveMaterial } = useVisualiserMaterial();
  // Only a finish picked with nothing selected (or from Felix) is "armed" for the next piece;
  // finishes locked onto an existing piece must never leak onto newly added items.
  const armedMaterialRef = useRef(true);
  useEffect(() => { setFinishTarget("all"); }, [selectedId]);
  const { session: conciergeSession } = useConciergeSession();

  useEffect(() => {
    const previousBody = document.body.style.overflow;
    const previousHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousBody;
      document.documentElement.style.overflow = previousHtml;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void supabase
      .from("material_swatches")
      .select("id, name, brand_name, category, material_type, color_family, image_url")
      .eq("is_active", true)
      .not("image_url", "is", null)
      .order("brand_name")
      .order("name")
      .limit(160)
      .then(({ data }) => {
        if (!cancelled) setMaterials((data ?? []) as VisualiserMaterial[]);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const finishes = conciergeSession?.finishes;
    const imageUrl = finishes?.fabricImg ?? finishes?.woodImg;
    const name = finishes?.fabric ?? finishes?.wood;
    if (!imageUrl || !name) return;
    armedMaterialRef.current = true;
    setActiveMaterial({
      id: `concierge-${name}`,
      name,
      brand_name: "AI Curatorial Assistant",
      category: finishes?.fabricImg ? "Fabric" : "Wood",
      material_type: finishes?.fabricImg ? "Fabric" : "Wood",
      color_family: null,
      image_url: imageUrl,
    });
  }, [conciergeSession?.finishes.fabric, conciergeSession?.finishes.fabricImg, conciergeSession?.finishes.wood, conciergeSession?.finishes.woodImg, setActiveMaterial]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const columns = "id, product_name, brand_name, image_url, category, subcategory, dimensions, width_mm, depth_mm, height_mm, size_variants, glb_url, source_pick_id, materials, base_axis_label, top_axis_label, default_variant_label, trade_price_cents, rrp_price_cents, currency";
      const base = () => supabase
        .from("trade_products")
        .select(columns)
        .eq("is_active", true)
        .eq("is_hidden", false);
      const merged = new Map<string, CatalogueProduct>();
      for (let offset = 0; ; offset += 500) {
        const { data, error } = await base().order("id").range(offset, offset + 499);
        if (cancelled) return;
        if (error) {
          toast.error(frenchCopy("The collection index could not be loaded."));
          setLoadingProducts(false);
          return;
        }
        const page = (data ?? []) as CatalogueProduct[];
        for (const product of page) merged.set(product.id, product);
        if (page.length < 500) break;
      }
      // Pieces flagged "hidden in Studio Mode" stay out of the 3D catalogue.
      const { data: studioHiddenPicks } = await supabase
        .from("designer_curator_picks")
        .select("id")
        .eq("hidden_in_studio", true);
      if (cancelled) return;
      const studioHiddenIds = new Set(((studioHiddenPicks ?? []) as { id: string }[]).map((p) => p.id));
      if (studioHiddenIds.size > 0) {
        for (const [id, product] of merged) {
          if (product.source_pick_id && studioHiddenIds.has(product.source_pick_id)) merged.delete(id);
        }
      }
      const hydrated = await hydrateCatalogueDimensions([...merged.values()]);
      const pickIds = [...new Set(hydrated.map(product => product.source_pick_id).filter((id): id is string => Boolean(id)))];
      const pricing = new Map<string, number | null>();
      for (let start = 0; start < pickIds.length; start += 200) {
        const { data, error } = await supabase.from("trade_product_pricing").select("pick_id,trade_price_cents").in("pick_id", pickIds.slice(start, start + 200));
        if (error) { toast.error(frenchCopy("Some live catalogue prices could not be loaded.")); break; }
        for (const row of data ?? []) pricing.set(row.pick_id, row.trade_price_cents);
      }
      const priced = await Promise.all(hydrated.map(async product => ({
        ...product,
        retailEurCents: await moodRetailEur(
          (product.source_pick_id ? pricing.get(product.source_pick_id) : null) ?? product.trade_price_cents ?? product.rrp_price_cents,
          product.currency,
        ),
      })));
      if (cancelled) return;
      setProducts(priced);
      // Refresh live identity, dimensions and RRP without changing transforms or chosen finishes.
      const byId = new Map(priced.map(product => [product.id, product]));
      setObjects(current => current.map(object => {
        const product = byId.get(object.id);
        if (!product) return object;
        return {
          ...object,
          dimensions: visualiserDimensions(object, product) ?? object.dimensions,
          width_mm: object.width_mm ?? product.width_mm,
          depth_mm: object.depth_mm ?? product.depth_mm,
          height_mm: object.height_mm ?? product.height_mm,
          category: object.category ?? product.category,
          subcategory: object.subcategory ?? product.subcategory,
          source_pick_id: object.source_pick_id ?? product.source_pick_id,
          retailEurCents: product.retailEurCents,
        };
      }));
      setLoadingProducts(false);
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (sceneFailed) return;
    let sandboxJson: string | null = null;
    try {
      sandboxJson = JSON.stringify({
        backdrop: backdrop?.startsWith("blob:") ? null : backdrop,
        backdropDataUrl,
        photoCalibration,
        objects,
        projectId,
        selectedId,
        spacing,
        snapToGrid,
        showGrid,
        showLabels,
        showHotspots,
        depthOfField,
        dofRenderVersion: 1,
        dofStrength,
        dofFocusSelected,
        environmentSource,
        advancedRendering,
        floorFinish,
        showRearWall,
        wallHeight, ceilingHeight, ceilingThickness, ceilingOpening,
        floorGlare,
        floorExtension,
        floorPatternScale,
        wallColor,
        wallFinish,
        wallCustomHex,
        wallFinishIntensity,
        rugSurfaceVersion: 2,
        rugColor: rugColorKey,
        rugBorderColor: rugBorderColorKey,
        rugBorderThicknessMm,
        rugBorderTwistMm,
        rugBorderRoughness,
        rugWeave: rugWeaveKey,
        rugPile,
        rugWidth, rugDepth, rugOffsetX, rugOffsetZ, rugRotation,
        showRug,
        featureWallFinish: featureWallFinishKey,
        backdropColor,
        backdropBrightness,
      });
      if (!shellCaptureMode) {
        sessionStorage.setItem(STORAGE_KEY, sandboxJson);
        sessionStorage.setItem(sandboxStorageKey, sandboxJson);
      }
    } catch {
      /* quota exceeded — composition stays in memory */
    }
    // Promote to "last working scene" once it has rendered cleanly for a few seconds.
    const json = sandboxJson;
    if (!json || sceneFailed || shellCaptureMode) return;
    const timer = window.setTimeout(() => {
      try { sessionStorage.setItem(LAST_GOOD_KEY, json); } catch { /* ignore */ }
    }, STABLE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [photoCalibration, sceneFailed, backdrop, backdropDataUrl, objects, projectId, selectedId, spacing, snapToGrid, showGrid, showLabels, showHotspots, depthOfField, dofStrength, dofFocusSelected, environmentSource, advancedRendering, floorFinish, showRearWall, wallHeight, ceilingHeight, ceilingThickness, ceilingOpening, floorGlare, floorExtension, floorPatternScale, wallColor, wallFinish, wallCustomHex, wallFinishIntensity, rugColorKey, rugBorderColorKey, rugBorderThicknessMm, rugBorderTwistMm, rugBorderRoughness, rugWeaveKey, rugPile, rugWidth, rugDepth, rugOffsetX, rugOffsetZ, rugRotation, showRug, featureWallFinishKey, backdropColor, backdropBrightness]);

  useEffect(() => {
    const requestId = searchParams.get("fromAxo");
    if (!requestId) return;
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.delete("fromAxo");
      return next;
    }, { replace: true });
    void (async () => {
      const { data } = await supabase
        .from("axonometric_requests")
        .select("result_image_url, project_name")
        .eq("id", requestId)
        .maybeSingle();
      if (!data?.result_image_url) {
        toast.error(frenchCopy("That delivered visual is not available yet."));
        return;
      }
      setBackdrop(data.result_image_url);
      setBackdropDataUrl(null);
      toast.success(`${data.project_name || "Delivered visual"} opened as the canvas backdrop.`);
    })();
  }, [searchParams, setSearchParams]);

  /**
   * Project intake: `/trade/visualiser?project=<id>` pre-loads the canvas with the
   * pieces already specified for that project (quote lines + client board items).
   */
  useEffect(() => {
    const incoming = searchParams.get("project");
    if (!incoming || intakeRef.current === incoming) return;
    if (searchParams.get("handoff") === "curated") { intakeRef.current = incoming; setProjectId(incoming); return; }
    intakeRef.current = incoming;
    const alreadyComposed = (activeProject?.state.projectId === incoming && (activeProject.hasSavedLayout || activeProject.objects.length > 0)) || (initial.projectId === incoming && initial.objects.length > 0);
    setProjectId(incoming);

    void (async () => {
      const sb = supabase as any;
      const { data: project } = await sb.from("projects").select("name").eq("id", incoming).maybeSingle();
      setProjectName(project?.name ?? null);
      if (alreadyComposed) return;

      setLoadingProject(true);
      const [quotes, boards] = await Promise.all([
        sb.from("trade_quotes").select("id").eq("project_id", incoming),
        sb.from("client_boards").select("id").eq("project_id", incoming),
      ]);
      const quoteIds = (quotes.data ?? []).map((row: { id: string }) => row.id);
      const boardIds = (boards.data ?? []).map((row: { id: string }) => row.id);
      const [quoteItems, boardItems] = await Promise.all([
        quoteIds.length
          ? sb.from("trade_quote_items").select("product_id").in("quote_id", quoteIds)
          : Promise.resolve({ data: [] }),
        boardIds.length
          ? sb.from("client_board_items").select("id,product_id,procurement_quote_id,source_quote_item_id").in("board_id", boardIds)
          : Promise.resolve({ data: [] }),
      ]);
      const productIds = [...new Set(
        [...(quoteItems.data ?? []), ...(boardItems.data ?? [])]
          .map((row: { product_id: string | null }) => row.product_id)
          .filter(Boolean) as string[],
      )].slice(0, MAX_OBJECTS);

      if (!productIds.length) {
        setLoadingProject(false);
        toast.message(frenchCopy("No specified pieces found for this project yet — starting from a blank canvas."));
        return;
      }

      const { data: catalogue } = await sb
        .from("trade_products")
        .select("id, product_name, brand_name, image_url, category, subcategory, dimensions, width_mm, depth_mm, height_mm, size_variants, glb_url, source_pick_id")
        .in("id", productIds);

      const hydratedCatalogue = await hydrateCatalogueDimensions((catalogue ?? []) as CatalogueProduct[]);
      const specificationQueues = new Map<string, string[]>();
      for (const row of boardItems.data ?? [] as Array<{ id: string; product_id: string | null; procurement_quote_id: string | null; source_quote_item_id: string | null }>) {
        if (!row.product_id || row.procurement_quote_id || row.source_quote_item_id) continue;
        specificationQueues.set(row.product_id, [...(specificationQueues.get(row.product_id) ?? []), row.id]);
      }
      const unarranged: PlacedObject[] = hydratedCatalogue.map((product, index) => {
        const next = createPlacedObject(
          { ...product, specItemId: specificationQueues.get(product.id)?.shift() ?? null },
          [0, 0, 0],
        );
        return {
          ...next,
          instanceId: `${product.id}-${incoming}-${index}`,
          material: isBondStreetStool(product.id) || !armedMaterialRef.current ? null : activeMaterial,
          baseMaterial: isBondStreetStool(product.id) ? BOND_STREET_BASE_FINISH : null,
          upholsteryMaterial: null,
        };
      });
      const placed: PlacedObject[] = layoutSpatialItems(unarranged).map(({ item, x, z, rotationY, isAnchor }) => ({
        ...item, position: [x, 0, z], rotation: [0, rotationY, 0], isAnchor,
      }));

      setObjects(placed);
      setSelectedId(null);
      setLoadingProject(false);
      toast.success(`${project?.name || "Project"} specification loaded — ${placed.length} piece${placed.length === 1 ? "" : "s"}.`);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);


  const selected = objects.find((object) => object.instanceId === selectedId) ?? null;
  const selectedClearance = selected
    ? nearestClearance(objects, activeProject?.state.bounds ?? DEFAULT_LAYOUT_BOUNDS, selected.instanceId)
    : null;

  // Load the finishes linked to the selected product so the swatch grid shows
  // that piece's own finishes instead of the global library.
  const selectedProductId = selected?.id ?? null;
  useEffect(() => {
    if (!selectedProductId) {
      setLinkedMaterials(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const product = products.find((p) => p.id === selectedProductId);
      const pickId = product?.source_pick_id ?? selectedProductId;
      const { data: links } = await supabase
        .from("product_fabrics")
        .select("sort_order, fabrics(id, name, supplier, category, image_url, is_active)")
        .eq("pick_id", pickId)
        .order("sort_order", { ascending: true });
      if (cancelled) return;
      const linked = (links ?? [])
        .map((link) => (link as unknown as { fabrics: { id: string; name: string; supplier: string | null; category: string | null; image_url: string | null; is_active: boolean } | null }).fabrics)
        .filter((fabric): fabric is NonNullable<typeof fabric> => Boolean(fabric?.is_active && fabric.image_url))
        .map((fabric) => ({
          id: fabric.id,
          name: fabric.name,
          brand_name: fabric.supplier ?? product?.brand_name ?? "",
          category: fabric.category ?? "Fabric",
          material_type: fabric.category,
          color_family: null,
          image_url: fabric.image_url,
        }));
      setLinkedMaterials(linked.length ? linked : null);
    })();
    return () => { cancelled = true; };
  }, [selectedProductId, products]);
  // Sub-tabs come from the selected model's texture nodes; Bond Street declares its own parts.
  // Declared product schemas (components + allowed finish groups) override model detection.
  const productSchema = useMemo(() => findProductSchema(selected?.product_name), [selected?.product_name]);
  const detectedGroupLabels = usePartGroupLabels(selected?.id);
  const rawTargets = useMemo<FinishTarget[]>(
    () => (productSchema
      ? schemaTargets(productSchema)
      : finishTargetsFromParts(selected ? textureParts[selected.instanceId] ?? [] : [])),
    [selected, textureParts, productSchema],
  );
  const baseGroupLabels = useMemo(
    () => (productSchema ? { ...detectedGroupLabels, ...schemaLabels(productSchema) } : detectedGroupLabels),
    [detectedGroupLabels, productSchema],
  );
  // Unnamed imported groups (e.g. "Group#329") get readable "Finish group N" names instead of
  // disappearing, so multi-material pieces never collapse to "Whole piece" only.
  const partGroupLabels = useMemo(() => {
    const labels: Record<string, string> = { ...baseGroupLabels };
    let n = 0;
    for (const target of rawTargets) {
      if (isNamedFinishTarget(target, baseGroupLabels)) continue;
      labels[target] = `Finish group ${++n}`;
    }
    return labels;
  }, [rawTargets, baseGroupLabels]);
  const availableTargets = useMemo<FinishTarget[]>(
    () => rawTargets.filter((target) => isNamedFinishTarget(target, partGroupLabels)),
    [rawTargets, partGroupLabels],
  );
  const effectiveTarget: FinishTarget = availableTargets.includes(finishTarget) ? finishTarget : "all";
  const targetMaterial = selected ? getPartMaterial(selected, effectiveTarget) : null;

  const focusRef = useRef<(() => [number, number] | null) | null>(null);
  const spawnStreakRef = useRef<{ at: number; count: number; focus: [number, number] }>({ at: 0, count: 0, focus: [0, 0] });
  const { projectInventory } = useProjectInventory();
  const addObject = (product: PlaceableProduct, at?: [number, number]) => {
    if (photoMode && !photoCalibration?.locked) {
      toast.error(frenchCopy("Lock the ground plane before placing furniture."));
      return;
    }
    if (objects.length >= MAX_OBJECTS) {
      toast.error(`This composition can hold up to ${MAX_OBJECTS} objects.`);
      return;
    }
    const next: PlacedObject = {
      ...createPlacedObject(product, at ? [at[0], 0, at[1]] : pickFootprintSlot(
        objects.map((o) => ({ position: o.position, radius: footprintRadius(parseDimensionString(o.dimensions), o.scale) })),
        footprintRadius(parseDimensionString(product.dimensions)),
        spacing,
        (() => {
          const focus = focusRef.current?.() ?? [0, 0];
          const streak = spawnStreakRef.current;
          const now = Date.now();
          const same = now - streak.at < 4000 && Math.hypot(focus[0] - streak.focus[0], focus[1] - streak.focus[1]) < 0.05;
          streak.count = same ? streak.count + 1 : 0;
          streak.at = now;
          streak.focus = focus;
          return [focus[0] + streak.count * SPAWN_STAGGER_X, focus[1]] as [number, number];
        })(),
      )),
      material: isBondStreetStool(product.id) || !armedMaterialRef.current ? null : activeMaterial,
      baseMaterial: isBondStreetStool(product.id) ? BOND_STREET_BASE_FINISH : null,
    };
    setObjects((current) => [...current, next]);
    setSelectedId(next.instanceId);
  };

  // Places a Project Assets drawer item (added via "Add to Co-Pilot Workspace"
  // on a product page) into the room through the same placement pipeline as
  // the catalogue drawer.
  const placeInventoryAsset = (item: ProjectInventoryItem) => {
    addObject({
      ...inventoryItemToPlaceable(item),
    });
  };

  const transformObject = useCallback((
    instanceId: string,
    position: [number, number, number],
    rotation: [number, number, number],
  ) => {
    setObjects((current) => current.map((object) => (
      object.instanceId === instanceId ? { ...object, position: object.positionLocked ? object.position : position, rotation } : object
    )));
  }, []);

  const removeObject = (instanceId: string) => {
    setObjects((current) => current.filter((object) => object.instanceId !== instanceId));
    setSelectedId((current) => (current === instanceId ? null : current));
  };

  // Remounts a vanished piece: fresh mesh, rebuilt materials, forced visible.
  // Position, rotation, scale and finishes are kept untouched.
  const restoreObject = (instanceId: string) => {
    setObjects((current) => current.map((object) => (
      object.instanceId === instanceId ? { ...object, restoreKey: Date.now() } : object
    )));
  };

  const scaleObject = (instanceId: string, scale: number) => {
    setObjects((current) => current.map((object) => (
      object.instanceId === instanceId
        ? { ...object, scale: Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale)) }
        : object
    )));
  };


  const adjustSpacing = (delta: number) => {
    setSpacing((current) => {
      const next = Math.round((current + delta) * 10) / 10;
      return Math.min(MAX_SLOT_SPACING, Math.max(MIN_SLOT_SPACING, next));
    });
  };

  const applySpacingToScene = () => {
    if (objects.length < 2) {
      toast.message(frenchCopy("Add at least two pieces to respace the scene."));
      return;
    }
    setObjects((current) => respaceObjects(current, spacing));
    toast.success(`Scene respaced at ${spacing.toFixed(1)} m between pieces.`);
  };

  const DEPTH_LEVELS = [0, 0.012, 0.024];

  /** Cycles the selected piece through floor depth layers so rugs can slide beneath seating. */
  const cycleDepth = () => {
    if (!selectedId) {
      toast.error(frenchCopy("Select an object first."));
      return;
    }
    setObjects((current) => {
      const target = current.find((object) => object.instanceId === selectedId);
      if (!target) return current;
      const level = DEPTH_LEVELS.indexOf(target.position[1] ?? 0);
      const nextY = DEPTH_LEVELS[(level + 1) % DEPTH_LEVELS.length];
      const updated = current
        .filter((object) => object.instanceId !== selectedId)
        .concat({ ...target, position: [target.position[0], nextY, target.position[2]] });
      return updated;
    });
  };

  /** Applies a swatch to the whole piece or to a single GLB sub-mesh group. */
  const applyMaterial = (material: VisualiserMaterial) => {
    setPreviewMaterial(null);
    setActiveMaterial(material);
    armedMaterialRef.current = !selectedId;
    if (!selectedId) {
      toast.success(`${material.name} is ready for the next object.`);
      return;
    }
    setObjects((current) => current.map((object) => {
      if (object.instanceId !== selectedId) return object;
      return withPartMaterial(object, effectiveTarget, material);
    }));
  };

  const togglePositionLock = () => {
    if (!selectedId) return;
    setObjects((current) => current.map((object) => (
      object.instanceId === selectedId ? { ...object, positionLocked: !object.positionLocked } : object
    )));
  };

  const clearFinishes = () => {
    if (!selectedId) return;
    setObjects((current) => current.map((object) => (
      object.instanceId === selectedId
        ? { ...object, material: null, topMaterial: null, baseMaterial: null, upholsteryMaterial: null, partMaterials: {} }
        : object
    )));
  };

  const applyBondStreetFinish = (target: "base" | "upholstery", material: VisualiserMaterial | null) => {
    if (!selectedId) return;
    setObjects((current) => current.map((object) => object.instanceId === selectedId
      ? target === "base"
        ? { ...object, baseMaterial: material }
        : { ...object, upholsteryMaterial: material }
      : object));
  };

  const filteredMaterials = useMemo(() => {
    // Normalize away punctuation (e.g. the "·" in "ARSENE · QUINOA") so a
    // plain "arsene quinoa" query still matches.
    const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const query = norm(materialSearch);
    const source = linkedMaterials ?? materials;
    return source.filter((material) => (
      (!linkedMaterials || finishCategory === "all" || (material.category || "Finish") === finishCategory)
      && (productSchema ? schemaFits(productSchema, material, effectiveTarget) : materialFitsTarget(material, effectiveTarget))
      && (!query || norm(`${material.name} ${material.brand_name} ${material.category} ${material.material_type ?? ""}`).includes(query))
    ));
  }, [materialSearch, materials, linkedMaterials, effectiveTarget, productSchema, finishCategory]);
  // Catalogue finish categories for the selected product (e.g. Fabric, Leather, Wood).
  const catalogFinishCategories = useMemo(
    () => (linkedMaterials ? Array.from(new Set(linkedMaterials.map((m) => m.category || "Finish"))) : []),
    [linkedMaterials],
  );
  useEffect(() => { setFinishCategory("all"); }, [selectedProductId]);
  useEffect(() => { setPreviewMaterial(null); }, [selectedId, effectiveTarget]);
  const canvasObjects = useMemo(
    () => emptyShellObjects(previewMaterial && selectedId
      ? objects.map((object) => (object.instanceId === selectedId ? withPartMaterial(object, effectiveTarget, previewMaterial) : object))
      : objects, shellCaptureMode),
    [objects, previewMaterial, selectedId, effectiveTarget, shellCaptureMode],
  );

  const uploadBackdrop = (file: File | null, matchPerspective = false) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error(frenchCopy("Choose a JPEG, PNG, or WebP image."));
      return;
    }
    setBackdrop(URL.createObjectURL(file));
    setPhotoCalibration(null);
    // Downscale to a storage-friendly data URL so the backdrop can persist
    // with the scene and inside scene presets without blowing localStorage quota.
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === "string" ? reader.result : null;
      if (!raw) { setBackdropDataUrl(null); return; }
      const img = new Image();
      img.onload = () => {
        if (matchPerspective) {
          setPhotoCalibration(defaultPhotoCalibration(img.width / img.height));
          setPathTrace(false);
          toast.success(frenchCopy("Room photo ready for perspective alignment."));
        }
        const MAX = 1920;
        const scale = Math.min(1, MAX / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setBackdropDataUrl(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => setBackdropDataUrl(raw);
      img.src = raw;
    };
    reader.readAsDataURL(file);
    if (fileRef.current) fileRef.current.value = "";
  };

  const resetSandbox = () => {
    setObjects([]);
    setSelectedId(null);
    setBackdrop(null);
    setBackdropDataUrl(null);
    setPhotoCalibration(null);
    sessionStorage.removeItem(STORAGE_KEY);
    toast.success(frenchCopy("Sandbox reset."));
  };

  // Clears any saved lighting file / room photo and returns to the generated
  // industrial room without remounting furniture or reloading its finish maps.
  const resetIndustrialRoom = async () => {
    try { await clearLocalExr(); } catch { /* nothing stored */ }
    setEnvironmentSource("studio-hdr");
    setPhotoCalibration(null);
    setBackdrop(null);
    setBackdropDataUrl(null);
    toast.success(frenchCopy("Industrial room restored."));
  };

  const backdropSrc = backdrop ?? backdropDataUrl;

  // Shared room state for the Walkthrough & Video tab (same pieces, positions and prices).
  const navigateTo = useNavigate();
  const rawSharedProject = activeProject?.state.projectId ?? projectId ?? null;
  const sharedProject = rawSharedProject === "sandbox" ? null : rawSharedProject;
  const openWalkthrough = () => {
    if (activeProject) { activeProject.setView("walkthrough"); return; }
    navigateTo(`/trade/visualiser?view=walkthrough${sharedProject ? `&project=${encodeURIComponent(sharedProject)}` : ""}`);
  };
  // Walkthrough & Video tab: publish the live arrangement (pieces, finishes, room) for the embedded walkthrough.
  const walkthroughActive = activeProject?.view === "walkthrough";
  const pieceAppearance = (o: typeof objects[number]) => ({
    material: o.material, topMaterial: o.topMaterial, baseMaterial: o.baseMaterial, upholsteryMaterial: o.upholsteryMaterial,
    partMaterials: o.partMaterials, marbleSurface: o.marbleSurface, modelOrientation: o.modelOrientation, scale: o.scale,
    selectedUpholstery: o.selectedUpholstery, selectedFrameFinish: o.selectedFrameFinish, variantLabel: o.variantLabel,
    finishesLocked: o.finishesLocked, finishes: o.finishes,
  });
  useEffect(() => {
    if (shellCaptureMode || !activeProject || (searchParams.get("handoff") === "curated" && handoffStatus !== "ready")) return;
    const bounds = activeProject.state.bounds;
    const prev = readSharedRoomLayout(sharedProject);
    const layout = {
      projectId: sharedProject, source: "visualiser" as const, updatedAt: Date.now(),
      room: bounds ? { width: bounds.width, length: bounds.depth, height: bounds.height } : { width: 7.2, length: 6, height: 3.2 },
      wallFinish, floorFinish, roomType: prev?.roomType, budgetEur: prev?.budgetEur ?? null,
      anchorId: objects.find(object => object.isAnchor)?.id ?? prev?.anchorId ?? null,
      items: objects.map((o) => ({
        productId: o.id, name: o.product_name, glbUrl: o.glb_url,
        imageUrl: o.image_url, brandName: o.brand_name, dimensions: o.dimensions,
        width_mm: o.width_mm, depth_mm: o.depth_mm, height_mm: o.height_mm, size_variants: o.size_variants,
        category: o.category, subcategory: o.subcategory, specItemId: o.specItemId,
        x: o.position[0], z: o.position[2], rotationY: o.rotation[1],
        priceEur: o.retailEurCents == null ? null : o.retailEurCents / 100,
        appearance: pieceAppearance(o),
      })),
    };
    // Debounced so drags publish once they settle; the walkthrough mirrors every change live.
    const t = window.setTimeout(() => {
      writeSharedRoomLayout(layout);
      window.dispatchEvent(new CustomEvent("ma-live-room-layout", { detail: layout }));
    }, walkthroughActive ? 0 : 400);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walkthroughActive, objects, wallFinish, floorFinish, activeProject?.state.bounds, handoffStatus]);
  const alternativesObject = objects.find(object => object.instanceId === alternativesId) ?? null;
  const alternativesActive = useMemo<PricedVisualiserAlternative | null>(() => {
    if (!alternativesObject) return null;
    const catalogue = products.find(product => product.id === alternativesObject.id || product.id === alternativesObject.source_pick_id);
    return catalogue ?? {
      ...alternativesObject,
      category: alternativesObject.category ?? "",
      subcategory: alternativesObject.subcategory,
      size_variants: alternativesObject.size_variants,
    };
  }, [alternativesObject, products]);
  const alternatives = useMemo(
    () => alternativesActive ? curatedVisualiserAlternatives(alternativesActive, products) : [],
    [alternativesActive, products],
  );
  const openAlternatives = useCallback((instanceId: string) => {
    setSelectedId(instanceId);
    setAlternativesId(instanceId);
  }, []);
  const undoSwap = async (snapshot: SwapSnapshot) => {
    if (swapBusy.current || swapSnapshotRef.current !== snapshot) return;
    const current = objectsRef.current.find(object => object.instanceId === snapshot.previous.instanceId);
    if (!current || current.id !== snapshot.replacementId || current.restoreKey !== snapshot.replacementKey) {
      toast.dismiss(snapshot.toastId);
      toast.error(frenchCopy("This piece has changed since the swap. Your current room is unchanged."));
      return;
    }
    swapBusy.current = true;
    setSwappingId(snapshot.previous.id);
    try {
      if (snapshot.projectId && snapshot.previous.specItemId && snapshot.specification) {
        const { error } = await supabase.rpc("undo_visualiser_board_item_swap", {
          _item_id: snapshot.previous.specItemId, _project_id: snapshot.projectId,
          _expected_product_id: snapshot.replacementId, _snapshot: snapshot.specification,
        });
        if (error) throw error;
      }
      setObjects(currentObjects => restoreVisualiserSwap(currentObjects, snapshot.previous, Date.now()));
      setSelectedId(snapshot.previous.instanceId);
      setAlternativesId(null);
      swapSnapshotRef.current = null;
      setSwapSnapshot(null);
      toast.dismiss(snapshot.toastId);
      toast.success(`${snapshot.previous.product_name} restored.`);
    } catch {
      toast.error(frenchCopy("The swap could not be undone. Your current room and Specsheet are unchanged."));
    } finally {
      swapBusy.current = false;
      setSwappingId(null);
    }
  };
  const swapAlternative = async (product: PricedVisualiserAlternative) => {
    const current = objects.find(object => object.instanceId === alternativesId);
    if (!current || swapBusy.current) return;
    swapBusy.current = true;
    setSwappingId(product.id);
    try {
      const previous = snapshotVisualiserPiece(current);
      const placeable = { ...product, dimensions: product.dimensions ?? null };
      const { appearance, finishLabel } = await resolveVisualiserDefaultAppearance(placeable);
      const replacementKey = Date.now();
      const replacement = { ...buildVisualiserSwap(current, placeable, appearance, replacementKey), variantLabel: finishLabel };
      let specification: Json | null = null;
      if (sharedProject && current.specItemId) {
        const { data, error } = await supabase.rpc("swap_visualiser_board_item_snapshot", {
          _item_id: current.specItemId,
          _project_id: sharedProject,
          _product_id: product.id,
          _finish_label: finishLabel ?? undefined,
        });
        if (error) throw error;
        specification = data;
      }
      setObjects(currentObjects => currentObjects.map(object => object.instanceId === current.instanceId ? replacement : object));
      setSelectedId(current.instanceId);
      setAlternativesId(null);
      const snapshot: SwapSnapshot = {
        previous, replacementId: product.id, replacementKey, projectId: sharedProject,
        specification, toastId: `visualiser-swap-${current.instanceId}-${replacementKey}`,
      };
      swapSnapshotRef.current = snapshot;
      setSwapSnapshot(snapshot);
      toast.custom(() => (
        <div className="flex w-full items-center gap-4 rounded-md border border-border bg-background px-4 py-3 text-foreground shadow-lg">
          <span className="min-w-0 flex-1 text-sm"><FrenchText text={"Swapped to "} />{product.product_name}</span>
          <Button variant="outline" size="sm" className="shrink-0 cursor-pointer" onClick={() => void undoSwap(snapshot)}><RotateCcw className="mr-1 h-3.5 w-3.5" /><FrenchText text={"Undo Swap"} /></Button>
          <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 cursor-pointer" aria-label={frenchCopy("Dismiss swap notification")} onClick={() => toast.dismiss(snapshot.toastId)}><X className="h-3.5 w-3.5" /></Button>
        </div>
      ), { id: snapshot.toastId, duration: SWAP_UNDO_DURATION_MS, position: "bottom-left" });
    } catch {
      toast.error(frenchCopy("The alternative could not be applied. Your room and Specsheet are unchanged."));
    } finally {
      swapBusy.current = false;
      setSwappingId(null);
    }
  };

  const curatedHandoffDone = useRef(false);
  useEffect(() => {
    if (curatedHandoffDone.current || searchParams.get("handoff") !== "curated") return;
    curatedHandoffDone.current = true;
    let cancelled = false;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 30000);
    setHandoffStatus("loading");
    const handoffStarted = performance.now();
    const rawStamp = Number(searchParams.get("stamp"));
    const shared = readSharedRoomLayout(searchParams.get("project"), Number.isFinite(rawStamp) && rawStamp > 0 ? rawStamp : null);
    if (!shared) {
      window.clearTimeout(timeout);
      // Old bookmarks/history entries are no longer fresh transfers. The
      // provider restores the saved project instead of blanking the room.
      setHandoffStatus("idle");
      setSearchParams(withoutVisualiserHandoff, { replace: true });
      toast.message(frenchCopy("That room transfer has expired. Opening your saved room instead."));
      window.__lovableEvents?.track?.("project.studio_loading", { phase: "handoff", status: "error", duration_ms: performance.now() - handoffStarted, piece_count: 0 });
      return;
    }
    void (async () => {
      const ids = [...new Set(shared.items.map((i) => i.productId))];
      const { data, error } = ids.length ? await (supabase as any).from("trade_products").select("id, product_name, brand_name, image_url, dimensions, width_mm, depth_mm, height_mm, size_variants, category, subcategory, source_pick_id, glb_url").in("id", ids).abortSignal(controller.signal) : { data: [], error: null };
      if (cancelled) return;
      if (error) {
        window.__lovableEvents?.track?.("project.studio_loading", { phase: "handoff", status: "error", duration_ms: performance.now() - handoffStarted, piece_count: shared.items.length });
        setHandoffStatus("error"); return;
      }
      const rows = new Map(((data ?? []) as Array<{ id: string; product_name: string; brand_name: string; image_url: string | null; dimensions: string | null; width_mm: number | null; depth_mm: number | null; height_mm: number | null; size_variants: PlacedObject["size_variants"]; category: string | null; subcategory: string | null; source_pick_id: string | null; glb_url: string | null }>).map((r) => [r.id, r]));
      const sharedAnchorIndex = Math.max(0, shared.items.findIndex(item => item.productId === shared.anchorId));
      const placed = shared.items.map((item, index) => {
        const row = rows.get(item.productId);
        const next = createPlacedObject({
          id: item.productId, product_name: row?.product_name ?? item.name,
          brand_name: row?.brand_name ?? item.brandName ?? "", image_url: row?.image_url ?? item.imageUrl ?? null,
          dimensions: row?.dimensions ?? item.dimensions ?? null, glb_url: row?.glb_url ?? item.glbUrl,
          width_mm: row?.width_mm ?? item.width_mm, depth_mm: row?.depth_mm ?? item.depth_mm, height_mm: row?.height_mm ?? item.height_mm, size_variants: row?.size_variants ?? item.size_variants,
          category: row?.category ?? item.category, subcategory: row?.subcategory ?? item.subcategory,
          source_pick_id: row?.source_pick_id, specItemId: item.specItemId,
          retailEurCents: item.priceEur == null ? null : Math.round(item.priceEur * 100),
        }, [item.x, 0, item.z]);
        return { ...next, ...(item.appearance ?? {}), instanceId: `${next.instanceId}-${index}`, isAnchor: index === sharedAnchorIndex, rotation: [0, item.rotationY, 0] as [number, number, number] };
      });
      setObjects(placed);
      setHandoffStatus("ready");
      window.__lovableEvents?.track?.("project.studio_loading", { phase: "handoff", status: "ok", duration_ms: performance.now() - handoffStarted, piece_count: placed.length });
      if (shared.source === "mood-board" || shared.source === "project-studio") activeProject?.setBounds({ width: shared.room.width, depth: shared.room.length, height: shared.room.height });
      setSelectedId(null);
      if (shared.wallFinish) setWallFinish(roomWallFinish(shared.wallFinish));
      if (shared.floorFinish) setFloorFinish(roomFloorFinish(shared.floorFinish));
      toast.success(`${shared.source === "project-studio" ? "Project Studio" : shared.source === "mood-board" ? "Mood board" : "Curated layout"} loaded — ${placed.length} piece${placed.length === 1 ? "" : "s"}${shared.roomType ? ` · ${shared.roomType}` : ""}.`);
    })().catch(() => { if (!cancelled) setHandoffStatus("error"); }).finally(() => window.clearTimeout(timeout));
    return () => { cancelled = true; controller.abort(); window.clearTimeout(timeout); curatedHandoffDone.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, handoffVersion]);

  // Export a clean PNG mockup: hide the floor grid, let one frame render,
  // capture the WebGL canvas, then restore the grid exactly as it was.
  const [exporting, setExporting] = useState(false);
  const captureEmptyShell = async () => {
    if (!captureOnly || !onShellCapture || !user || exporting || !initialRoomReady || sceneFailed || contextState !== "ready") return;
    setExporting(true);
    try {
      const handle = captureHandle.current;
      if (!handle || !handle.modelsReady()) throw new Error("The room is still loading.");
      handle.invalidate(); await nextPaintedFrame(); await nextPaintedFrame();
      const image = handle.captureOpaqueFrame(MOCKUP_BACKGROUND);
      const blob = await (await fetch(image)).blob();
      const url = await uploadPrivateTradeAsset(`axonometric-sources/${user.id}/sandbox-shell-${crypto.randomUUID()}.png`, blob, "image/png");
      onShellCapture(url);
    } catch { toast.error(frenchCopy("The empty room couldn’t be captured. Wait for the room to finish loading and retry.")); }
    finally { setExporting(false); }
  };
  const downloadPresentationMockup = async () => {
    const canvas = canvasWrapRef.current?.querySelector("canvas");
    if (!canvas || exporting) return;
    setExporting(true);
    // Photoreal: capture the accumulated frame as-is — changing selection would
    // move the depth-of-field focus and restart sampling.
    const prep = mockupCapturePrep(pathTrace, showGrid, selectedId);
    const hadSelection = selectedId;
    if (prep.hideGrid) setShowGrid(false);
    if (prep.clearSelection) setSelectedId(null); // keep the transform gizmo out of live mockups
    if (!pathTrace) {
      // Finish textures load asynchronously; never capture pieces before their materials are applied.
      const deadline = Date.now() + 20000;
      while (captureHandle.current && !captureHandle.current.modelsReady() && Date.now() < deadline) await nextPaintedFrame();
      captureHandle.current?.invalidate();
    }
    if (prep.hideGrid || prep.clearSelection || !pathTrace) {
      await nextPaintedFrame();
      await nextPaintedFrame();
    }
    try {
      const frame = !pathTrace && captureHandle.current ? captureHandle.current.captureOpaqueFrame(MOCKUP_BACKGROUND) : captureCanvasPng(canvas);
      downloadDataUrl(frame, mockupFilename());
      toast.success(frenchCopy("Mockup exported."));
    } catch {
      toast.error(frenchCopy("Could not export the mockup."));
    }
    if (prep.hideGrid) setShowGrid(true);
    if (prep.clearSelection) setSelectedId(hadSelection);
    setExporting(false);
  };

  const toolbarButton = cn(
    "visualiser-palette-control h-9 rounded-md font-body text-xs normal-case tracking-normal",
    "flex items-center gap-2 whitespace-nowrap px-3 py-2 text-foreground/80 transition-colors duration-200 hover:text-foreground hover:bg-foreground/[0.04] disabled:opacity-40",
  );

  // Which preset (if any) the current sampling settings match on this device.
  const activePhotorealPreset = matchPhotorealPreset(ptQuality, gpuTier);

  return (
    <VisualiserSelectionProvider objects={objects} selectedId={selectedId} setSelectedId={setSelectedId}>
    <div className="visualiser-workspace relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-visualiser-canvas" data-shell-capture={shellCaptureMode || undefined}>
      <Helmet>
        <title>Visualiser Sandbox | Maison Affluency Trade</title>
        <meta name="description" content="Compose interiors in a live 3D sandbox with collectible design assets." />
        <meta name="robots" content="noindex" />
      </Helmet>

      {/* The parent workspace owns breadcrumbs above its tabs; standalone rendering retains its own row. */}
      {!activeProject && <div className="relative z-40 w-full shrink-0 border-b border-border/40 bg-background px-3 py-3 sm:px-4">
        <ToolsBreadcrumb className="mb-0" />
      </div>}

      <div ref={mediaRef} className="relative min-h-0 flex-1 overflow-hidden">
      {!shellCaptureMode && <ProjectLayoutOverview />}
      {backdropSrc && (
        <img
          src={backdropSrc}
          alt=""
          aria-hidden
          style={photoFit}
          className={cn("pointer-events-none absolute z-0 object-center", photoMode ? "object-fill" : "inset-0 h-full w-full object-cover")}
        />
      )}

      {showPhotorealGhost && photorealGhost && (
        <img src={photorealGhost} alt="" aria-hidden data-photoreal-ghost className="pointer-events-none absolute inset-0 z-0 h-full w-full object-fill" />
      )}
      {pathTrace && checkpointStatus && (
        <div role="status" aria-live="polite" data-checkpoint-status className="pointer-events-none absolute bottom-24 left-3 z-30 rounded-sm border border-border bg-background/85 px-3 py-1.5 font-mono text-[10px] uppercase tracking-normal text-foreground/80 backdrop-blur-sm">
          {restoredInfo && <div><FrenchText text={"Restored after refresh · "} />{restoredInfo.samples} <FrenchText text={" SPP · from checkpoint "} />{new Date(restoredInfo.savedAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</div>}
          {checkpointStatus.kind !== "restored" && <div className={restoredInfo ? "text-muted-foreground" : undefined}>{checkpointStatusText(checkpointStatus)}</div>}
        </div>
      )}
      <div
        ref={canvasWrapRef}
        style={photoFit}
        className={cn("absolute z-10", !photoMode && "inset-0", showPhotorealGhost && "opacity-75")}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes(PROJECT_ASSET_DRAG_TYPE)) {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
          }
        }}
        onDrop={(event) => {
          const key = event.dataTransfer.getData(PROJECT_ASSET_DRAG_TYPE);
          if (!key) return;
          event.preventDefault();
          const item = projectInventory.find((entry) => entry.instanceId === key);
          if (item) {
            if (photoMode && photoCalibration) {
              if (!photoCalibration.locked) { toast.error(frenchCopy("Lock the ground plane before placing furniture.")); return; }
              const rect = event.currentTarget.getBoundingClientRect();
              const at = photoFloorPoint([(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height], photoCalibration, activeProject?.state.bounds ?? DEFAULT_LAYOUT_BOUNDS);
              if (!at) { toast.error(frenchCopy("Drop the piece inside the calibrated floor.")); return; }
              addObject(inventoryItemToPlaceable(item), at);
            } else placeInventoryAsset(item);
          }
        }}
      >
        {!initialRoomReady && !sceneFailed && handoffStatus !== "error" && handoffStatus !== "missing" && <div role="status" data-room-loading className="pointer-events-none absolute inset-x-4 bottom-6 z-50 flex justify-center"><div className="flex w-full max-w-xs flex-col gap-3 border border-border bg-background/95 px-4 py-3 text-left shadow-sm"><span className="text-xs text-muted-foreground">{handoffStatus === "loading" ? frenchCopy("Loading the selected board’s pieces and hotspots…") : frenchCopy("The Anchor loads first; measured outlines show the remaining pieces.")}</span>
          {handoffStatus !== "loading" && furnitureProgress && furnitureProgress.total > 0 && <div data-furniture-loading-progress className="flex flex-col gap-2" aria-live="polite" aria-atomic="true">
            <p className="text-sm text-foreground">{furnitureProgress.remaining > 0 ? furnitureProgress.group === 1 ? frenchCopy("Loading the Anchor") : frenchTemplate("Loading group __MA_VALUE_0__ of __MA_VALUE_1__", [furnitureProgress.group, furnitureProgress.groups]) : frenchCopy("All 3D pieces loaded · Finishing room…")}</p>
            <progress aria-label={frenchCopy("3D pieces loaded")} max={furnitureProgress.total} value={furnitureProgress.loaded} className="h-1.5 w-full overflow-hidden rounded-none [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-foreground [&::-moz-progress-bar]:bg-foreground" />
            <p className="text-xs text-muted-foreground">{furnitureProgress.loaded} <FrenchText text={" of "} />{furnitureProgress.total} <FrenchText text={" loaded · "} />{furnitureProgress.remaining} <FrenchText text={" remaining"} /></p>
          </div>}
        </div></div>}
        {(handoffStatus === "error" || handoffStatus === "missing") && <div role="alert" data-visualiser-hotspot-obstacle className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-background px-6 text-center">
          <h2 className="font-display text-xl text-foreground"><FrenchText text={"Selected board couldn’t load"} /></h2>
          <p className="max-w-md text-sm text-muted-foreground">{handoffStatus === "missing" ? frenchCopy("The saved room transfer is unavailable. Reopen the selected board in Project Studio and send it again.") : frenchCopy("The selected board’s furniture details couldn’t load. Your saved pieces are unchanged.")}</p>
          {handoffStatus === "error" && <Button variant="outline" className="cursor-pointer" onClick={() => { curatedHandoffDone.current = false; setHandoffStatus("loading"); setHandoffVersion(value => value + 1); }}><FrenchText text={"Retry selected board"} /></Button>}
          {searchParams.get("project") && <Button variant="outline" className="cursor-pointer" onClick={() => navigateTo(`/trade/projects/${encodeURIComponent(searchParams.get("project") || "")}/studio${searchParams.get("board") ? `?board=${encodeURIComponent(searchParams.get("board") || "")}` : ""}`)}><FrenchText text={"Back to Project Studio"} /></Button>}
        </div>}
        {!shellCaptureMode && showHotspots && !exporting && (initialRoomReady || hotspotStatus === "error") && !sceneFailed && handoffStatus !== "loading" && handoffStatus !== "error" && handoffStatus !== "missing" && (objects.length === 0 || hotspotStatus !== "ready") && <div role={hotspotStatus === "error" ? "alert" : "status"} data-visualiser-hotspot-obstacle className="absolute inset-x-4 bottom-24 z-30 mx-auto flex max-w-md flex-col items-center gap-3 border border-border bg-background/95 px-4 py-3 text-center shadow-sm">
          <p className="text-sm text-muted-foreground">{objects.length === 0 ? frenchCopy("No pieces in this room — no furniture hotspots to display.") : hotspotStatus === "error" ? frenchCopy("Furniture hotspots couldn’t load. Your room and saved pieces are unchanged.") : frenchTemplate("Loading __MA_VALUE_0__ furniture hotspots…", [objects.length])}</p>
          {hotspotStatus === "error" && objects.length > 0 && <Button variant="outline" className="cursor-pointer" onClick={() => { setHotspotStatus("loading"); setHotspotEpoch(value => value + 1); }}><FrenchText text={"Retry hotspots"} /></Button>}
        </div>}
        {contextState === "restoring" && !sceneFailed && <div role="status" className="absolute inset-0 z-20 flex items-center justify-center bg-background/90 text-sm text-muted-foreground"><FrenchText text={"Restoring the 3D view… Your furniture layout is unchanged."} /></div>}
        {(sceneFailed || contextState === "failed") && <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-background/90">
          <p className="text-sm text-muted-foreground"><FrenchText text={"The 3D view stopped. Your furniture layout is unchanged."} /></p>
          <Button variant="outline" onClick={() => { setSceneFailed(false); setContextState("ready"); setCanvasEpoch((n) => n + 1); }}><FrenchText text={"Retry 3D view"} /></Button>
        </div>}
        <SceneErrorBoundary key={canvasEpoch} onError={handleSceneCrash}>
        <Suspense fallback={<CanvasLoader />}>
          <VisualiserCanvas
            photoCalibration={photoMode ? photoCalibration : null}
            workspaceCamera={workspaceCamera}
            roomBounds={activeProject?.state.bounds ?? DEFAULT_LAYOUT_BOUNDS}
            projectArchitecture={activeProject && activeProject.view !== "plan" ? { floorPlanUrl: activeProject.state.floorPlanUrl, columns: activeProject.state.columns } : null}
            onInitialReady={revealInitialRoom}
            onFurnitureProgress={setFurnitureProgress}
            captureHandle={captureHandle}
            onContextState={state => {
              setContextState(state);
              window.__lovableEvents?.track?.("project.studio_loading", { phase: "context", status: state === "ready" ? "ok" : state, duration_ms: roomLoadStarted.current === null ? 0 : performance.now() - roomLoadStarted.current, ...monitoringCounts.current });
            }}
            focusRef={focusRef}
            objects={canvasObjects}
            selectedId={shellCaptureMode ? null : selectedId}
            orbitEnabled={orbitEnabled}
            hasBackdrop={Boolean(backdropSrc)}
            featureWallFinish={featureWallFinishKey}
            onSelect={setSelectedId}
            onTransform={transformObject}
            onDragStateChange={(dragging) => setOrbitEnabled(!dragging)}
            onTextureParts={handleTextureParts}
            snapToGrid={snapToGrid}
            showGrid={!shellCaptureMode && showGrid}
            showLabels={!shellCaptureMode && showLabels}
            showHotspots={!shellCaptureMode && showHotspots && !exporting && hotspotStatus !== "error"}
            hotspotEpoch={hotspotEpoch}
            onHotspotStatus={handleHotspotStatus}
            onFindAlternatives={openAlternatives}
            depthOfField={depthOfField}
            pathTrace={!photoMode && pathTrace && (!activeProject || activeProject.view === "sandbox")}
            renderCheckpointKey={user ? `${user.id}:sandbox` : undefined}
            onRenderCheckpoint={(event) => {
              setCheckpointStatus(event);
              if (event.kind === "restored") toast.success(`Photoreal progress restored · ${event.samples} SPP`);
              else if (event.kind === "unavailable") toast.warning(frenchCopy("Render checkpoints unavailable. Keep this page open to retain progress."));
            }}
            frameCaptureRef={keepPhotorealGhost ? frameCaptureRef : undefined}
            onPathTraceSamples={setPtSamples}
            pathTraceQuality={ptQuality}
            pathTraceAdaptive={ptAdaptive}
            onPathTraceAdaptiveChange={setPtAdaptiveInfo}
            dofStrength={dofStrength}
            dofFocusSelected={dofFocusSelected}
            environmentSource={environmentSource}
            advancedRendering={advancedRendering}
            floorFinish={floorFinish}
            showRearWall={showRearWall}
            wallHeight={wallHeight}
            ceilingHeight={ceilingHeight}
            ceilingThickness={ceilingThickness}
            ceilingOpening={ceilingOpening}
            floorGlare={floorGlare}
            floorExtension={floorExtension}
            floorPatternScale={floorPatternScale}
            wallColor={wallColor}
            wallFinish={wallFinish}
            wallCustomHex={wallCustomHex}
            wallFinishIntensity={wallFinishIntensity}
            rugColor={rugColorKey}
            rugBorderColor={rugBorderColorKey}
            rugBorderThicknessMm={rugBorderThicknessMm}
            rugBorderTwistMm={rugBorderTwistMm}
            rugBorderRoughness={rugBorderRoughness}
            rugWeave={rugWeaveKey}
            rugPile={rugPile}
            rugLayout={rugLayout}
            showRug={!shellCaptureMode && showRug}
            backdropColor={backdropColor}
            backdropBrightness={backdropBrightness}
          />
        </Suspense>
        </SceneErrorBoundary>
        {photoMode && photoCalibration && <PhotoPerspectiveOverlay calibration={photoCalibration} bounds={activeProject?.state.bounds ?? DEFAULT_LAYOUT_BOUNDS} onChange={setPhotoCalibration} />}
      </div>


      {/* Header */}
      <div className="visualiser-canvas-heading pointer-events-none absolute left-0 right-0 top-0 z-20 flex items-start justify-between px-4 pt-4">
        <div>
          <h1 className="font-serif text-2xl text-foreground">{activeProject?.view === "axonometric" ? frenchCopy("3D Isometric View") : frenchCopy("Visualiser Sandbox")}</h1>
          <p className={cn(microLabel, "mt-2 text-muted-foreground")}>
            {projectName ? `${projectName} // ` : ""}<FrenchText text={"3D Spatial Composition // "} />{objects.length} / {MAX_OBJECTS} <FrenchText text={" Objects"} />{loadingProject ? frenchCopy(" // Loading specification…") : ""}
          </p>
        </div>
        <div className="pointer-events-auto flex flex-wrap justify-end gap-2">{shellCaptureMode ? <Button variant="outline" onClick={captureEmptyShell} disabled={exporting || !initialRoomReady || sceneFailed || contextState !== "ready"}>{exporting ? <Loader2 className="animate-spin" /> : <ImageUp />}<FrenchText text={"Use Empty Sandbox View"} /></Button> : <VisualiserClientShare objects={objects} projectId={projectId} projectName={projectName} room={() => ({ objects, depthOfField, dofStrength, dofFocusSelected, backdropDataUrl: backdropSrc, environmentSource, advancedRendering, floorFinish, showRearWall, wallHeight, ceilingHeight, ceilingThickness, ceilingOpening, floorGlare, wallColor, wallFinish, wallCustomHex, wallFinishIntensity, featureWallFinish: featureWallFinishKey, rugColor: rugColorKey, rugBorderColor: rugBorderColorKey, rugBorderThicknessMm, rugBorderTwistMm, rugBorderRoughness, rugWeave: rugWeaveKey, rugPile, rugWidth, rugDepth, rugOffsetX, rugOffsetZ, rugRotation, showRug, backdropColor, backdropBrightness })} />}</div>
      </div>

      {/* Inspector sidebar — reads the shared selection context */}
      {!shellCaptureMode && <VisualiserInspector sidebarActions={(!activeProject || activeProject.view === "sandbox") && <><input ref={roomPhotoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label={frenchCopy("Empty room photo")} onChange={e => { uploadBackdrop(e.target.files?.[0] ?? null, true); e.target.value = ""; }} /><Button variant="outline" size="sm" className="w-full gap-2" onClick={() => roomPhotoRef.current?.click()}><ImageUp className="h-4 w-4" /><FrenchText text={"Upload Empty Room Photo"} /></Button></>} onToggleLock={togglePositionLock} onFindAlternatives={openAlternatives} onRemove={removeObject} onScale={scaleObject} onRestore={restoreObject} nearestClearance={selectedClearance}>
        {selected && (<>
          <FinishComparison
            key={`${selected.instanceId}:${effectiveTarget}`}
            objects={objects} object={selected} target={effectiveTarget}
            targetName={targetLabel(effectiveTarget, partGroupLabels)}
            materials={isBondStreetStool(selected.id) ? (effectiveTarget === "upholstery" ? BOND_STREET_UPHOLSTERY_FINISHES : BOND_STREET_BASE_FINISHES) : filteredMaterials}
            onApply={material => { setPreviewMaterial(null); setObjects(current => applyComparedFinish(current, selected.instanceId, effectiveTarget, material)); }}
            renderRoom={(comparisonObjects, comparisonCamera, onReady) => <div className="relative h-full w-full">
              {backdropSrc && <img src={backdropSrc} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-contain" />}
              <Suspense fallback={<CanvasLoader />}><VisualiserCanvas
                objects={comparisonObjects} comparisonCamera={comparisonCamera} onInitialReady={onReady}
                onFurnitureProgress={progress => { if (progress.total > 0 && progress.remaining === 0) onReady(); }}
                workspaceCamera={workspaceCamera} photoCalibration={photoMode ? photoCalibration : null}
                roomBounds={activeProject?.state.bounds ?? DEFAULT_LAYOUT_BOUNDS}
                projectArchitecture={activeProject && activeProject.view !== "plan" ? { floorPlanUrl: activeProject.state.floorPlanUrl, columns: activeProject.state.columns } : null}
                isEditable={false} selectedId={null} orbitEnabled={!photoMode} hasBackdrop={Boolean(backdropSrc)}
                onSelect={() => {}} onTransform={() => {}} onDragStateChange={() => {}}
                showGrid={false} showLabels={false} showHotspots={false} depthOfField={false}
                environmentSource={environmentSource} advancedRendering={advancedRendering}
                featureWallFinish={featureWallFinishKey} floorFinish={floorFinish} floorExtension={floorExtension} floorPatternScale={floorPatternScale}
                showRearWall={showRearWall} wallHeight={wallHeight} ceilingHeight={ceilingHeight} ceilingThickness={ceilingThickness} ceilingOpening={ceilingOpening}
                floorGlare={floorGlare} wallColor={wallColor} wallFinish={wallFinish} wallCustomHex={wallCustomHex} wallFinishIntensity={wallFinishIntensity}
                rugColor={rugColorKey} rugBorderColor={rugBorderColorKey} rugBorderThicknessMm={rugBorderThicknessMm} rugBorderTwistMm={rugBorderTwistMm}
                rugBorderRoughness={rugBorderRoughness} rugWeave={rugWeaveKey} rugPile={rugPile} rugLayout={rugLayout} showRug={showRug}
                backdropColor={backdropColor} backdropBrightness={backdropBrightness}
              /></Suspense>
            </div>}
          />
          {activeProject && activeProject.view !== "plan" && <div className="mt-3 grid grid-cols-2 gap-2">{(["x", "y", "rotation"] as const).map(axis => <label key={axis} className="text-xs text-muted-foreground">{axis === "rotation" ? frenchCopy("Rotation (°)") : `${axis === "x" ? "X" : "Y"} (m)`}<input aria-label={frenchTemplate("Layout __MA_VALUE_0__", [axis])} type="number" step={axis === "rotation" ? 5 : 0.1} disabled={selected.positionLocked} value={axis === "rotation" ? Math.round(selected.rotation[1] * 180 / Math.PI) : Math.round(selected.position[axis === "x" ? 0 : 2] * 100) / 100} className="mt-1 w-full rounded-sm border border-border bg-background px-2 py-1 text-foreground" onChange={event => { const value = Number(event.target.value); if (Number.isFinite(value)) setObjects(current => patchLayoutItem(current, selected.instanceId, { [axis]: axis === "rotation" ? value * Math.PI / 180 : value }, activeProject.state.bounds)); }} /></label>)}</div>}
          <Button variant="ghost" size="sm" onClick={togglePositionLock} aria-pressed={Boolean(selected.positionLocked)} aria-label={frenchCopy("Lock object position")} className="mt-3 h-8 gap-2 px-0 text-[10px] uppercase text-muted-foreground">
            {selected.positionLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
            {selected.positionLocked ? frenchCopy("Position locked") : frenchCopy("Lock position")}
          </Button>
          <Suspense fallback={null}>
            <PieceAngleControls
              yaw={selected.rotation?.[1] ?? 0}
              onChange={(yaw) => setObjects(current => current.map(object => object.instanceId === selected.instanceId ? { ...object, rotation: [0, yaw, 0] } : object))}
            />
          </Suspense>
          {selected.glb_url && <Suspense fallback={null}>
              <ModelOrientationControls
                key={selected.instanceId}
                orientation={selected.modelOrientation}
                onChange={(modelOrientation) => setObjects(current => current.map(object => object.instanceId === selected.instanceId ? { ...object, modelOrientation } : object))}
                onReset={() => setObjects(current => current.map(object => object.instanceId === selected.instanceId ? resetModelOrientation(object) : object))}
              />
          </Suspense>}

          {isBondStreetStool(selected.id) ? (
            <div className="mt-5 border-t border-foreground/10 pt-4">
              <p className={cn(microLabel, "text-muted-foreground")}><FrenchText text={"Base Finish"} /></p>
              <div className="mt-3 flex flex-wrap gap-4">
                {BOND_STREET_BASE_FINISHES.map((material) => (
                  <button
                    key={material.id}
                    onClick={() => applyBondStreetFinish("base", material)}
                    className="w-20 shrink-0 text-left"
                    title={material.name}
                  >
                    <span
                      className={cn(
                        "block h-8 w-8",
                        (selected.baseMaterial?.id ?? BOND_STREET_BASE_FINISH.id) === material.id && "ring-1 ring-foreground ring-offset-2",
                      )}
                      style={{ backgroundColor: material.color }}
                    />
                    <span className="mt-2 block font-mono text-[8px] uppercase leading-3 tracking-[0.15em] text-muted-foreground">{material.name}</span>
                  </button>
                ))}
              </div>
              <p className={cn(microLabel, "mt-3 text-foreground")}>
                {(selected.baseMaterial ?? BOND_STREET_BASE_FINISH).name}
              </p>

              <div className="mt-5 flex items-center justify-between gap-3">
                <p className={cn(microLabel, "text-muted-foreground")}><FrenchText text={"Upholstery"} /></p>
                {selected.upholsteryMaterial && (
                  <button className={cn(microLabel, "text-muted-foreground hover:text-foreground")} onClick={() => applyBondStreetFinish("upholstery", null)}><FrenchText text={"Clear"} /></button>
                )}
              </div>
              <div className="mt-3 flex gap-4">
                {BOND_STREET_UPHOLSTERY_FINISHES.map((material) => (
                  <button key={material.id} onClick={() => applyBondStreetFinish("upholstery", material)} className="w-20 shrink-0 text-left" title={material.name}>
                    <img src={material.image_url ?? "/placeholder.svg"} alt="" className={cn("h-12 w-12 object-cover", selected.upholsteryMaterial?.id === material.id && "ring-1 ring-foreground ring-offset-2")} />
                    <span className="mt-2 block font-mono text-[8px] uppercase leading-3 tracking-[0.15em] text-muted-foreground">{material.name}</span>
                  </button>
                ))}
              </div>
              <p className={cn(microLabel, "mt-3 text-foreground")}>{selected.upholsteryMaterial?.name ?? frenchCopy("Neutral Matte · No Pattern")}</p>
            </div>
          ) : (
          <div className="mt-5 border-t border-foreground/10 pt-4">
            <div className="flex items-center justify-between gap-3">
              <p className={cn(microLabel, "text-muted-foreground")}><FrenchText text={"Material / Finish"} /></p>
              {hasAnyFinish(selected) && (
                <Button variant="ghost" size="sm" className={cn(microLabel, "h-auto px-0 py-1 text-muted-foreground hover:text-foreground")} onClick={clearFinishes}><FrenchText text={"Clear"} /></Button>
              )}
            </div>
            <div role="tablist" aria-label={frenchCopy("Finish part")} className="mt-3 flex flex-row items-center gap-2 overflow-x-auto whitespace-nowrap scrollbar-none pb-2">
              {availableTargets.map((value) => (
                <Button variant="ghost" size="sm"
                  key={value}
                  role="tab"
                  aria-selected={effectiveTarget === value}
                  onClick={() => setFinishTarget(value)}
                  className={cn(microLabel, "h-auto shrink-0 whitespace-nowrap px-0 py-1 text-left", effectiveTarget === value ? "text-foreground underline underline-offset-4" : "text-muted-foreground hover:text-foreground")}
                >
                  {targetLabel(value, partGroupLabels)}
                </Button>
              ))}
            </div>
            <PartMappingControl productId={selected.id} targets={availableTargets} labels={partGroupLabels} />
            <input
              value={materialSearch}
              onChange={(event) => setMaterialSearch(event.target.value)}
              placeholder={frenchCopy("Search finishes")}
              aria-label={frenchCopy("Search finishes")}
              className="mt-3 w-full border-b border-foreground/10 bg-transparent pb-2 text-xs outline-hidden placeholder:text-muted-foreground"
            />
            {catalogFinishCategories.length > 0 && (
              <div role="tablist" aria-label={frenchCopy("Catalogue finish category")} data-testid="catalog-finish-tabs" className="mt-3 flex flex-row items-center gap-3 overflow-x-auto whitespace-nowrap scrollbar-none pb-1">
                {["all", ...catalogFinishCategories].map((category) => (
                  <Button variant="ghost" size="sm" key={category} role="tab" aria-selected={finishCategory === category}
                    onClick={() => setFinishCategory(category)}
                    className={cn(microLabel, "h-auto shrink-0 px-0 py-1", finishCategory === category ? "text-foreground underline underline-offset-4" : "text-muted-foreground hover:text-foreground")}>
                    {category === "all" ? frenchTemplate("All catalogue (__MA_VALUE_0__)", [linkedMaterials?.length ?? 0]) : category}
                  </Button>
                ))}
              </div>
            )}
            <div data-testid="finish-swatches" className="mt-3 flex max-h-32 gap-3 overflow-x-auto pb-2">
              {filteredMaterials.slice(0, 24).map((material) => (
                <Button variant="ghost" key={material.id} aria-label={frenchTemplate("Apply __MA_VALUE_0__ to __MA_VALUE_1__", [material.name, targetLabel(effectiveTarget, partGroupLabels)])} onClick={() => applyMaterial(material)} onPointerEnter={() => setPreviewMaterial(material)} onPointerLeave={() => setPreviewMaterial(null)} onFocus={() => setPreviewMaterial(material)} onBlur={() => setPreviewMaterial(null)} className="h-auto w-16 shrink-0 flex-col items-center gap-0 px-0 py-1 text-center" title={`${material.brand_name} — ${material.name}${material.category ? ` · ${material.category}` : ""}`}>
                  {material.image_url
                    ? <img src={material.image_url} alt="" className={cn("h-10 w-10 rounded-full border border-foreground/10 object-cover", targetMaterial?.id === material.id && "ring-1 ring-foreground ring-offset-2")} />
                    : <span aria-hidden className={cn("block h-10 w-10 rounded-full border border-foreground/10", targetMaterial?.id === material.id && "ring-1 ring-foreground ring-offset-2")} style={{ backgroundColor: material.color ?? "var(--muted)" }} />}
                  <span className="mt-1 block w-full truncate font-mono text-[8px] uppercase tracking-[0.15em] text-foreground">{material.name}</span>
                  <span className="block w-full truncate font-mono text-[7px] uppercase tracking-[0.15em] text-muted-foreground">{material.material_type || material.category || frenchCopy("Finish")}</span>
                </Button>
              ))}
            </div>
            <p data-testid="active-finish" aria-live="polite" className={cn(microLabel, "mt-1 truncate text-foreground")}>{previewMaterial ? frenchTemplate("Previewing __MA_VALUE_0__ — click to apply", [previewMaterial.name]) : null}{!previewMaterial && (targetMaterial?.name ?? (effectiveTarget !== "all" && effectiveTarget !== "upholstery" && effectiveTarget !== "backrest" ? selected.material?.name : null) ?? frenchCopy("No finish applied"))}</p>
            <FinishPresets
              object={selected}
              onRestore={(preset) => {
                setObjects((current) => current.map((object) => object.instanceId === selected.instanceId
                  ? { ...object, material: preset.material, topMaterial: preset.topMaterial, baseMaterial: preset.baseMaterial, upholsteryMaterial: preset.upholsteryMaterial, partMaterials: preset.partMaterials ?? {} }
                  : object));
              }}
            />
          </div>
          )}
        </>)}
      </VisualiserInspector>}

      {/* Project Assets — pieces added from product pages, placeable into the layout */}
      {(activeProject?.view === "axonometric" || photoMode) && <ProjectAssetsDrawer anchorClassName="visualiser-assets-position" onPlace={placeInventoryAsset} />}

      {/* Sourcing tray */}
      {trayOpen && (
        <CatalogDrawer products={products} loading={loadingProducts} onAdd={addObject} onClose={() => setTrayOpen(false)} />
      )}

      <div data-testid="visualiser-toolbar" role="toolbar" aria-label={frenchCopy("Visualiser controls")} className="visualiser-floating-tools">
        <section className="visualiser-palette visualiser-build-palette" aria-label={frenchCopy("Build & surfaces")}>
          <div className="visualiser-build-row">
            <Button variant="studio-primary" className={cn(toolbarButton, "visualiser-primary-control")} onClick={() => setTrayOpen(value => !value)} aria-expanded={trayOpen}><Plus className="h-4 w-4" /><FrenchText text={"Add 3D Object"} /></Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className={toolbarButton} aria-label={frenchCopy("Room surfaces")}>
                  <Box className="mr-2 h-3.5 w-3.5" /> <FrenchText text={" Floor: "} />{floorFinish === "oak-chevron" ? frenchCopy("Oak Chevron") : floorFinish === "micro-cement" ? frenchCopy("Micro-Cement") : frenchCopy("Backdrop")}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side="top" className="max-h-[70vh] overflow-y-auto">
                <DropdownMenuLabel><FrenchText text={"Studio backdrop"} /></DropdownMenuLabel>
                <div className="px-2 py-1.5" onPointerDown={(e) => e.stopPropagation()}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {BACKDROP_SWATCHES.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        aria-label={frenchTemplate("Backdrop __MA_VALUE_0__", [c.label])}
                        title={c.label}
                        disabled={Boolean(backdropSrc)}
                        onClick={() => setBackdropColor(c.hex)}
                        className={cn("h-5 w-5 rounded-full border", (backdropColor ?? "#ffffff") === c.hex ? "border-primary ring-1 ring-primary" : "border-border", Boolean(backdropSrc) && "opacity-40")}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label={frenchCopy("Custom backdrop colour")}
                      title={frenchCopy("Custom backdrop colour")}
                      disabled={Boolean(backdropSrc)}
                      value={backdropColor ?? "#ffffff"}
                      onChange={(e) => setBackdropColor(normalizeHexColor(e.target.value) ?? backdropColor)}
                      className="h-5 w-5 cursor-pointer rounded-full border border-border bg-transparent p-0"
                    />
                  </div>
                  <div className="mb-1 mt-2 flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                    <span><FrenchText text={"Backdrop Brightness"} /></span>
                    <span>{backdropBrightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={backdropBrightness}
                    disabled={Boolean(backdropSrc)}
                    onChange={(e) => setBackdropBrightness(clampBackdropBrightness(Number(e.target.value)))}
                    aria-label={frenchCopy("Backdrop brightness")}
                    className="w-full accent-primary"
                  />
                  <p className="mt-1 text-[10px] text-muted-foreground"><FrenchText text={"50% = the colour as chosen; lower darkens, higher lightens."} /></p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuLabel><FrenchText text={"Floor finish"} /></DropdownMenuLabel>
                <DropdownMenuRadioGroup value={floorFinish} onValueChange={(value) => setFloorFinish(roomFloorFinish(value))}>
                  <DropdownMenuRadioItem value="oak-chevron"><FrenchText text={"Light Oak Chevron"} /></DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="micro-cement"><FrenchText text={"Premium Micro-Cement"} /></DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="none"><FrenchText text={"No Floor / Backdrop"} /></DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem checked={showRearWall} onCheckedChange={setShowRearWall}><FrenchText text={"Plaster Rear Wall"} /></DropdownMenuCheckboxItem>
                <div className="px-2 py-1.5" onPointerDown={(e) => e.stopPropagation()}>
                  <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                    <span><FrenchText text={"Wall Height"} /></span>
                    <span>{Math.round((WALL_FULL_HEIGHT_M * wallHeight) / 100 * 10) / 10} m</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={100}
                    step={5}
                    value={wallHeight}
                    onChange={(e) => setWallHeight(clampWallHeight(Number(e.target.value)))}
                    aria-label={frenchCopy("Wall height")}
                    className="w-full accent-primary"
                  />
                  <p className="mt-1 text-[10px] text-muted-foreground"><FrenchText text={"Lower the wall to frame the furniture display; 100% is the full-height cyclorama."} /></p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuLabel><FrenchText text={"Recessed ceiling"} /></DropdownMenuLabel>
                <div className="space-y-3 px-2 py-1.5" onPointerDown={(e) => e.stopPropagation()}>
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                      <span><FrenchText text={"Frame height"} /></span><span>{ceilingHeight === null ? frenchCopy("Auto · ") : ""}{(ceilingHeight ?? WALL_FULL_HEIGHT_M * wallHeight / 100 - 0.25).toFixed(2)} m</span>
                    </div>
                    <input type="range" {...CEILING_CONTROLS.height} value={ceilingHeight ?? WALL_FULL_HEIGHT_M * wallHeight / 100 - 0.25} disabled={!showRearWall || Boolean(backdrop || backdropDataUrl)} onChange={(e) => setCeilingHeight(clampCeilingHeight(Number(e.target.value)))} aria-label={frenchCopy("Ceiling frame height")} className="w-full accent-primary" />
                    <Button variant="ghost" size="sm" disabled={ceilingHeight === null} onClick={() => setCeilingHeight(null)} className="h-6 px-0 text-[10px]"><RotateCcw className="mr-1 h-3 w-3" /><FrenchText text={"Follow wall height"} /></Button>
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-muted-foreground"><span><FrenchText text={"Frame thickness"} /></span><span>{Math.round(ceilingThickness * 100)} <FrenchText text={" cm"} /></span></div>
                    <input type="range" min={CEILING_CONTROLS.thickness.min} max={CEILING_CONTROLS.thickness.max} step={CEILING_CONTROLS.thickness.step} value={ceilingThickness} disabled={!showRearWall || Boolean(backdrop || backdropDataUrl)} onChange={(e) => setCeilingThickness(clampCeilingThickness(Number(e.target.value)))} aria-label={frenchCopy("Ceiling frame thickness")} className="w-full accent-primary" />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-muted-foreground"><span><FrenchText text={"Opening size"} /></span><span>{ceilingOpening}%</span></div>
                    <input type="range" min={CEILING_CONTROLS.opening.min} max={CEILING_CONTROLS.opening.max} step={CEILING_CONTROLS.opening.step} value={ceilingOpening} disabled={!showRearWall || Boolean(backdrop || backdropDataUrl)} onChange={(e) => setCeilingOpening(clampCeilingOpening(Number(e.target.value)))} aria-label={frenchCopy("Ceiling opening size")} className="w-full accent-primary" />
                  </div>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuLabel><FrenchText text={"Wall colour"} /></DropdownMenuLabel>
                <DropdownMenuRadioGroup value={wallColor} onValueChange={(value) => setWallColor(roomWallColor(value))}>
                  {WALL_COLORS.map((c) => (
                    <DropdownMenuRadioItem key={c.key} value={c.key}>
                      <span className="mr-2 inline-block h-3 w-3 rounded-full border border-border align-middle" style={{ backgroundColor: c.hex }} />
                      {c.label}
                    </DropdownMenuRadioItem>
                  ))}
                  <DropdownMenuRadioItem value="custom">
                    <span className="mr-2 inline-block h-3 w-3 rounded-full border border-border align-middle" style={{ backgroundColor: wallColorHex("custom", wallCustomHex) }} />
                    <FrenchText text={"Custom colour…"} /></DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
                <div className="px-2 py-1.5" onPointerDown={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={wallColorHex("custom", wallCustomHex)}
                      onChange={(e) => applyCustomHex(e.target.value)}
                      aria-label={frenchCopy("Pick custom wall colour")}
                      className="h-7 w-8 shrink-0 cursor-pointer rounded-sm border border-border bg-transparent p-0.5"
                    />
                    <input
                      type="text"
                      value={customHexDraft}
                      onChange={(e) => applyCustomHex(e.target.value)}
                      placeholder="#f4efe7"
                      aria-label={frenchCopy("Custom wall colour hex")}
                      className="w-full rounded-sm border border-border bg-background px-2 py-1 font-mono text-[11px] uppercase"
                    />
                  </div>
                  <p className="mt-1 text-[10px] text-muted-foreground"><FrenchText text={"Any hex value — picking a colour also selects Custom."} /></p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuLabel><FrenchText text={"Wall finish"} /></DropdownMenuLabel>
                <DropdownMenuRadioGroup value={wallFinish} onValueChange={(value) => setWallFinish(roomWallFinish(value))}>
                  {WALL_FINISHES.map((f) => (
                    <DropdownMenuRadioItem key={f.key} value={f.key}>{f.label}</DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
                <div className="px-2 py-1.5" onPointerDown={(e) => e.stopPropagation()}>
                  <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                    <span><FrenchText text={"Finish Intensity"} /></span>
                    <span>{wallFinishIntensity}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={wallFinishIntensity}
                    onChange={(e) => setWallFinishIntensity(clampWallFinishIntensity(Number(e.target.value)))}
                    aria-label={frenchCopy("Wall finish intensity")}
                    className="w-full accent-primary"
                  />
                  <p className="mt-1 text-[10px] text-muted-foreground"><FrenchText text={"How strongly the plaster catches light — 100% is the finish as designed, lower goes matte."} /></p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem checked={showRug} onCheckedChange={setShowRug} disabled={floorFinish === "none"}><FrenchText text={"Show Rug"} /></DropdownMenuCheckboxItem>
                <DropdownMenuLabel className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground"><FrenchText text={"Rug colour"} /></DropdownMenuLabel>
                <DropdownMenuRadioGroup value={rugColorKey} onValueChange={(v) => setRugColorKey(toRugColor(v))}>
                  {RUG_COLORS.map((c) => (
                    <DropdownMenuRadioItem key={c.key} value={c.key} disabled={floorFinish === "none"}>
                      <span className="mr-2 inline-block h-3 w-3 rounded-full border border-border" style={{ backgroundColor: c.hex }} />
                      {c.label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
                <DropdownMenuLabel className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground"><FrenchText text={"Rug weave"} /></DropdownMenuLabel>
                <DropdownMenuRadioGroup value={rugWeaveKey} onValueChange={(v) => setRugWeaveKey(toRugWeave(v))}>
                  {RUG_WEAVES.map((w) => (
                    <DropdownMenuRadioItem key={w.key} value={w.key} disabled={floorFinish === "none"}>{w.label}</DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
                <div className="px-2 py-1.5" onPointerDown={(e) => e.stopPropagation()}>
                  <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                    <span><FrenchText text={"Rug Pile"} /></span>
                    <span>{rugPile}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={rugPile}
                    disabled={floorFinish === "none"}
                    onChange={(e) => setRugPile(clampRugPile(Number(e.target.value)))}
                    aria-label={frenchCopy("Rug pile depth")}
                    className="w-full accent-primary"
                  />
                  <p className="mt-1 text-[10px] text-muted-foreground"><FrenchText text={"0% is a low flat pile, 100% a deep plush texture. The rug shows when a floor is selected."} /></p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuSeparator />
                <div className="px-2 py-1.5" onPointerDown={(e) => e.stopPropagation()}>
                  <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                    <span><FrenchText text={"Floor Glare"} /></span>
                    <span>{floorGlare}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={floorGlare}
                    onChange={(e) => setFloorGlare(clampFloorGlare(Number(e.target.value)))}
                    aria-label={frenchCopy("Floor glare intensity")}
                    className="w-full accent-primary"
                  />
                  <p className="mt-1 text-[10px] text-muted-foreground"><FrenchText text={"Lower = matte floor, reflections fade; texture stays visible."} /></p>
                </div>
                <div className="px-2 py-1.5" onPointerDown={(e) => e.stopPropagation()}>
                  <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                    <span><FrenchText text={"Floor Beyond Room"} /></span>
                    <span>{floorExtension} m</span>
                  </div>
                  <input type="range" min={FLOOR_EXTENSION_MIN} max={FLOOR_EXTENSION_MAX} step={1} value={floorExtension}
                    onChange={(e) => setFloorExtension(clampFloorExtension(Number(e.target.value)))}
                    aria-label={frenchCopy("Floor extension beyond room")} className="w-full accent-primary" />
                  <p className="mt-1 text-[10px] text-muted-foreground"><FrenchText text={"How far the floor runs out of the open front; the camera can step back the same distance."} /></p>
                </div>
                <div className="px-2 py-1.5" onPointerDown={(e) => e.stopPropagation()}>
                  <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                    <span><FrenchText text={"Floor Pattern Size"} /></span>
                    <span>{floorPatternScale}%</span>
                  </div>
                  <input type="range" min={50} max={200} step={10} value={floorPatternScale}
                    onChange={(e) => setFloorPatternScale(clampFloorPatternScale(Number(e.target.value)))}
                    aria-label={frenchCopy("Floor pattern size")} className="w-full accent-primary" />
                  <p className="mt-1 text-[10px] text-muted-foreground"><FrenchText text={"Larger = wider planks / cement tiles in view."} /></p>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          <RugLayoutControls className={toolbarButton} width={rugWidth} depth={rugDepth} offsetX={rugOffsetX} offsetZ={rugOffsetZ} rotation={rugRotation} visible={showRug} disabled={floorFinish === "none" || Boolean(backdropSrc)} onWidthChange={setRugWidth} onDepthChange={setRugDepth} onOffsetXChange={setRugOffsetX} onOffsetZChange={setRugOffsetZ} onRotationChange={setRugRotation} onVisibleChange={setShowRug} />
          <FeatureWallControls className={toolbarButton} finish={featureWallFinishKey} disabled={Boolean(backdropSrc)} onChange={setFeatureWallFinishKey} />
          <MarbleSurfaceControls className={toolbarButton} tables={objects.filter((object) => Boolean(object.glb_url) && isCoffeeTable(object.product_name))} selectedId={selectedId} onSelect={setSelectedId} onChange={(id, marbleSurface) => setObjects((current) => current.map((object) => object.instanceId === id ? { ...object, marbleSurface } : object))} />
          </div>
          <div className="visualiser-scene-actions" role="group" aria-label={frenchCopy("Scene actions")}>
          <ProjectSnapshots
            className={toolbarButton}
            current={() => ({ objects, spacing, snapToGrid, showGrid, showLabels, depthOfField, dofStrength, dofFocusSelected, backdropDataUrl, environmentSource, advancedRendering, floorFinish, showRearWall, wallHeight, ceilingHeight, ceilingThickness, ceilingOpening, floorGlare, wallColor, wallFinish, wallCustomHex, wallFinishIntensity, featureWallFinish: featureWallFinishKey, rugColor: rugColorKey, rugBorderColor: rugBorderColorKey, rugBorderThicknessMm, rugBorderTwistMm, rugBorderRoughness, rugWeave: rugWeaveKey, rugPile, rugWidth, rugDepth, rugOffsetX, rugOffsetZ, rugRotation, showRug, backdropColor, backdropBrightness })}
            onLoad={(data) => {
              setSelectedId(null);
              setObjects(data.objects);
              setBackdrop(null);
              setBackdropDataUrl(data.backdropDataUrl ?? null);
              if (typeof data.spacing === "number") setSpacing(data.spacing);
              setSnapToGrid(data.snapToGrid === true);
              setShowGrid(data.showGrid !== false);
              setShowLabels(data.showLabels !== false);
              setDepthOfField(data.depthOfField === true);
              if (typeof data.dofStrength === "number") setDofStrength(Math.min(10, Math.max(1, data.dofStrength)));
              setDofFocusSelected(data.dofFocusSelected !== false);
              setEnvironmentSource(environmentSourcePref(data.environmentSource));
              setAdvancedRendering(clampAdvancedRendering(data.advancedRendering));
              setFloorFinish(roomFloorFinish(data.floorFinish));
              setShowRearWall(data.showRearWall !== false);
              setWallHeight(clampWallHeight(data.wallHeight));
              setCeilingHeight(clampCeilingHeight(data.ceilingHeight));
              setCeilingThickness(clampCeilingThickness(data.ceilingThickness));
              setCeilingOpening(clampCeilingOpening(data.ceilingOpening));
              setFloorGlare(clampFloorGlare(data.floorGlare));
              setWallColor(roomWallColor(data.wallColor));
              setWallFinish(roomWallFinish(data.wallFinish));
              const restoredHex = normalizeHexColor(data.wallCustomHex);
              setWallCustomHex(restoredHex ?? null);
              if (restoredHex) setCustomHexDraft(restoredHex);
              setWallFinishIntensity(clampWallFinishIntensity(data.wallFinishIntensity));
              setRugColorKey(toRugColor(data.rugColor));
              setRugBorderColorKey(toRugBorderColor(data.rugBorderColor));
              setRugBorderThicknessMm(clampRugBorderThicknessMm(data.rugBorderThicknessMm));
              setRugBorderTwistMm(clampRugBorderTwistMm(data.rugBorderTwistMm));
              setRugBorderRoughness(clampRugBorderRoughness(data.rugBorderRoughness));
              setRugWeaveKey(toRugWeave(data.rugWeave));
              setRugPile(clampRugPile(data.rugPile));
              setRugWidth(clampRugSize(data.rugWidth));
              setRugDepth(clampRugSize(data.rugDepth));
              setRugOffsetX(clampRugOffset(data.rugOffsetX));
              setRugOffsetZ(clampRugOffset(data.rugOffsetZ));
              setRugRotation(clampRugRotation(data.rugRotation));
              setShowRug(rugVisible(data.showRug));
              setFeatureWallFinishKey(toFeatureWallFinish(data.featureWallFinish));
              setBackdropColor(normalizeHexColor(data.backdropColor) ?? null);
              setBackdropBrightness(clampBackdropBrightness(data.backdropBrightness));
            }}
          />
            <Button variant="ghost" className={toolbarButton} onClick={() => fileRef.current?.click()}><ImageUp className="h-4 w-4" />{backdropSrc ? frenchCopy("Change Backdrop") : frenchCopy("Import Backdrop Prop")}</Button>
          </div>
        </section>
        <details className="visualiser-palette visualiser-lighting-palette" aria-label={frenchCopy("Lighting & camera")}>
          <summary><SlidersHorizontal className="h-4 w-4" /><span><FrenchText text={"Lighting & Camera"} /></span><ChevronDown className="visualiser-palette-chevron h-4 w-4" /></summary>
          <div className="visualiser-lighting-content">
            <div className="flex h-9 items-center justify-between px-3 text-xs">
              <label htmlFor="visualiser-dof"><FrenchText text={"Depth of Field"} /></label>
              <Switch id="visualiser-dof" checked={depthOfField} onCheckedChange={enabled => { if (enabled) setDofFocusSelected(true); setDepthOfField(enabled); }} />
            </div>
            {depthOfField && (
              <label className="flex h-9 items-center justify-between px-3 text-xs"><FrenchText text={"Focus"} /><select aria-label={frenchCopy("Focus mode")} className="max-w-40 bg-transparent text-right outline-hidden" value={dofFocusSelected ? "selected" : "centre"} onChange={event => setDofFocusSelected(event.target.value === "selected")}>
                  <option value="selected"><FrenchText text={"Clicked Piece"} /></option><option value="centre"><FrenchText text={"Centre"} /></option>
                </select>
              </label>
            )}
            {depthOfField && (
              <label className="visualiser-toolbar-blur flex items-center gap-2" title={frenchCopy("How softly the background is blurred")}>
                <span className={cn(microLabel, "text-muted-foreground")}><FrenchText text={"Blur"} /></span>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={0.1}
                  value={dofStrength}
                  onChange={(event) => setDofStrength(Number(event.target.value))}
                  className="h-1 w-24 cursor-pointer accent-primary"
                  aria-label={frenchCopy("Background blur strength")}
                />
                <span className={cn(microLabel, "w-8 tabular-nums text-muted-foreground")}>{dofStrength.toFixed(1)}</span>
              </label>
            )}

            <EnvironmentStatusChip environment={environmentSource} onChange={setEnvironmentSource} className={toolbarButton} />            <LocalExrButton className={toolbarButton} onLoaded={() => setEnvironmentSource("empty-room-exr")} />            <Button variant="ghost"
              className={cn(toolbarButton, pathTrace ? "border-primary text-primary" : "opacity-60")}
              onClick={togglePhotoreal}
              aria-pressed={pathTrace}
              title={frenchCopy("Offline-quality path tracing: real light bounces and reflections, refining while the camera is still")}
            >
              {/* Fixed-width counter: growing digits must never reflow the toolbar and resize the canvas (a resize restarts accumulation). */}
              <FrenchText text={"Photoreal Render: "} /><span className="inline-block min-w-[11ch] text-left tabular-nums">{pathTrace ? frenchTemplate("On · __MA_VALUE_0____MA_VALUE_1__ spp", [ptSamples, ptQuality.maxSamples ? `/${ptQuality.maxSamples}` : ""]) : frenchCopy("Off")}</span>
            </Button>
            <details className="visualiser-advanced-section">
              <summary><FrenchText text={"Advanced Rendering Options"} /><ChevronDown className="visualiser-palette-chevron h-4 w-4" /></summary>
              <div className="visualiser-advanced-content">
            <AdvancedRenderingOptions inline className={toolbarButton} settings={advancedRendering} onChange={setAdvancedRendering} environment={environmentSource} onEnvironmentChange={setEnvironmentSource} pathTrace={pathTrace} depthOfField={depthOfField} onDepthOfFieldChange={(enabled) => { if (enabled) setDofFocusSelected(true); setDepthOfField(enabled); }} dofStrength={dofStrength} onDofStrengthChange={setDofStrength} />

            <Button variant="ghost" className={toolbarButton} onClick={resetIndustrialRoom} title={frenchCopy("Clear any saved lighting file or room photo and restore the industrial room")}><RotateCcw className="h-4 w-4" /> <FrenchText text={" Reset Industrial Room"} /></Button>
            {pathTrace && (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className={cn(toolbarButton, "min-w-[17ch] justify-between")} aria-label={frenchCopy("Photoreal preset")}
                      title={frenchTemplate("Presets adapt samples and resolution to this device's graphics (__MA_VALUE_0__ performance). Walls, columns and mezzanine always stay in the render.", [GPU_TIER_LABEL[gpuTier]])}>
                      <FrenchText text={"Preset: "} />{activePhotorealPreset === "custom" ? frenchCopy("Custom") : PHOTOREAL_PRESET_LABEL[activePhotorealPreset]}
                      <span aria-hidden="true">▾</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" side="top" className="z-[90] w-72">
                    <DropdownMenuLabel className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                      <FrenchText text={"Graphics: "} />{GPU_TIER_LABEL[gpuTier]} <FrenchText text={" performance"} /></DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuRadioGroup value={activePhotorealPreset} onValueChange={(value) => {
                      if (value === "custom") return;
                      setPtSamples(0);
                      setPtQuality(photorealPreset(value as PhotorealPresetName, gpuTier, ptQuality.lightIntensity));
                    }}>
                      {(Object.keys(PHOTOREAL_PRESET_LABEL) as PhotorealPresetName[]).map((name) => {
                        const settings = photorealPresetSettings(name, gpuTier);
                        return (
                          <DropdownMenuRadioItem key={name} value={name}>
                            <span className="flex flex-col gap-0.5 py-0.5">
                              <span>{PHOTOREAL_PRESET_LABEL[name]}</span>
                              <span className="text-[10px] text-muted-foreground">
                                {sampleCountLabel(settings.maxSamples)} · {renderScaleLabel(settings.renderScale)} <FrenchText text={" resolution · "} />{previewScaleLabel(settings.previewScale)} <FrenchText text={" preview"} /></span>
                            </span>
                          </DropdownMenuRadioItem>
                        );
                      })}
                    </DropdownMenuRadioGroup>
                    <DropdownMenuSeparator />
                    <DropdownMenuCheckboxItem checked={ptAdaptive} onCheckedChange={(checked) => setPtAdaptive(checked === true)}>
                      <span className="flex flex-col gap-0.5 py-0.5">
                        <span><FrenchText text={"Adaptive sampling"} /></span>
                        <span className="text-[10px] text-muted-foreground">
                          <FrenchText text={"Measures render speed and adjusts samples and resolution to this GPU"} /></span>
                      </span>
                    </DropdownMenuCheckboxItem>
                    <DropdownMenuSeparator />
                    <div className="px-2 py-1.5 text-[10px] text-muted-foreground">
                      <div className="mb-0.5 uppercase tracking-[0.15em]">
                        <FrenchText text={"Active"} />{activePhotorealPreset === "custom" ? frenchCopy(" · custom settings") : ""}
                      </div>
                      <div className="tabular-nums text-foreground/80">{photorealQualitySummary(ptQuality)}</div>
                      {ptAdaptive && (
                        <div className="tabular-nums">{ptAdaptiveInfo ? adaptiveSummary(ptAdaptiveInfo) : frenchCopy("Adaptive: running at preset")}</div>
                      )}
                    </div>
                  </DropdownMenuContent>
                </DropdownMenu>
                <label className={cn(toolbarButton, "gap-1")} title={frenchCopy("Resolution used while the camera is moving")}>
                  <FrenchText text={"Preview"} /><select aria-label={frenchCopy("Preview quality")} className="bg-transparent outline-hidden" value={ptQuality.previewScale} onChange={(e) => setPtQuality({ previewScale: Number(e.target.value) })}>
                    <option value={0.15}><FrenchText text={"Draft"} /></option><option value={0.25}><FrenchText text={"Low"} /></option><option value={0.5}><FrenchText text={"Medium"} /></option><option value={1}><FrenchText text={"Full"} /></option>
                  </select>
                </label>
                <label className={cn(toolbarButton, "gap-1")} title={frenchCopy("Stop refining after this many samples")}>
                  <FrenchText text={"Samples"} /><select aria-label={frenchCopy("Final sample count")} className="bg-transparent outline-hidden" value={ptQuality.maxSamples} onChange={(e) => { setPtSamples(0); setPtQuality({ maxSamples: Number(e.target.value) }); }}>
                    <option value={64}>64</option><option value={256}>256</option><option value={512}>512</option><option value={1024}>1024</option><option value={2048}>2048</option><option value={0}><FrenchText text={"Unlimited"} /></option>
                  </select>
                </label>
                <label className={cn(toolbarButton, "gap-1")} title={frenchCopy("Final render resolution relative to the screen")}>
                  <FrenchText text={"Resolution"} /><select aria-label={frenchCopy("Render resolution")} className="bg-transparent outline-hidden" value={ptQuality.renderScale} onChange={(e) => { setPtSamples(0); setPtQuality({ renderScale: Number(e.target.value) }); }}>
                    <option value={0.5}>50%</option><option value={0.75}>75%</option><option value={1}>100%</option><option value={1.5}>150%</option><option value={2}>200%</option>
                  </select>
                </label>
                <label className={cn(toolbarButton, "gap-1")} title={frenchCopy("Key and environment lighting strength (100% = baseline)")}>
                  <FrenchText text={"Light"} /><input
                    type="range"
                    aria-label={frenchCopy("Lighting strength")}
                    min={0.2}
                    max={3}
                    step={0.01}
                    className="w-20 accent-current"
                    value={ptQuality.lightIntensity}
                    onChange={(e) => setPtQuality({ lightIntensity: Number(e.target.value) })}
                  />
                  <span className="tabular-nums">{Math.round(ptQuality.lightIntensity * 100)}%</span>
                </label>
              </>
            )}
              </div>
            </details>
          </div>
        </details>
        <div className="visualiser-palette visualiser-bottom-dock" role="group" aria-label={frenchCopy("Canvas guides & export")}>
            <Button variant="ghost"
              className={cn(toolbarButton, snapToGrid && "border-primary text-primary")}
              onClick={() => setSnapToGrid((value) => !value)}
              aria-pressed={snapToGrid}
              aria-label={frenchCopy("Snap Grid")}
              title={frenchCopy("Snap dragged pieces to a 0.25 m grid")}
            >
              <Grid2X2 className="h-4 w-4" /><span className="visualiser-dock-label"><FrenchText text={"Snap Grid"} /></span>
            </Button>
            <Button variant="ghost"
              className={cn(toolbarButton, showGrid ? "border-primary text-primary" : "opacity-60")}
              onClick={() => setShowGrid((value) => !value)}
              aria-pressed={showGrid}
              aria-label={frenchCopy("Show Grid")}
              title={frenchCopy("Show or hide the faint floor grid — hide it when using a room photo backdrop")}
            >
              <Box className="h-4 w-4" /><span className="visualiser-dock-label"><FrenchText text={"Show Grid"} /></span>
            </Button>
            <Button variant="ghost"
              className={cn(toolbarButton, showLabels ? "border-primary text-primary" : "opacity-60")}
              onClick={() => setShowLabels((value) => !value)}
              aria-pressed={showLabels}
              aria-label={frenchCopy("Show Labels")}
              title={frenchCopy("Show or hide the floating name labels and lock badges above pieces")}
            >
              <Tags className="h-4 w-4" /><span className="visualiser-dock-label"><FrenchText text={"Show Labels"} /></span>
            </Button>
            <Button variant="ghost"
              className={cn(toolbarButton, showHotspots ? "border-primary text-primary" : "opacity-60")}
              onClick={() => {
                window.__lovableEvents?.track?.("project.studio_loading", { phase: "hotspot_toggle", status: showHotspots ? "disabled" : "enabled", duration_ms: 0, piece_count: objects.length, hotspots_enabled: !showHotspots });
                setShowHotspots(value => !value);
              }}
              aria-pressed={showHotspots}
              aria-label={frenchCopy("Hotspots")}
              title={frenchCopy("Show or hide editorial alternative pins; they are always hidden during mockup export")}
            >
              <Plus className="h-4 w-4" /><span className="visualiser-dock-label"><FrenchText text={"Hotspots"} /></span>
            </Button>
            <Button variant="ghost" className={cn(toolbarButton, !keepPhotorealGhost && "opacity-60")}
              aria-label={frenchCopy("Keep photoreal ghost")} aria-pressed={keepPhotorealGhost}
              title={frenchCopy("Keep the last settled photoreal frame behind the interactive live view when Photoreal Render is off. The frame stays fixed as you edit or move the camera.")}
              onClick={() => {
                const enabled = !keepPhotorealGhost;
                setKeepPhotorealGhost(enabled);
                if (!enabled) setPhotorealGhost(null);
                try { localStorage.setItem(PHOTOREAL_GHOST_KEY, String(enabled)); } catch { /* storage unavailable */ }
              }}>
              <Ghost className="h-3.5 w-3.5" /> <span className="visualiser-dock-label"><FrenchText text={"Keep Ghost"} /></span>
            </Button>
          <span className="visualiser-dock-divider" />
          <Button variant="ghost" className={toolbarButton} onClick={cycleDepth} aria-label={frenchCopy("Depth Stack")} title={frenchCopy("Depth Stack")} disabled={!selected}><Layers className="h-4 w-4" /><span className="visualiser-dock-label"><FrenchText text={"Depth Stack"} /></span></Button>
          <span className="h-5 w-px bg-border" />
          <div className="flex items-center gap-1" aria-label={frenchCopy("Object spacing")}>
            <Button variant="ghost"
              className={toolbarButton}
              aria-label={frenchCopy("Decrease spacing")}
              disabled={spacing <= MIN_SLOT_SPACING}
              onClick={() => adjustSpacing(-SLOT_SPACING_STEP)}
            >
              −
            </Button>
            <span className={cn(microLabel, "min-w-14 text-center text-muted-foreground")} title={frenchCopy("Distance between pieces")}>
              {spacing.toFixed(1)} m
            </span>
            <Button variant="ghost"
              className={toolbarButton}
              aria-label={frenchCopy("Increase spacing")}
              disabled={spacing >= MAX_SLOT_SPACING}
              onClick={() => adjustSpacing(SLOT_SPACING_STEP)}
            >
              +
            </Button>
            <Button variant="ghost" className={toolbarButton} onClick={applySpacingToScene} aria-label={frenchCopy("Respace")} title={frenchCopy("Respace")} disabled={objects.length < 2}>
              <MoveHorizontal className="h-4 w-4" /><span className="visualiser-dock-label"><FrenchText text={"Respace"} /></span>
            </Button>
          </div>
          <span className="visualiser-dock-divider" />
          <Button variant="ghost" className={toolbarButton} aria-label={frenchCopy("Reset Canvas")} title={frenchCopy("Reset Canvas")} onClick={resetSandbox}><RotateCcw className="h-4 w-4" /></Button>
          <Button variant="ghost" className={toolbarButton} onClick={openWalkthrough} disabled={!objects.length} title={frenchCopy("Walkthrough & Video")}><LayoutGrid className="h-4 w-4" /><span className="visualiser-dock-label"><FrenchText text={"Walkthrough & Video"} /></span></Button>
          <Button variant="studio-primary" className={cn(toolbarButton, "visualiser-primary-control")} onClick={downloadPresentationMockup} disabled={exporting}><Download className="h-4 w-4" />{exporting ? frenchCopy("Exporting…") : frenchCopy("Export Mockup")}</Button>
        </div>
      </div>
      </div>

      <CuratedAlternativesDrawer
        active={alternativesActive}
        alternatives={alternatives}
        loading={loadingProducts}
        swappingId={swappingId}
        onClose={() => setAlternativesId(null)}
        onSwap={product => void swapAlternative(product)}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => uploadBackdrop(event.target.files?.[0] ?? null)}
      />
    </div>
    </VisualiserSelectionProvider>
  );
};

export default TradeVisualiser;

// Shares the literal with VisualiserCanvas on purpose — importing that module
// here would pull the whole three.js canvas into the main bundle.
const ENV_STATUS_EVENT = "ma-visualiser-env";

type EnvStatus = { source: EnvironmentSourcePref | "local"; exr?: "missing" | "unreadable" };

/** Confirms which HDRI source the Visualiser is using — the empty-room EXR when valid. */
function EnvironmentStatusChip({ environment, onChange, className }: { environment: EnvironmentSourcePref; onChange: (source: EnvironmentSourcePref) => void; className: string }) {
  const frenchCopy = useFrenchCopy();
  const [status, setStatus] = useState<EnvStatus | null>(null);
  useEffect(() => {
    const onStatus = (event: Event) => setStatus((event as CustomEvent<EnvStatus>).detail);
    window.addEventListener(ENV_STATUS_EVENT, onStatus);
    return () => window.removeEventListener(ENV_STATUS_EVENT, onStatus);
  }, []);
  const label = VISUALISER_ENVIRONMENTS.find((item) => item.value === environment)?.label ?? "Studio";
  const activeLabel = VISUALISER_ENVIRONMENTS.find((item) => item.value === status?.source)?.label ?? "Local";
  const title = !status ? "Choose an HDR environment" : status.source === environment
    ? `${activeLabel} lighting and reflections active`
    : `Selected: ${label}. Active: ${activeLabel}${status.exr ? " (fallback)" : ""}`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className={className} aria-label={frenchCopy("HDR environment")} title={title}>
          <FrenchText text={"HDR: "} />{label} <span aria-hidden="true">▾</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="end">
        <DropdownMenuRadioGroup value={environment} onValueChange={(value) => onChange(environmentSourcePref(value))}>
          {VISUALISER_ENVIRONMENTS.map((item) => <DropdownMenuRadioItem key={item.value} value={item.value}>{item.label}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
