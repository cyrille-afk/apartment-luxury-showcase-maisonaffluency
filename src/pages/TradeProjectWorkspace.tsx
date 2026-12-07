import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { lazy, Suspense, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link, useLocation, useSearchParams } from "@/lib/router-compat";
import { Map, Layers, Armchair, Clapperboard, Eye, Image, Ruler, Upload, Square, Trash2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import SourceUpload from "@/components/trade/SourceUpload";
import WorkspaceShare from "@/components/trade/WorkspaceShare";
import ToolsBreadcrumb from "@/components/trade/ToolsBreadcrumb";
import LayoutPlanCanvas from "@/components/trade/visualiser/LayoutPlanCanvas";
import ProjectAssetsDrawer from "@/components/trade/visualiser/ProjectAssetsDrawer";
import { ActiveProjectProvider, useActiveProject } from "@/contexts/ActiveProjectContext";
import { useProjectInventory, type ProjectInventoryItem } from "@/contexts/ProjectInventoryContext";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { clampToRoom, DEFAULT_COLUMN_SIZE_M, formatRoomDimensions, patchLayoutItem, type WorkspaceView } from "@/lib/activeProjectLayout";
import { createPlacedObject, inventoryItemToPlaceable, MAX_PLACED_OBJECTS } from "@/lib/placedObjectFactory";
import { formatGap, tightestGap } from "@/lib/layoutGuides";
import { resolveDimensions } from "@/lib/productDimensions";
import { DEFAULT_SLOT_SPACING, footprintRadius, pickFootprintSlot } from "@/lib/visualiserPlacement";
import { useVisualiserHandoffScope } from "@/lib/visualiserHandoffScope";
import { writeSharedRoomLayout } from "@/lib/sharedRoomLayout";
import { buildVisualiserProposalStaging, sharedProposalPath } from "@/lib/viewingRoomVisualiser";
import { getViewingRoomProposalForVisualiser } from "@/lib/viewingRoomVisualiser.functions";
import { buildImageStudioHref } from "@/lib/aiRenderHistory";
const Sandbox = lazy(() => import("./TradeVisualiser"));
const WalkthroughStudio = lazy(() => import("./TradeAILayoutStudio"));
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function WorkspacePanels({ proposalId }: { proposalId: string | null }) {
  const frenchCopy = useFrenchCopy();
  const { isAdmin, rolesLoaded } = useAuth();
  const project = useActiveProject();
  const { projectInventory } = useProjectInventory();
  const loadProposal = useServerFn(getViewingRoomProposalForVisualiser);
  const [proposalStatus, setProposalStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [visited, setVisited] = useState(false);
  const [walkVisited, setWalkVisited] = useState(false);
  const [planSelectedId, setPlanSelectedId] = useState<string | null>(null);
  const [showGuides, setShowGuides] = useState(true);
  const [selectedColumnId, setSelectedColumnId] = useState<string | null>(null);
  useEffect(() => {
    setPlanSelectedId(current => current && !project?.objects.some(object => object.instanceId === current) ? null : current);
  }, [project?.objects]);
  useEffect(() => { if (project?.view !== "plan") setVisited(true); if (project?.view === "walkthrough") setWalkVisited(true); }, [project?.view]);
  useEffect(() => {
    if (!proposalId || !project || !rolesLoaded) return;
    if (!isAdmin) { setProposalStatus("error"); return; }
    let cancelled = false;
    setProposalStatus("loading");
    void (async () => {
      const payload = await loadProposal({ data: { proposalId } });
      if (cancelled) return;
      const staged = buildVisualiserProposalStaging(payload);
      project.setFloorPlanUrl(staged.floorPlanUrl);
      project.setBounds(staged.bounds);
      project.setObjects(staged.objects);
      project.setLinkedProposal(staged.linkedProposal);
      writeSharedRoomLayout(staged.sharedRoomLayout);
      window.dispatchEvent(new CustomEvent("ma-live-room-layout", { detail: staged.sharedRoomLayout }));
      setVisited(true);
      setProposalStatus("ready");
      toast.success(`Loaded ${payload.layout.name} (${payload.tierName}) — ${staged.objects.length} locked piece${staged.objects.length === 1 ? "" : "s"}.`);
    })().catch(() => {
      if (!cancelled) {
        setProposalStatus("error");
        toast.error(frenchCopy("Could not load this locked client proposal."));
      }
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proposalId, rolesLoaded, isAdmin]);
  if (!project) return null;
  const { view, setView, state } = project;
  const gap = tightestGap(project.objects, state.bounds);
  const gapChip = gap && project.objects.length > 0 && (
    <span
      data-testid="tightest-gap"
      className={cn(
        "text-xs",
        gap.level === "comfortable" && "text-success",
        gap.level === "tight" && "text-warning",
        gap.level === "blocked" && "text-destructive",
      )}
    >
      <FrenchText text={"Tightest gap "} />{formatGap(gap.distance)}
    </span>
  );

  // Single spawn path for the 2D plan: drop coordinates (or a free slot for
  // click-to-place) become the piece's layout (x, y) instantly, and the shared
  // objects array carries it straight into the Axonometric Studio 3D scene.
  const placeInventoryItem = (item: ProjectInventoryItem, at?: [number, number]) => {
    if (project.objects.length >= MAX_PLACED_OBJECTS) {
      toast.error(`This composition can hold up to ${MAX_PLACED_OBJECTS} objects.`);
      return;
    }
    const placeable = inventoryItemToPlaceable(item);
    const position: [number, number, number] = at
      ? [at[0], 0, at[1]]
      : (() => {
          const [x, y] = pickFootprintSlot(
            project.objects.map((o) => ({ position: o.position, radius: footprintRadius(resolveDimensions(o), o.scale) })),
            footprintRadius(resolveDimensions(placeable)),
            DEFAULT_SLOT_SPACING,
            [0, 0],
          );
          return [x, 0, y];
        })();
    const next = createPlacedObject(placeable, position);
    project.setObjects((current) => [...current, next]);
    setPlanSelectedId(next.instanceId);
    toast.success(`${item.productName} placed on the layout.`);
  };

  const handlePlanDrop = (key: string, x: number, y: number) => {
    const item = projectInventory.find((entry) => entry.instanceId === key);
    if (item) placeInventoryItem(item, [x, y]);
  };

  const tabs: { value: WorkspaceView; label: string; icon: typeof Map }[] = [{ value: "plan", label: "2D Layout Plan", icon: Map }, { value: "axonometric", label: "3D Isometric View", icon: Layers }, { value: "sandbox", label: "Eye-Level Sandbox", icon: Armchair }, { value: "walkthrough", label: "Walkthrough & Video", icon: Clapperboard }];
  const imageStudioHref = buildImageStudioHref({ proposalId, projectId: state.projectId });
  return <div className="flex h-full min-h-0 flex-col bg-background">
    <div className="relative z-40 w-full shrink-0 border-b border-border/40 bg-background px-3 py-3 sm:px-6">
      <ToolsBreadcrumb className="mb-0" />
    </div>
    {proposalId && (
      <div role="status" className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2 text-xs sm:px-6">
        {proposalStatus === "loading" && <span className="text-muted-foreground"><FrenchText text={"Loading locked client proposal into Visualiser…"} /></span>}
        {proposalStatus === "error" && <span className="text-destructive"><FrenchText text={"Locked client proposal couldn’t load (admin access required)."} /></span>}
        {project.linkedProposal && (
          <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium text-foreground"><FrenchText text={"Linked Proposal · "} />{project.linkedProposal.residenceName} ({project.linkedProposal.tierName})</span>
              <span className="text-muted-foreground">{project.linkedProposal.developerName}</span>
              <span className="text-muted-foreground">
                <FrenchText text={"Page 2 Spatial Context: "} />{project.linkedProposal.axonometricRenderUrl ? frenchCopy("Axonometric published") : frenchCopy("Axonometric pending")} · {project.linkedProposal.walkthroughUrl ? frenchCopy("Walkthrough published") : frenchCopy("Walkthrough pending")}
              </span>
            </div>
            <Button asChild size="sm" variant="outline" className="h-7 text-xs">
              <a href={sharedProposalPath(project.linkedProposal.shareToken)} target="_blank" rel="noreferrer">
                <ExternalLink className="size-3.5" />
                <FrenchText text={"Open Client Proposal Page"} /></a>
            </Button>
          </>
        )}
      </div>
    )}
    <div role="tablist" aria-label={frenchCopy("Project workspace views")} className="flex shrink-0 gap-1 overflow-x-auto border-b border-border px-3 py-2 sm:px-6">
      {tabs.map(tab => <Button key={tab.value} id={`workspace-${tab.value}`} role="tab" aria-selected={view === tab.value} aria-controls={`panel-${tab.value}`} variant="ghost" className={cn("shrink-0 rounded-none border-b-2 text-xs sm:text-sm", view === tab.value ? "border-primary text-foreground" : "border-transparent text-muted-foreground")} onClick={() => setView(tab.value)}><tab.icon className="h-4 w-4" />{<FrenchText text={tab.label} />}</Button>)}
      {view !== "sandbox" && view !== "walkthrough" && <div className="ml-auto flex items-center"><WorkspaceShare /></div>}
    </div>
    <section id="panel-plan" role="tabpanel" aria-labelledby="workspace-plan" hidden={view !== "plan"} className={cn("flex min-h-0 flex-1 flex-col overflow-hidden", view !== "plan" && "hidden")}>
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-4 px-4 pt-4 sm:px-6"><h1 className="font-display text-2xl"><FrenchText text={"2D Layout Plan"} /></h1><SourceUpload folder="axonometric-sources" label="Upload floor plan" onSourceReady={project.setFloorPlanUrl} /></div>
      <div className="flex shrink-0 flex-wrap items-end gap-4 px-4 py-4 sm:px-6">{(["width", "depth", "height"] as const).map(axis => <div key={axis} className="w-28 space-y-1"><Label htmlFor={`room-${axis}`} className="capitalize">{axis} (m)</Label><Input id={`room-${axis}`} type="number" min="2" max="100" step="0.1" value={state.bounds[axis]} onChange={event => { const value = Number(event.target.value); if (Number.isFinite(value) && value >= 2 && value <= 100) project.setBounds(current => ({ ...current, [axis]: value })); }} /></div>)}<Button variant="outline" onClick={() => setView("axonometric")}><Layers className="h-4 w-4" /><FrenchText text={"Open 3D Isometric View"} /></Button><Button variant="ghost" size="sm" aria-pressed={showGuides} onClick={() => setShowGuides(value => !value)}><Ruler className="h-4 w-4" /><FrenchText text={"Guides"} /></Button><Button variant="ghost" size="sm" onClick={() => { const id = `col-${Date.now().toString(36)}`; project.setColumns(current => [...current, { id, x: 0, y: 0, size: DEFAULT_COLUMN_SIZE_M }]); setSelectedColumnId(id); }}><Square className="h-4 w-4" /><FrenchText text={"Add column"} /></Button>{selectedColumnId && state.columns.some(column => column.id === selectedColumnId) && <Button variant="ghost" size="sm" onClick={() => { project.setColumns(current => current.filter(column => column.id !== selectedColumnId)); setSelectedColumnId(null); }}><Trash2 className="h-4 w-4" /><FrenchText text={"Remove column"} /></Button>}{gapChip}</div>
      <div className="relative min-h-0 flex-1 border-t border-border">
        <LayoutPlanCanvas
          objects={project.objects}
          bounds={state.bounds}
          floorPlanUrl={state.floorPlanUrl}
          selectedId={planSelectedId}
          onSelect={setPlanSelectedId}
          onMove={(instanceId, x, y) => project.setObjects(current => patchLayoutItem(current, instanceId, { x, y }, state.bounds))}
          columns={state.columns}
          selectedColumnId={selectedColumnId}
          onSelectColumn={(id) => { setSelectedColumnId(id); setPlanSelectedId(null); }}
          onMoveColumn={(id, x, y) => project.setColumns(current => current.map(column => { if (column.id !== id) return column; const [cx, cy] = clampToRoom(x, y, state.bounds, column.size / 2); return { ...column, x: cx, y: cy }; }))}
          onDropAssetKey={handlePlanDrop}
          onRotate={(instanceId, deltaDeg) => project.setObjects(current => current.map(o => o.instanceId === instanceId ? { ...o, rotation: [o.rotation[0], o.rotation[1] + (deltaDeg * Math.PI) / 180, o.rotation[2]] as typeof o.rotation } : o))}
          onRemove={(instanceId) => { project.setObjects(current => current.filter(o => o.instanceId !== instanceId)); setPlanSelectedId(null); }}
          showGuides={showGuides}
        />
        <ProjectAssetsDrawer anchorClassName="left-3 top-3 sm:left-4" onPlace={(item) => placeInventoryItem(item)} />
        {!state.floorPlanUrl && project.objects.length === 0 && (
          <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-2 text-muted-foreground"><Upload className="h-4 w-4" /><span className="text-xs"><FrenchText text={"Upload a floor plan as underlay, or drag pieces in"} /></span></div>
        )}
      </div>
    </section>
    <div id={`panel-${view === "sandbox" ? "sandbox" : "axonometric"}`} role="tabpanel" aria-labelledby={`workspace-${view === "sandbox" ? "sandbox" : "axonometric"}`} hidden={view === "plan" || view === "walkthrough"} className={cn("flex min-h-0 flex-1 flex-col", (view === "plan" || view === "walkthrough") && "hidden")}>
      {view === "axonometric" && <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2"><span className="text-xs text-muted-foreground">{state.placedItems.length} <FrenchText text={" placed pieces · "} />{formatRoomDimensions(state.bounds.width, state.bounds.depth)}</span>{gapChip}<div className="flex gap-2">{rolesLoaded && isAdmin && <Button asChild variant="ghost" size="sm"><Link to={imageStudioHref}><Image className="h-4 w-4" /><FrenchText text={"Image Studio"} /></Link></Button>}<Button size="sm" onClick={() => setView("sandbox")}><Eye className="h-4 w-4" /><FrenchText text={"Step Inside Room"} /></Button></div></div>}
      <div className="min-h-0 flex-1"><Suspense fallback={<div className="p-6 text-sm text-muted-foreground"><FrenchText text={"Opening workspace…"} /></div>}>{visited && <Sandbox />}</Suspense></div>
    </div>
    <section id="panel-walkthrough" role="tabpanel" aria-labelledby="workspace-walkthrough" hidden={view !== "walkthrough"} className={cn("min-h-0 flex-1 overflow-auto", view !== "walkthrough" && "hidden")}>
      <Suspense fallback={<div className="p-6 text-sm text-muted-foreground"><FrenchText text={"Opening walkthrough…"} /></div>}>{walkVisited && <WalkthroughStudio embedded />}</Suspense>
    </section>
  </div>;
}
export default function TradeProjectWorkspace() {
  const { user } = useAuth();
  const location = useLocation();
  const [params] = useSearchParams();
  const projectId = params.get("project") || "sandbox";
  const rawProposalId = params.get("proposalId");
  const proposalId = rawProposalId && UUID_RE.test(rawProposalId) ? rawProposalId : null;
  const initialView: WorkspaceView = location.pathname.endsWith("axonometric") ? "axonometric" : params.get("view") === "walkthrough" ? "walkthrough" : params.get("view") === "plan" ? "plan" : params.get("view") === "axonometric" ? "axonometric" : proposalId ? "plan" : "sandbox";
  const handoffScope = useVisualiserHandoffScope(user?.id || "guest", projectId, params);
  const scopeKey = proposalId ? `${user?.id || "guest"}:proposal:${proposalId}` : handoffScope.key;
  return <ActiveProjectProvider key={scopeKey} accountId={user?.id || "guest"} projectId={projectId} initialView={initialView} freshHandoff={Boolean(proposalId) || handoffScope.freshHandoff}><WorkspacePanels proposalId={proposalId} /></ActiveProjectProvider>;
}
