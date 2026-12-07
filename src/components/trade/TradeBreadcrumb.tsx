import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { Link, useSearchParams } from "@/lib/router-compat";
import { ChevronRight, FolderKanban, Home, ChevronDown } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

export type BreadcrumbExtraSegment =
  | { kind: "link"; label: string; to: string; icon?: ReactNode }
  | { kind: "current"; label: string; icon?: ReactNode }
  | {
      kind: "dropdown";
      label: string;
      icon?: ReactNode;
      items: Array<{ label: string; onSelect: () => void; active?: boolean }>;
      emptyLabel?: string;
    };

/**
 * Breadcrumb trail for Trade workspace pages.
 *
 * Default shape: `Trade › [Projects ›] [Project name ›] Current section [› Extras…]`
 *
 * - When the URL carries `?project=<id>`, the project name is fetched and
 *   inserted as a link back to the project hub (`/trade/projects/<id>`).
 * - Pass `project={{ id, name }}` to force a project segment regardless of
 *   the URL (used on the project hub itself, where the project is implied
 *   by the route param rather than a query string).
 * - When `project` is provided without `current`, the project segment is
 *   the leaf (non-link). With `current`, the project becomes a link.
 * - `includeProjectsRoot` adds an extra `Projects` link before the project
 *   so users can jump back to the project list.
 * - `currentTo` makes the `current` segment a link (used when extras
 *   continue the trail beyond the page itself).
 * - `extraSegments` appends deeper levels — supports plain links, plain
 *   leaf labels, or a dropdown picker (for jumping between sibling
 *   sections like sub-folders inside a board).
 */
export default function TradeBreadcrumb({
  current,
  currentTo,
  currentProjectTab,
  project,
  includeProjectsRoot = false,
  extraSegments = [],
  className = "",
}: {
  current?: string;
  currentTo?: string;
  /**
   * When the URL has `?project=<id>` (or `project` prop is set), turning
   * `currentProjectTab` on makes the `current` leaf clickable and routes
   * to `/trade/projects/<id>?tab=<currentProjectTab>` so users can jump
   * straight back into that section of the project hub. Ignored when
   * `currentTo` is set or when there is no project in scope.
   */
  currentProjectTab?: "overview" | "quotes" | "boards" | "tearsheets" | "shipping" | "ffe";
  project?: { id: string; name: string };
  includeProjectsRoot?: boolean;
  extraSegments?: BreadcrumbExtraSegment[];
  className?: string;
}) {
  const frenchCopy = useFrenchCopy();
  const [searchParams] = useSearchParams();
  const queryProjectId = searchParams.get("project");
  const [fetchedName, setFetchedName] = useState<string | null>(null);

  const shouldFetch = !project && !!queryProjectId;

  useEffect(() => {
    if (!shouldFetch) { setFetchedName(null); return; }
    let cancelled = false;
    (async () => {
      const { data } = await (supabase as any)
        .from("projects")
        .select("name")
        .eq("id", queryProjectId)
        .maybeSingle();
      if (!cancelled) setFetchedName((data as any)?.name ?? null);
    })();
    return () => { cancelled = true; };
  }, [shouldFetch, queryProjectId]);

  const projectId = project?.id ?? queryProjectId ?? null;
  const projectName = project?.name ?? fetchedName ?? (projectId ? "Project" : null);

  // Auto-derive a project-tab link for the leaf when requested.
  const derivedCurrentTo = (() => {
    if (currentTo) return currentTo;
    if (!currentProjectTab || !projectId) return undefined;
    const suffix = currentProjectTab === "overview" ? "" : `?tab=${currentProjectTab}`;
    return `/trade/projects/${projectId}${suffix}`;
  })();

  // The `current` segment is a leaf only when there is no link target AND no extras.
  const currentIsLeaf = !!current && !derivedCurrentTo && extraSegments.length === 0;
  // The project segment is a leaf only when nothing else follows it.
  const projectIsLeaf = !!project && !current && extraSegments.length === 0;

  const linkCls = "inline-flex items-center gap-1 hover:text-foreground transition-colors";
  const leafCls = "inline-flex items-center gap-1 text-foreground";

  return (
    <nav
      aria-label={frenchCopy("Breadcrumb")}
      className={`mb-4 flex flex-wrap items-center gap-1.5 font-body text-[11px] text-muted-foreground ${className}`}
    >
      <Link to="/trade" className={linkCls}>
        <Home className="h-3 w-3" />
        <FrenchText text={"Trade"} /></Link>

      {includeProjectsRoot && (
        <>
          <ChevronRight className="h-3 w-3 opacity-60" />
          <Link to="/trade/projects" className={linkCls}><FrenchText text={"Projects"} /></Link>
        </>
      )}

      {projectId && projectName && (
        <>
          <ChevronRight className="h-3 w-3 opacity-60" />
          {projectIsLeaf ? (
            <Link to={`/trade/projects/${projectId}`} className={leafCls} aria-current="page">
              <FolderKanban className="h-3 w-3" />
              {projectName}
            </Link>
          ) : (
            <Link to={`/trade/projects/${projectId}`} className={linkCls}>
              <FolderKanban className="h-3 w-3" />
              {projectName}
            </Link>
          )}
        </>
      )}

      {current && (
        <>
          <ChevronRight className="h-3 w-3 opacity-60" />
          {currentIsLeaf ? (
            <span className={leafCls} aria-current="page">{current}</span>
          ) : derivedCurrentTo ? (
            <Link to={derivedCurrentTo} className={linkCls}>{current}</Link>
          ) : (
            <span className={linkCls}>{current}</span>
          )}
        </>
      )}

      {extraSegments.map((seg, idx) => {
        const isLast = idx === extraSegments.length - 1;
        return (
          <span key={idx} className="inline-flex items-center gap-1.5">
            <ChevronRight className="h-3 w-3 opacity-60" />
            {seg.kind === "link" ? (
              <Link to={seg.to} className={linkCls}>
                {seg.icon}
                {seg.label}
              </Link>
            ) : seg.kind === "current" ? (
              <span className={leafCls} aria-current={isLast ? "page" : undefined}>
                {seg.icon}
                {seg.label}
              </span>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger
                  className={`${isLast ? leafCls : linkCls} rounded-sm px-1 -mx-1 hover:bg-muted/40 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-primary`}
                >
                  {seg.icon}
                  {seg.label}
                  <ChevronDown className="h-3 w-3 opacity-60" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="min-w-[12rem]">
                  <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    <FrenchText text={"Jump to"} /></DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {seg.items.length === 0 ? (
                    <DropdownMenuItem disabled className="text-xs italic">
                      {seg.emptyLabel || frenchCopy("Nothing here yet")}
                    </DropdownMenuItem>
                  ) : (
                    seg.items.map((it, i) => (
                      <DropdownMenuItem
                        key={i}
                        onSelect={(e) => { e.preventDefault(); it.onSelect(); }}
                        className={`text-xs ${it.active ? "font-medium text-foreground" : ""}`}
                      >
                        {it.label}
                      </DropdownMenuItem>
                    ))
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </span>
        );
      })}
    </nav>
  );
}

