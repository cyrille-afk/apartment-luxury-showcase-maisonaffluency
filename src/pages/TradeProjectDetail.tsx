import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useState } from "react";
import { DotCircleLoader, PageLoader } from "@/components/ui/dot-circle-loader";
import { Link, useParams, useNavigate, useSearchParams, useLocation } from "@/lib/router-compat";
import { useProjectFilter } from "@/hooks/useProjectFilter";
import { useDesignerDisplayName } from "@/hooks/useDesignerDisplayName";
import ActiveFilterChips from "@/components/trade/ActiveFilterChips";
import {
  ArrowLeft, Pencil, Save, Trash2, Loader2, FileText, FolderArchive,
  ListChecks, CalendarClock, Image as ImageIcon, ExternalLink, Archive, CheckCircle2,
  Package, Users, LayoutGrid, Truck, Lock, Scan,
} from "lucide-react";
import { useProject } from "@/hooks/useProjects";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useStudio } from "@/hooks/useStudio";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import ClientPicker from "@/components/trade/ClientPicker";
import CopyTearsheetLink from "@/components/trade/CopyTearsheetLink";
import ProjectComparisonShortlists from "@/components/trade/ProjectComparisonShortlists";
import ProjectWorkspaceContact from "@/components/trade/ProjectWorkspaceContact";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type LinkedQuote = { id: string; status: string; created_at: string; client_name: string | null };
type LinkedBoard = { id: string; title: string; status: string; created_at: string };
type LinkedTimeline = { id: string; quote_id: string; kanban_status: string; estimated_delivery_at: string | null };
type ProjectBoardItem = {
  id: string;
  board_id: string;
  product_id: string;
  product_name: string | null;
  brand_name: string | null;
  image_url: string | null;
};
type ProjectQuoteItem = {
  id: string;
  quote_id: string;
  quantity: number;
  product_name: string | null;
  brand_name: string | null;
  image_url: string | null;
};

