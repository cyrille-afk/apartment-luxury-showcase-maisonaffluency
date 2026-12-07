import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useState } from "react";
import { DotCircleLoader, PageLoader } from "@/components/ui/dot-circle-loader";
import { Link, useSearchParams } from "@/lib/router-compat";
import { Plus, FolderOpen, Loader2, Calendar, MapPin, User as UserIcon, Users, EyeOff, Trash2, Scan } from "lucide-react";
import { useProjects } from "@/hooks/useProjects";
import { projectDefaultUrl, useProjectBoardTree } from "@/hooks/useProjectBoardTree";
import { useAuth } from "@/hooks/useAuth";
import { useStudio } from "@/hooks/useStudio";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import ClientPicker, { type PickedClient } from "@/components/trade/ClientPicker";
import { toast } from "sonner";
import TradeBoards from "@/pages/TradeBoards";
import { isSampleProject, SAMPLE_PROJECT_TAG, CONVERTED_PROJECT_TAG } from "@/lib/onboardingProject";

const STATUS_TABS: { key: "active" | "completed" | "archived"; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "completed", label: "Completed" },
  { key: "archived", label: "Archived" },
];

export default function TradeProjects() {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { user } = useAuth();
  const { currentStudio, canEdit, isAdmin } = useStudio();
  const { projects, loading, refresh } = useProjects();
  const boardLinks = useProjectBoardTree(projects.map((project) => project.id));
  const [searchParams, setSearchParams] = useSearchParams();
  const view = searchParams.get("view") === "folders" ? "folders" : "projects";
  const [tab, setTab] = useState<"active" | "completed" | "archived">("active");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [name, setName] = useState("");
  const [client, setClient] = useState<PickedClient | null>(null);
  const [location, setLocation] = useState("");
  const [creating, setCreating] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [hiddenForMeCount, setHiddenForMeCount] = useState<number | null>(null);

  useEffect(() => {
    const id = searchParams.get("convert");
    if (!id || loading) return;
    const starter = projects.find((project) => project.id === id && isSampleProject(project));
    if (starter && canEdit) {
      setConvertingId(id);
      setName("");
      setLocation("");
      setClient(null);
      setTab("active");
      setDialogOpen(true);
    }
    const next = new URLSearchParams(searchParams);
    next.delete("convert");
    setSearchParams(next, { replace: true });
  }, [searchParams, loading, projects, canEdit, setSearchParams]);

  const openCreate = () => {
    setConvertingId(null);
    setName(""); setLocation(""); setClient(null);
    setDialogOpen(true);
  };

  const openConvert = (id: string) => {
    setConvertingId(id);
    setName(""); setLocation(""); setClient(null);
    setDialogOpen(true);
  };

  // Count projects in this studio that are explicitly hidden from the current
  // user via a per-project override (role = NULL). Purely informational.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!user || !currentStudio) { setHiddenForMeCount(0); return; }
      const { data } = await supabase
        .from("studio_project_overrides" as any)
        .select("project_id, role, projects!inner(studio_id)")
        .eq("user_id", user.id)
        .eq("projects.studio_id", currentStudio.id)
        .is("role", null);
      if (!cancelled) setHiddenForMeCount((data || []).length);
    })();
    return () => { cancelled = true; };
  }, [user?.id, currentStudio?.id, projects.length]);

  const filtered = projects.filter((p) => p.status === tab);


  const handleCreate = async () => {
    if (!user || !name.trim()) return;
    if (!canEdit) {
      toast.error(frenchCopy("Your role doesn't allow creating projects in this studio"));
      return;
    }
    setCreating(true);
    const starter = convertingId ? projects.find((project) => project.id === convertingId && isSampleProject(project)) : null;
    if (convertingId && !starter) { setCreating(false); toast.error(frenchCopy("Sample project is no longer available")); return; }
    const fields = {
      name: name.trim(),
      client_id: client?.id ?? null,
      client_name: client?.name ?? "",
      location: location.trim(),
    };
    const conversion = starter ? supabase.from("projects")
      .update({ ...fields, tags: [...(starter.tags ?? []).filter((tag) => tag !== SAMPLE_PROJECT_TAG), CONVERTED_PROJECT_TAG] })
      .eq("id", starter.id) : null;
    const { error } = conversion
      ? await (currentStudio ? conversion.eq("studio_id", currentStudio.id) : conversion.eq("user_id", user.id).is("studio_id", null)).select("id").single()
      : await supabase.from("projects").insert({ ...fields, user_id: user.id, studio_id: currentStudio?.id ?? null });
    setCreating(false);
    if (error) { toast.error(frenchCopy("Could not create project")); return; }
    toast.success(starter ? "Sample converted to your project" : "Project created");
    setName(""); setClient(null); setLocation("");
    setConvertingId(null);
    setDialogOpen(false);
    refresh();
    window.dispatchEvent(new Event("trade-projects:changed"));
  };

  const handleDelete = async (id: string, name: string) => {
    if (!canEdit) { toast.error(frenchCopy("Your role doesn't allow deleting projects")); return; }
    const { error } = await supabase.from("projects" as any).delete().eq("id", id);
    if (error) { toast.error(frenchCopy("Could not delete project")); return; }
    toast.success(`Deleted "${name}"`);
    refresh();
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div data-felix-target="projects-workspace" className="flex items-start justify-between mb-8 gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl text-foreground mb-1"><FrenchText text={"Projects"} /></h1>
          <p className="font-body text-sm text-muted-foreground">
            <FrenchText text={"Group quotes, mood boards, FF&E, tearsheets, and timelines under named projects."} /></p>
          {currentStudio && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-body text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-muted">
                <Users className="h-3 w-3" />
                <FrenchText text={"Showing projects in "} /><span className="text-foreground">{currentStudio.name}</span>
              </span>
              {(hiddenForMeCount ?? 0) > 0 && (
                <span
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-muted"
                  title={isAdmin
                    ? frenchCopy("These projects exist in the studio but are hidden from you via per-project overrides.")
                    : frenchCopy("Some projects in this studio are restricted by an admin.")}
                >
                  <EyeOff className="h-3 w-3" />
                  {hiddenForMeCount} <FrenchText text={" hidden from you"} /></span>
              )}
            </div>
          )}
        </div>
        {view === "projects" && <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) setConvertingId(null); }}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-2" onClick={openCreate}>
              <Plus className="h-4 w-4" /> <FrenchText text={" New project"} /></Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="font-display">{convertingId ? frenchCopy("Create your first real project") : frenchCopy("Create project")}</DialogTitle>
            </DialogHeader>
            {convertingId && <p className="font-body text-sm text-muted-foreground"><FrenchText text={"Name your project and add its client. Your sample folder and anything saved inside it will stay together."} /></p>}
            <div className="space-y-4">
              <div>
                <Label className="text-xs"><FrenchText text={"Project name *"} /></Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={frenchCopy("e.g. Villa Antibes — Master Suite")}
                  autoFocus
                />
              </div>
              <div>
                <Label className="text-xs"><FrenchText text={"Client"} /></Label>
                <ClientPicker value={client?.id ?? null} onChange={setClient} size="sm" />
              </div>
              <div>
                <Label className="text-xs"><FrenchText text={"Location"} /></Label>
                <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder={frenchCopy("City / region")} />
              </div>
              <Button onClick={handleCreate} disabled={!name.trim() || creating} className="w-full">
                 {creating ? <DotCircleLoader size="sm" /> : convertingId ? frenchCopy("Use this project") : frenchCopy("Create project")}
              </Button>
            </div>
          </DialogContent>
        </Dialog>}
      </div>

      <div className="mb-8 flex items-center gap-8 border-b border-border">
        {(["projects", "folders"] as const).map((nextView) => (
          <button
            key={nextView}
            type="button"
            onClick={() => setSearchParams(nextView === "folders" ? { view: "folders" } : {})}
            className={`-mb-px border-b py-3 font-body text-[10px] uppercase tracking-[0.15em] transition-colors ${
              view === nextView
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {nextView === "projects" ? frenchCopy("Projects") : frenchCopy("Folders & Drafts")}
          </button>
        ))}
      </div>

      {view === "projects" ? <>
      <div className="flex items-center gap-1 border-b border-border mb-6">
        {STATUS_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 font-body text-xs uppercase tracking-[0.15em] border-b-2 -mb-px transition-colors ${
              tab === t.key
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
            <span className="ml-2 text-[10px] text-muted-foreground">
              {projects.filter((p) => p.status === t.key).length}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <PageLoader />
      ) : filtered.length === 0 ? (
        projects.length === 0 && tab === "active" ? (
          // Studio-wide empty state: no visible projects in any tab
          <div className="text-center py-20 px-6 border border-dashed border-border rounded-md max-w-xl mx-auto">
            {(hiddenForMeCount ?? 0) > 0 ? (
              <EyeOff className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
            ) : (
              <FolderOpen className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
            )}
            <h2 className="font-display text-lg text-foreground mb-2">
              {(hiddenForMeCount ?? 0) > 0
                ? frenchCopy("No projects visible to you")
                : currentStudio
                  ? frenchTemplate("__MA_VALUE_0__ has no projects yet", [currentStudio.name])
                  : frenchCopy("No projects yet")}
            </h2>
            <p className="font-body text-sm text-muted-foreground mb-5">
              {(hiddenForMeCount ?? 0) > 0 ? (
                <>
                  <FrenchText text={"This studio has "} />{hiddenForMeCount} <FrenchText text={" project"} />{hiddenForMeCount === 1 ? "" : "s"} <FrenchText text={" you don't currently have access to. Ask a studio admin to grant you access, or "} />{canEdit ? frenchCopy("start a new project below") : frenchCopy("request a higher role to create one")}.
                </>
              ) : canEdit ? (
                <><FrenchText text={"Create your first project to start grouping quotes, mood boards, FF&E schedules, tearsheets, and timelines."} /></>
              ) : (
                <><FrenchText text={"Your role doesn't allow creating projects. Ask a studio admin or owner to create one — or to upgrade your role to Editor."} /></>
              )}
            </p>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              {canEdit && (
                 <Button size="sm" onClick={openCreate} className="gap-2">
                  <Plus className="h-4 w-4" /> <FrenchText text={" Create a project"} /></Button>
              )}
              <Button size="sm" variant="outline" asChild>
                <Link to="/trade/studio-settings">
                  <Users className="h-4 w-4 mr-2" />
                  {canEdit ? frenchCopy("Manage studio") : frenchCopy("View studio members")}
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="text-center py-20 border border-dashed border-border rounded-md">
            <FolderOpen className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
            <p className="font-body text-sm text-muted-foreground mb-4">
              <FrenchText text={"No "} />{tab} <FrenchText text={" projects yet."} /></p>
            {tab === "active" && canEdit && (
               <Button size="sm" onClick={openCreate}>
                <FrenchText text={"Create your first project"} /></Button>
            )}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="group relative border border-border rounded-md overflow-hidden bg-background hover:shadow-md transition-shadow"
            >
              <Link to={projectDefaultUrl(p.id, boardLinks)} className="block">
                <div className="aspect-[4/3] bg-muted relative overflow-hidden">
                  {p.cover_image_url ? (
                    <img
                      src={p.cover_image_url}
                      alt={p.name}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <FolderOpen className="h-10 w-10 text-muted-foreground/40" />
                    </div>
                  )}
                </div>
                 <div className="p-4">
                   {isSampleProject(p) && <span className="mb-2 inline-flex border border-accent px-2 py-0.5 font-body text-[10px] uppercase text-accent"><FrenchText text={"Sample project"} /></span>}
                  <h3 className="font-display text-base text-foreground truncate mb-1">{p.name}</h3>
                  <div className="space-y-1 text-xs text-muted-foreground font-body">
                    {p.client_name && (
                      <div className="flex items-center gap-1.5 truncate">
                        <UserIcon className="h-3 w-3 shrink-0" /> {p.client_name}
                      </div>
                    )}
                    {p.location && (
                      <div className="flex items-center gap-1.5 truncate">
                        <MapPin className="h-3 w-3 shrink-0" /> {p.location}
                      </div>
                    )}
                    {p.target_completion_date && (
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3 w-3 shrink-0" />
                        {new Date(p.target_completion_date).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                </div>
              </Link>
               {isSampleProject(p) && canEdit && <div className="px-4 pb-3"><Button size="sm" variant="outline" onClick={() => openConvert(p.id)}><FrenchText text={"Create my first real project →"} /></Button></div>}
              <div className="px-4 pb-4 -mt-1">
                <Link
                  to={`/trade/visualiser?project=${p.id}${(p as any).client_id ? `&client=${(p as any).client_id}` : ""}`}
                  className="inline-flex items-center gap-2 border border-foreground/25 px-3 py-1.5 font-body text-[10px] uppercase tracking-[0.2em] text-foreground transition-colors hover:border-foreground hover:bg-foreground/[0.04]"
                >
                  <Scan className="h-3.5 w-3.5" /> <FrenchText text={" Launch Visualiser"} /></Link>
              </div>
              {canEdit && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
                      aria-label={frenchTemplate("Delete __MA_VALUE_0__", [p.name])}
                      title={frenchCopy("Delete project")}
                      className="absolute top-2 right-2 h-8 w-8 inline-flex items-center justify-center rounded-full bg-background/90 backdrop-blur border border-border text-muted-foreground hover:text-destructive hover:border-destructive/40 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle><FrenchText text={"Delete \""} />{p.name}"?</AlertDialogTitle>
                      <AlertDialogDescription>
                        <FrenchText text={"This permanently deletes the project. Linked quotes, mood boards, and tearsheets stay in your account but are detached from this project."} /></AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel><FrenchText text={"Cancel"} /></AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        onClick={() => handleDelete(p.id, p.name)}
                      >
                        <FrenchText text={"Delete project"} /></AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          ))}
        </div>
      )}
      </> : <TradeBoards embedded />}
    </div>
  );
}
