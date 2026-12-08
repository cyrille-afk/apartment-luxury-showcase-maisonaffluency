import { useFrenchTemplate } from "@/components/FrenchText";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState, useRef, useCallback, useMemo, useEffect, lazy, Suspense } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useActiveProject } from "@/contexts/ActiveProjectContext";
import { buildVisualiserProposalStaging, sharedProposalPath, type LinkedProposalState, type VisualiserProposalItem } from "@/lib/viewingRoomVisualiser";
import { getViewingRoomProposalForVisualiser, publishVisualiserToProposal, getSharedViewingRoomProposal } from "@/lib/viewingRoomVisualiser.functions";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import { useTradeProducts } from "@/hooks/useTradeProducts";
import { CATEGORY_ORDER, SUBCATEGORY_MAP } from "@/lib/productTaxonomy";
import { Helmet } from "react-helmet-async";
import { useAuth } from "@/hooks/useAuth";
import { Link, useNavigate, useSearchParams } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { prepareAiRenderImages } from "@/lib/aiRenderImages";
import { AI_RENDER_DRAFT_KEY, compactAiRenderDraft, saveAiRenderDraft } from "@/lib/aiRenderDraft";
import { restoreProposalRenderDraft, type ProposalRenderDraft, type ProposalProduct } from "@/lib/proposalRenderDraft";
import { proposalSelectedFinishes } from "@/lib/viewingRoomProposalData";
import { ROOM_TYPES } from "@/lib/roomZone";
import type { ViewingRoomChoice } from "@/lib/viewingRoom";
import { useExportCurrency } from "@/lib/displayMoney";

/** Ensure image URLs are absolute so the AI gateway can fetch them */
const toAbsoluteUrl = (url: string | null | undefined): string | null => {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) return url;
  return `${window.location.origin}${url.startsWith("/") ? "" : "/"}${url}`;
};
import SectionHero from "@/components/trade/SectionHero";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import CloudUpload from "@/components/trade/CloudUpload";
import SourceUpload from "@/components/trade/SourceUpload";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Wand2, Paintbrush, Layers, RotateCcw, Download, ImagePlus, Inbox, CheckCircle2, Clock, ArrowRight, Save, Eye, EyeOff, PenTool, Search, FileInput, ExternalLink, Link2, X, Undo2, Redo2, Trash2, Upload, Timer, History, FolderKanban, Columns2 } from "lucide-react";
import { AiRenderHistoryPanel, type RenderHistoryProjectOption } from "@/components/trade/AiRenderHistoryPanel";
import { AiRenderCompareDialog } from "@/components/trade/AiRenderCompareDialog";
import { AiRenderPendingQueue, type PendingAxonometricRequest } from "@/components/trade/AiRenderPendingQueue";
import { AiRenderReferenceStyleControl } from "@/components/trade/AiRenderReferenceStyleControl";
import PublishResidenceFloorplan from "@/components/trade/PublishResidenceFloorplan";
import PublishStagedRender from "@/components/trade/PublishStagedRender";
import {
  DEFAULT_USE_LOCKED_REF_STYLE,
  findReferenceStyleForMode,
  resolveStyleReferencePayload,
  type SavedReferenceStyle,
} from "@/lib/aiRenderReferenceStyle";
import {
  EMPTY_SCOPED_BRIEF,
  hasActiveCreativeBrief,
  resolveBriefAfterSourceChange,
  restoreScopedBrief,
  type CreativeBriefOrigin,
  type ScopedCreativeBriefState,
} from "@/lib/aiRenderBrief";
import {
  extractRestorePayload,
  filterRenderHistoryByScope,
  isValidUuid,
  parseRenderMetadata,
  resolveComparePair,
  toggleCompareSelection,
  type AiRenderHistoryEntry,
  type ProjectScopeFilter,
  type QualityTier,
  type RenderHistoryKind,
} from "@/lib/aiRenderHistory";
const AxonometricSceneEditor = lazy(() => import("@/components/trade/AxonometricSceneEditor"));

const ProposalBuilder = lazy(() => import("@/components/trade/ProposalBuilder"));
import { MultiViewTurntable } from "@/components/trade/MultiViewTurntable";
import { extractInvokeErrorMessage } from "@/lib/edgeFunctionError";
import { AxonometricTearSheet } from "@/components/trade/AxonometricTearSheet";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { uniqueSessionVersions, removeSessionVersion, sessionImageKey } from "@/lib/aiRenderSessionHistory";
import {
  bakeAndUploadFilteredImage,
  bakeImageFiltersToDataUrl,
  downloadFilteredImage,
  effectiveRenderFilters,
  hasActiveRenderFilters,
  normalizeRenderFilters,
  normalizeRenderImageKey,
  renderFilterKey,
  renderFilterStyle,
  type RenderImageFilters,
} from "@/lib/renderImageFilters";

type Mode = "elevation_to_axo" | "section_to_axo" | "stylize" | "composite" | "3d_to_cad" | "cad_overlay";

interface SelectedProduct {
  product_name: string;
  brand_name: string;
  image_url: string;
  dimensions?: string;
  materials?: string;
}

interface GenerationResult {
  imageUrl: string;
  storedUrl: string | null;
  text: string;
  sourceProduct?: SelectedProduct | null;
  mode: Mode;
}

const STYLE_PRESETS = [
  { value: "photorealistic architectural rendering with warm natural lighting, high-end interior finishes", label: "Photorealistic" },
  { value: "elegant watercolor architectural illustration with soft washes and fine line work", label: "Watercolor" },
  { value: "clean minimal architectural line drawing with subtle shadows and muted tones", label: "Minimal Line" },
  { value: "luxurious editorial interior photography style with dramatic lighting and rich textures", label: "Editorial Luxury" },
  { value: "contemporary Scandinavian design with light wood, white walls, and soft daylight", label: "Scandinavian" },
];

const AXONOMETRIC_DRAFT_KEY = AI_RENDER_DRAFT_KEY;
const VIZ_BRIEF_INCOMING_KEY = "maf:axonometric:incoming-brief";

const readSavedDraft = () => {
  if (typeof window === "undefined") return null;
  try {
    const parsed = JSON.parse(localStorage.getItem(AXONOMETRIC_DRAFT_KEY) || "null");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? compactAiRenderDraft(parsed) : null;
  } catch {
    return null;
  }
};

const clearSavedDraft = () => {
  try {
    localStorage.removeItem(AXONOMETRIC_DRAFT_KEY);
  } catch {
    // no-op
  }
};

const resetWithFreshSourceImage = (
  url: string | null,
  setSourceImage: (url: string | null) => void,
  setResult: (result: GenerationResult | null) => void,
  setHistory: (history: GenerationResult[]) => void,
  setLockedLayoutUrl: (url: string | null) => void,
) => {
  setSourceImage(url);
  setResult(null);
  setHistory([]);
  setLockedLayoutUrl(null);
};



