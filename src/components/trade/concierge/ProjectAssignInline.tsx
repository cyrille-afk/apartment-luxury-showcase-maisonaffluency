import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useMemo, useState } from "react";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import { Loader2, Check, FolderPlus, Plus } from "lucide-react";
import { useProjects } from "@/hooks/useProjects";
import { useAuth } from "@/hooks/useAuth";
import { useStudio } from "@/hooks/useStudio";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Props {
  boardId: string;
  /** Called when the user picks a project OR explicitly skips. */
  onResolved: (projectId: string | null) => void;
}

/**
 * Compact post-commit prompt: "Assign this tearsheet to a project?"
 * Shows the user's active projects as chips + a "Skip" affordance.
 * Updates client_boards.project_id directly (RLS allows owners).
 */
export function ProjectAssignInline({ boardId, onResolved }: Props) {
  const frenchCopy = useFrenchCopy();
  const { projects, loading, refresh } = useProjects({ activeOnly: true });
  const { user } = useAuth();
  const { currentStudio } = useStudio();
  const [saving, setSaving] = useState<string | null>(null);
  const [done, setDone] = useState<{ projectName: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [creatingSaving, setCreatingSaving] = useState(false);

  // Show 6 most-recent projects inline; rest go in a select.
  const { quick, rest } = useMemo(() => {
    const active = projects.filter((p) => p.status === "active");
    return { quick: active.slice(0, 6), rest: active.slice(6) };
  }, [projects]);

  const handlePick = async (projectId: string, projectName: string) => {
    setSaving(projectId);

    // Look up the chosen project + the board's current metadata so we only
    // fill in fields that are still empty (never overwrite user edits).
    const [{ data: proj }, { data: board }] = await Promise.all([
      supabase
        .from("projects" as any)
        .select("client_name, studio_id, name, location")
        .eq("id", projectId)
        .maybeSingle(),
      supabase
        .from("client_boards")
        .select("client_name, studio_id, title")
        .eq("id", boardId)
        .maybeSingle(),
    ]);

    const updates: Record<string, unknown> = {
      project_id: projectId,
      updated_at: new Date().toISOString(),
    };
    const projectClient = (proj as any)?.client_name?.trim?.() || "";
    const projectStudio = (proj as any)?.studio_id ?? null;
    const projectFullName = (proj as any)?.name?.trim?.() || "";
    const projectLocation = (proj as any)?.location?.trim?.() || "";
    const boardClient = (board as any)?.client_name?.trim?.() || "";
    const boardStudio = (board as any)?.studio_id ?? null;
    const boardTitle = (board as any)?.title?.trim?.() || "";

    if (!boardClient && projectClient) updates.client_name = projectClient;
    if (!boardStudio && projectStudio) updates.studio_id = projectStudio;
    // If the title is still the generic placeholder, enrich it with the project
    // name and (when present) the project location for at-a-glance context.
    if (projectFullName && /^untitled tearsheet$/i.test(boardTitle)) {
      // Avoid duplicating the location if it's already part of the project name.
      const locationSuffix =
        projectLocation && !new RegExp(`\\b${projectLocation.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(projectFullName)
          ? `, ${projectLocation}`
          : "";
      updates.title = `${projectFullName}${locationSuffix} — Tearsheet`;
    }

    const { error } = await supabase
      .from("client_boards")
      .update(updates as any)
      .eq("id", boardId);
    setSaving(null);
    if (error) {
      toast.error(`Could not assign project: ${error.message}`);
      return;
    }

    // Audit trail: log the project assignment so it's traceable later.
    const { data: sess } = await supabase.auth.getSession();
    const userId = sess.session?.user?.id;
    if (userId) {
      await supabase.from("trade_concierge_actions").insert([{
        user_id: userId,
        tool: "assign_tearsheet_project",
        args: {
          board_id: boardId,
          project_id: projectId,
          project_name: projectFullName || projectName,
          autofilled: {
            client_name: (updates.client_name as string | undefined) ?? null,
            studio_id: (updates.studio_id as string | undefined) ?? null,
            title: (updates.title as string | undefined) ?? null,
          },
        },
        status: "approved",
        resulting_resource_id: boardId,
        resulting_resource_type: "client_board",
      }]);
    }

    setDone({ projectName });
    onResolved(projectId);
  };

  const handleCreateAndAssign = async () => {
    const name = newName.trim();
    if (!name || !user) return;
    setCreatingSaving(true);
    const { data: proj, error } = await supabase
      .from("projects" as any)
      .insert({
        user_id: user.id,
        studio_id: currentStudio?.id ?? null,
        name,
        client_name: "",
        location: "",
        status: "active",
      })
      .select("id, name")
      .single();
    if (error || !proj) {
      setCreatingSaving(false);
      toast.error(`Could not create project: ${error?.message || "unknown error"}`);
      return;
    }
    await refresh();
    setCreatingSaving(false);
    setCreating(false);
    setNewName("");
    await handlePick((proj as any).id, (proj as any).name);
  };

  const handleSkip = async () => {
    // Audit trail: log the explicit skip so we know it wasn't just abandoned.
    const { data: sess } = await supabase.auth.getSession();
    const userId = sess.session?.user?.id;
    if (userId) {
      await supabase.from("trade_concierge_actions").insert([{
        user_id: userId,
        tool: "assign_tearsheet_project",
        args: { board_id: boardId, project_id: null, skipped: true },
        status: "discarded",
        resulting_resource_id: boardId,
        resulting_resource_type: "client_board",
      }]);
    }
    setDone({ projectName: "" });
    onResolved(null);
  };

  if (done) {
    return (
      <div className="mt-2.5 pt-2.5 border-t border-accent/20">
        <p className="font-body text-[11px] text-muted-foreground flex items-center gap-1.5">
          <Check className="h-3 w-3 text-accent" />
          {done.projectName ? <><FrenchText text={"Assigned to "} /><span className="text-foreground">{done.projectName}</span></> : frenchCopy("Not assigned to a project")}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-2.5 pt-2.5 border-t border-accent/20">
      <div className="flex items-center gap-1.5 mb-2">
        <FolderPlus className="h-3 w-3 text-accent" />
        <span className="font-display text-[10px] uppercase tracking-widest text-accent">
          <FrenchText text={"Assign to a project?"} /></span>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <DotCircleLoader size="sm" />
          <span className="font-body text-[11px]"><FrenchText text={"Loading your projects…"} /></span>
        </div>
      ) : (
        <>
          {quick.length === 0 ? (
            <p className="font-body text-[11px] text-muted-foreground mb-2">
              <FrenchText text={"No active projects yet — create one for this tearsheet."} /></p>
          ) : (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {quick.map((p) => (
                <button
                  key={p.id}
                  onClick={() => handlePick(p.id, p.name)}
                  disabled={saving !== null || creatingSaving}
                  className={cn(
                    "rounded-full border border-border bg-background px-2.5 py-1 font-body text-[11px] text-foreground transition-colors",
                    "hover:border-accent hover:text-accent disabled:opacity-50 disabled:cursor-not-allowed",
                    saving === p.id && "border-accent text-accent",
                  )}
                >
                  {saving === p.id ? (
                    <DotCircleLoader size="sm" className="inline" />
                  ) : (
                    <>
                      <span
                        className="inline-block h-1.5 w-1.5 rounded-full mr-1.5 align-middle"
                        style={{ backgroundColor: p.color }}
                      />
                      {p.name}
                    </>
                  )}
                </button>
              ))}
              {!creating && (
                <button
                  onClick={() => setCreating(true)}
                  disabled={saving !== null || creatingSaving}
                  className="rounded-full border border-dashed border-accent/60 bg-background px-2.5 py-1 font-body text-[11px] text-accent hover:bg-accent/5 transition-colors inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <Plus className="h-3 w-3" /> <FrenchText text={" New project"} /></button>
              )}
            </div>
          )}

          {creating && (
            <div className="flex items-center gap-1.5 mb-2">
              <input
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") { e.preventDefault(); handleCreateAndAssign(); }
                  if (e.key === "Escape") { setCreating(false); setNewName(""); }
                }}
                placeholder={frenchCopy("Project name…")}
                disabled={creatingSaving}
                className="flex-1 rounded-md border border-border bg-background px-2 py-1 font-body text-[11px] text-foreground focus:outline-hidden focus:ring-1 focus:ring-accent"
              />
              <button
                onClick={handleCreateAndAssign}
                disabled={creatingSaving || !newName.trim()}
                className="rounded-full bg-foreground text-background font-body text-[11px] uppercase tracking-widest px-2.5 py-1 hover:opacity-90 disabled:opacity-40 inline-flex items-center gap-1"
              >
                {creatingSaving ? <DotCircleLoader size="sm" className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                <FrenchText text={"Create"} /></button>
              <button
                onClick={() => { setCreating(false); setNewName(""); }}
                disabled={creatingSaving}
                className="font-body text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground px-2 py-1"
              >
                <FrenchText text={"Cancel"} /></button>
            </div>
          )}

          {quick.length === 0 && !creating && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              <button
                onClick={() => setCreating(true)}
                className="rounded-full border border-dashed border-accent/60 bg-background px-2.5 py-1 font-body text-[11px] text-accent hover:bg-accent/5 transition-colors inline-flex items-center gap-1"
              >
                <Plus className="h-3 w-3" /> <FrenchText text={" New project"} /></button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            {rest.length > 0 ? (
              <select
                onChange={(e) => {
                  const id = e.target.value;
                  if (!id) return;
                  const proj = rest.find((p) => p.id === id);
                  if (proj) handlePick(proj.id, proj.name);
                }}
                disabled={saving !== null || creatingSaving}
                defaultValue=""
                className="flex-1 rounded-md border border-border bg-background px-2 py-1 font-body text-[11px] text-foreground focus:outline-hidden focus:ring-1 focus:ring-accent"
              >
                <option value="" disabled>
                  <FrenchText text={"More projects ("} />{rest.length})…
                </option>
                {rest.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            ) : <span />}
            <button
              onClick={handleSkip}
              disabled={saving !== null || creatingSaving}
              className="font-body text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground px-2 py-1"
            >
              <FrenchText text={"Skip"} /></button>
          </div>
        </>
      )}
    </div>
  );
}