export default function TradeProjectDetail() {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAdmin } = useAuth();
  const { project, loading, refresh } = useProject(id);
  // Access is granted if the user owns the project OR is a member of its studio
  // OR is a platform admin. RLS already gates the read, so a loaded project = readable;
  // we still compute this explicitly to render a clear access-denied state on direct links.
  const { studios } = useStudio();
  const studioIds = studios.map((s) => s.id);
  const isStudioMember = !!project?.studio_id && studioIds.includes(project.studio_id);
  const accessDenied =
    !loading && project != null && !isStudioMember && project.user_id !== user?.id && !isAdmin;
  const canManage = !accessDenied;

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<{ name: string; client_id: string | null; client_name: string; location: string; notes: string; target_completion_date: string }>({ name: "", client_id: null, client_name: "", location: "", notes: "", target_completion_date: "" });
  const [saving, setSaving] = useState(false);

  const [quotes, setQuotes] = useState<LinkedQuote[]>([]);
  const [boards, setBoards] = useState<LinkedBoard[]>([]);
  const [timelines, setTimelines] = useState<LinkedTimeline[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(true);
  const [quoteItemCount, setQuoteItemCount] = useState(0);
  const [boardItemCount, setBoardItemCount] = useState(0);
  const [designerBreakdown, setDesignerBreakdown] = useState<{ name: string; count: number }[]>([]);
  const { designerFilter: selectedDesigner, setDesignerFilter: setSelectedDesigner } = useProjectFilter();
  const selectedDesignerLabel = useDesignerDisplayName(selectedDesigner);
  const [brandQuoteIds, setBrandQuoteIds] = useState<Record<string, Set<string>>>({});
  const [brandBoardIds, setBrandBoardIds] = useState<Record<string, Set<string>>>({});
  const [boardItems, setBoardItems] = useState<ProjectBoardItem[]>([]);
  const [quoteItems, setQuoteItems] = useState<ProjectQuoteItem[]>([]);
  const [searchParams, setSearchParams] = useSearchParams();
  const VALID_TABS = ["overview", "quotes", "boards", "tearsheets", "shipping", "ffe"] as const;
  const initialTab = (() => {
    const t = searchParams.get("tab");
    return t && (VALID_TABS as readonly string[]).includes(t) ? t : "overview";
  })();
  const [activeTab, setActiveTab] = useState<string>(initialTab);

  // React to back/forward and external links that change ?tab=
  useEffect(() => {
    const t = searchParams.get("tab");
    const next = t && (VALID_TABS as readonly string[]).includes(t) ? t : "overview";
    setActiveTab((prev) => (prev === next ? prev : next));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Reflect tab changes back into the URL (replace, no history spam).
  const handleTabChange = (value: string) => {
    setActiveTab(value);
    const next = new URLSearchParams(searchParams);
    if (value === "overview") next.delete("tab"); else next.set("tab", value);
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    if (project) {
      setForm({
        name: project.name,
        client_id: (project as any).client_id ?? null,
        client_name: project.client_name,
        location: project.location,
        notes: project.notes || "",
        target_completion_date: project.target_completion_date || "",
      });
    }
  }, [project]);

  useEffect(() => {
    if (!id || !user || accessDenied) return;
    (async () => {
      setLoadingLinks(true);
      const sb = supabase as any;
      const [q, b, t] = await Promise.all([
        sb.from("trade_quotes").select("id, status, created_at, client_name").eq("project_id", id).order("created_at", { ascending: false }),
        sb.from("client_boards").select("id, title, status, created_at").eq("project_id", id).order("created_at", { ascending: false }),
        sb.from("order_timeline").select("id, quote_id, kanban_status, estimated_delivery_at").eq("project_id", id),
      ]);
      const qList: LinkedQuote[] = (q.data as any) || [];
      const bList: LinkedBoard[] = (b.data as any) || [];
      setQuotes(qList);
      setBoards(bList);
      setTimelines((t.data as any) || []);

      // Aggregate item counts + designer breakdown
      const quoteIds = qList.map((x) => x.id);
      const boardIds = bList.map((x) => x.id);
      const [qItems, bItems] = await Promise.all([
        quoteIds.length
          ? sb.from("trade_quote_items").select("id, quote_id, quantity, trade_products(product_name, brand_name, image_url)").in("quote_id", quoteIds)
          : Promise.resolve({ data: [] }),
        boardIds.length
          ? sb.from("client_board_items").select("id, board_id, product_id, trade_products(product_name, brand_name, image_url)").in("board_id", boardIds)
          : Promise.resolve({ data: [] }),
      ]);
      const qItemsData: any[] = qItems.data || [];
      const bItemsData: any[] = bItems.data || [];
      const qCount = qItemsData.reduce((sum, r) => sum + (r.quantity || 1), 0);
      setQuoteItemCount(qCount);
      setBoardItemCount(bItemsData.length);
      setQuoteItems(qItemsData.map((r) => ({
        id: r.id,
        quote_id: r.quote_id,
        quantity: r.quantity || 1,
        product_name: r.trade_products?.product_name ?? null,
        brand_name: r.trade_products?.brand_name ?? null,
        image_url: r.trade_products?.image_url ?? null,
      })));
      setBoardItems(bItemsData.map((r) => ({
        id: r.id,
        board_id: r.board_id,
        product_id: r.product_id,
        product_name: r.trade_products?.product_name ?? null,
        brand_name: r.trade_products?.brand_name ?? null,
        image_url: r.trade_products?.image_url ?? null,
      })));

      const tally = new Map<string, number>();
      const qByBrand: Record<string, Set<string>> = {};
      const bByBrand: Record<string, Set<string>> = {};
      qItemsData.forEach((r) => {
        const name = r.trade_products?.brand_name;
        if (name) {
          tally.set(name, (tally.get(name) || 0) + (r.quantity || 1));
          (qByBrand[name] ||= new Set()).add(r.quote_id);
        }
      });
      bItemsData.forEach((r) => {
        const name = r.trade_products?.brand_name;
        if (name) {
          tally.set(name, (tally.get(name) || 0) + 1);
          (bByBrand[name] ||= new Set()).add(r.board_id);
        }
      });
      setBrandQuoteIds(qByBrand);
      setBrandBoardIds(bByBrand);
      const breakdown = Array.from(tally.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);
      setDesignerBreakdown(breakdown);

      setLoadingLinks(false);
    })();
  }, [id, user]);

  const handleSave = async () => {
    if (!id) return;
    setSaving(true);
    const { error } = await supabase.from("projects" as any).update({
      name: form.name.trim() || "Untitled Project",
      client_id: form.client_id,
      client_name: form.client_name.trim(),
      location: form.location.trim(),
      notes: form.notes.trim(),
      target_completion_date: form.target_completion_date || null,
    } as any).eq("id", id);
    setSaving(false);
    if (error) { toast.error(frenchCopy("Could not save")); return; }
    toast.success(frenchCopy("Project saved"));
    setEditing(false);
    refresh();
  };

  const setStatus = async (status: "active" | "completed" | "archived") => {
    if (!id) return;
    const { error } = await supabase.from("projects" as any).update({ status } as any).eq("id", id);
    if (error) { toast.error(frenchCopy("Could not update")); return; }
    toast.success(`Marked as ${status}`);
    refresh();
  };

  const handleDelete = async () => {
    if (!id) return;
    const { error } = await supabase.from("projects" as any).delete().eq("id", id);
    if (error) { toast.error(frenchCopy("Could not delete")); return; }
    toast.success(frenchCopy("Project deleted"));
    navigate("/trade/projects");
  };

  if (loading) {
    return <PageLoader />;
  }

  if (!project) {
    return (
      <div className="text-center py-20">
        <p className="font-body text-sm text-muted-foreground mb-4"><FrenchText text={"Project not found."} /></p>
        <Link to="/trade/projects" className="font-body text-xs underline"><FrenchText text={"Back to projects"} /></Link>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-muted mb-4">
          <Lock className="h-5 w-5 text-muted-foreground" />
        </div>
        <h1 className="font-display text-xl text-foreground mb-2"><FrenchText text={"Access denied"} /></h1>
        <p className="font-body text-sm text-muted-foreground mb-6">
          <FrenchText text={"You don't have permission to view this project. Only the project owner or an administrator can open it."} /></p>
        <Link
          to="/trade/projects"
          className="inline-flex items-center gap-1.5 font-body text-xs text-foreground underline hover:no-underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> <FrenchText text={" Back to your projects"} /></Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <ActiveFilterChips className="mb-4" confirmClearAll />
      {/* Top bar */}
      <div className="flex items-center justify-between mb-6">
        <Link to="/trade/projects" className="inline-flex items-center gap-1.5 font-body text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> <FrenchText text={" All projects"} /></Link>
        <div className="flex items-center gap-2">
          <Link
            to={`/trade/visualiser?project=${project.id}${(project as any).client_id ? `&client=${(project as any).client_id}` : ""}`}
            className="inline-flex items-center gap-2 border border-foreground/25 px-4 py-2 font-body text-[10px] uppercase tracking-[0.2em] text-foreground transition-colors hover:border-foreground hover:bg-foreground/[0.04]"
          >
            <Scan className="h-3.5 w-3.5" /> <FrenchText text={" Launch Visualiser"} /></Link>
          <Link
            to={`/trade/projects/${project.id}/studio`}
            className="mr-1 font-body text-[10px] uppercase tracking-[0.15em] text-foreground underline underline-offset-4 hover:no-underline"
          >
            <FrenchText text={"Project Studio"} /></Link>
          {project.status !== "active" && (
            <Button size="sm" variant="ghost" onClick={() => setStatus("active")} className="gap-1.5">
              <FrenchText text={"Reactivate"} /></Button>
          )}
          {project.status !== "completed" && (
            <Button size="sm" variant="ghost" onClick={() => setStatus("completed")} className="gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" /> <FrenchText text={" Mark complete"} /></Button>
          )}
          {project.status !== "archived" && (
            <Button size="sm" variant="ghost" onClick={() => setStatus("archived")} className="gap-1.5">
              <Archive className="h-3.5 w-3.5" /> <FrenchText text={" Archive"} /></Button>
          )}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive gap-1.5">
                <Trash2 className="h-3.5 w-3.5" /> <FrenchText text={" Delete"} /></Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle><FrenchText text={"Delete project?"} /></AlertDialogTitle>
                <AlertDialogDescription>
                  <FrenchText text={"This will permanently delete the project. Linked quotes, mood boards, and timelines will be detached but not deleted."} /></AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel><FrenchText text={"Cancel"} /></AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className="bg-destructive"><FrenchText text={"Delete"} /></AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Header */}
      <div className="border border-border rounded-md p-6 mb-6">
        {editing ? (
          <div className="space-y-3">
            <div>
              <Label className="text-xs"><FrenchText text={"Project name"} /></Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="font-display text-lg" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs"><FrenchText text={"Client"} /></Label>
                <ClientPicker
                  value={form.client_id}
                  onChange={(c) => setForm({ ...form, client_id: c?.id ?? null, client_name: c?.name ?? "" })}
                  size="sm"
                />
              </div>
              <div>
                <Label className="text-xs"><FrenchText text={"Location"} /></Label>
                <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
              </div>
            </div>
            <div>
              <Label className="text-xs"><FrenchText text={"Target completion"} /></Label>
              <Input type="date" value={form.target_completion_date} onChange={(e) => setForm({ ...form, target_completion_date: e.target.value })} />
            </div>
            <div>
              <Label className="text-xs"><FrenchText text={"Notes"} /></Label>
              <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} />
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={handleSave} disabled={saving} className="gap-1.5">
                {saving ? <DotCircleLoader size="sm" className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />} <FrenchText text={" Save"} /></Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}><FrenchText text={"Cancel"} /></Button>
            </div>
          </div>
        ) : (
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl md:text-3xl text-foreground mb-2">{project.name}</h1>
              <ProjectWorkspaceContact projectId={project.id} />
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-body text-muted-foreground">
                {project.client_name && <span>{project.client_name}</span>}
                {project.location && <span>· {project.location}</span>}
                {project.target_completion_date && (
                  <span><FrenchText text={"· Target: "} />{new Date(project.target_completion_date).toLocaleDateString()}</span>
                )}
                <span className="px-2 py-0.5 rounded-full bg-muted text-foreground/80 text-[10px] uppercase tracking-wider">
                  {frenchCopy(project.status ? project.status.charAt(0).toUpperCase() + project.status.slice(1) : project.status)}
                </span>
              </div>
              {project.notes && (
                <p className="mt-3 font-body text-sm text-muted-foreground whitespace-pre-wrap">{project.notes}</p>
              )}
            </div>
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)} className="gap-1.5 shrink-0">
              <Pencil className="h-3.5 w-3.5" /> <FrenchText text={" Edit"} /></Button>
          </div>
        )}
      </div>

      {/* Tabbed workspace hub */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <TabsList className="mb-4 flex flex-wrap h-auto bg-muted/30">
          <TabsTrigger value="overview" className="gap-1.5"><LayoutGrid className="h-3.5 w-3.5" /> <FrenchText text={" Overview"} /></TabsTrigger>
          <TabsTrigger value="quotes" className="gap-1.5"><FileText className="h-3.5 w-3.5" /> <FrenchText text={" Quotes "} /><span className="ml-1 text-[10px] text-muted-foreground">({quotes.length})</span></TabsTrigger>
          <TabsTrigger value="boards" className="gap-1.5"><FolderArchive className="h-3.5 w-3.5" /> <FrenchText text={" Boards "} /><span className="ml-1 text-[10px] text-muted-foreground">({boards.length})</span></TabsTrigger>
          <TabsTrigger value="tearsheets" className="gap-1.5"><ImageIcon className="h-3.5 w-3.5" /> <FrenchText text={" Tearsheets"} /></TabsTrigger>
          <TabsTrigger value="shipping" className="gap-1.5"><Truck className="h-3.5 w-3.5" /> <FrenchText text={" Shipping "} /><span className="ml-1 text-[10px] text-muted-foreground">({timelines.length})</span></TabsTrigger>
          <TabsTrigger value="ffe" className="gap-1.5"><ListChecks className="h-3.5 w-3.5" /> <FrenchText text={" FF&E"} /></TabsTrigger>
        </TabsList>

        {/* OVERVIEW TAB — keeps the original summary panel */}
        <TabsContent value="overview" className="mt-0">
      {/* Summary panel */}
      <div className="border border-border rounded-md p-5 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-sm uppercase tracking-[0.15em] text-foreground"><FrenchText text={"Project summary"} /></h2>
          {loadingLinks && <DotCircleLoader size="sm" className="h-3.5 w-3.5 text-muted-foreground" />}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <Stat icon={FileText} label="Quotes" value={quotes.length} onClick={() => handleTabChange("quotes")} />
          <Stat icon={FolderArchive} label="Boards" value={boards.length} onClick={() => handleTabChange("boards")} />
          <Stat icon={Package} label="Quote items" value={quoteItemCount} onClick={() => handleTabChange("quotes")} />
          <Stat icon={ListChecks} label="Board items" value={boardItemCount} onClick={() => handleTabChange("boards")} />
        </div>
        <div className="flex flex-wrap items-center gap-2 mb-5">
          <span className="font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground mr-1"><FrenchText text={"Quick filter:"} /></span>
          <Link
            to={`/trade/quotes?project=${project.id}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background hover:bg-muted/40 px-3 py-1 font-body text-xs text-foreground transition-colors"
          >
            <FileText className="h-3 w-3" /> <FrenchText text={" View quotes for this project"} /></Link>
          <Link
            to={`/trade/boards?project=${project.id}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background hover:bg-muted/40 px-3 py-1 font-body text-xs text-foreground transition-colors"
          >
            <FolderArchive className="h-3 w-3" /> <FrenchText text={" View boards for this project"} /></Link>
          <Link
            to={`/trade/tearsheets?project=${project.id}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background hover:bg-muted/40 px-3 py-1 font-body text-xs text-foreground transition-colors"
          >
            <ImageIcon className="h-3 w-3" /> <FrenchText text={" Tearsheets"} /></Link>
          <CopyTearsheetLink
            path={`/trade/tearsheets?project=${project.id}`}
            label={frenchCopy("Copy tearsheet link")}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background hover:bg-muted/40 px-3 py-1 font-body text-xs text-foreground transition-colors"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-muted-foreground" />
              <h3 className="font-body text-[11px] uppercase tracking-[0.15em] text-muted-foreground"><FrenchText text={"By designer / brand"} /></h3>
            </div>
            {selectedDesigner && (
              <button
                onClick={() => setSelectedDesigner(null)}
                className="font-body text-[10px] uppercase tracking-wider text-muted-foreground hover:text-foreground"
              >
                <FrenchText text={"Clear"} /></button>
            )}
          </div>
          {designerBreakdown.length === 0 ? (
            <p className="font-body text-xs text-muted-foreground">
              {loadingLinks ? frenchCopy("Loading…") : frenchCopy("No items linked to this project yet.")}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {designerBreakdown.map((d) => {
                const active = selectedDesigner === d.name;
                return (
                  <button
                    key={d.name}
                    onClick={() => setSelectedDesigner(active ? null : d.name)}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-body text-xs transition-colors ${
                      active
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-background text-foreground hover:bg-muted/40"
                    }`}
                  >
                    <span className="truncate max-w-[160px]">{d.name}</span>
                    <span className={`text-[10px] ${active ? "text-background/70" : "text-muted-foreground"}`}>{d.count}</span>
                  </button>
                );
              })}
            </div>
          )}
          {selectedDesigner && (
            <p className="mt-3 font-body text-[11px] text-muted-foreground">
              <span className="text-foreground">{selectedDesignerLabel}</span> <FrenchText text={" contributes"} />{" "}
              {designerBreakdown.find((d) => d.name === selectedDesigner)?.count || 0} <FrenchText text={" item"} />{(designerBreakdown.find((d) => d.name === selectedDesigner)?.count || 0) === 1 ? "" : "s"} <FrenchText text={" across this project's quotes and boards."} /></p>
          )}
        </div>
      </div>

      {/* Overview-tab quick links to other tabs (kept compact, the per-tab content lives below) */}
        </TabsContent>

        {/* QUOTES TAB */}
        <TabsContent value="quotes" className="mt-0 space-y-4">
          {(() => {
            const visibleQuotes = selectedDesigner
              ? quotes.filter((q) => brandQuoteIds[selectedDesigner]?.has(q.id))
              : quotes;
            const visibleQuoteItems = selectedDesigner
              ? quoteItems.filter((i) => i.brand_name === selectedDesigner)
              : quoteItems;
            return (
              <>
                <Section
                  icon={FileText}
                  title={frenchCopy("Quotes in this project")}
                  count={visibleQuotes.length}
                  loading={loadingLinks}
                  empty={selectedDesigner ? `No quotes contain ${selectedDesignerLabel}.` : "No quotes linked yet."}
                  link={`/trade/quotes?project=${project.id}`}
                  linkLabel="Open quotes filtered by this project"
                >
                  {visibleQuotes.map((q) => (
                    <Row
                      key={q.id}
                      to={`/trade/quotes?project=${project.id}&quote=${q.id}`}
                      title={q.client_name || frenchCopy("Untitled quote")}
                      meta={`${q.status} · ${new Date(q.created_at).toLocaleDateString()}`}
                    />
                  ))}
                </Section>
                {visibleQuoteItems.length > 0 && (
                  <ItemGrid
                    title={frenchCopy("Quote items")}
                    items={visibleQuoteItems.map((i) => ({
                      id: i.id,
                      title: i.product_name || "Untitled product",
                      subtitle: i.brand_name || "",
                      meta: `Qty ${i.quantity}`,
                      image: i.image_url,
                      to: `/trade/quotes?project=${project.id}&quote=${i.quote_id}`,
                    }))}
                  />
                )}
              </>
            );
          })()}
        </TabsContent>

        {/* BOARDS TAB */}
        <TabsContent value="boards" className="mt-0 space-y-4">
          <ProjectComparisonShortlists projectId={project.id} />
          {(() => {
            const visibleBoards = selectedDesigner
              ? boards.filter((b) => brandBoardIds[selectedDesigner]?.has(b.id))
              : boards;
            const visibleBoardItems = selectedDesigner
              ? boardItems.filter((i) => i.brand_name === selectedDesigner)
              : boardItems;
            return (
              <>
                <Section
                  icon={FolderArchive}
                  title={frenchCopy("Mood boards in this project")}
                  count={visibleBoards.length}
                  loading={loadingLinks}
                  empty={selectedDesigner ? `No boards contain ${selectedDesignerLabel}.` : "No mood boards linked yet."}
                  link={`/trade/boards?project=${project.id}`}
                  linkLabel="Open boards filtered by this project"
                >
                  {visibleBoards.map((b) => (
                    <Row
                      key={b.id}
                      to={`/trade/boards/${b.id}?project=${project.id}`}
                      title={b.title}
                      meta={`${b.status} · ${new Date(b.created_at).toLocaleDateString()}`}
                    />
                  ))}
                </Section>
                {visibleBoardItems.length > 0 && (
                  <ItemGrid
                    title={frenchCopy("Board items")}
                    items={visibleBoardItems.map((i) => ({
                      id: i.id,
                      title: i.product_name || "Untitled product",
                      subtitle: i.brand_name || "",
                      meta: "",
                      image: i.image_url,
                      to: `/trade/products/${i.product_id}`,
                      from: location.pathname + location.search,
                    }))}
                  />
                )}
              </>
            );
          })()}
        </TabsContent>

        {/* TEARSHEETS TAB */}
        <TabsContent value="tearsheets" className="mt-0">
          <Section
            icon={ImageIcon}
            title={frenchCopy("Tearsheets & mood boards")}
            count={null}
            loading={false}
            empty=""
            link={`/trade/tearsheets?project=${project.id}`}
            linkLabel="Open tearsheet builder for this project"
          >
            <p className="font-body text-xs text-muted-foreground px-3 py-2">
              <FrenchText text={"Tearsheets aggregate from products in this project's quotes and boards. Open the builder to compose and export."} /></p>
            <Link
              to={`/trade/mood-boards?project=${project.id}`}
              className="block px-3 py-2 text-xs font-body text-foreground hover:bg-muted/40"
            >
              <FrenchText text={"Open mood board builder →"} /></Link>
          </Section>
        </TabsContent>

        {/* SHIPPING TAB */}
        <TabsContent value="shipping" className="mt-0">
          <Section
            icon={CalendarClock}
            title={frenchCopy("Order timelines & shipping")}
            count={timelines.length}
            loading={loadingLinks}
            empty="No order timelines linked yet."
            link={`/trade/order-timeline?project=${project.id}`}
            linkLabel="Open timeline board for this project"
          >
            {timelines.map((t) => (
              <Row
                key={t.id}
                to={`/trade/order-timeline?project=${project.id}`}
                title={frenchTemplate("Status: __MA_VALUE_0__", [t.kanban_status.replace(/_/g, " ")])}
                meta={t.estimated_delivery_at ? `ETA ${new Date(t.estimated_delivery_at).toLocaleDateString()}` : "ETA TBD"}
              />
            ))}
          </Section>
        </TabsContent>

        {/* FF&E TAB */}
        <TabsContent value="ffe" className="mt-0">
          <Section
            icon={ListChecks}
            title={frenchCopy("FF&E schedule")}
            count={null}
            loading={false}
            empty=""
            link={`/trade/ffe-schedule?project=${project.id}`}
            linkLabel="Open FF&E for this project"
          >
            <p className="font-body text-xs text-muted-foreground px-3 py-2">
              <FrenchText text={"FF&E auto-aggregates from this project's confirmed quotes. The export includes PO numbers, lead times, deposit schedule and cost codes."} /></p>
          </Section>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Section({
  icon: Icon, title, count, loading, empty, link, linkLabel, children,
}: {
  icon: any; title: string; count: number | null; loading: boolean;
  empty: string; link: string; linkLabel: string; children: React.ReactNode;
}) {
  const childArray = Array.isArray(children) ? children : [children];
  const hasContent = childArray.some((c) => c);
  return (
    <div className="border border-border rounded-md overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/20">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-display text-sm text-foreground">{title}</h2>
          {count !== null && (
            <span className="text-[10px] text-muted-foreground">({count})</span>
          )}
        </div>
        <Link to={link} className="font-body text-[11px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
          {linkLabel} <ExternalLink className="h-3 w-3" />
        </Link>
      </div>
      <div className="divide-y divide-border">
        {loading ? (
          <div className="px-3 py-4 text-xs text-muted-foreground"><FrenchText text={"Loading…"} /></div>
        ) : !hasContent && empty ? (
          <div className="px-3 py-4 text-xs text-muted-foreground">{empty}</div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function Row({ to, title, meta }: { to: string; title: string; meta: string }) {
  return (
    <Link to={to} className="flex items-center justify-between px-3 py-2.5 hover:bg-muted/40 transition-colors">
      <div className="min-w-0">
        <div className="font-body text-xs text-foreground truncate">{title}</div>
        <div className="font-body text-[10px] text-muted-foreground truncate">{meta}</div>
      </div>
      <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0 ml-2" />
    </Link>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  to,
  onClick,
}: {
  icon: any;
  label: string;
  value: number;
  to?: string;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <Icon className="h-4 w-4 text-muted-foreground shrink-0 group-hover:text-foreground transition-colors" />
      <div className="min-w-0 text-left">
        <div className="font-display text-xl text-foreground leading-none">{value}</div>
        <div className="font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground mt-1"><FrenchText text={label} /></div>
      </div>
    </>
  );
  const baseCls = "flex items-center gap-3 rounded-md border border-border bg-muted/10 p-3";
  const interactiveCls = " group cursor-pointer hover:border-foreground/40 hover:bg-muted/30 transition-colors text-left w-full";
  if (to) {
    return <Link to={to} className={baseCls + interactiveCls}>{inner}</Link>;
  }
  if (onClick) {
    return <button type="button" onClick={onClick} className={baseCls + interactiveCls}>{inner}</button>;
  }
  return <div className={baseCls}>{inner}</div>;
}

type GridItem = {
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  image: string | null;
  to: string;
  from?: string;
};

function ItemGrid({ title, items }: { title: string; items: GridItem[] }) {
  return (
    <div className="border border-border rounded-md overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/20">
        <div className="flex items-center gap-2">
          <Package className="h-4 w-4 text-muted-foreground" />
          <h2 className="font-display text-sm text-foreground">{title}</h2>
          <span className="text-[10px] text-muted-foreground">({items.length})</span>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 p-3">
        {items.map((it) => (
          <Link
            key={it.id}
            to={it.to}
            state={it.from ? { from: it.from } : undefined}
            className="group block rounded-md border border-border bg-background overflow-hidden hover:border-foreground/40 transition-colors"
          >
            <div className="aspect-square bg-muted/30 overflow-hidden">
              {it.image ? (
                <img
                  src={it.image}
                  alt={it.title}
                  loading="lazy"
                  className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform"
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center text-muted-foreground">
                  <ImageIcon className="h-6 w-6" />
                </div>
              )}
            </div>
            <div className="p-2">
              <div className="font-body text-xs text-foreground truncate">{it.title}</div>
              <div className="flex items-center justify-between gap-2">
                <div className="font-body text-[10px] text-muted-foreground truncate">{it.subtitle}</div>
                {it.meta && <div className="font-body text-[10px] text-muted-foreground shrink-0">{it.meta}</div>}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