const ProductPicker = ({
  search,
  onSelect,
  selectedProduct,
  category,
  subcategory,
  brand,
}: {
  search: string;
  onSelect: (product: SelectedProduct) => void;
  selectedProduct: SelectedProduct | null;
  category?: string;
  subcategory?: string;
  brand?: string;
}) => {
  const { allProducts: allTradeProds } = useTradeProducts();
  const products = useMemo(() => {
    let all = allTradeProds.filter((p) => p.image_url);
    if (category) all = all.filter((p) => p.category === category);
    if (subcategory) all = all.filter((p) => p.subcategory === subcategory);
    if (brand) all = all.filter((p) => p.brand_name === brand || (p as any).reedition_by === brand);
    // Keyword search
    if (search.trim()) {
      const q = search.toLowerCase();
      all = all.filter(
        (p) =>
          p.product_name.toLowerCase().includes(q) ||
          p.brand_name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.subcategory && p.subcategory.toLowerCase().includes(q)) ||
          (p.materials && p.materials.toLowerCase().includes(q)) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    // When a brand/category/subcategory filter is active, show all matches
    // (scrollable container handles overflow). Only cap unfiltered keyword
    // searches so the grid doesn't render the whole catalog.
    const filtered = !!(category || subcategory || brand);
    return filtered ? all : all.slice(0, 48);
  }, [allTradeProds, search, category, subcategory, brand]);

  if (products.length === 0) {
    return <p className="font-body text-xs text-muted-foreground py-4 text-center"><FrenchText text={"No products found"} /></p>;
  }

  return (
    <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto">
      {products.map((p) => (
        <button
          key={p.id}
          onClick={() => p.image_url && onSelect({
            product_name: p.product_name,
            brand_name: p.brand_name,
            image_url: p.image_url!,
            dimensions: p.dimensions,
            materials: p.materials,
          })}
          className={`rounded border overflow-hidden text-left transition-all ${
            selectedProduct?.image_url === p.image_url ? "border-foreground ring-1 ring-foreground" : "border-border hover:border-foreground/30"
          }`}
          title={`${p.product_name} — ${p.brand_name}${p.dimensions ? ` — ${p.dimensions}` : ""}`}
        >
          <img src={p.image_url!} alt={p.product_name} className="w-full aspect-square object-cover" />
          <div className="px-1 py-0.5">
            <p className="font-body text-[9px] text-foreground truncate">{p.product_name}</p>
            <p className="font-body text-[8px] text-muted-foreground truncate">{p.brand_name}</p>
          </div>
        </button>
      ))}
    </div>
  );
};

/** Category + Subcategory + Brand filter row */
const CategoryFilterBar = ({
  category,
  subcategory,
  brand,
  onCategoryChange,
  onSubcategoryChange,
  onBrandChange,
}: {
  category: string;
  subcategory: string;
  brand: string;
  onCategoryChange: (v: string) => void;
  onSubcategoryChange: (v: string) => void;
  onBrandChange: (v: string) => void;
}) => {
  const subcategories = category ? (SUBCATEGORY_MAP[category] || []) : [];
  const { brands } = useTradeProducts();
  return (
    <div className="flex flex-wrap gap-1.5">
      <select
        value={category}
        onChange={(e) => { onCategoryChange(e.target.value); onSubcategoryChange(""); }}
        className="flex-1 min-w-[100px] border border-border rounded-md px-2 py-1.5 font-body text-xs bg-background text-foreground focus:outline-hidden focus:ring-1 focus:ring-foreground/20"
      >
        <option value=""><FrenchText text={"All Categories"} /></option>
        {CATEGORY_ORDER.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
      {subcategories.length > 0 && (
        <select
          value={subcategory}
          onChange={(e) => onSubcategoryChange(e.target.value)}
          className="flex-1 min-w-[100px] border border-border rounded-md px-2 py-1.5 font-body text-xs bg-background text-foreground focus:outline-hidden focus:ring-1 focus:ring-foreground/20"
        >
          <option value=""><FrenchText text={"All "} />{category}</option>
          {subcategories.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      )}
      <select
        value={brand}
        onChange={(e) => onBrandChange(e.target.value)}
        className="flex-1 min-w-[100px] border border-border rounded-md px-2 py-1.5 font-body text-xs bg-background text-foreground focus:outline-hidden focus:ring-1 focus:ring-foreground/20"
      >
        <option value=""><FrenchText text={"All Brands"} /></option>
        {brands.map((b) => (
          <option key={b} value={b}>{b}</option>
        ))}
      </select>
    </div>
  );
};

const TradeAxonometricWorkspace = () => {
  const { language } = usePublicLanguage();
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const activeProject = useActiveProject();
  const { user, isAdmin, rolesLoaded } = useAuth();
  const exportCurrency = useExportCurrency();
  const [searchParams, setSearchParams] = useSearchParams();
  const loadProposal = useServerFn(getViewingRoomProposalForVisualiser);
  const publishToProposal = useServerFn(publishVisualiserToProposal);
  const loadSharedProposal = useServerFn(getSharedViewingRoomProposal);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const savedDraftRef = useRef<any>(readSavedDraft());
  const rawProposalId = searchParams.get("proposalId");
  const proposalId = isValidUuid(rawProposalId) ? rawProposalId : null;
  const rawProjectId = searchParams.get("project");
  const urlProjectId = isValidUuid(rawProjectId) ? rawProjectId : null;
  const [standaloneProposal, setStandaloneProposal] = useState<LinkedProposalState | null>(null);
  const [lockedProposalItems, setLockedProposalItems] = useState<VisualiserProposalItem[]>([]);
  const linkedProposal = activeProject?.linkedProposal ?? standaloneProposal;
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    urlProjectId ??
      (isValidUuid(activeProject?.state.projectId) ? activeProject.state.projectId : null) ??
      (isValidUuid(savedDraftRef.current?.selectedProjectId) ? savedDraftRef.current.selectedProjectId : null),
  );
  const [historyScope, setHistoryScope] = useState<ProjectScopeFilter>(selectedProjectId ?? "all");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [deletingHistoryId, setDeletingHistoryId] = useState<string | null>(null);

  useEffect(() => {
    if (!urlProjectId) return;
    setSelectedProjectId(urlProjectId);
    setHistoryScope(urlProjectId);
  }, [urlProjectId]);

  const initialSourceImage = activeProject?.state.floorPlanUrl || savedDraftRef.current?.sourceImage || null;
  const initialScopedBrief = useMemo(
    () => restoreScopedBrief(savedDraftRef.current, initialSourceImage),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [sourceImage, setSourceImage] = useState<string | null>(initialSourceImage);
  useEffect(() => {
    if (!activeProject?.state.floorPlanUrl) return;
    setSourceImage(activeProject.state.floorPlanUrl);
    setScopedBrief((prev) => resolveBriefAfterSourceChange(prev, activeProject.state.floorPlanUrl || null));
  }, [activeProject?.state.floorPlanUrl]);
  useEffect(() => {
    const effectiveId = proposalId || activeProject?.linkedProposal?.proposalId;
    if (!effectiveId || !rolesLoaded || !isAdmin) return;
    let cancelled = false;
    void (async () => {
      const payload = await loadProposal({ data: { proposalId: effectiveId } });
      if (cancelled) return;
      const staged = buildVisualiserProposalStaging(payload);
      setStandaloneProposal(staged.linkedProposal);
      setLockedProposalItems(payload.items);
      if (staged.floorPlanUrl) {
        setSourceImage(staged.floorPlanUrl);
        setScopedBrief(EMPTY_SCOPED_BRIEF);
      }
    })().catch(() => {
      if (!cancelled) toast({ title: frenchCopy("Could not load linked proposal"), variant: "destructive" });
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proposalId, activeProject?.linkedProposal?.proposalId, rolesLoaded, isAdmin]);
  const [mode, setMode] = useState<Mode>(savedDraftRef.current?.mode || "elevation_to_axo");
  const [style, setStyle] = useState(savedDraftRef.current?.style || STYLE_PRESETS[0].value);
  const [overlayImages, setOverlayImages] = useState<string[]>(Array.isArray(savedDraftRef.current?.overlayImages) ? savedDraftRef.current.overlayImages : []);
  const [cadBlocks, setCadBlocks] = useState<string[]>(Array.isArray(savedDraftRef.current?.cadBlocks) ? savedDraftRef.current.cadBlocks : []);
  const [technicalDrawingUrl, setTechnicalDrawingUrl] = useState<string | null>(savedDraftRef.current?.technicalDrawingUrl || null);
  const [productSearch, setProductSearch] = useState("");
  const [cadProductSearch, setCadProductSearch] = useState("");
  const [compositeProductSearch, setCompositeProductSearch] = useState("");
  const [pickerCategory, setPickerCategory] = useState("");
  const [pickerSubcategory, setPickerSubcategory] = useState("");
  const [pickerBrand, setPickerBrand] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<SelectedProduct | null>(savedDraftRef.current?.selectedProduct || null);
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<GenerationResult | null>(savedDraftRef.current?.result || null);
  const [history, setHistory] = useState<GenerationResult[]>(uniqueSessionVersions(Array.isArray(savedDraftRef.current?.history) ? savedDraftRef.current.history : []));
  const [historyIndex, setHistoryIndex] = useState(-1); // -1 = no history navigated
  const [activeRequestId, setActiveRequestId] = useState<string | null>(savedDraftRef.current?.activeRequestId || null);
  const [adminNotes, setAdminNotes] = useState(savedDraftRef.current?.adminNotes || "");
  const [scopedBrief, setScopedBrief] = useState<ScopedCreativeBriefState>(initialScopedBrief);
  const activeBrief = scopedBrief.brief;
  const clearBriefState = useCallback(() => {
    setScopedBrief(EMPTY_SCOPED_BRIEF);
  }, []);
  const setBoundBrief = useCallback(
    (brief: Record<string, string>, boundSourceUrl: string | null, origin: CreativeBriefOrigin) => {
      setScopedBrief(hasActiveCreativeBrief(brief) ? { brief, sourceUrl: boundSourceUrl, origin } : EMPTY_SCOPED_BRIEF);
    },
    [],
  );
  const [showQueue, setShowQueue] = useState(true);
  const [deletingRequestId, setDeletingRequestId] = useState<string | null>(null);
  const [galleryTitle, setGalleryTitle] = useState(savedDraftRef.current?.galleryTitle || "");
  const [galleryDesc, setGalleryDesc] = useState(savedDraftRef.current?.galleryDesc || "");
  const [savingToGallery, setSavingToGallery] = useState(false);
  const [showSceneEditor, setShowSceneEditor] = useState(false);
  const [showDrafts, setShowDrafts] = useState(false);
  const [show3dSubmit, setShow3dSubmit] = useState(false);
  const [model3dUrl, setModel3dUrl] = useState<string | null>(savedDraftRef.current?.model3dUrl || null);
  const [model3dProjectName, setModel3dProjectName] = useState(savedDraftRef.current?.model3dProjectName || "");
  const [model3dNotes, setModel3dNotes] = useState(savedDraftRef.current?.model3dNotes || "");
  const [submitting3dModel, setSubmitting3dModel] = useState(false);
  const [showProposal, setShowProposal] = useState<boolean>(
    Boolean(savedDraftRef.current?.showProposal && savedDraftRef.current?.result),
  );
  const [emptyRoomUrl, setEmptyRoomUrl] = useState<string | null>(savedDraftRef.current?.emptyRoomUrl || null);
  const [emptyRoomSourceUrl, setEmptyRoomSourceUrl] = useState<string | null>(savedDraftRef.current?.emptyRoomSourceUrl || null);
  const [emptyRoomGenerating, setEmptyRoomGenerating] = useState(false);
  const [emptyRoomError, setEmptyRoomError] = useState<string | null>(null);
  const [proposalDraft, setProposalDraft] = useState<ProposalRenderDraft | null>(savedDraftRef.current?.proposalDraft ?? null);
  const proposalSourceKey = JSON.stringify([user?.id, linkedProposal?.proposalId ?? selectedProjectId, result?.storedUrl || result?.imageUrl]);
  const restoredProposalDraft = restoreProposalRenderDraft(proposalDraft, proposalSourceKey);
  const waitingForLinkedProposal = Boolean(proposalId && !linkedProposal);
  useEffect(() => {
    if (!result && showProposal) setShowProposal(false);
  }, [result, showProposal]);
  const lockedProposalProducts = useMemo<ProposalProduct[] | undefined>(() => linkedProposal && lockedProposalItems.length ? lockedProposalItems.map(item => ({
    id: item.slot_id, product_id: item.product_id, product_name: item.product_name,
    brand_name: item.brand_name ?? "", image_url: item.image_url ?? "",
    ...(item.dimensions ? { dimensions: item.dimensions } : {}),
    selected_finishes: proposalSelectedFinishes(item).map(finish => ({ axis: finish.label, name: finish.name, image_url: finish.image_url })),
  })) : undefined, [linkedProposal?.proposalId, lockedProposalItems]);
  const [savingRefStyle, setSavingRefStyle] = useState(false);
  const [deletingRefStyle, setDeletingRefStyle] = useState(false);
  const [useLockedRefStyle, setUseLockedRefStyle] = useState(DEFAULT_USE_LOCKED_REF_STYLE);
  const [qualityTier, setQualityTier] = useState<"draft" | "standard" | "premium">(savedDraftRef.current?.qualityTier || "standard");
  const [preloadedFavoriteProductIds, setPreloadedFavoriteProductIds] = useState<string[]>(Array.isArray(savedDraftRef.current?.preloadedFavoriteProductIds) ? savedDraftRef.current.preloadedFavoriteProductIds : []);
  const [lockedLayoutUrl, setLockedLayoutUrl] = useState<string | null>(null);
  const [lightingStrength, setLightingStrength] = useState(savedDraftRef.current?.lightingStrength || 80);

  // AI dialogue state
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiSending, setAiSending] = useState(false);
  const [aiHistory, setAiHistory] = useState<{ role: "user" | "ai"; text: string; imageUrl?: string }[]>([]);
  const aiChatRef = useRef<HTMLDivElement>(null);
  const [aiAttachedProduct, setAiAttachedProduct] = useState<SelectedProduct | null>(null);
  const [aiProductPickerOpen, setAiProductPickerOpen] = useState(false);
  const [aiProductSearch, setAiProductSearch] = useState("");
  const [aiTextureUrl, setAiTextureUrl] = useState<string | null>(null);
  const [aiTextureLabel, setAiTextureLabel] = useState<string | null>(null);
  const [aiTextureUploading, setAiTextureUploading] = useState(false);
  const [aiTexturePickerOpen, setAiTexturePickerOpen] = useState(false);
  const textureInputRef = useRef<HTMLInputElement>(null);
  const draftRestoredRef = useRef(false);

  // Wallcovering products from platform catalog
  const { allProducts: allTradeProdsWall } = useTradeProducts();
  const wallcoveringProducts = useMemo(() => {
    return allTradeProdsWall.filter(
      (p) => p.subcategory === "Wallcoverings" && p.image_url
    );
  }, [allTradeProdsWall]);

  // CSS filter state
  const [brightness, setBrightness] = useState(savedDraftRef.current?.brightness || 100);
  const [contrast, setContrast] = useState(savedDraftRef.current?.contrast || 100);
  const [saturation, setSaturation] = useState(savedDraftRef.current?.saturation || 100);
  const [warmth, setWarmth] = useState(savedDraftRef.current?.warmth || 0);
  const [bakedFilterKeys, setBakedFilterKeys] = useState<Map<string, string>>(() => new Map());
  const imageFilters = useMemo<RenderImageFilters>(
    () => normalizeRenderFilters({ brightness, contrast, saturation, warmth }),
    [brightness, contrast, saturation, warmth],
  );
  const markUrlBaked = useCallback((url: string | null | undefined, key: string) => {
    const normalized = normalizeRenderImageKey(url);
    if (!normalized) return;
    setBakedFilterKeys((prev) => {
      if (prev.get(normalized) === key) return prev;
      const next = new Map(prev);
      next.set(normalized, key);
      return next;
    });
  }, []);
  const filtersForUrl = useCallback(
    (url: string | null | undefined) => effectiveRenderFilters(url, imageFilters, bakedFilterKeys),
    [imageFilters, bakedFilterKeys],
  );

  useEffect(() => {
    const hasWork = !!(
      sourceImage ||
      result ||
      activeRequestId ||
      selectedProduct ||
      overlayImages.length ||
      technicalDrawingUrl ||
      model3dUrl ||
      model3dProjectName.trim() ||
      model3dNotes.trim() ||
      galleryTitle.trim() ||
      galleryDesc.trim()
    );

    if (!hasWork) {
      clearSavedDraft();
      return;
    }

    try {
      saveAiRenderDraft(localStorage, {
        savedAt: Date.now(),
        selectedProjectId,
        sourceImage,
        mode,
        style,
        overlayImages,
        cadBlocks,
        technicalDrawingUrl,
        selectedProduct,
        result,
        history: history.slice(0, 8),
        emptyRoomUrl,
        emptyRoomSourceUrl,
        proposalDraft,
        showProposal: showProposal && !!result,
        activeRequestId,
        adminNotes,
        activeBrief,
        activeBriefSourceUrl: scopedBrief.sourceUrl,
        activeBriefOrigin: scopedBrief.origin,
        galleryTitle,
        galleryDesc,
        model3dUrl,
        model3dProjectName,
        model3dNotes,
        qualityTier,
        preloadedFavoriteProductIds,
        lockedLayoutUrl,
        lightingStrength,
        brightness,
        contrast,
        saturation,
        warmth,
      });
    } catch {
      // If storage quota is full, keep the UI running rather than interrupting the render.
    }
  }, [selectedProjectId, sourceImage, mode, style, overlayImages, cadBlocks, technicalDrawingUrl, selectedProduct, result, history, emptyRoomUrl, emptyRoomSourceUrl, proposalDraft, showProposal, activeRequestId, adminNotes, activeBrief, scopedBrief.sourceUrl, scopedBrief.origin, galleryTitle, galleryDesc, model3dUrl, model3dProjectName, model3dNotes, qualityTier, preloadedFavoriteProductIds, lockedLayoutUrl, lightingStrength, brightness, contrast, saturation, warmth]);

  useEffect(() => {
    if (draftRestoredRef.current) return;
    draftRestoredRef.current = true;
    if (!linkedProposal && !proposalId && savedDraftRef.current && (sourceImage || result || activeRequestId || model3dUrl || model3dProjectName)) {
      toast({ title: frenchCopy("AI Render Studio work restored") });
    }
  }, [linkedProposal, proposalId, activeRequestId, model3dProjectName, model3dUrl, result, sourceImage, toast]);

  useEffect(() => {
    const linked = linkedProposal;
    if (!linked) return;
    if (!galleryTitle.trim()) setGalleryTitle(`${linked.residenceName} · ${linked.tierName}`);
  }, [linkedProposal, galleryTitle]);

  // Concierge hand-off: prefill from a `prepare_visualization_brief` proposal
  // dropped into sessionStorage by VisualizationBriefCard. Consume once on mount.
  useEffect(() => {
    const consumeIncomingBrief = () => {
    let raw: string | null = null;
    try { raw = sessionStorage.getItem(VIZ_BRIEF_INCOMING_KEY); } catch { return; }
    if (!raw) return;
    try { sessionStorage.removeItem(VIZ_BRIEF_INCOMING_KEY); } catch { /* ignore */ }
    let brief: Record<string, unknown>;
    try { brief = JSON.parse(raw); } catch { return; }
    if (!brief || typeof brief !== "object") return;

    if (typeof brief.mode === "string") setMode(brief.mode as Mode);
    if (typeof brief.style_preset === "string") {
      const preset = STYLE_PRESETS.find((s) => s.label === brief.style_preset);
      if (preset) setStyle(preset.value);
    }
    const nextBrief: Record<string, string> = {};
    if (typeof brief.brief_notes === "string" && brief.brief_notes.trim()) nextBrief.briefNotes = brief.brief_notes.trim();
    if (typeof brief.room_label === "string" && brief.room_label.trim()) nextBrief.roomType = brief.room_label.trim();
    if (typeof brief.style_preset === "string" && brief.style_preset.trim()) nextBrief.styleDirection = brief.style_preset.trim();
    if (typeof brief.title === "string" && brief.title.trim()) nextBrief.title = brief.title.trim();
    const incomingSourceUrl =
      typeof brief.source_image_url === "string" && /^https?:\/\//.test(brief.source_image_url)
        ? brief.source_image_url
        : null;
    if (Object.keys(nextBrief).length) {
      setScopedBrief((prev) => ({
        brief: { ...prev.brief, ...nextBrief },
        sourceUrl: incomingSourceUrl,
        origin: "concierge",
      }));
    }
    if (Array.isArray(brief.pick_ids) && brief.pick_ids.length) {
      setPreloadedFavoriteProductIds(brief.pick_ids.filter((id: unknown) => typeof id === "string"));
    }
    if (Array.isArray(brief.overlay_image_urls) && brief.overlay_image_urls.length) {
      setOverlayImages(brief.overlay_image_urls.filter((url: unknown) => typeof url === "string" && /^https?:\/\//.test(url)).slice(0, 5));
    }
    if (incomingSourceUrl) {
      setSourceImage(incomingSourceUrl);
    }
    toast({ title: frenchCopy("Concierge brief loaded"), description: frenchCopy("Brief and product overlays are ready. Add a source image if needed, then generate from this page.") });
    };
    consumeIncomingBrief();
    window.addEventListener("maf:axonometric:brief-ready", consumeIncomingBrief);
    return () => window.removeEventListener("maf:axonometric:brief-ready", consumeIncomingBrief);
  }, [toast]);

  // Rate-limit cooldown timer + auto-retry queue
  const COOLDOWN_SECONDS = 45;
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const pendingRetryRef = useRef<(() => void) | null>(null);
  const [hasPendingRetry, setHasPendingRetry] = useState(false);

  const queueRetry = useCallback((fn: () => void) => {
    pendingRetryRef.current = fn;
    setHasPendingRetry(true);
  }, []);

  const cancelRetry = useCallback(() => {
    pendingRetryRef.current = null;
    setHasPendingRetry(false);
  }, []);

  const startCooldown = useCallback((retryFn?: () => void) => {
    setCooldownUntil(Date.now() + COOLDOWN_SECONDS * 1000);
    if (retryFn) queueRetry(retryFn);
  }, [queueRetry]);

  const isCoolingDown = cooldownRemaining > 0;

  useEffect(() => {
    if (!cooldownUntil) {
      setCooldownRemaining(0);
      // Cooldown just ended — fire pending retry
      if (pendingRetryRef.current) {
        const fn = pendingRetryRef.current;
        pendingRetryRef.current = null;
        setHasPendingRetry(false);
        fn();
      }
      return;
    }
    const tick = () => {
      const left = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      setCooldownRemaining(left);
      if (left <= 0) setCooldownUntil(null);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [cooldownUntil]);

  // Undo / Redo through generation history
  const canUndo = history.length > 1 && historyIndex < history.length - 1;
  const canRedo = historyIndex > 0;

  const handleUndo = useCallback(() => {
    if (!canUndo) return;
    const nextIdx = historyIndex === -1 ? 1 : historyIndex + 1;
    setHistoryIndex(nextIdx);
    setResult(history[nextIdx]);
  }, [canUndo, historyIndex, history]);

  const handleRedo = useCallback(() => {
    if (!canRedo) return;
    const nextIdx = historyIndex - 1;
    if (nextIdx <= 0) {
      setHistoryIndex(-1);
      setResult(history[0]);
    } else {
      setHistoryIndex(nextIdx);
      setResult(history[nextIdx]);
    }
  }, [canRedo, historyIndex, history]);

  // Helper: push a new result and reset undo position
  const pushResult = useCallback((gen: GenerationResult) => {
    // If we've undone some steps, trim the history before pushing
    const trimmed = historyIndex > 0 ? history.slice(historyIndex) : history;
    setHistory(uniqueSessionVersions([gen, ...trimmed]));
    setHistoryIndex(-1);
    setResult(gen);
  }, [history, historyIndex]);

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const isRateLimitedError = (message: string) =>
    /(rate limit|too many requests|try again shortly|please wait|429)/i.test(message);

  const invokeAxonometricGenerate = async (body: any, accessToken?: string, maxRetries = 1) => {
    const preparedBody = await prepareAiRenderImages(body);
    const timeoutMs = 120000;
    let lastMessage = "Generation failed";

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const invokePromise = supabase.functions
          .invoke("axonometric-generate", {
            body: preparedBody,
            headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
          })
          .then(async ({ data, error }) => {
            if (error) {
              throw new Error(await extractInvokeErrorMessage(error));
            }
            if (data?.error) throw new Error(data.error);
            return data;
          });

        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error("Request timed out. Please retry.")), timeoutMs);
        });

        return await Promise.race([invokePromise, timeoutPromise]);
      } catch (e: any) {
        lastMessage = e?.message || "Generation failed";
        if (!isRateLimitedError(lastMessage) || attempt === maxRetries) {
          throw new Error(lastMessage);
        }
        await sleep(2000 * (attempt + 1));
      }
    }

    throw new Error(lastMessage);
  };

  const { data: pendingRequests } = useQuery({
    queryKey: ["axonometric-requests-admin"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("axonometric_requests")
        .select("*")
        .in("status", ["pending", "in_progress"])
        .order("created_at", { ascending: true });
      if (error) throw error;
      const userIds = [...new Set((data || []).map((r: any) => r.user_id))] as string[];
      const { data: profiles } = userIds.length > 0
        ? await supabase.from("profiles").select("id, first_name, last_name, company").in("id", userIds)
        : { data: [] };
      const profileMap = new Map((profiles || []).map((p: any) => [p.id, p]));
      return (data || []).map((r: any) => ({
        ...r,
        profiles: profileMap.get(r.user_id) || null,
      }));
    },
    enabled: isAdmin,
  });

  // Fetch unpublished gallery drafts
  const { data: galleryDrafts } = useQuery({
    queryKey: ["axonometric-gallery-drafts-studio"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("axonometric_gallery")
        .select("*")
        .eq("is_published", false)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as any[];
    },
    enabled: isAdmin,
  });

  // Fetch saved reference styles
  const { data: referenceStyles } = useQuery({
    queryKey: ["reference-styles"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("reference_styles")
        .select("*");
      if (error) throw error;
      return data as SavedReferenceStyle[];
    },
    enabled: isAdmin,
  });

  // Fetch projects for render history grouping
  const { data: studioProjects = [] } = useQuery<RenderHistoryProjectOption[]>({
    queryKey: ["ai-render-studio-projects"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("id, name, client_name")
        .order("updated_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return (data || []) as RenderHistoryProjectOption[];
    },
    enabled: isAdmin,
  });

  // Fetch persistent per-project render history
  const { data: renderHistory = [], isLoading: renderHistoryLoading } = useQuery<AiRenderHistoryEntry[]>({
    queryKey: ["ai-render-history"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_render_history")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data || []).map((row) => ({
        ...row,
        quality_tier: (row.quality_tier === "draft" || row.quality_tier === "premium" ? row.quality_tier : "standard") as QualityTier,
        kind: (row.kind === "ai_edit" || row.kind === "scene_edit" ? row.kind : "generation") as RenderHistoryKind,
        metadata: parseRenderMetadata(row.metadata),
      }));
    },
    enabled: isAdmin,
  });

  const selectedProject = useMemo(
    () => studioProjects.find((p) => p.id === selectedProjectId) ?? null,
    [studioProjects, selectedProjectId],
  );

  const scopedHistoryCount = useMemo(
    () => filterRenderHistoryByScope(renderHistory, selectedProjectId ?? "all").length,
    [renderHistory, selectedProjectId],
  );

  const comparePair = useMemo(
    () => resolveComparePair(renderHistory, compareIds),
    [renderHistory, compareIds],
  );

  const handleProjectChange = useCallback(
    (nextId: string | null) => {
      setSelectedProjectId(nextId);
      setHistoryScope(nextId ?? "all");
      setSearchParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          if (nextId) updated.set("project", nextId);
          else updated.delete("project");
          return updated;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const persistRenderHistoryEntry = useCallback(
    async (opts: {
      resultImageUrl: string;
      storedUrl: string | null;
      mode: string;
      kind: RenderHistoryKind;
      promptNote?: string | null;
      sourceImageUrl?: string | null;
      sourceProduct?: SelectedProduct | null;
      text?: string;
      proposalDraft?: ProposalRenderDraft;
      proposalLayoutUrl?: string;
      proposalEmptyRoomUrl?: string;
    }) => {
      try {
        const userId = (await supabase.auth.getUser()).data.user?.id;
        if (!userId) return;

        let finalUrl = opts.storedUrl || opts.resultImageUrl;
        if (!opts.storedUrl && finalUrl.startsWith("data:image/")) {
          try {
            const res = await fetch(finalUrl);
            const blob = await res.blob();
            const ext = blob.type.includes("jpeg") ? "jpg" : blob.type.includes("webp") ? "webp" : "png";
            const fileName = `axonometric/history/${Date.now()}-${crypto.randomUUID()}.${ext}`;
            const { error: upErr } = await supabase.storage
              .from("assets")
              .upload(fileName, blob, { contentType: blob.type || "image/png" });
            if (!upErr) {
              const { data: pub } = supabase.storage.from("assets").getPublicUrl(fileName);
              finalUrl = pub.publicUrl;
            }
          } catch {
            // keep original URL if upload fallback fails
          }
        }

        const projectName =
          selectedProject?.name ||
          (linkedProposal ? `${linkedProposal.developerName} — ${linkedProposal.residenceName}` : null) ||
          (activeRequestId ? (pendingRequests?.find((r: any) => r.id === activeRequestId)?.project_name || null) : null);

        const { error } = await supabase.from("ai_render_history").insert({
          created_by: userId,
          project_id: selectedProjectId,
          project_name: projectName,
          proposal_id: linkedProposal?.proposalId ?? null,
          request_id: activeRequestId || null,
          source_image_url: opts.sourceImageUrl ?? sourceImage ?? null,
          result_image_url: finalUrl,
          mode: opts.mode,
          style_preset: STYLE_PRESETS.find((s) => s.value === style)?.label || null,
          style_prompt: style,
          quality_tier: qualityTier,
          prompt_note: opts.promptNote ? opts.promptNote.trim().slice(0, 1000) : null,
          kind: opts.kind,
          metadata: {
            sourceProduct: opts.sourceProduct ?? null,
            activeBrief,
            overlayImages,
            technicalDrawingUrl,
            lockedLayoutUrl,
            lightingStrength,
            text: opts.text || "",
            ...(opts.proposalDraft ? { proposalDraft: opts.proposalDraft, proposalLayoutUrl: opts.proposalLayoutUrl, proposalEmptyRoomUrl: opts.proposalEmptyRoomUrl } : {}),
          } as any,
        });
        if (error) throw error;
        queryClient.invalidateQueries({ queryKey: ["ai-render-history"] });
      } catch (err: any) {
        console.warn("[ai-render-history] save failed:", err);
        toast({
          title: frenchCopy("Render not saved to history"),
          description: err?.message || "Could not record this generation in history.",
          variant: "destructive",
        });
      }
    },
    [
      selectedProject,
      selectedProjectId,
      linkedProposal,
      activeRequestId,
      pendingRequests,
      sourceImage,
      style,
      qualityTier,
      activeBrief,
      overlayImages,
      technicalDrawingUrl,
      lockedLayoutUrl,
      lightingStrength,
      queryClient,
      toast,
    ],
  );

  const handleReopenHistoryEntry = useCallback(
    (entry: AiRenderHistoryEntry) => {
      const restored = extractRestorePayload(entry, STYLE_PRESETS[0].value);
      const proposalMeta = parseRenderMetadata(entry.metadata);
      const layoutUrl = proposalMeta.proposalDraft && proposalMeta.proposalLayoutUrl ? proposalMeta.proposalLayoutUrl : null;
      setSourceImage(restored.sourceImage);
      setMode(restored.mode);
      setStyle(restored.stylePrompt);
      setQualityTier(restored.qualityTier);
      setSelectedProduct(restored.sourceProduct);
      setBoundBrief(restored.activeBrief, restored.sourceImage, "history");
      setOverlayImages(restored.overlayImages);
      setTechnicalDrawingUrl(restored.technicalDrawingUrl);
      setLockedLayoutUrl(restored.lockedLayoutUrl);
      setLightingStrength(restored.lightingStrength);
      const reopened: GenerationResult = {
        imageUrl: layoutUrl || restored.resultImageUrl,
        storedUrl: layoutUrl || restored.resultImageUrl,
        text: restored.text,
        sourceProduct: restored.sourceProduct,
        mode: restored.mode,
      };
      setResult(reopened);
      if (layoutUrl && proposalMeta.proposalDraft) {
        setProposalDraft({ ...proposalMeta.proposalDraft, sourceKey: JSON.stringify([user?.id, linkedProposal?.proposalId ?? restored.projectId ?? selectedProjectId, layoutUrl]) });
        setEmptyRoomUrl(proposalMeta.proposalEmptyRoomUrl ?? null);
        setEmptyRoomSourceUrl(layoutUrl);
        setShowProposal(true);
      }
      setHistory((prev) => uniqueSessionVersions([reopened, ...prev]).slice(0, 12));
      setHistoryIndex(-1);
      if (restored.projectId && restored.projectId !== selectedProjectId) {
        handleProjectChange(restored.projectId);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
      toast({
        title: frenchCopy("Render reopened"),
        description: entry.project_name ? `Loaded from ${entry.project_name}.` : "Previous render and settings restored.",
      });
    },
    [selectedProjectId, handleProjectChange, toast, user?.id, linkedProposal?.proposalId],
  );

  const handleDeleteHistoryEntry = useCallback(
    async (entry: AiRenderHistoryEntry) => {
      setDeletingHistoryId(entry.id);
      try {
        const { error } = await supabase.from("ai_render_history").delete().eq("id", entry.id);
        if (error) throw error;
        setCompareIds((prev) => prev.filter((id) => id !== entry.id));
        queryClient.invalidateQueries({ queryKey: ["ai-render-history"] });
        toast({ title: frenchCopy("Removed from render history") });
      } catch (err: any) {
        toast({ title: frenchCopy("Delete failed"), description: err?.message || "Could not remove render.", variant: "destructive" });
      } finally {
        setDeletingHistoryId(null);
      }
    },
    [queryClient, toast],
  );

  const currentRefStyle = findReferenceStyleForMode(referenceStyles, mode);

  useEffect(() => {
    setUseLockedRefStyle(DEFAULT_USE_LOCKED_REF_STYLE);
  }, [mode]);

  const saveAsReferenceStyle = async () => {
    if (!result) return;
    const imageUrl = result.storedUrl || result.imageUrl;
    setSavingRefStyle(true);
    try {
      const userId = (await supabase.auth.getUser()).data.user?.id;
      // Upsert by mode
      const existing = referenceStyles?.find((r) => r.mode === mode);
      if (existing) {
        await (supabase as any).from("reference_styles").update({
          image_url: imageUrl,
          created_by: userId,
          updated_at: new Date().toISOString(),
        }).eq("id", existing.id);
      } else {
        await (supabase as any).from("reference_styles").insert({
          mode,
          image_url: imageUrl,
          created_by: userId,
        });
      }
      queryClient.invalidateQueries({ queryKey: ["reference-styles"] });
      toast({ title: frenchCopy("Reference style saved"), description: `Future "${mode.replace(/_/g, " ")}" generations will use this as a style guide.` });
    } catch (e: any) {
      toast({ title: frenchCopy("Failed to save reference style"), description: e.message, variant: "destructive" });
    } finally {
      setSavingRefStyle(false);
    }
  };

  const deleteReferenceStyle = async (): Promise<boolean> => {
    if (!currentRefStyle) return false;
    setDeletingRefStyle(true);
    try {
      const { error } = await (supabase as any)
        .from("reference_styles")
        .delete()
        .eq("id", currentRefStyle.id);
      if (error) throw error;
      setUseLockedRefStyle(false);
      queryClient.invalidateQueries({ queryKey: ["reference-styles"] });
      toast({ title: frenchCopy("Saved reference style deleted") });
      return true;
    } catch (e: any) {
      toast({ title: frenchCopy("Failed to delete reference style"), description: e.message, variant: "destructive" });
      return false;
    } finally {
      setDeletingRefStyle(false);
    }
  };

  const generateEmptyRoom = async (imageUrl: string) => {
    if (emptyRoomGenerating) return;
    setEmptyRoomGenerating(true);
    setEmptyRoomUrl(null);
    setEmptyRoomSourceUrl(imageUrl);
    setEmptyRoomError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error("Please sign in again to prepare the empty room.");

      const bakedInput = await bakeImageFiltersToDataUrl(toAbsoluteUrl(imageUrl) ?? imageUrl, filtersForUrl(imageUrl));
      const data = await invokeAxonometricGenerate({
        imageUrl: bakedInput,
        mode: "clean_room",
        style,
      }, accessToken, 1);

      const url = data.storedUrl || data.imageUrl;
      if (!url) throw new Error("No empty-room image was returned.");
      if (hasActiveRenderFilters(imageFilters)) markUrlBaked(url, renderFilterKey(imageFilters));
      setEmptyRoomUrl(url);
    } catch (e: any) {
      console.error("Empty room generation failed:", e);
      setEmptyRoomError("The empty room could not be prepared. Please try again.");
    } finally {
      setEmptyRoomGenerating(false);
    }
  };

  const generate = async () => {
    if (!sourceImage) {
      toast({ title: frenchCopy("Upload an image first"), variant: "destructive" });
      return;
    }

    setGenerating(true);
    try {
      // Mark request as in_progress if working from queue
      if (activeRequestId) {
        await (supabase as any)
          .from("axonometric_requests")
          .update({ status: "in_progress" })
          .eq("id", activeRequestId);
      }

      const { styleReferenceUrl, skipStyleReference } = resolveStyleReferencePayload({
        mode,
        referenceStyles,
        useLockedRefStyle,
        toAbsoluteUrl,
      });
      // Only use a layout reference when the user has explicitly locked one.
      // Previously we auto-fed the prior render back as a reference for elevation/section modes,
      // which caused old furniture to leak into fresh generations of an empty room.
      const lockedLayoutReference = lockedLayoutUrl
        ? toAbsoluteUrl(lockedLayoutUrl)
        : null;

      console.log("[axo-gen] Layout lock debug:", {
        hasResult: !!result,
        resultStoredUrl: result?.storedUrl?.slice(0, 60),
        resultImageUrl: result?.imageUrl?.slice(0, 60),
        restoredDraftLockIgnored: !!savedDraftRef.current?.lockedLayoutUrl,
        lockedLayoutReference: lockedLayoutReference?.slice(0, 60),
      });

      const body: any = {
        imageUrl: toAbsoluteUrl(sourceImage),
        mode,
        style,
        qualityTier,
        referenceImageUrl: lockedLayoutReference || undefined,
        lightingStrength: lockedLayoutReference ? lightingStrength : undefined,
        overlayImages: (mode === "composite" || mode === "cad_overlay") ? overlayImages.map(u => toAbsoluteUrl(u)).filter(Boolean) : undefined,
        technicalDrawingUrl: mode === "cad_overlay" ? toAbsoluteUrl(technicalDrawingUrl) : undefined,
        styleReferenceUrl,
        skipStyleReference,
        // Creative brief fields from the request queue
        ...(activeBrief.roomType && { roomType: activeBrief.roomType }),
        ...(activeBrief.styleDirection && { styleDirection: activeBrief.styleDirection }),
        ...(activeBrief.lightingMood && { lightingMood: activeBrief.lightingMood }),
        ...(activeBrief.renderEngine && { renderEngine: activeBrief.renderEngine }),
        ...(activeBrief.cameraAngles && { cameraAngles: activeBrief.cameraAngles }),
        ...(activeBrief.briefNotes && { briefNotes: activeBrief.briefNotes }),
      };

      const data = await invokeAxonometricGenerate(body, undefined, 1);

      const gen: GenerationResult = {
        imageUrl: data.imageUrl,
        storedUrl: data.storedUrl,
        text: data.text,
        sourceProduct: selectedProduct,
        mode,
      };
      pushResult(gen);
      void persistRenderHistoryEntry({
        resultImageUrl: data.imageUrl,
        storedUrl: data.storedUrl ?? null,
        mode,
        kind: "generation",
        promptNote: activeBrief.briefNotes || activeBrief.roomType || null,
        sourceImageUrl: sourceImage,
        sourceProduct: selectedProduct,
        text: data.text,
      });
      toast({ title: frenchCopy("Axonometric view generated") });

      // Auto-generate empty room for Proposal Builder
      generateEmptyRoom(data.storedUrl || data.imageUrl);
    } catch (e: any) {
      console.error(e);
      const message = e?.message || "Generation failed";
      const rateLimited = isRateLimitedError(message);
      if (rateLimited) startCooldown(() => generate());
      toast({
        title: rateLimited ? "Backend is busy" : "Generation failed",
        description: rateLimited
          ? "Auto-retry queued — will run when cooldown ends."
          : message,
        variant: "destructive",
      });
    } finally {
      setGenerating(false);
    }
  };


  const loadFromQueue = (req: any) => {
    resetWithFreshSourceImage(req.image_url, setSourceImage, setResult, setHistory, setLockedLayoutUrl);
    setActiveRequestId(req.id);
    setAdminNotes(req.admin_notes || "");
    const requestType = String(req.request_type || "").toLowerCase();
    const isSectionRequest = requestType.includes("section");
    setMode(isSectionRequest ? "section_to_axo" : "elevation_to_axo");
    setShowQueue(false);
    // Pre-load attached favorite product IDs for proposal builder
    const linkedIds = Array.isArray(req.linked_favorite_product_ids) ? req.linked_favorite_product_ids : [];
    setPreloadedFavoriteProductIds(linkedIds);
    // Store creative brief fields
    setBoundBrief(
      {
        roomType: req.room_type || "",
        styleDirection: req.style_direction || "",
        lightingMood: req.lighting_mood || "",
        renderEngine: req.render_engine || "",
        cameraAngles: req.camera_angles || "",
        briefNotes: req.notes || "",
      },
      req.image_url || null,
      "queue",
    );
  };

  const completeRequest = async () => {
    if (!activeRequestId || !result) return;
    const resultUrl = result.storedUrl || result.imageUrl;
    try {
      await (supabase as any)
        .from("axonometric_requests")
        .update({
          status: "completed",
          result_image_url: resultUrl,
          admin_notes: adminNotes.trim().slice(0, 1000) || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", activeRequestId);

      // Send email notification to the user
      supabase.functions.invoke("send-axo-status-notification", {
        body: { requestId: activeRequestId, newStatus: "completed" },
      }).catch((err) => console.error("Failed to send status notification:", err));

      toast({ title: frenchCopy("Request completed and result delivered") });
      setActiveRequestId(null);
      resetWithFreshSourceImage(null, setSourceImage, setResult, setHistory, setLockedLayoutUrl);
      setAdminNotes("");
      clearBriefState();
      setPreloadedFavoriteProductIds([]);
      setShowQueue(true);
      queryClient.invalidateQueries({ queryKey: ["axonometric-requests-admin"] });
    } catch (e: any) {
      toast({ title: frenchCopy("Failed to update request"), description: e.message, variant: "destructive" });
    }
  };

  const handleDeletePendingRequest = useCallback(
    async (req: PendingAxonometricRequest): Promise<boolean> => {
      if (!req.id) return false;
      setDeletingRequestId(req.id);
      try {
        const { data, error } = await (supabase as any)
          .from("axonometric_requests")
          .delete()
          .eq("id", req.id)
          .select("id");
        if (error) throw error;
        if (!Array.isArray(data) || data.length === 0) {
          throw new Error("Request could not be deleted (missing permission or already removed).");
        }
        if (activeRequestId === req.id) {
          setActiveRequestId(null);
          resetWithFreshSourceImage(null, setSourceImage, setResult, setHistory, setLockedLayoutUrl);
          setAdminNotes("");
          clearBriefState();
          setPreloadedFavoriteProductIds([]);
        }
        queryClient.invalidateQueries({ queryKey: ["axonometric-requests-admin"] });
        queryClient.invalidateQueries({ queryKey: ["axonometric-requests"] });
        toast({ title: frenchCopy("Request deleted") });
        return true;
      } catch (err: any) {
        toast({
          title: frenchCopy("Delete failed"),
          description: err?.message || "Could not delete request.",
          variant: "destructive",
        });
        return false;
      } finally {
        setDeletingRequestId(null);
      }
    },
    [activeRequestId, queryClient, toast],
  );

  const saveToGallery = async (publish: boolean) => {
    if (!result) return;
    const rawImageUrl = result.storedUrl || result.imageUrl;
    const linked = linkedProposal ?? null;
    const resolvedTitle = galleryTitle.trim() || (linked ? `${linked.residenceName} · ${linked.tierName}` : "");
    if (!resolvedTitle) return;
    setSavingToGallery(true);
    try {
      const imageUrl = await bakeAndUploadFilteredImage(rawImageUrl, filtersForUrl(rawImageUrl));
      const { error } = await (supabase as any).from("axonometric_gallery").insert({
        created_by: (await supabase.auth.getUser()).data.user?.id,
        title: resolvedTitle.slice(0, 200),
        description: galleryDesc.trim().slice(0, 500) || null,
        image_url: imageUrl,
        style_preset: STYLE_PRESETS.find(s => s.value === style)?.label || null,
        project_name: linked ? `${linked.developerName} — ${linked.residenceName}` : (selectedProject?.name || (activeRequestId ? (pendingRequests?.find((r: any) => r.id === activeRequestId)?.project_name || null) : null)),
        request_id: activeRequestId || null,
        is_published: publish,
      });
      if (error) throw error;
      if (publish && linked && isAdmin) {
        const published = await publishToProposal({ data: { proposalId: linked.proposalId, axonometricRenderUrl: imageUrl } });
        activeProject?.setLinkedProposal((current) => current ? {
          ...current,
          axonometricRenderUrl: published.axonometricRenderUrl,
          walkthroughUrl: published.walkthroughUrl,
          visualiserPublishedAt: published.visualiserPublishedAt,
        } : current);
        setStandaloneProposal((current) => current ? {
          ...current,
          axonometricRenderUrl: published.axonometricRenderUrl,
          walkthroughUrl: published.walkthroughUrl,
          visualiserPublishedAt: published.visualiserPublishedAt,
        } : current);
        toast({ title: frenchCopy("Saved & published to client proposal"), description: `Attached to Page 2 (Spatial Context) of ${linked.residenceName}.` });
      } else {
        toast({ title: publish ? "Saved & published to gallery" : "Saved as draft" });
      }
      setGalleryTitle("");
      setGalleryDesc("");
    } catch (e: any) {
      toast({ title: frenchCopy("Save failed"), description: e.message, variant: "destructive" });
    } finally {
      setSavingToGallery(false);
    }
  };


  const handleTextureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast({ title: frenchCopy("Please upload an image file"), variant: "destructive" }); return; }
    setAiTextureUploading(true);
    try {
      const ext = file.name.split(".").pop() || "png";
      const fileName = `textures/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
      const { error } = await supabase.storage.from("assets").upload(fileName, file, { contentType: file.type });
      if (error) throw error;
      const { data: urlData } = supabase.storage.from("assets").getPublicUrl(fileName);
      setAiTextureUrl(urlData.publicUrl);
      setAiAttachedProduct(null);
      setAiProductPickerOpen(false);
      toast({ title: frenchCopy("Texture swatch attached") });
    } catch (err: any) {
      toast({ title: frenchCopy("Upload failed"), description: err.message, variant: "destructive" });
    } finally {
      setAiTextureUploading(false);
      if (textureInputRef.current) textureInputRef.current.value = "";
    }
  };

  const sendAiPrompt = async () => {
    if (!aiPrompt.trim() || !result) return;

    const normalizeForGateway = (url: string | null | undefined) => {
      if (!url) return null;
      if (url.startsWith("blob:") || url.startsWith("user-uploads://")) return null;
      return toAbsoluteUrl(url);
    };

    const currentImageUrl = result.storedUrl || result.imageUrl;
    const userMsg = aiPrompt.trim();
    const attachedProduct = aiAttachedProduct;
    const attachedTexture = aiTextureUrl;
    const productLabel = attachedProduct ? ` [with: ${attachedProduct.product_name}]` : attachedTexture ? " [with texture swatch]" : "";

    setAiHistory((prev) => [...prev, { role: "user", text: userMsg + productLabel }]);
    setAiPrompt("");
    setAiAttachedProduct(null);
    setAiTextureUrl(null);
    setAiTextureLabel(null);
    setAiProductPickerOpen(false);
    setAiSending(true);

    try {
      const normalizedSceneUrl = normalizeForGateway(currentImageUrl);
      if (!normalizedSceneUrl) {
        throw new Error("Current render is not publicly accessible yet. Please regenerate or re-upload before using AI Edit.");
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) {
        throw new Error("Your session expired. Please sign in again, then retry the swap.");
      }

      const bakedSceneInput = await bakeImageFiltersToDataUrl(normalizedSceneUrl, filtersForUrl(currentImageUrl));
      const body: any = {
        imageUrl: bakedSceneInput,
        style,
      };

      if (attachedTexture) {
        const textureUrl = normalizeForGateway(attachedTexture);
        if (!textureUrl) {
          throw new Error("Texture image is invalid. Please re-upload.");
        }
        body.mode = "apply_texture";
        body.textureImageUrl = textureUrl;
        body.wallDescription = userMsg;
      } else if (attachedProduct) {
        const replacementUrl = normalizeForGateway(attachedProduct.image_url);
        if (!replacementUrl) {
          throw new Error("Selected product image is invalid. Please pick another product image.");
        }

        body.mode = "product_swap";
        body.swaps = [{ prompt: userMsg, imageUrl: replacementUrl }];
        const activeDraft = proposalDraft;
        if (activeDraft?.products.length) {
          const zone = activeDraft.roomZone;
          const roomPieces = zone && activeDraft.view === "eye-level" ? activeDraft.products.filter(p => {
            const name = (p.room_section ?? "").trim().toLowerCase();
            return name === zone.room_name.trim().toLowerCase() || name === ROOM_TYPES[zone.room_type].toLowerCase() || (zone.room_type === "primary_bedroom" && name === "bedroom");
          }) : activeDraft.products;
          body.placements = roomPieces;
          body.fullFrameFurnitureEdit = true;
        }
      } else {
        body.mode = "freeform";
        body.userPrompt = userMsg;
      }

      const data = await invokeAxonometricGenerate(body, accessToken, 1);

      const nextUrl = data.storedUrl || data.imageUrl;
      if (nextUrl && hasActiveRenderFilters(imageFilters)) markUrlBaked(nextUrl, renderFilterKey(imageFilters));
      const gen: GenerationResult = {
        imageUrl: data.imageUrl,
        storedUrl: data.storedUrl,
        text: data.text,
        sourceProduct: result.sourceProduct,
        mode: result.mode,
      };
      pushResult(gen);
      void persistRenderHistoryEntry({
        resultImageUrl: data.imageUrl,
        storedUrl: data.storedUrl ?? null,
        mode: body.mode || result.mode,
        kind: "ai_edit",
        promptNote: userMsg + productLabel,
        sourceImageUrl: sourceImage,
        sourceProduct: result.sourceProduct,
        text: data.text,
      });
      setAiHistory((prev) => [...prev, { role: "ai", text: userMsg, imageUrl: data.storedUrl || data.imageUrl }]);
      setTimeout(() => aiChatRef.current?.scrollTo({ top: aiChatRef.current.scrollHeight, behavior: "smooth" }), 100);
    } catch (e: any) {
      const message = e?.message || "AI edit failed";
      const rateLimited = isRateLimitedError(message);
      if (rateLimited) startCooldown(() => sendAiPrompt());
      toast({
        title: rateLimited ? "Backend is busy" : "AI edit failed",
        description: rateLimited
          ? "Auto-retry queued — will run when cooldown ends."
          : message,
        variant: "destructive",
      });
      setAiHistory((prev) => [...prev, { role: "ai", text: rateLimited ? "⏳ Queued for auto-retry…" : `Error: ${message}` }]);
    } finally {
      setAiSending(false);
    }
  };


  const filterStyle = renderFilterStyle(filtersForUrl(result?.storedUrl || result?.imageUrl));

  const forceDownload = async (url: string, filename: string) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(url, "_blank");
    }
  };

  const downloadImage = () => {
    const url = result?.storedUrl || result?.imageUrl;
    if (!url) return;
    void downloadFilteredImage(url, `axonometric-${Date.now()}.png`, filtersForUrl(url)).catch((e: any) => {
      toast({ title: frenchCopy("Download failed"), description: e?.message || "Could not prepare the filtered image.", variant: "destructive" });
    });
  };

  const resetFilters = () => {
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setWarmth(0);
  };

  return (
    <>
      <Helmet>
        <title>AI Render Studio | Trade Portal</title>
      </Helmet>

      <div className="max-w-7xl mx-auto space-y-8">
        {linkedProposal && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium text-foreground"><FrenchText text={"Linked Proposal · "} />{linkedProposal.residenceName} ({linkedProposal.tierName})</span>
              <span className="text-muted-foreground">
                <FrenchText text={"Page 2 Spatial Context: "} />{linkedProposal.axonometricRenderUrl ? frenchCopy("Axonometric published") : frenchCopy("Axonometric pending")}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                <Link to={`/trade/visualiser?proposalId=${encodeURIComponent(linkedProposal.proposalId)}`}><FrenchText text={"Back to 3D Visualiser"} /></Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                <a href={sharedProposalPath(linkedProposal.shareToken)} target="_blank" rel="noreferrer">
                  <ExternalLink className="w-3.5 h-3.5 mr-1" /><FrenchText text={"Open Client Proposal Page"} /></a>
              </Button>
            </div>
          </div>
        )}
        {/* Header */}
        <SectionHero
          section="axonometric"
          title={frenchCopy("AI Render Studio")}
          subtitle="Axonometric plans and camera-directed eye-level interiors with your selected furniture"
        >
          <div className="flex flex-wrap items-center gap-2">
            {activeRequestId && (
              <Button variant="outline" size="sm" onClick={() => { setActiveRequestId(null); setAdminNotes(""); clearBriefState(); setPreloadedFavoriteProductIds([]); resetWithFreshSourceImage(null, setSourceImage, setResult, setHistory, setLockedLayoutUrl); setShowQueue(true); }}>
                <Inbox className="w-3.5 h-3.5 mr-1.5" /><FrenchText text={"Back to Queue"} /></Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => document.getElementById("render-history")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            >
              <History className="w-3.5 h-3.5 mr-1.5" />
              <FrenchText text={"Render History"} />{scopedHistoryCount > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-muted text-muted-foreground text-[10px] font-medium">
                  {scopedHistoryCount}
                </span>
              )}
            </Button>
            <Button
              variant={showDrafts ? "default" : "outline"}
              size="sm"
              onClick={() => { setShowDrafts(!showDrafts); if (!showDrafts) { setShowQueue(false); setShow3dSubmit(false); } }}
            >
              <EyeOff className="w-3.5 h-3.5 mr-1.5" />
              <FrenchText text={"My Drafts"} />{galleryDrafts && galleryDrafts.length > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center w-5 h-5 rounded-full bg-muted text-muted-foreground text-[10px] font-medium">
                  {galleryDrafts.length}
                </span>
              )}
            </Button>
            <Button
              variant={show3dSubmit ? "default" : "outline"}
              size="sm"
              onClick={() => { setShow3dSubmit(!show3dSubmit); if (!show3dSubmit) { setShowQueue(false); setShowDrafts(false); } }}
            >
              <Upload className="w-3.5 h-3.5 mr-1.5" />
              <FrenchText text={"Submit 3D Model"} /></Button>
            <Button
              variant={showQueue ? "default" : "outline"}
              size="sm"
              onClick={() => { setShowQueue(!showQueue); if (!showQueue) { setShowDrafts(false); setShow3dSubmit(false); } }}
            >
              <Inbox className="w-3.5 h-3.5 mr-1.5" />
              <FrenchText text={"Queue"} />{pendingRequests && pendingRequests.length > 0 && (
                <span className="ml-1.5 inline-flex items-center justify-center w-5 h-5 rounded-full bg-destructive text-destructive-foreground text-[10px] font-medium">
                  {pendingRequests.length}
                </span>
              )}
            </Button>
          </div>
        </SectionHero>

        {/* Active Project Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <FolderKanban className="w-4 h-4 text-muted-foreground shrink-0" />
            <label htmlFor="ai-studio-active-project" className="font-display text-xs text-foreground">
              <FrenchText text={"Project"} /></label>
            <select
              id="ai-studio-active-project"
              value={selectedProjectId ?? ""}
              onChange={(e) => handleProjectChange(e.target.value || null)}
              className="h-8 max-w-[260px] rounded-md border border-border bg-background px-2.5 font-body text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-foreground/20"
            >
              <option value=""><FrenchText text={"Unassigned (No project)"} /></option>
              {studioProjects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}{project.client_name ? ` — ${project.client_name}` : ""}
                </option>
              ))}
            </select>
            <span className="font-body text-[11px] text-muted-foreground">
              <FrenchText text={"New generations save automatically to "} />{selectedProject ? selectedProject.name : frenchCopy("Unassigned history")}.
            </span>
          </div>
          {comparePair && (
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setCompareOpen(true)}>
              <Columns2 className="w-3.5 h-3.5 mr-1.5" /><FrenchText text={"Compare Selected (2)"} /></Button>
          )}
        </div>

        {/* Request Queue */}
        {showQueue && (
          <AiRenderPendingQueue
            requests={(pendingRequests as PendingAxonometricRequest[] | undefined) || []}
            activeRequestId={activeRequestId}
            deletingId={deletingRequestId}
            onProcess={loadFromQueue}
            onDownload3dModel={(req) =>
              forceDownload(
                req.image_url,
                `3d-model-${req.project_name || Date.now()}.${req.image_url.split(".").pop()?.split("?")[0] || "zip"}`,
              )
            }
            onDelete={handleDeletePendingRequest}
          />
        )}

        {/* My Drafts Panel */}
        {showDrafts && galleryDrafts && galleryDrafts.length > 0 && (
          <div className="border border-border rounded-lg divide-y divide-border">
            <div className="px-5 py-3 bg-muted/30">
              <h2 className="font-display text-sm text-foreground"><FrenchText text={"Unpublished Drafts"} /></h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
              {galleryDrafts.map((draft: any) => (
                <div key={draft.id} className="border border-border rounded-lg overflow-hidden group">
                  <div className="aspect-[4/3] overflow-hidden bg-muted relative">
                    <img src={draft.image_url} alt={draft.title} className="w-full h-full object-cover" />
                    <span className="absolute top-2 left-2 font-body text-[10px] px-1.5 py-0.5 rounded bg-foreground/80 text-background"><FrenchText text={"Draft"} /></span>
                  </div>
                  <div className="p-3 space-y-2">
                    <p className="font-display text-sm text-foreground line-clamp-1">{draft.title || frenchCopy("Untitled")}</p>
                    <div className="flex items-center gap-1.5">
                      {draft.style_preset && (
                        <span className="font-body text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">{draft.style_preset}</span>
                      )}
                      <span className="font-body text-[10px] text-muted-foreground ml-auto">{format(new Date(draft.created_at), "d MMM yyyy")}</span>
                    </div>
                    <div className="flex gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          resetWithFreshSourceImage(draft.image_url, setSourceImage, setResult, setHistory, setLockedLayoutUrl);
                          setActiveRequestId(null);
                          clearBriefState();
                          setResult({ imageUrl: draft.image_url, storedUrl: draft.image_url, text: "", mode: "elevation_to_axo" });
                          setGalleryTitle(draft.title || "");
                          setGalleryDesc(draft.description || "");
                          setShowDrafts(false);
                        }}
                      >
                        <ArrowRight className="w-3.5 h-3.5 mr-1.5" /><FrenchText text={"Resume"} /></Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          const { error } = await (supabase as any)
                            .from("axonometric_gallery")
                            .update({ is_published: true })
                            .eq("id", draft.id);
                          if (!error) {
                            toast({ title: frenchCopy("Published to gallery") });
                            queryClient.invalidateQueries({ queryKey: ["axonometric-gallery-drafts-studio"] });
                          }
                        }}
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          const { error } = await (supabase as any)
                            .from("axonometric_gallery")
                            .delete()
                            .eq("id", draft.id);
                          if (!error) {
                            toast({ title: frenchCopy("Draft deleted") });
                            queryClient.invalidateQueries({ queryKey: ["axonometric-gallery-drafts-studio"] });
                          } else {
                            toast({ title: frenchCopy("Delete failed"), description: error.message, variant: "destructive" });
                          }
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {showDrafts && (!galleryDrafts || galleryDrafts.length === 0) && (
          <div className="border border-dashed border-border rounded-lg py-12 flex flex-col items-center justify-center gap-2">
            <EyeOff className="w-6 h-6 text-muted-foreground/40" />
            <p className="font-body text-sm text-muted-foreground"><FrenchText text={"No drafts saved yet"} /></p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left: Controls */}
          <div className="space-y-6">
            {/* Source Upload */}
            <div className="border border-border rounded-lg p-5 space-y-4">
              <h2 className="font-display text-sm text-foreground"><FrenchText text={"Source Image"} /></h2>
              <p className="font-body text-xs text-muted-foreground">
                <FrenchText text={"Upload a 2D elevation, section drawing, PDF, or a previously generated axonometric view"} /></p>

              {sourceImage ? (
                <div className="space-y-2">
                  <div className="relative group">
                    <img
                      src={sourceImage}
                      alt={frenchCopy("Source")}
                      className="w-full rounded-md border border-border object-contain max-h-64"
                    />
                    <button
                      onClick={() => {
                        resetWithFreshSourceImage(null, setSourceImage, setResult, setHistory, setLockedLayoutUrl);
                        setSelectedProduct(null);
                        setActiveRequestId(null);
                        setAdminNotes("");
                        clearBriefState();
                      }}
                      className="absolute top-2 right-2 bg-background/80 backdrop-blur-sm text-foreground rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {selectedProduct && (
                    <div className="flex items-center justify-between bg-muted/30 rounded-md px-3 py-2">
                      <div className="min-w-0">
                        <p className="font-display text-xs text-foreground truncate">{selectedProduct.product_name}</p>
                        <p className="font-body text-[10px] text-muted-foreground truncate"><FrenchText text={"by "} />{selectedProduct.brand_name}</p>
                        {selectedProduct.dimensions && (
                          <p className="font-body text-[10px] text-muted-foreground">{selectedProduct.dimensions}</p>
                        )}
                      </div>
                      <a
                        href={selectedProduct.image_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 ml-2 text-muted-foreground hover:text-foreground transition-colors"
                        title={frenchCopy("View original 3D image")}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <SourceUpload
                    onSourceReady={(url) => {
                      activeProject?.setFloorPlanUrl(url);
                      resetWithFreshSourceImage(url, setSourceImage, setResult, setHistory, setLockedLayoutUrl);
                      setActiveRequestId(null);
                      setAdminNotes("");
                      setScopedBrief((prev) => resolveBriefAfterSourceChange(prev, url));
                    }}
                  />

        {/* Submit 3D Model Panel */}
        {show3dSubmit && (
          <div className="border border-border rounded-lg p-6 space-y-5">
            <div>
              <h2 className="font-display text-base text-foreground mb-1"><FrenchText text={"Submit 3D Model"} /></h2>
              <p className="font-body text-xs text-muted-foreground">
                <FrenchText text={"Upload a SketchUp (.skp) or FBX file for the team to process in 3ds Max. This creates a request in the queue — distinct from AI-powered floor plan transformations."} /></p>
            </div>

            <div className="space-y-4 max-w-lg">
              <div className="space-y-1.5">
                <label className="font-body text-xs text-foreground font-medium"><FrenchText text={"Project Name *"} /></label>
                <Input
                  value={model3dProjectName}
                  onChange={(e) => setModel3dProjectName(e.target.value)}
                  placeholder={frenchCopy("e.g. Marina Bay Residence — Living Room")}
                  maxLength={200}
                  className="font-body text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-body text-xs text-foreground font-medium"><FrenchText text={"3D Model File *"} /></label>
                {model3dUrl ? (
                  <div className="flex items-center gap-3 bg-muted/30 rounded-md px-3 py-2.5 border border-border">
                    <Upload className="w-4 h-4 text-muted-foreground shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-body text-xs text-foreground truncate">{model3dUrl.split('/').pop()}</p>
                      <p className="font-body text-[10px] text-muted-foreground"><FrenchText text={"File uploaded successfully"} /></p>
                    </div>
                    <button onClick={() => setModel3dUrl(null)} className="text-muted-foreground hover:text-foreground transition-colors">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="font-body text-[11px] text-muted-foreground">
                      <FrenchText text={"Revit users: export as FBX (File → Export → FBX) to preserve geometry, materials & lights."} /></p>
                    <CloudUpload
                      folder="axonometric-sources"
                      accept=".fbx,.skp,application/octet-stream"
                      label="Upload .skp or .fbx file"
                      onUpload={(urls) => {
                        if (urls.length > 0) setModel3dUrl(urls[0]);
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="font-body text-xs text-foreground font-medium"><FrenchText text={"Notes (optional)"} /></label>
                <Textarea
                  value={model3dNotes}
                  onChange={(e) => setModel3dNotes(e.target.value)}
                  placeholder={frenchCopy("Any specific instructions, preferred style, room details…")}
                  maxLength={500}
                  rows={3}
                  className="font-body text-xs"
                />
              </div>

              <Button
                onClick={async () => {
                  if (!model3dUrl || !model3dProjectName.trim()) {
                    toast({ title: frenchCopy("Please provide a project name and upload a file"), variant: "destructive" });
                    return;
                  }
                  setSubmitting3dModel(true);
                  try {
                    const userId = (await supabase.auth.getUser()).data.user?.id;
                    if (!userId) throw new Error("Not authenticated");

                    const { error } = await (supabase as any).from("axonometric_requests").insert({
                      user_id: userId,
                      image_url: model3dUrl,
                      project_name: model3dProjectName.trim(),
                      notes: model3dNotes.trim() || null,
                      request_type: "3d_model",
                      status: "pending",
                    });
                    if (error) throw error;

                    // Notify admins
                    const ext = model3dUrl.split('.').pop()?.toLowerCase() || 'fbx';
                    try {
                      await supabase.functions.invoke("notify-3d-upload", {
                        body: { fileUrl: model3dUrl, fileType: ext },
                      });
                    } catch (e) {
                      console.error("Failed to notify admins:", e);
                    }

                    toast({ title: frenchCopy("3D model submitted"), description: frenchCopy("Your file has been submitted for processing. You'll be notified when it's ready.") });
                    setModel3dUrl(null);
                    setModel3dProjectName("");
                    setModel3dNotes("");
                    setShow3dSubmit(false);
                    setShowQueue(true);
                    queryClient.invalidateQueries({ queryKey: ["axonometric-requests-admin"] });
                  } catch (e: any) {
                    toast({ title: frenchCopy("Submission failed"), description: e.message, variant: "destructive" });
                  } finally {
                    setSubmitting3dModel(false);
                  }
                }}
                disabled={submitting3dModel || !model3dUrl || !model3dProjectName.trim()}
                className="w-full"
              >
                {submitting3dModel ? (
                  <><DotCircleLoader size="sm" className="mr-2" /><FrenchText text={"Submitting…"} /></>
                ) : (
                  <><Upload className="w-4 h-4 mr-2" /><FrenchText text={"Submit 3D Model for Processing"} /></>
                )}
              </Button>
            </div>
          </div>
        )}


                </div>
              )}
            </div>

            {/* Mode */}
            <div className="border border-border rounded-lg p-5 space-y-4">
              <h2 className="font-display text-sm text-foreground"><FrenchText text={"Generation Mode"} /></h2>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
                {([
                  { value: "elevation_to_axo", label: "Elevation → 3D", icon: Wand2 },
                  { value: "section_to_axo", label: "Section → 3D", icon: Layers },
                  { value: "stylize", label: "Stylize", icon: Paintbrush },
                  { value: "composite", label: "Add Products", icon: ImagePlus },
                  { value: "3d_to_cad", label: "3D → CAD Block", icon: PenTool },
                  { value: "cad_overlay", label: "CAD Overlay", icon: FileInput },
                ] as const).map((m) => (
                  <button
                    key={m.value}
                    onClick={() => setMode(m.value)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-md border text-xs font-body transition-colors ${
                      mode === m.value
                        ? "border-foreground bg-foreground text-background"
                        : "border-border text-muted-foreground hover:border-foreground/30"
                    }`}
                  >
                    <m.icon className="w-3.5 h-3.5" />
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Creative Brief — shown for queue requests or concierge handoffs */}
            {hasActiveCreativeBrief(activeBrief) && (
              <div className="border border-primary/30 bg-primary/5 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xs text-primary uppercase tracking-wider"><FrenchText text={"Creative Brief"} /></h2>
                  <button
                    type="button"
                    onClick={clearBriefState}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-body text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                    title={frenchCopy("Clear creative brief")}
                  >
                    <X className="w-3 h-3" />
                    <FrenchText text={"Clear"} /></button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeBrief.roomType && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-muted text-foreground">
                      🏠 {activeBrief.roomType}
                    </span>
                  )}
                  {activeBrief.styleDirection && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-muted text-foreground">
                      🎨 {activeBrief.styleDirection}
                    </span>
                  )}
                  {activeBrief.lightingMood && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-muted text-foreground">
                      💡 {activeBrief.lightingMood}
                    </span>
                  )}
                  {activeBrief.renderEngine && activeBrief.renderEngine !== "no_preference" && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-muted text-foreground">
                      ⚙️ {activeBrief.renderEngine === "corona" ? frenchCopy("Corona") : activeBrief.renderEngine === "vray" ? frenchCopy("V-Ray") : activeBrief.renderEngine}
                    </span>
                  )}
                  {activeBrief.cameraAngles && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-muted text-foreground">
                      📐 {activeBrief.cameraAngles}
                    </span>
                  )}
                </div>
                {activeBrief.briefNotes && (
                  <p className="text-[11px] text-muted-foreground italic mt-1">"{activeBrief.briefNotes}"</p>
                )}
              </div>
            )}

            {/* Style Preset */}
            <div className="border border-border rounded-lg p-5 space-y-4">
              <h2 className="font-display text-sm text-foreground"><FrenchText text={"Style Preset"} /></h2>
              <Select value={style} onValueChange={setStyle}>
                <SelectTrigger className="font-body text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STYLE_PRESETS.map((s) => (
                    <SelectItem key={s.label} value={s.value} className="font-body text-xs">
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {currentRefStyle && (
                <AiRenderReferenceStyleControl
                  currentRefStyle={currentRefStyle}
                  enabled={useLockedRefStyle}
                  deleting={deletingRefStyle}
                  onToggle={() => setUseLockedRefStyle((prev) => !prev)}
                  onDelete={deleteReferenceStyle}
                />
              )}
            </div>

            {/* Product Overlay (composite mode) */}
            {mode === "composite" && (
              <div className="border border-border rounded-lg p-5 space-y-4">
                <h2 className="font-display text-sm text-foreground"><FrenchText text={"Product Images to Overlay"} /></h2>
                <div className="flex gap-2 rounded-md border border-amber-400/40 bg-amber-50/60 dark:bg-amber-950/20 p-3">
                  <span className="text-amber-600 dark:text-amber-400 text-base leading-none">⚠</span>
                  <div className="space-y-1">
                    <p className="font-body text-[11px] font-medium text-amber-900 dark:text-amber-200">
                      <FrenchText text={"Add Products expects a 3D axonometric source."} /></p>
                    <p className="font-body text-[11px] text-amber-900/80 dark:text-amber-200/80 leading-relaxed">
                      <FrenchText text={"If your source is a 2D floor plan, elevation, or section, the model will try to honour the layout but exact placement can drift. For best results, first run "} /><span className="font-medium"><FrenchText text={"Elevation → 3D"} /></span> <FrenchText text={" (or "} /><span className="font-medium"><FrenchText text={"Section → 3D"} /></span><FrenchText text={"), then use that generated 3D view as the source here. For surgical placement, use the mask flow to paint exactly where each product goes."} /></p>
                  </div>
                </div>
                <p className="font-body text-xs text-muted-foreground">
                  <FrenchText text={"Select up to 5 products from the platform to place into the axonometric view"} /></p>


                {overlayImages.length < 5 && (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <input
                        type="text"
                        placeholder={frenchCopy("Search platform products…")}
                        value={compositeProductSearch}
                        onChange={(e) => setCompositeProductSearch(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 border border-border rounded-md font-body text-xs bg-background text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-foreground/20"
                      />
                    </div>
                    <CategoryFilterBar
                      category={pickerCategory}
                      subcategory={pickerSubcategory}
                      brand={pickerBrand}
                      onCategoryChange={setPickerCategory}
                      onSubcategoryChange={setPickerSubcategory}
                      onBrandChange={setPickerBrand}
                    />
                    <ProductPicker
                      search={compositeProductSearch}
                      category={pickerCategory || undefined}
                      subcategory={pickerSubcategory || undefined}
                      brand={pickerBrand || undefined}
                      onSelect={(product) => {
                        if (product.image_url && overlayImages.length < 5) {
                          setOverlayImages((prev) => [...prev, product.image_url].slice(0, 5));
                        }
                      }}
                      selectedProduct={null}
                    />
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {overlayImages.map((img, i) => (
                    <div key={i} className="relative w-16 h-16 border border-border rounded overflow-hidden group">
                      <img src={img} alt="" className="w-full h-full object-cover" />
                      <button
                        onClick={() => setOverlayImages((prev) => prev.filter((_, j) => j !== i))}
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        title={frenchCopy("Remove")}
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3D → CAD: Product Browser from platform */}
            {mode === "3d_to_cad" && (
              <div className="border border-border rounded-lg p-5 space-y-4">
                <h2 className="font-display text-sm text-foreground"><FrenchText text={"Select Product from Platform"} /></h2>
                <p className="font-body text-xs text-muted-foreground">
                  <FrenchText text={"Choose a 3D product image to convert into a 2D CAD vector block with estimated dimensions"} /></p>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder={frenchCopy("Search products…")}
                    className="pl-9 font-body text-xs"
                  />
                </div>
                <CategoryFilterBar
                  category={pickerCategory}
                  subcategory={pickerSubcategory}
                  brand={pickerBrand}
                  onCategoryChange={setPickerCategory}
                  onSubcategoryChange={setPickerSubcategory}
                  onBrandChange={setPickerBrand}
                />
                <ProductPicker
                  search={productSearch}
                  category={pickerCategory || undefined}
                  subcategory={pickerSubcategory || undefined}
                  brand={pickerBrand || undefined}
                  onSelect={(product) => {
                    setSelectedProduct(product);
                    setActiveRequestId(null);
                    clearBriefState();
                    resetWithFreshSourceImage(product.image_url, setSourceImage, setResult, setHistory, setLockedLayoutUrl);
                  }}
                  selectedProduct={selectedProduct}
                />
              </div>
            )}

            {/* CAD Overlay: Technical drawing + CAD blocks */}
            {mode === "cad_overlay" && (
              <div className="border border-border rounded-lg p-5 space-y-4">
                <h2 className="font-display text-sm text-foreground"><FrenchText text={"Technical Drawing"} /></h2>
                <p className="font-body text-xs text-muted-foreground">
                  <FrenchText text={"Upload the technical drawing to overlay CAD blocks onto"} /></p>
                {technicalDrawingUrl ? (
                  <div className="relative group">
                    <img src={technicalDrawingUrl} alt={frenchCopy("Technical drawing")} className="w-full max-h-40 object-contain rounded border border-border" />
                    <button
                      onClick={() => setTechnicalDrawingUrl(null)}
                      className="absolute top-2 right-2 bg-background/80 backdrop-blur-sm rounded-full p-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <RotateCcw className="w-3 h-3 text-foreground" />
                    </button>
                  </div>
                ) : (
                  <CloudUpload
                    folder="axonometric-technical"
                    accept="image/*"
                    label="Upload technical drawing"
                    onUpload={(urls) => setTechnicalDrawingUrl(urls[0])}
                  />
                )}
                <h3 className="font-display text-xs text-foreground pt-2"><FrenchText text={"CAD Blocks to Insert"} /></h3>
                <p className="font-body text-[10px] text-muted-foreground">
                  <FrenchText text={"Select products from the platform or upload custom CAD blocks (max 5)"} /></p>

                {/* Product picker for sourcing CAD blocks from platform */}
                {overlayImages.length < 5 && (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <Input
                        placeholder={frenchCopy("Search platform products for CAD blocks…")}
                        value={cadProductSearch}
                        onChange={(e) => setCadProductSearch(e.target.value)}
                        className="pl-8 h-8 text-xs"
                      />
                    </div>
                    <CategoryFilterBar
                      category={pickerCategory}
                      subcategory={pickerSubcategory}
                      brand={pickerBrand}
                      onCategoryChange={setPickerCategory}
                      onSubcategoryChange={setPickerSubcategory}
                      onBrandChange={setPickerBrand}
                    />
                    <ProductPicker
                      search={cadProductSearch}
                      category={pickerCategory || undefined}
                      subcategory={pickerSubcategory || undefined}
                      brand={pickerBrand || undefined}
                      onSelect={(product) => {
                        if (product.image_url && overlayImages.length < 5) {
                          setOverlayImages((prev) => [...prev, product.image_url].slice(0, 5));
                        }
                      }}
                      selectedProduct={null}
                    />
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {overlayImages.map((img, i) => (
                    <div key={i} className="relative w-16 h-16 border border-border rounded overflow-hidden group">
                      <img src={img} alt="" className="w-full h-full object-contain bg-white" />
                      <button
                        onClick={() => setOverlayImages((prev) => prev.filter((_, j) => j !== i))}
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        title={frenchCopy("Remove")}
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}


            {/* Cooldown Banner */}
            {isCoolingDown && (
              <div className="flex items-center gap-3 rounded-lg border border-yellow-500/30 bg-yellow-500/5 px-4 py-3">
                <Timer className="w-4 h-4 text-yellow-600 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-display text-xs text-foreground">
                    {hasPendingRetry ? frenchCopy("Auto-retry queued") : frenchCopy("Rate limit — cooldown active")}
                  </p>
                  <p className="font-body text-[11px] text-muted-foreground">
                    {hasPendingRetry
                      ? <><FrenchText text={"Will auto-retry in "} /><span className="font-display text-foreground">{cooldownRemaining}s</span></>
                      : <><FrenchText text={"You can retry in "} /><span className="font-display text-foreground">{cooldownRemaining}s</span></>
                    }
                  </p>
                </div>
                {hasPendingRetry && (
                  <button
                    onClick={cancelRetry}
                    className="text-[10px] font-body text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded border border-border"
                  >
                    <FrenchText text={"Cancel"} /></button>
                )}
                <div className="relative w-8 h-8 shrink-0">
                  <svg viewBox="0 0 36 36" className="w-8 h-8 -rotate-90">
                    <circle cx="18" cy="18" r="15" fill="none" stroke="hsl(var(--muted))" strokeWidth="3" />
                    <circle
                      cx="18" cy="18" r="15" fill="none"
                      stroke="hsl(var(--primary))"
                      strokeWidth="3"
                      strokeDasharray={`${(cooldownRemaining / COOLDOWN_SECONDS) * 94.25} 94.25`}
                      strokeLinecap="round"
                      className="transition-all duration-1000 ease-linear"
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center font-display text-[9px] text-foreground">
                    {cooldownRemaining}
                  </span>
                </div>
              </div>
            )}

            {/* Quality Tier Selector */}
            <div className="space-y-1.5">
              <label className="font-display text-xs tracking-wide text-muted-foreground uppercase"><FrenchText text={"Quality Tier"} /></label>
              <div className="grid grid-cols-3 gap-1">
                {([
                  { value: "draft" as const, label: "Draft", desc: "Fast preview" },
                  { value: "standard" as const, label: "Standard", desc: "Balanced" },
                  { value: "premium" as const, label: "Premium", desc: "Max fidelity" },
                ] as const).map((tier) => (
                  <button
                    key={tier.value}
                    onClick={() => setQualityTier(tier.value)}
                    className={`flex flex-col items-center gap-0.5 px-2 py-2 rounded-md border text-xs transition-colors ${
                      qualityTier === tier.value
                        ? "border-primary bg-primary/10 text-primary font-semibold"
                        : "border-border text-muted-foreground hover:border-foreground/30"
                    }`}
                  >
                    <span className="font-display text-[11px]">{tier.label}</span>
                    <span className="text-[9px] opacity-70">{tier.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Generate Button */}
            <Button
              onClick={generate}
              disabled={generating || !sourceImage || isCoolingDown}
              className="w-full"
              size="lg"
            >
              {generating ? (
                <>
                  <DotCircleLoader size="sm" className="mr-2" />
                  <FrenchText text={"Generating…"} /></>
              ) : isCoolingDown ? (
                <>
                  <Timer className="w-4 h-4 mr-2" />
                  <FrenchText text={"Retry in "} />{cooldownRemaining}s
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4 mr-2" />
                  <FrenchText text={"Generate Axonometric View"} /></>
              )}
            </Button>
          </div>

          {/* Right: Result + Filters */}
          <div className="space-y-6">
            {result ? (
              <>
                <div className="border border-border rounded-lg overflow-hidden">
                  <img
                    src={result.storedUrl || result.imageUrl}
                    alt={frenchCopy("Generated axonometric view")}
                    className="w-full object-contain"
                    style={filterStyle}
                  />
                </div>

                {isAdmin && rolesLoaded && (
                  <div className="flex flex-wrap items-center gap-2">
                    <PublishResidenceFloorplan url={result.storedUrl || result.imageUrl} filters={filtersForUrl(result.storedUrl || result.imageUrl)} />
                    <PublishStagedRender renderUrl={result.storedUrl || result.imageUrl} renderFilters={filtersForUrl(result.storedUrl || result.imageUrl)} />
                  </div>
                )}

                <AxonometricTearSheet
                  renderedImage={result.storedUrl || result.imageUrl}
                  sourceProduct={result.sourceProduct || selectedProduct}
                  preloadedFavoriteProductIds={preloadedFavoriteProductIds}
                  aiAttachedProduct={aiAttachedProduct}
                />


                {/* AI Dialogue Box */}
                <div className="border border-border rounded-lg overflow-hidden">
                  <div className="px-4 py-2.5 bg-muted/30 border-b border-border flex items-center gap-2">
                    <Wand2 className="w-3.5 h-3.5 text-muted-foreground" />
                    <h3 className="font-display text-xs text-foreground"><FrenchText text={"AI Edit Prompt"} /></h3>
                    <div className="flex items-center gap-1 ml-auto">
                      <button
                        onClick={handleUndo}
                        disabled={!canUndo}
                        className="p-1 rounded transition-colors disabled:opacity-30 text-muted-foreground hover:text-foreground disabled:hover:text-muted-foreground"
                        title={frenchCopy("Undo — step back to previous version")}
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={handleRedo}
                        disabled={!canRedo}
                        className="p-1 rounded transition-colors disabled:opacity-30 text-muted-foreground hover:text-foreground disabled:hover:text-muted-foreground"
                        title={frenchCopy("Redo — step forward")}
                      >
                        <Redo2 className="w-3.5 h-3.5" />
                      </button>
                      {history.length > 1 && (
                        <span className="font-body text-[9px] text-muted-foreground tabular-nums ml-1">
                          {historyIndex === -1 ? 1 : historyIndex + 1}/{history.length}
                        </span>
                      )}
                    </div>
                  </div>

                  {aiHistory.length > 0 && (
                    <div ref={aiChatRef} className="max-h-48 overflow-y-auto divide-y divide-border/50">
                      {aiHistory.map((msg, i) => (
                        <div key={i} className={`px-4 py-2.5 text-xs font-body ${msg.role === "user" ? "bg-muted/10" : "bg-muted/30"}`}>
                          <span className="font-medium text-muted-foreground mr-1.5">{msg.role === "user" ? frenchCopy("You:") : frenchCopy("AI:")}</span>
                          {msg.role === "ai" && msg.imageUrl ? (
                            <span className="text-foreground"><FrenchText text={"Applied: "} />{msg.text}</span>
                          ) : msg.role === "ai" && msg.text.startsWith("Error:") ? (
                            <span className="text-destructive">{msg.text}</span>
                          ) : (
                            <span className="text-foreground">{msg.text}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Attached texture preview */}
                  {aiTextureUrl && !aiAttachedProduct && (
                    <div className="flex items-center gap-2 px-3 pt-2.5">
                      <div className="flex items-center gap-2 bg-muted/40 rounded-md px-2.5 py-1.5 flex-1 min-w-0">
                        <img src={aiTextureUrl} alt={frenchCopy("Texture swatch")} className="w-8 h-8 rounded border border-border object-cover shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="font-display text-[10px] text-foreground truncate">{aiTextureLabel || frenchCopy("Custom Texture Swatch")}</p>
                          <p className="font-body text-[9px] text-muted-foreground truncate"><FrenchText text={"Describe which wall to apply it to"} /></p>
                        </div>
                        <button onClick={() => { setAiTextureUrl(null); setAiTextureLabel(null); }} className="shrink-0 text-muted-foreground hover:text-foreground transition-colors">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Attached product preview */}
                  {aiAttachedProduct && (
                    <div className="flex items-center gap-2 px-3 pt-2.5">
                      <div className="flex items-center gap-2 bg-muted/40 rounded-md px-2.5 py-1.5 flex-1 min-w-0">
                        <img src={aiAttachedProduct.image_url} alt="" className="w-8 h-8 rounded border border-border object-cover shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="font-display text-[10px] text-foreground truncate">{aiAttachedProduct.product_name}</p>
                          <p className="font-body text-[9px] text-muted-foreground truncate"><FrenchText text={"by "} />{aiAttachedProduct.brand_name}</p>
                        </div>
                        <button onClick={() => setAiAttachedProduct(null)} className="shrink-0 text-muted-foreground hover:text-foreground transition-colors">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Product picker dropdown */}
                  {aiProductPickerOpen && !aiAttachedProduct && (
                    <div className="px-3 pt-2.5 space-y-2">
                      <div className="relative">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
                        <input
                          type="text"
                          placeholder={frenchCopy("Search products…")}
                          value={aiProductSearch}
                          onChange={(e) => setAiProductSearch(e.target.value)}
                          className="w-full pl-7 pr-3 py-1.5 border border-border rounded-md font-body text-[11px] bg-background text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-foreground/20"
                        />
                      </div>
                      <CategoryFilterBar
                        category={pickerCategory}
                        subcategory={pickerSubcategory}
                        brand={pickerBrand}
                        onCategoryChange={setPickerCategory}
                        onSubcategoryChange={setPickerSubcategory}
                        onBrandChange={setPickerBrand}
                      />
                      <ProductPicker
                        search={aiProductSearch}
                        category={pickerCategory || undefined}
                        subcategory={pickerSubcategory || undefined}
                        brand={pickerBrand || undefined}
                        onSelect={(product) => {
                          setAiAttachedProduct(product);
                          setAiProductPickerOpen(false);
                          setAiProductSearch("");
                        }}
                        selectedProduct={null}
                      />
                    </div>
                  )}

                  {/* Wallcovering picker panel */}
                  {aiTexturePickerOpen && !aiTextureUrl && !aiAttachedProduct && (
                    <div className="px-3 pt-2.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="font-display text-[10px] text-foreground"><FrenchText text={"Wallcoverings"} /></p>
                        <button
                          onClick={() => textureInputRef.current?.click()}
                          className="font-body text-[10px] text-muted-foreground hover:text-foreground underline transition-colors"
                        >
                          {aiTextureUploading ? frenchCopy("Uploading…") : frenchCopy("Upload custom swatch")}
                        </button>
                      </div>
                      <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto pr-1">
                        {wallcoveringProducts.map((wp) => (
                          <button
                            key={wp.id}
                            onClick={() => {
                              setAiTextureUrl(wp.image_url);
                              setAiTextureLabel(`${wp.product_name} — ${wp.brand_name}`);
                              setAiTexturePickerOpen(false);
                            }}
                            className="group relative rounded-md border border-border overflow-hidden hover:ring-1 hover:ring-foreground/30 transition-all aspect-square"
                            title={frenchTemplate("__MA_VALUE_0__ by __MA_VALUE_1__", [wp.product_name, wp.brand_name])}
                          >
                            <img src={wp.image_url!} alt={wp.product_name} className="w-full h-full object-cover" />
                            <div className="absolute inset-x-0 bottom-0 bg-background/80 backdrop-blur-sm px-1 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                              <p className="font-display text-[8px] text-foreground truncate">{wp.product_name}</p>
                              <p className="font-body text-[7px] text-muted-foreground truncate">{wp.brand_name}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Hidden file input for texture upload */}
                  <input
                    ref={textureInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleTextureUpload}
                  />

                  <div className="flex flex-wrap gap-1.5 px-3 pt-2">
                    {[
                      { label: "Move near window", prompt: "Move the chair next to the window, keep the same style and angle" },
                      { label: "Move to corner", prompt: "Move the chair to the corner near the sofa" },
                      { label: "Move away from bed", prompt: "Move the chair away from the bed, towards the centre of the room" },
                      { label: "Remove it", prompt: "Remove the small chair next to the bed and fill the floor with matching marble" },
                      { label: "Replace product", action: "picker" },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        onClick={() => {
                          if (chip.action === "picker") {
                            setAiProductPickerOpen(true);
                            setAiTexturePickerOpen(false);
                          } else {
                            setAiPrompt(chip.prompt!);
                          }
                        }}
                        disabled={aiSending || !!aiAttachedProduct || !!aiTextureUrl}
                        className="font-body text-[10px] px-2 py-1 rounded-full border border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground transition-colors disabled:opacity-30"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 p-3">
                    <button
                      onClick={() => { setAiProductPickerOpen(!aiProductPickerOpen); setAiTexturePickerOpen(false); }}
                      disabled={aiSending || !!aiTextureUrl}
                      className={`shrink-0 rounded-md border p-2 transition-colors disabled:opacity-50 ${
                        aiAttachedProduct || aiProductPickerOpen
                          ? "border-foreground bg-foreground text-background"
                          : "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                      }`}
                      title={frenchCopy("Attach a product image")}
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => { setAiTexturePickerOpen(!aiTexturePickerOpen); setAiProductPickerOpen(false); }}
                      disabled={aiSending || !!aiAttachedProduct}
                      className={`shrink-0 rounded-md border p-2 transition-colors disabled:opacity-50 ${
                        aiTextureUrl || aiTexturePickerOpen
                          ? "border-foreground bg-foreground text-background"
                          : "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                      }`}
                      title={frenchCopy("Apply wallpaper / texture to a wall")}
                    >
                      {aiTextureUploading ? <DotCircleLoader size="sm" className="w-3.5 h-3.5" /> : <Paintbrush className="w-3.5 h-3.5" />}
                    </button>
                    <input
                      type="text"
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendAiPrompt(); } }}
                      placeholder={aiTextureUrl ? frenchCopy("\"Apply to the back wall\" or \"the wall behind the sofa\"") : aiAttachedProduct ? frenchCopy("\"Replace the sofa with this product\"") : frenchCopy("\"Change the sofa to dark blue velvet\"")}
                      disabled={aiSending}
                      className="flex-1 border border-border rounded-md px-3 py-2 font-body text-xs bg-background text-foreground placeholder:text-muted-foreground focus:outline-hidden focus:ring-1 focus:ring-foreground/20 disabled:opacity-50"
                    />
                    <Button size="sm" onClick={sendAiPrompt} disabled={aiSending || !aiPrompt.trim()}>
                      {aiSending ? <DotCircleLoader size="sm" className="w-3.5 h-3.5" /> : <Wand2 className="w-3.5 h-3.5" />}
                    </Button>
                  </div>
                </div>

                {/* Source Product Link — click to view original 3D */}
                {result.sourceProduct && (
                  <div className="flex items-center gap-3 bg-muted/30 border border-border rounded-lg px-4 py-3">
                    <a
                      href={result.sourceProduct.image_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 w-10 h-10 rounded border border-border overflow-hidden hover:ring-1 hover:ring-foreground transition-all"
                      title={frenchCopy("View original 3D image")}
                    >
                      <img src={result.sourceProduct.image_url} alt="" className="w-full h-full object-cover" />
                    </a>
                    <div className="flex-1 min-w-0">
                      <p className="font-display text-xs text-foreground truncate">{result.sourceProduct.product_name}</p>
                      <p className="font-body text-[10px] text-muted-foreground truncate"><FrenchText text={"by "} />{result.sourceProduct.brand_name}</p>
                    </div>
                    <a
                      href={result.sourceProduct.image_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 flex items-center gap-1 font-body text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <Link2 className="w-3 h-3" /><FrenchText text={"View 3D"} /></a>
                  </div>
                )}

                {/* Filter Controls */}
                <div className="border border-border rounded-lg p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm text-foreground"><FrenchText text={"Adjust Filters"} /></h2>
                    <button
                      onClick={resetFilters}
                      className="font-body text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <FrenchText text={"Reset"} /></button>
                  </div>

                  {[
                    { label: "Brightness", value: brightness, set: setBrightness, min: 50, max: 150 },
                    { label: "Contrast", value: contrast, set: setContrast, min: 50, max: 150 },
                    { label: "Saturation", value: saturation, set: setSaturation, min: 0, max: 200 },
                    { label: "Warmth", value: warmth, set: setWarmth, min: 0, max: 50 },
                  ].map((f) => (
                    <div key={f.label} className="space-y-1.5">
                      <div className="flex justify-between">
                        <span className="font-body text-xs text-muted-foreground">{f.label}</span>
                        <span className="font-body text-xs text-muted-foreground">{f.value}%</span>
                      </div>
                      <Slider
                        value={[f.value]}
                        onValueChange={([v]) => f.set(v)}
                        min={f.min}
                        max={f.max}
                        step={1}
                      />
                    </div>
                  ))}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={downloadImage}>
                    <Download className="w-3.5 h-3.5 mr-1.5" /><FrenchText text={"Download"} /></Button>
                  <MultiViewTurntable sourceImageUrl={result?.storedUrl || result?.imageUrl} initialZone={restoredProposalDraft?.roomZone ?? null} pieces={restoredProposalDraft?.products ?? lockedProposalProducts ?? []} shellUrl={restoredProposalDraft?.shellUrl ?? null} lockedRoomUrl={restoredProposalDraft?.eyeLevelResult ?? null} masterFilters={filtersForUrl(restoredProposalDraft?.eyeLevelResult ?? null)} shellFilters={filtersForUrl(restoredProposalDraft?.shellUrl ?? null)} />
                  {result && (
                    <Button
                      variant={lockedLayoutUrl ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        if (lockedLayoutUrl) {
                          setLockedLayoutUrl(null);
                          toast({ title: frenchCopy("Layout anchor cleared") });
                        } else {
                          const url = result.storedUrl || result.imageUrl;
                          setLockedLayoutUrl(url);
                          toast({ title: frenchCopy("Layout locked"), description: frenchCopy("This render will anchor all future regenerations.") });
                        }
                      }}
                    >
                      <Link2 className="w-3.5 h-3.5 mr-1.5" />
                      {lockedLayoutUrl ? frenchCopy("Unlock Layout") : frenchCopy("Lock Layout")}
                    </Button>
                  )}
                  {!lockedLayoutUrl && (
                    <label>
                      <Button variant="outline" size="sm" asChild>
                        <span>
                          <Upload className="w-3.5 h-3.5 mr-1.5" /><FrenchText text={"Import Reference"} /></span>
                      </Button>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const ext = file.name.split(".").pop() || "png";
                          const path = `axonometric-refs/${crypto.randomUUID()}.${ext}`;
                          const { error } = await supabase.storage.from("gallery").upload(path, file);
                          if (error) { toast({ title: frenchCopy("Upload failed"), description: error.message, variant: "destructive" }); return; }
                          const { data: pub } = supabase.storage.from("gallery").getPublicUrl(path);
                          setLockedLayoutUrl(pub.publicUrl);
                          setLightingStrength(80);
                          toast({ title: frenchCopy("Reference imported & locked"), description: frenchCopy("This image will anchor all future regenerations.") });
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                  {lockedLayoutUrl && (
                    <div className="flex items-center gap-2 w-full mt-1">
                      <span className="font-body text-[10px] text-muted-foreground whitespace-nowrap"><FrenchText text={"Lighting match"} /></span>
                      <Slider
                        value={[lightingStrength]}
                        onValueChange={([v]) => setLightingStrength(v)}
                        min={0}
                        max={100}
                        step={5}
                        className="flex-1"
                      />
                      <span className="font-body text-[10px] text-muted-foreground w-8 text-right">{lightingStrength}%</span>
                    </div>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowProposal(true)}
                    disabled={!result}
                  >
                    <Layers className="w-3.5 h-3.5 mr-1.5" />
                    <FrenchText text={"Proposal Builder"} />{emptyRoomGenerating && <DotCircleLoader size="sm" className="ml-1.5" />}
                  </Button>
                </div>

                {/* Save to Gallery */}
                <div className="border border-border rounded-lg p-5 space-y-3">
                  <h2 className="font-display text-sm text-foreground flex items-center gap-2">
                    <Save className="w-3.5 h-3.5" /><FrenchText text={"Save to Gallery"} /></h2>
                  <Input
                    value={galleryTitle}
                    onChange={(e) => setGalleryTitle(e.target.value)}
                    placeholder={frenchCopy("Title (e.g. Marina Bay Living Room)")}
                    maxLength={200}
                    className="font-body text-xs"
                  />
                  <Textarea
                    value={galleryDesc}
                    onChange={(e) => setGalleryDesc(e.target.value)}
                    placeholder={frenchCopy("Description (optional)")}
                    maxLength={500}
                    rows={2}
                    className="font-body text-xs"
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      disabled={savingToGallery || !galleryTitle.trim()}
                      onClick={async () => {
                        await saveToGallery(false);
                      }}
                    >
                      <EyeOff className="w-3.5 h-3.5 mr-1.5" /><FrenchText text={"Save Draft"} /></Button>
                    <Button
                      size="sm"
                      className="flex-1"
                      disabled={savingToGallery || (!galleryTitle.trim() && !linkedProposal)}
                      onClick={async () => {
                        await saveToGallery(true);
                      }}
                    >
                      {savingToGallery ? <DotCircleLoader size="sm" className="w-3.5 h-3.5 mr-1.5" /> : <Eye className="w-3.5 h-3.5 mr-1.5" />}
                      <FrenchText text={"Save & Publish"} /></Button>
                  </div>
                  {linkedProposal && isAdmin && (
                    <p className="font-body text-[11px] text-muted-foreground">
                      <FrenchText text={"Save & Publish attaches this render to Page 2 (Spatial Context) of "} />{linkedProposal.residenceName} ({linkedProposal.tierName}).
                    </p>
                  )}
                </div>

                {/* Save as Reference Style */}
                <div className="border border-border rounded-lg p-5 space-y-3">
                  <h2 className="font-display text-sm text-foreground flex items-center gap-2">
                    <Paintbrush className="w-3.5 h-3.5" /><FrenchText text={"Reference Style"} /></h2>
                  <p className="font-body text-xs text-muted-foreground">
                    <FrenchText text={"Lock in this render as the style target for all future "} /><span className="font-medium text-foreground">{mode.replace(/_/g, " ")}</span> <FrenchText text={" generations."} /></p>
                  {currentRefStyle && (
                    <div className="flex items-center gap-2 p-2 rounded-md bg-muted/30 border border-border">
                      <img src={currentRefStyle.image_url} alt={frenchCopy("Current reference")} className="w-10 h-10 rounded object-cover" />
                      <span className="font-body text-[10px] text-muted-foreground flex-1">
                        <FrenchText text={"Current reference saved "} />{new Date(currentRefStyle.updated_at).toLocaleDateString()}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={deletingRefStyle}
                        aria-label={frenchCopy("Remove saved reference style")}
                        className="h-7 px-2 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => { void deleteReferenceStyle(); }}
                      >
                        {deletingRefStyle ? <DotCircleLoader size="sm" className="w-3 h-3" /> : <Trash2 className="w-3.5 h-3.5" />}
                      </Button>
                    </div>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    disabled={!result || savingRefStyle}
                    onClick={saveAsReferenceStyle}
                  >
                    {savingRefStyle ? <DotCircleLoader size="sm" className="w-3.5 h-3.5 mr-1.5" /> : <Paintbrush className="w-3.5 h-3.5 mr-1.5" />}
                    {currentRefStyle ? frenchCopy("Update Reference Style") : frenchCopy("Save as Reference Style")}
                  </Button>
                </div>

                {/* Deliver to requester */}
                {activeRequestId && (
                  <div className="border border-foreground/20 rounded-lg p-5 space-y-3 bg-muted/20">
                    <h2 className="font-display text-sm text-foreground"><FrenchText text={"Deliver to Requester"} /></h2>
                    <Textarea
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder={frenchCopy("Add notes for the user (optional)…")}
                      maxLength={1000}
                      rows={2}
                      className="font-body text-xs"
                    />
                    <Button onClick={completeRequest} className="w-full" size="sm">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                      <FrenchText text={"Mark Complete & Deliver Result"} /></Button>
                  </div>
                )}

                {result.text && (
                  <p className="font-body text-xs text-muted-foreground italic">{result.text}</p>
                )}
              </>
            ) : (
              <div className="border border-dashed border-border rounded-lg flex items-center justify-center min-h-[400px]">
                <p className="font-body text-sm text-muted-foreground">
                  <FrenchText text={"Generated axonometric view will appear here"} /></p>
              </div>
            )}

            {/* History */}
            {history.length > 0 && (
              <div className="border border-border rounded-lg p-5 space-y-3">
                <h2 className="font-display text-sm text-foreground"><FrenchText text={"Session Versions"} /></h2>
                <div className="grid grid-cols-4 gap-2">
                  {history.map((h, i) => (
                    <div key={sessionImageKey(h)} className="relative">
                    <Button variant="ghost"
                      aria-label={frenchTemplate("Open session version __MA_VALUE_0__", [i + 1])}
                      onClick={() => { setResult(h); setHistoryIndex(i === 0 ? -1 : i); }}
                      className={`h-auto w-full p-0 border rounded overflow-hidden transition-all ${
                        result && sessionImageKey(result) === sessionImageKey(h) ? "border-foreground ring-1 ring-foreground" : "border-border hover:border-foreground/30"
                      }`}
                    >
                      <img
                        src={h.storedUrl || h.imageUrl}
                        alt=""
                        className="w-full aspect-square object-cover"
                      />
                    </Button>
                    <Button variant="outline" size="icon" className="absolute top-1 right-1 size-7 bg-background" aria-label={frenchTemplate("Delete session version __MA_VALUE_0__", [i + 1])} title={frenchCopy("Delete session version")} onClick={() => { setHistory(previous => removeSessionVersion(previous, h)); setHistoryIndex(-1); }}><Trash2 className="size-3.5" /></Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Persistent Per-Project Render History */}
        <AiRenderHistoryPanel
          entries={renderHistory}
          loading={renderHistoryLoading}
          projects={studioProjects}
          scope={historyScope}
          onScopeChange={setHistoryScope}
          activeResultUrl={result ? (result.storedUrl || result.imageUrl) : null}
          compareIds={compareIds}
          onToggleCompare={(id) => setCompareIds((prev) => toggleCompareSelection(prev, id))}
          onOpenCompare={() => setCompareOpen(true)}
          onClearCompare={() => setCompareIds([])}
          onReopen={handleReopenHistoryEntry}
          onDelete={handleDeleteHistoryEntry}
          deletingId={deletingHistoryId}
        />
      </div>

      <AiRenderCompareDialog
        open={compareOpen && !!comparePair}
        onOpenChange={setCompareOpen}
        pair={comparePair}
        onReopen={handleReopenHistoryEntry}
      />

      {/* Scene Editor */}
      <Dialog open={showSceneEditor && !!result} onOpenChange={setShowSceneEditor}>
      {result && (
        <DialogContent hideClose aria-describedby={undefined} className="inset-0 left-0 top-0 h-[100dvh] max-w-none translate-x-0 translate-y-0 rounded-none border-0 p-0 sm:rounded-none">
        <DialogTitle className="sr-only"><FrenchText text={"Scene Editor"} /></DialogTitle>
        <Suspense fallback={null}>
          <AxonometricSceneEditor
            imageUrl={result.storedUrl || result.imageUrl}
            style={style}
            onClose={() => setShowSceneEditor(false)}
            onResult={(res) => {
              const gen: GenerationResult = {
                imageUrl: res.imageUrl,
                storedUrl: res.storedUrl,
                text: res.text,
                sourceProduct: result.sourceProduct,
                mode: "composite",
              };
              pushResult(gen);
              void persistRenderHistoryEntry({
                resultImageUrl: res.imageUrl,
                storedUrl: res.storedUrl ?? null,
                mode: "composite",
                kind: "scene_edit",
                promptNote: "Scene editor composite",
                sourceImageUrl: sourceImage,
                sourceProduct: result.sourceProduct,
                text: res.text,
              });
              setShowSceneEditor(false);
            }}
          />
        </Suspense>
        </DialogContent>
      )}
      </Dialog>

      {/* Proposal Builder */}
      <Dialog open={showProposal && !!result && !waitingForLinkedProposal} onOpenChange={setShowProposal}>
        {result && !waitingForLinkedProposal && (
        <DialogContent hideClose aria-describedby={undefined} className="inset-0 left-0 top-0 h-[100dvh] max-w-none translate-x-0 translate-y-0 overflow-y-auto rounded-none border-0 p-0 sm:rounded-none">
          <DialogTitle className="sr-only"><FrenchText text={"Proposal Builder"} /></DialogTitle>
          <div className="w-full min-w-0 max-w-7xl mx-auto px-6 py-8">
            <Suspense fallback={<div className="py-16 text-center font-body text-sm text-muted-foreground"><FrenchText text={"Loading Proposal Builder…"} /></div>}>
              <ProposalBuilder
                key={proposalSourceKey}
                sourceKey={proposalSourceKey}
                initialDraft={restoredProposalDraft}
                onDraftChange={setProposalDraft}
                lockedProducts={lockedProposalProducts}
                sourcePlanUrl={sourceImage}
                furnishedImageUrl={result.storedUrl || result.imageUrl}
                emptyRoomUrl={emptyRoomSourceUrl === (result.storedUrl || result.imageUrl) ? emptyRoomUrl : null}
                emptyRoomGenerating={emptyRoomGenerating}
                emptyRoomError={emptyRoomError}
                onPrepareEmptyRoom={() => void generateEmptyRoom(result.storedUrl || result.imageUrl)}
                style={style}
                preloadedProductIds={preloadedFavoriteProductIds}
                imageFilters={imageFilters}
                bakedFilterKeys={bakedFilterKeys}
                onMarkUrlBaked={markUrlBaked}
                onClose={() => setShowProposal(false)}
                onShellGenerated={({ url, direction, roomName }) => {
                  void persistRenderHistoryEntry({
                    resultImageUrl: url,
                    storedUrl: url,
                    mode: "eye_level_shell",
                    kind: "generation",
                    promptNote: direction === "reverse" ? `${roomName} · 180° Reverse Shell` : `${roomName} · Eye-Level Shell`,
                  });
                }}
                onResult={(res) => {
                  // Proposal stays in the builder's side-by-side view;
                  // don't overwrite the main studio result.
                  const { pendingShellCandidate: _pending, ...historyDraft } = res.draft;
                  void persistRenderHistoryEntry({ resultImageUrl: res.imageUrl, storedUrl: res.storedUrl, mode: res.renderView === "eye-level" ? "eye_level_proposal" : "proposal_render", kind: "scene_edit", text: res.text, proposalDraft: historyDraft, proposalLayoutUrl: result.storedUrl || result.imageUrl, ...(emptyRoomUrl ? { proposalEmptyRoomUrl: emptyRoomUrl } : {}) });
                }}
                onExportPageTwo={async imageUrl => {
                  if (/^(data:|blob:)/.test(imageUrl)) throw new Error("This image has not been saved yet. Save it before exporting.");
                  const { downloadViewingRoomProposal } = await import("@/lib/viewingRoomProposal");
                  if (linkedProposal) {
                    if (!lockedProposalProducts || proposalDraft?.products.length !== lockedProposalProducts.length || proposalDraft.products.some((p, i) => p.id !== lockedProposalProducts[i]?.id || p.material_override)) throw new Error("The client proposal requires its complete locked collection and finishes.");
                    const published = await publishToProposal({ data: { proposalId: linkedProposal.proposalId, axonometricRenderUrl: imageUrl } });
                    activeProject?.setLinkedProposal(current => current ? { ...current, axonometricRenderUrl: published.axonometricRenderUrl, visualiserPublishedAt: published.visualiserPublishedAt } : current);
                    setStandaloneProposal(current => current ? { ...current, axonometricRenderUrl: published.axonometricRenderUrl, visualiserPublishedAt: published.visualiserPublishedAt } : current);
                    const shared = await loadSharedProposal({ data: { shareToken: published.shareToken } });
                    if (!shared || shared.axonometric_render_url !== imageUrl) throw new Error("Render saved to Page 2, but the proposal could not be read back. Retry the PDF download.");
                    await downloadViewingRoomProposal(shared.snapshot, shared.residence.name, shared.developer.name, { hero: shared.developer.hero, logo: shared.developer.logo, floorplan: shared.residence.floorplan_url, specs: shared.residence.specs_label, axonometricRenderUrl: imageUrl, walkthroughUrl: shared.walkthrough_url, language });
                  } else {
                    const products = proposalDraft?.products ?? [];
                    if (!products.length) throw new Error("Select furniture before exporting.");
                    const items: ViewingRoomChoice[] = products.map(p => ({ id: p.id, product_name: p.product_name, brand_name: p.brand_name, category: null, subcategory: null, image_url: p.image_url, dimensions: p.dimensions ?? null, width_mm: null, depth_mm: null, height_mm: null, glb_url: null, lead_time: null, retail_price: null, retail_price_from: false, finish_options: [], size_options: [], materials: Object.fromEntries((p.selected_finishes ?? []).map(f => [f.axis, { id: f.name, name: f.name, category: f.axis, brand_name: p.brand_name, image_url: f.image_url ?? null, material_type: null, color_family: null }])) }));
                    await downloadViewingRoomProposal({ package: "Selected", currency: exportCurrency.currency, total: 0, items }, selectedProject?.name || "Private Residence", "Maison Affluency", { hero: imageUrl, floorplan: sourceImage, axonometricRenderUrl: imageUrl, language });
                  }
                  toast({ title: frenchCopy("Client Proposal PDF downloaded"), description: frenchCopy("The selected render appears on Page 2.") });
                }}
              />
            </Suspense>
          </div>
        </DialogContent>
        )}
      </Dialog>
    </>
  );
};

const TradeAxonometric = () => {
  const { isAdmin, rolesLoaded } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (rolesLoaded && !isAdmin) {
      supabase
        .rpc("log_unauthorized_access", {
          _route: "/admin/ai-render-studio",
          _details: {
            timestamp: new Date().toISOString(),
            user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
            referrer: typeof document !== "undefined" ? document.referrer || null : null,
          },
        })
        .then(({ error }) => {
          if (error) console.warn("[axonometric] audit log failed", error);
        });
      const id = setTimeout(() => navigate("/dashboard", { replace: true }), 0);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [isAdmin, rolesLoaded, navigate]);

  if (!rolesLoaded) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <DotCircleLoader />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 text-center">
        <Helmet>
          <title>Admin Only — Maison Affluency</title>
        </Helmet>
        <h1 className="font-heading text-2xl text-foreground mb-3"><FrenchText text={"Admin Only"} /></h1>
        <p className="font-body text-sm text-muted-foreground max-w-md">
          <FrenchText text={"AI Render Studio is restricted to admin users. You are being redirected to your dashboard."} /></p>
      </div>
    );
  }

  return <TradeAxonometricWorkspace />;
};

export default TradeAxonometric;
