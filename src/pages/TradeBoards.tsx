import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState, useEffect } from "react";
import { ProcurementStatusBadge } from "@/components/trade/ProcurementStatusBadge";
import { procurementState } from "@/lib/procurementStatus";
import { absoluteUrl } from "@/config/site";
import { Helmet } from "react-helmet-async";
import { Plus, Share2, FileText, Trash2, ExternalLink, FolderOpen, Sparkles } from "lucide-react";
import { useNavigate } from "@/lib/router-compat";
import { useProjectFilter } from "@/hooks/useProjectFilter";
import { useDesignerDisplayName } from "@/hooks/useDesignerDisplayName";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useStudio } from "@/hooks/useStudio";
import { useToast } from "@/hooks/use-toast";
import SectionHero from "@/components/trade/SectionHero";
import ActiveFilterChips from "@/components/trade/ActiveFilterChips";
import TradeBreadcrumb from "@/components/trade/TradeBreadcrumb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { copyTextToClipboard } from "@/lib/clipboard";
import ClientPicker, { type PickedClient } from "@/components/trade/ClientPicker";
import { DeleteBoardButton } from "@/components/trade/DeleteBoardButton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface Board {
  id: string;
  title: string;
  client_name: string;
  client_email: string | null;
  share_token?: string;
  status: string;
  procurement_issued_at?: string | null;
  source?: "manual" | "concierge" | null;
  created_at: string;
  updated_at: string;
  token_expires_at: string | null;
  project_id: string | null;
  project_name?: string | null;
  item_count?: number;
}

const statusColors: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  shared: "bg-primary/10 text-primary",
  approved: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  converted: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
};

const TradeBoards = ({ embedded = false }: { embedded?: boolean }) => {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { user } = useAuth();
  const { currentStudio, canEdit } = useStudio();
  const { toast } = useToast();
  const navigate = useNavigate();
  const {
    projectFilter,
    designerFilter,
    clearDesignerFilter,
    clearAllFilters,
  } = useProjectFilter();
  const designerLabel = useDesignerDisplayName(designerFilter);
  const [projectFilterName, setProjectFilterName] = useState<string | null>(null);
  const [boards, setBoards] = useState<Board[]>([]);
  const [matchingBoardIds, setMatchingBoardIds] = useState<Set<string> | null>(null);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [clientId, setClientId] = useState<string | null>(null);
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [creating, setCreating] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<"all" | "concierge" | "manual">("all");

  const fetchBoards = async () => {
    if (!user) return;
    let q = supabase
      .from("client_boards")
      .select("id, user_id, studio_id, project_id, title, client_name, status, procurement_issued_at, source, token_expires_at, token_rotated_at, studio_name, studio_logo_url, hide_maison_branding, created_at, updated_at")
      .order("updated_at", { ascending: false });
    // Scope to current studio so teammates see each other's boards.
    // Also include legacy boards created before a studio existed (studio_id NULL)
    // that the current user owns — otherwise they vanish from the list once
    // the user joins/creates a studio. RLS still enforces real visibility.
    if (currentStudio) {
      q = q.or(`studio_id.eq.${currentStudio.id},and(studio_id.is.null,user_id.eq.${user.id})`);
    } else {
      q = q.eq("user_id", user.id);
    }
    if (projectFilter) q = q.eq("project_id", projectFilter);
    const { data } = await q;

    if (data) {
      // Fetch item counts
      const boardIds = data.map((b: any) => b.id);
      const { data: items, error: countError } = await supabase
        .from("client_board_items")
        .select("board_id")
        .in("board_id", boardIds);

      const counts: Record<string, number> = {};
      items?.forEach((item: any) => {
        counts[item.board_id] = (counts[item.board_id] || 0) + 1;
      });

      // Fetch project names for any assigned projects
      const projectIds = [...new Set(data.map((b: any) => b.project_id).filter(Boolean))] as string[];
      let projectMap: Record<string, string> = {};
      if (projectIds.length > 0) {
        const { data: projects } = await supabase
          .from("projects" as any)
          .select("id, name")
          .in("id", projectIds);
        (projects || []).forEach((p: any) => { projectMap[p.id] = p.name; });
      }

      setBoards(data.map((b: any) => ({
        ...b,
        item_count: countError ? undefined : counts[b.id] || 0,
        project_name: b.project_id ? projectMap[b.project_id] || null : null,
      })));
    }
    setLoading(false);
  };

  useEffect(() => { fetchBoards(); }, [user, projectFilter, currentStudio?.id]);
  useEffect(() => {
    const refresh = () => { void fetchBoards(); };
    window.addEventListener("ma:procurement-issued", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("ma:procurement-issued", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [user, projectFilter, currentStudio?.id]);

  useEffect(() => {
    if (!projectFilter) { setProjectFilterName(null); return; }
    (async () => {
      const { data } = await supabase.from("projects" as any).select("name").eq("id", projectFilter).maybeSingle();
      setProjectFilterName((data as any)?.name || null);
    })();
  }, [projectFilter]);

  useEffect(() => {
    if (!designerFilter) { setMatchingBoardIds(null); return; }
    (async () => {
      const { data } = await supabase
        .from("client_board_items")
        .select("board_id, trade_products!inner(brand_name)")
        .eq("trade_products.brand_name", designerFilter);
      setMatchingBoardIds(new Set(((data as any[]) || []).map((r) => r.board_id)));
    })();
  }, [designerFilter]);

  const handleCreate = async () => {
    if (!user || !title.trim()) return;
    if (currentStudio && !canEdit) {
      toast({ title: frenchCopy("Read-only role"), description: frenchCopy("Your role in this studio doesn't allow creating boards."), variant: "destructive" });
      return;
    }
    setCreating(true);
    const { data, error } = await supabase
      .from("client_boards")
      .insert({ user_id: user.id, studio_id: currentStudio?.id ?? null, studio_name: currentStudio?.display_name?.trim() || currentStudio?.name || null, studio_logo_url: currentStudio?.logo_url ?? null, hide_maison_branding: true, title: title.trim(), client_id: clientId, client_name: clientName.trim(), client_email: clientEmail.trim() || null } as any)
      .select()
      .single();
    setCreating(false);
    if (error) {
      toast({ title: frenchCopy("Error"), description: error.message, variant: "destructive" });
    } else {
      setCreateOpen(false);
      setTitle(""); setClientId(null); setClientName(""); setClientEmail("");
      navigate(`/trade/boards/${data.id}`);
    }
  };

  const copyShareLink = async (boardId: string) => {
    const { data, error } = await supabase.rpc("get_my_board_share_token", { _board_id: boardId });
    if (error || !data) {
      toast({ title: frenchCopy("Cannot copy link"), description: frenchCopy("Only the board owner can copy the share link."), variant: "destructive" });
      return;
    }
    const url = absoluteUrl(`/board/${data}`);
    const copied = await copyTextToClipboard(url);
    toast({ title: copied ? "Link copied" : "Share link ready", description: copied ? "Share this link with your client" : url });
  };

  const createBoardDialog = (
    <Dialog open={createOpen} onOpenChange={setCreateOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="h-3.5 w-3.5" /> <FrenchText text={" New Board"} /></Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display"><FrenchText text={"Create Project Folder"} /></DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div>
            <Label className="font-body text-xs uppercase tracking-wider"><FrenchText text={"Project / Board Name"} /></Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder={frenchCopy("e.g. Villa Marina Living Room")} className="mt-1.5" />
          </div>
          <div>
            <Label className="font-body text-xs uppercase tracking-wider"><FrenchText text={"Client"} /></Label>
            <div className="mt-1.5">
              <ClientPicker
                value={clientId}
                onChange={(c: PickedClient | null) => {
                  setClientId(c?.id ?? null);
                  setClientName(c?.name ?? "");
                  if (c?.primary_contact?.email) setClientEmail(c.primary_contact.email);
                }}
                placeholder={frenchCopy("Select or add a client…")}
              />
            </div>
          </div>
          <div>
            <Label className="font-body text-xs uppercase tracking-wider"><FrenchText text={"Client Email (optional)"} /></Label>
            <Input value={clientEmail} onChange={e => setClientEmail(e.target.value)} placeholder={frenchCopy("sarah@example.com")} className="mt-1.5" />
          </div>
          <Button onClick={handleCreate} disabled={!title.trim() || creating} className="w-full">
            {creating ? frenchCopy("Creating…") : frenchCopy("Create Board")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      {!embedded && <Helmet><title>Project Folders — Trade Portal — Maison Affluency</title></Helmet>}
      <div className={embedded ? "max-w-none" : "max-w-7xl"}>
        {embedded ? (
          <div className="mb-6 flex items-end justify-between gap-4 border-b border-border pb-5">
            <div>
              <h2 className="font-display text-xl text-foreground"><FrenchText text={"Folders & Drafts"} /></h2>
              <p className="mt-1 font-body text-xs text-muted-foreground"><FrenchText text={"Curated collections for client review and approval."} /></p>
            </div>
            {createBoardDialog}
          </div>
        ) : (
          <SectionHero section="boards" title={frenchCopy("Project Folders")} subtitle="Create curated collections for your clients to review and approve">
            {createBoardDialog}
          </SectionHero>
        )}

        {!embedded && <TradeBreadcrumb current="Boards" currentProjectTab="boards" />}
        <ActiveFilterChips className="mb-4" confirmClearAll />

        {/* Source filter — separates AI Concierge–built boards from manually created ones */}
        <div className="mb-4 flex items-center gap-1 border-b border-border">
          {([
            { key: "all", label: "All folders" },
            { key: "concierge", label: "Built by my AI Concierge", icon: true },
            { key: "manual", label: "Manually created" },
          ] as const).map((tab) => {
            const active = sourceFilter === tab.key;
            const count = tab.key === "all"
              ? boards.length
              : boards.filter((b) => (b.source ?? "manual") === tab.key).length;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSourceFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 -mb-px border-b-2 font-body text-[11px] uppercase tracking-[0.14em] transition-colors ${
                  active
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {("icon" in tab && tab.icon) && <Sparkles className="h-3 w-3" />}
                {<FrenchText text={tab.label} />}
                <span className={`ml-1 rounded px-1 py-0.5 text-[9px] tabular-nums ${active ? "bg-foreground text-background" : "bg-muted text-muted-foreground"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {(() => {
          const designerFiltered = designerFilter && matchingBoardIds
            ? boards.filter((b) => matchingBoardIds.has(b.id))
            : boards;
          const visibleBoards = sourceFilter === "all"
            ? designerFiltered
            : designerFiltered.filter((b) => (b.source ?? "manual") === sourceFilter);
          return loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1,2,3].map(i => <div key={i} className="h-40 bg-muted/50 rounded-lg animate-pulse" />)}
          </div>
        ) : visibleBoards.length === 0 && sourceFilter === "concierge" ? (
          <div className="text-center py-20 border border-dashed border-border rounded-lg bg-muted/20">
            <Sparkles className="h-8 w-8 mx-auto mb-4 text-muted-foreground" />
            <p className="font-body text-sm text-muted-foreground mb-2">
              <FrenchText text={"Your AI Concierge hasn't built a folder yet"} /></p>
            <p className="font-body text-xs text-muted-foreground/80 mb-5 max-w-sm mx-auto">
              <FrenchText text={"Ask the concierge for a scheme — e.g. \"Sofa, armchairs, coffee & side table, and floor lamp by Man of Parts for a 5×6 m GCB living room.\" It builds the tearsheet and saves it here automatically."} /></p>
            <Button
              onClick={() => {
                const btn = document.querySelector<HTMLButtonElement>('[data-concierge-open]');
                if (btn) btn.click();
                else navigate('/trade/the-collection');
              }}
              className="gap-2"
            >
              <Sparkles className="h-4 w-4" /> <FrenchText text={" Ask the AI Concierge"} /></Button>
          </div>

        ) : visibleBoards.length === 0 ? (
          <div className="text-center py-20">
            <p className="font-body text-sm text-muted-foreground mb-4">
              {designerFilter ? frenchTemplate("No boards contain __MA_VALUE_0__.", [designerLabel]) : frenchCopy("No project folders yet")}
            </p>
            <Button variant="outline" onClick={() => setCreateOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" /> <FrenchText text={" Create Your First Folder"} /></Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleBoards.map(board => (
              <div
                key={board.id}
                className="border border-border rounded-lg p-5 hover:border-foreground/20 transition-colors cursor-pointer group"
                onClick={() => navigate(`/trade/boards/${board.id}`)}
              >
                <div className="flex items-start justify-between mb-3 gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display text-base text-foreground group-hover:underline underline-offset-4">{board.title}</h3>
                    {board.client_name && <p className="font-body text-xs text-muted-foreground mt-0.5">{board.client_name}</p>}
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {board.status === "in_procurement_review" || board.procurement_issued_at
                      ? <ProcurementStatusBadge state={procurementState(board.procurement_issued_at)} />
                      : <Badge variant="secondary" className={statusColors[board.status] || ""}>{board.status}</Badge>}
                    {board.source === "concierge" && (
                      <span className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 border border-dashed border-foreground/30 font-body text-[9px] uppercase tracking-[0.1em] text-muted-foreground" title={frenchCopy("Auto-saved from an AI Concierge session")}>
                        <Sparkles className="h-2.5 w-2.5" />
                        <FrenchText text={"AI Concierge"} /></span>
                    )}
                  </div>
                </div>
                {board.project_name && (
                  <button
                    onClick={(e) => { e.stopPropagation(); navigate(`/trade/projects/${board.project_id}`); }}
                    className="inline-flex items-center gap-1 mb-2 text-[10px] font-body uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <FolderOpen className="h-3 w-3" />
                    {board.project_name}
                  </button>
                )}
                <p className="font-body text-xs text-muted-foreground mb-4">
                  {board.item_count === undefined ? frenchCopy("Item count unavailable") : `${board.item_count} ${board.item_count === 1 ? frenchCopy("item") : frenchCopy("items")}`}
                  {board.status !== "draft" && board.token_expires_at && (
                    <span className={new Date(board.token_expires_at) < new Date() ? "text-destructive ml-2" : " ml-2"}>
                      · {new Date(board.token_expires_at) < new Date() ? frenchCopy("Link expired") : frenchTemplate("Expires __MA_VALUE_0__", [new Date(board.token_expires_at).toLocaleDateString()])}
                    </span>
                  )}
                </p>
                <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                  {board.status !== "draft" && (
                    <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => copyShareLink(board.id)}>
                      <Share2 className="h-3 w-3" /> <FrenchText text={" Copy Current Link"} /></Button>
                  )}
                  {board.status !== "converted" && (
                    <DeleteBoardButton board={board} onDeleted={() => { setBoards(prev => prev.filter(b => b.id !== board.id)); toast({ title: frenchCopy("Folder deleted") }); }} />
                  )}
                </div>
              </div>
            ))}
          </div>
        );
        })()}
      </div>
    </>
  );
};

export default TradeBoards;
