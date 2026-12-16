import { EnglishOnly, usePublicLanguage } from "@/contexts/PublicLanguageValue";
import { useFrenchTemplate } from "@/components/FrenchText";
import PublicLanguageSwitcher from "@/components/PublicLanguageSwitcher";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useAIGuideName } from "@/hooks/useAIGuideName";
import { useState, useEffect, useCallback } from "react";
import { useRealtimeTables } from "@/contexts/RealtimeMultiplexerContext";
import {
  LayoutDashboard, LogOut, Shield, MapPin, Heart, FolderKanban,
  DollarSign, ClipboardList, Package, FileText, Settings, Wrench, MessageSquare, UserCircle, Wand2, Image, Users, Inbox, Sparkles,
  TrendingDown, Lock, Wallet, Activity, ShieldCheck, Target, BarChart3, ChevronDown, ChevronRight, FolderOpen,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useNavigate, useLocation, useSearchParams } from "@/lib/router-compat";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
  SidebarFooter, useSidebar,
} from "@/components/ui/sidebar";
import { useStudioBridge, useStudioAlerts } from "@/hooks/useStudioBridge";
import { useStudio } from "@/hooks/useStudio";
import { StudioBridgeSidebar } from "@/components/trade/StudioBridgeSidebar";
import { pushRecentProject, useProjects } from "@/hooks/useProjects";
import { projectDefaultUrl, useProjectBoardTree } from "@/hooks/useProjectBoardTree";
import { Button } from "@/components/ui/button";
import { SidebarPwaBadge } from "@/components/trade/PwaInstall";
import { useClientTierUpgrades } from "@/hooks/useClientTierUpgrades";
import { TRADE_SANDBOX_ONLY } from "@/lib/tradeSandboxOnly";
import { Scan } from "lucide-react";
import { Send } from "lucide-react";
import { usePendingInquiryCount } from "@/hooks/usePendingInquiryCount";
import { readLastVisitedFolder } from "@/lib/lastVisitedFolder";
import { resolveTearsheetActiveFolder } from "@/lib/tearsheetActiveFolder";
import { SortableSidebarList } from "./SortableSidebarList";
import { useSidebarOrder } from "@/hooks/useSidebarOrder";
import { sidebarFolderLinks, useSidebarFolderVisibility } from "@/hooks/useSidebarFolderVisibility";
import { orderedSidebarItems } from "@/lib/sidebarOrder";
import { sidebarTourId, TOUR_SIDEBAR_REVEAL } from "./tourSidebarTargets";


type NavItem = { title: string; url: string; icon: React.ElementType; end?: boolean };

const topItems: NavItem[] = [
  { title: "Dashboard", url: "/trade", icon: LayoutDashboard, end: true },
  { title: "My Dashboard", url: "/trade/me", icon: UserCircle },
  { title: "THE COLLECTION", url: "/trade/the-collection", icon: MapPin },
  { title: "Favorites", url: "/trade/favorites", icon: Heart },
  { title: "Tools", url: "/trade/tools", icon: Wrench },
  { title: "Trade Concierge (Powered by Felix)", url: "/trade/concierge", icon: Sparkles },
  { title: "AI Extension Sync", url: "/trade/extension-sync", icon: Wand2 },
  { title: "QUOTES & PROFORMAS", url: "/trade/quotes", icon: FileText },
  { title: "BETA FEEDBOARD", url: "/trade/beta-feedboard", icon: MessageSquare },
  { title: "Settings", url: "/trade/settings", icon: Settings },
];

const projectItems: NavItem[] = [
  { title: "Projects", url: "/trade/projects", icon: FolderKanban },
  { title: "Clients", url: "/trade/client-management", icon: Users },
];

export function TradeSidebar() {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const guideName = useAIGuideName();
  const { state, setOpen } = useSidebar();
  const collapsed = state === "collapsed";
  const navigate = useNavigate();
  const location = useLocation();
  const { isAdmin: liveIsAdmin, isTradeUser, applicationStatus, signOut, profile, user, rolesLoaded } = useAuth();
  // Last-known navigation access, cached per user. Used only while the live
  // lookup is pending/failing (e.g. a database outage) so links don't vanish.
  // Presentation only — pages and RLS still enforce real access.
  const navCacheKey = user?.id ? `ma-sidebar-access-v1:${user.id}` : null;
  const cachedAccess = (() => {
    if (!navCacheKey) return null;
    try { return JSON.parse(localStorage.getItem(navCacheKey) || "null") as { admin: boolean; trade: boolean; beta: boolean } | null; } catch { return null; }
  })();
  const usingCache = !rolesLoaded && !!cachedAccess;
  const isAdmin = rolesLoaded ? liveIsAdmin : liveIsAdmin || !!cachedAccess?.admin;
  const liveTradeAccess = liveIsAdmin || isTradeUser || applicationStatus === "approved";
  const hasTradeAccess = rolesLoaded ? liveTradeAccess : liveTradeAccess || !!cachedAccess?.trade;
  // Beta Feedboard is restricted to admins and authorized beta members.
  const [isBetaMember, setIsBetaMember] = useState<boolean | null>(null);
  const [betaLookupFailed, setBetaLookupFailed] = useState(false);
  useEffect(() => {
    if (!user?.id || liveIsAdmin) return;
    let cancelled = false;
    supabase
      .from("beta_members" as never)
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) { setBetaLookupFailed(true); return; }
        setBetaLookupFailed(false);
        setIsBetaMember(!!data);
      }, () => { if (!cancelled) setBetaLookupFailed(true); });
    return () => {
      cancelled = true;
    };
  }, [user?.id, liveIsAdmin, rolesLoaded]);
  const betaKnown = isBetaMember ?? !!cachedAccess?.beta;
  const canSeeBetaFeedboard = isAdmin || betaKnown;
  useEffect(() => {
    if (!navCacheKey || !rolesLoaded) return;
    try {
      localStorage.setItem(navCacheKey, JSON.stringify({
        admin: liveIsAdmin,
        trade: liveTradeAccess,
        beta: liveIsAdmin ? !!cachedAccess?.beta : isBetaMember ?? !!cachedAccess?.beta,
      }));
    } catch { /* storage unavailable */ }
  }, [navCacheKey, rolesLoaded, liveIsAdmin, liveTradeAccess, isBetaMember]);
  // Show a connection notice only after a short grace period, so normal loads don't flash it.
  const [lookupSlow, setLookupSlow] = useState(false);
  useEffect(() => {
    if (rolesLoaded || !user?.id) { setLookupSlow(false); return; }
    const t = window.setTimeout(() => setLookupSlow(true), 4000);
    return () => window.clearTimeout(t);
  }, [rolesLoaded, user?.id]);
  const connectionIssue = !!user?.id && (lookupSlow || betaLookupFailed);
  const visibleTopItems = (
    hasTradeAccess
      ? topItems.filter((i) => i.url !== "/trade/me")
      : topItems.filter((i) => i.url !== "/trade/concierge")
  )
    .filter((i) => i.url !== "/trade/beta-feedboard" || canSeeBetaFeedboard);
  // Sandbox-only mode: the whole portal menu collapses to the Visualiser.
  const navTopItems: NavItem[] = TRADE_SANDBOX_ONLY
    ? [{ title: "Visualiser Sandbox", url: "/trade/visualiser", icon: Scan }]
    : visibleTopItems;
  const { order: sidebarOrder, update: updateSidebarOrder, showReorderTip } = useSidebarOrder(user?.id);
  const aiUrls = ["/trade/concierge", "/trade/extension-sync"];
  const sections = orderedSidebarItems([
    { id: "core", label: "Core Navigation & Tools", items: navTopItems.filter(item => !aiUrls.includes(item.url) && item.url !== "/trade/quotes") },
    { id: "tools", label: "AI & Co-Pilot", items: navTopItems.filter(item => aiUrls.includes(item.url)) },
    { id: "quotes", label: "Quotes & Procurement", items: navTopItems.filter(item => item.url === "/trade/quotes") },
    ...(!TRADE_SANDBOX_ONLY ? [{ id: "projects", label: "Projects & Interventions", items: [] as NavItem[] }] : []),
  ].filter(section => section.id === "projects" || section.items.length > 0), sidebarOrder.sections);
  const navProjectItems: NavItem[] = TRADE_SANDBOX_ONLY ? [] : projectItems;
  const showAdminNav = isAdmin && !TRADE_SANDBOX_ONLY;
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [submittedQuotes, setSubmittedQuotes] = useState(0);
  const [pendingApps, setPendingApps] = useState(0);
  const [pendingSamples, setPendingSamples] = useState(0);
  // Mobile → desktop bridge: surfaced on Projects now that folders live there.
  const [bridgeOpen, setBridgeOpen] = useState(false);
  const { count: flaggedCount } = useStudioBridge();
  const { count: alertCount } = useStudioAlerts();
  const bridgeCount = flaggedCount + alertCount;
  const { currentStudio } = useStudio();
  const { count: clientUpgradeCount } = useClientTierUpgrades(currentStudio?.id);
  const { projects: activeProjects } = useProjects({ activeOnly: true });
  const allBoards = useProjectBoardTree(activeProjects.map((project) => project.id));
  const { showEmptyFolders } = useSidebarFolderVisibility(user?.id);
  const boards = sidebarFolderLinks(allBoards, showEmptyFolders);
  const [expandedProjects, setExpandedProjects] = useState<string[]>([]);
  useEffect(() => {
    const reveal = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      setOpen(true);
      const project = activeProjects.find(project => id === `tour-project-${project.id}` || boards.some(board => board.project_id === project.id && id === `tour-folder-${board.id}`));
      if (project) setExpandedProjects(ids => ids.includes(project.id) ? ids : [...ids, project.id]);
    };
    window.addEventListener(TOUR_SIDEBAR_REVEAL, reveal);
    return () => window.removeEventListener(TOUR_SIDEBAR_REVEAL, reveal);
  }, [setOpen, activeProjects, boards]);
  const currentBoard = location.pathname.match(/^\/trade\/boards\/([^/]+)/)?.[1];
  const [projectParams] = useSearchParams();
  const selectedProjectId = projectParams.get("project");
  const currentProject = activeProjects.find((project) => project.id === selectedProjectId || location.pathname.startsWith(`/trade/projects/${project.id}`) || boards.some((board) => board.id === currentBoard && board.project_id === project.id));
  // Tearsheet Builder: highlight the same sub-folder the page resolves (URL folder → last visited).
  const [lastVisitedFolderId, setLastVisitedFolderId] = useState<string | null>(null);
  useEffect(() => { setLastVisitedFolderId(readLastVisitedFolder()?.id ?? null); }, [location.pathname, location.search]);
  const activeFolderId = currentBoard ?? (location.pathname.startsWith("/trade/tearsheets")
    ? resolveTearsheetActiveFolder(boards.map((b) => ({ id: b.id, title: b.title, project_id: b.project_id })), selectedProjectId, projectParams.get("folder"), lastVisitedFolderId)?.id ?? null
    : null);
  useEffect(() => {
    if (currentProject) setExpandedProjects((ids) => ids.includes(currentProject.id) ? ids : [...ids, currentProject.id]);
  }, [currentProject?.id]);
  const pendingInquiryCount = usePendingInquiryCount();


  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("avatar_url").eq("id", user.id).single()
      .then(({ data }) => { if ((data as any)?.avatar_url) setAvatarUrl((data as any).avatar_url); });
  }, [user]);

  const fetchCounts = useCallback(async () => {
    if (!isAdmin) return;
    const [quotes, apps, samples] = await Promise.all([
      supabase.from("trade_quotes").select("id", { count: "exact", head: true }).eq("status", "submitted"),
      supabase.from("trade_accounts").select("id", { count: "exact", head: true }).eq("status", "pending_review"),
      supabase.from("trade_sample_requests").select("id", { count: "exact", head: true }).eq("status", "requested"),
    ]);
    setSubmittedQuotes(quotes.count || 0);
    setPendingApps(apps.count || 0);
    setPendingSamples(samples.count || 0);
  }, [isAdmin]);

  useEffect(() => {
    void fetchCounts();
  }, [fetchCounts]);

  useRealtimeTables(
    ["trade_quotes", "trade_accounts", "trade_sample_requests"],
    () => void fetchCounts(),
    isAdmin,
  );

  const totalBadge = submittedQuotes + pendingApps + pendingSamples;

  const handleSignOut = async () => {
    await signOut();
    navigate("/trade/login");
  };

  return (
    <Sidebar collapsible="icon" className="trade-editorial-sidebar border-r border-border bg-background">
      <SidebarContent className="pb-4">
        {/* Brand */}
        <div className={`px-5 py-8 ${collapsed ? "px-2 py-5" : ""}`}>
          <NavLink data-tour-id="tour-brand" to="/trade" className="block">
            {collapsed ? (
              <span className="font-display text-lg text-foreground block text-center"><FrenchText text={"MA"} /></span>
            ) : (
              <>
                <span className="font-display text-lg text-foreground block"><FrenchText text={"Maison Affluency"} /></span>
                <span className="font-body text-[10px] text-muted-foreground uppercase tracking-[0.2em]"><FrenchText text={"Trade Portal"} /></span>
              </>
            )}
          </NavLink>
          <SidebarPwaBadge collapsed={collapsed} />
        </div>

        <SortableSidebarList list="sections" items={sections} disabled={collapsed || TRADE_SANDBOX_ONLY} onReorder={sections => updateSidebarOrder({ sections })}>
          {(section, sectionHandle) => section.id !== "projects" ? (
        <SidebarGroup data-tour-id={`tour-section-${section.id}`}>
          <SidebarGroupLabel className="sidebar-drag-heading flex font-body text-[10px] uppercase text-muted-foreground">
            {!collapsed && <span className="min-w-0 flex-1">{<FrenchText text={section.label} />}</span>}{sectionHandle}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {section.items.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton asChild className="h-auto">
                    <NavLink
                      to={item.url}
                      end={item.end}
                      data-tour-id={sidebarTourId(item.url)}
                      data-tour-sidebar-anchor={
                        item.url === "/trade/the-collection"
                          ? "collection"
                          : item.url === "/trade/quotes"
                            ? "quotes"
                            : item.url === "/trade"
                              ? "dashboard"
                              : item.url === "/trade/concierge"
                                ? "concierge"
                                : item.url === "/trade/tools"
                                  ? "tools"
                                  : item.url === "/trade/settings"
                                    ? "settings"
                                    : item.url === "/trade/extension-sync"
                                      ? "extension-sync"
                                      : item.url === "/trade/beta-feedboard"
                                        ? "beta-feedboard"
                                        : undefined
                      }
                      data-felix-target={
                        item.url === "/trade/the-collection"
                          ? "nav-collection"
                          : item.url === "/trade/quotes"
                            ? "nav-quotes"
                            : item.url === "/trade/tools"
                              ? "nav-tools"
                            : item.url === "/trade/settings"
                                 ? "nav-settings"
                            : item.url === "/trade/concierge"
                                   ? "nav-concierge"
                                   : item.url === "/trade/extension-sync"
                                     ? "sidebar-ai-sync"
                                     : item.url === "/trade/beta-feedboard"
                                       ? "sidebar-beta-feedboard"
                                       : undefined
                       }
                      className="flex items-center gap-3 px-3 py-3 font-body text-xs text-muted-foreground hover:text-foreground transition-colors border-l border-transparent"
                      activeClassName="text-foreground font-medium border-foreground"
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      {!collapsed && (() => {
                        const label = frenchCopy(item.title).replace(/\bFelix\b/g, guideName);
                        const open = label.indexOf(" (");
                        if (open === -1) return <span>{label}</span>;
                        return (
                          <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
                            <span>{label.slice(0, open)}</span>
                            <span className="felix-mark inline-flex items-center gap-1.5 font-serif text-[11px] font-medium uppercase leading-none tracking-[0.1em]">
                              <span aria-hidden className="felix-mark-dot h-1 w-1 shrink-0" />
                              {label.slice(open + 2).replace(/\)$/, "")}
                            </span>
                          </span>
                        );
                      })()}
                      {item.url === "/trade/beta-feedboard" && (
                        <span className="relative ml-auto flex h-2 w-2" aria-hidden>
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500/60" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
                        </span>
                      )}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
          ) : (
        <SidebarGroup data-tour-id="tour-section-projects" data-felix-target="nav-projects">
          <SidebarGroupLabel data-tour-sidebar-anchor="projects" className="sidebar-drag-heading flex font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
            {!collapsed && <span className="min-w-0 flex-1"><FrenchText text={"PROJECTS & INTERVENTIONS"} /></span>}{sectionHandle}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {navProjectItems.map((item) => {
                const isProjects = item.url === "/trade/projects";
                const showDot = isProjects && bridgeCount > 0;
                const isClients = item.url === "/trade/client-management";
                const showUpgrades = isClients && clientUpgradeCount > 0;
                return (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild className="h-auto">
                      <NavLink
                        to={item.url}
                        end={item.end}
                        data-tour-id={sidebarTourId(item.url)}
                        data-felix-target={isProjects ? "nav-custom-requests" : undefined}
                        data-tour-sidebar-anchor={isProjects ? "projects" : undefined}
                        className="flex items-center gap-3 px-3 py-3 font-body text-xs text-muted-foreground hover:text-foreground transition-colors border-l border-transparent"
                        activeClassName="text-foreground font-medium border-foreground"
                      >
                        <span className="relative shrink-0">
                          <item.icon className="h-4 w-4 shrink-0" />
                          {showDot && (
                            <span
                              role="button"
                              tabIndex={0}
                              aria-label={frenchTemplate("__MA_VALUE_0__ item__MA_VALUE_1__ flagged from mobile", [bridgeCount, bridgeCount > 1 ? "s" : ""])}
                              onClick={(e) => { e.preventDefault(); e.stopPropagation(); setBridgeOpen(true); }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setBridgeOpen(true); }
                              }}
                              className="absolute -top-1 -right-1 h-2.5 w-2.5 bg-muted-foreground ring-2 ring-background cursor-pointer"
                            />
                          )}
                          {showUpgrades && collapsed && (
                            <span
                              aria-hidden="true"
                              className="absolute -top-1 -right-1 h-1.5 w-1.5 rounded-full bg-accent ring-2 ring-background"
                            />
                          )}
                        </span>
                        {!collapsed && (
                          <span className="flex items-center gap-2">
                            <span>{frenchCopy(item.title).replace(/\bFelix\b/g, guideName)}</span>
                            {showUpgrades && (
                              <span
                                aria-label={frenchTemplate("__MA_VALUE_0__ client__MA_VALUE_1__ eligible for a tier upgrade", [clientUpgradeCount, clientUpgradeCount > 1 ? "s" : ""])}
                                title={frenchTemplate("__MA_VALUE_0__ client__MA_VALUE_1__ eligible for a tier upgrade", [clientUpgradeCount, clientUpgradeCount > 1 ? "s" : ""])}
                                className="inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full border border-accent/40 bg-accent/10 px-1 font-mono text-[9px] leading-none text-accent"
                              >
                                {clientUpgradeCount}
                              </span>
                            )}
                            {showDot && (
                              <button
                                type="button"
                                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setBridgeOpen(true); }}
                                className="inline-flex items-center text-muted-foreground text-[9px] font-normal leading-none"
                              >
                                {bridgeCount} <FrenchText text={" from mobile"} /></button>
                            )}
                          </span>
                        )}
                      </NavLink>
                    </SidebarMenuButton>
                     {isProjects && !collapsed && activeProjects.length > 0 && (
                      <ul
                         aria-label={frenchCopy("Active project workspaces")}
                         className="ml-8 mr-2 mt-0.5 mb-2 space-y-0.5 border-l border-border pl-2"
                      >
                         <SortableSidebarList list="projects" tag="li" items={orderedSidebarItems(activeProjects, sidebarOrder.projects).map(project => ({ ...project, label: project.name }))} onReorder={projects => updateSidebarOrder({ projects })}>
                         {(project, projectHandle) => {
                           const expanded = expandedProjects.includes(project.id);
                           const projectBoards = orderedSidebarItems(boards.filter((board) => board.project_id === project.id), sidebarOrder.folders[project.id] ?? []);
                           return (
                             <>
                               <div data-active-project={project.id === currentProject?.id ? "true" : undefined} className={`sidebar-drag-heading flex min-w-0 items-center ${project.id === currentProject?.id ? "border-l border-accent bg-accent/10 text-accent" : ""}`}>
                                 <Button type="button" variant="ghost" size="icon" className="h-7 w-6 shrink-0" aria-label={`${expanded ? frenchCopy("Collapse") : frenchCopy("Expand")} ${project.name}`} aria-expanded={expanded} onClick={() => setExpandedProjects((ids) => expanded ? ids.filter((id) => id !== project.id) : [...ids, project.id])}>
                                   {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                                 </Button>
                                 <NavLink data-tour-id={`tour-project-${project.id}`} to={projectDefaultUrl(project.id, boards)} onClick={() => { pushRecentProject(project.id); setExpandedProjects((ids) => ids.includes(project.id) ? ids : [...ids, project.id]); }} className={`block min-w-0 flex-1 truncate py-1.5 font-body text-[11px] transition-colors hover:text-foreground ${project.id === currentProject?.id ? "font-medium text-accent" : "text-muted-foreground"}`} activeClassName="text-foreground font-medium" title={project.name}>{project.name}</NavLink>
                                 {projectHandle}
                               </div>
                               {expanded && (
                                 <ul className="ml-4 border-l border-border/70 pl-3 font-body text-[10px] text-muted-foreground">
                                   <li><NavLink data-tour-id={`tour-project-folders-${project.id}`} to={`/trade/projects/${project.id}?tab=boards`} className="flex items-center gap-2 py-1.5 hover:text-foreground"><FolderOpen className="h-3 w-3 shrink-0" /> <FrenchText text={" Folders & Drafts"} /></NavLink></li>
                                   <SortableSidebarList list={`folders:${project.id}`} tag="li" items={projectBoards.map(board => ({ ...board, label: board.title }))} onReorder={folderIds => updateSidebarOrder({ folders: { ...sidebarOrder.folders, [project.id]: folderIds } })}>
                                     {(board, folderHandle) => <div className="sidebar-drag-heading ml-2 flex min-w-0 items-center border-l border-border/60 pl-3"><NavLink data-tour-id={`tour-folder-${board.id}`} to={`/trade/boards/${board.id}?project=${project.id}`} data-active-folder={board.id === activeFolderId ? "true" : undefined} className={`flex min-w-0 flex-1 items-center gap-2 py-1.5 hover:text-foreground ${board.id === activeFolderId ? "text-foreground font-medium" : ""}`} activeClassName="text-foreground font-medium" title={board.title}><span className="min-w-0 flex-1 truncate">{board.title}</span><span className="shrink-0 tabular-nums">{board.item_count === undefined ? "…" : `${board.item_count} ${frenchCopy("items")}`}</span></NavLink>{folderHandle}</div>}
                                   </SortableSidebarList>
                                   <li><NavLink data-tour-id={`tour-project-tearsheets-${project.id}`} to={`/trade/projects/${project.id}?tab=tearsheets`} className="block py-1.5 hover:text-foreground"><FrenchText text={"Tearsheets"} /></NavLink></li>
                                   <li><NavLink data-tour-id={`tour-project-studio-${project.id}`} to={`/trade/projects/${project.id}/studio`} className="block py-1.5 hover:text-foreground"><FrenchText text={"Project Studio"} /></NavLink></li>
                                 </ul>
                               )}
                             </>
                           );
                         }}
                         </SortableSidebarList>
                      </ul>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
          )}
        </SortableSidebarList>
        {!collapsed && !TRADE_SANDBOX_ONLY && showReorderTip && <p className="px-5 py-2 font-body text-[10px] text-muted-foreground/70"><FrenchText text={"Tip: Drag headers to reorder"} /></p>}

        {showAdminNav && (
          <EnglishOnly><SidebarGroup>
            <SidebarGroupLabel className="font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
              {!collapsed && "Admin"}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild className="h-auto min-h-[36px]">
                    <NavLink data-tour-id="tour-trade-admin-dashboard" to="/trade/admin-dashboard"
                      className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors"
                      activeClassName="text-foreground font-medium"
                    >
                      <Shield className="h-4 w-4 shrink-0" />
                      {!collapsed && (
                        <span className="flex flex-col gap-1">
                          <span><FrenchText text={"Admin"} /></span>
                          {(submittedQuotes > 0 || pendingApps > 0 || pendingSamples > 0) && (
                            <span className="flex flex-col gap-0.5">
                              {submittedQuotes > 0 && (
                                <span className="inline-flex items-center gap-1 text-muted-foreground text-[9px] font-normal leading-none">
                                  <DollarSign className="h-2.5 w-2.5" />
                                  {submittedQuotes} <FrenchText text={" Quote"} />{submittedQuotes > 1 ? 's' : ''}
                                </span>
                              )}
                              {pendingApps > 0 && (
                                <span className="inline-flex items-center gap-1 text-muted-foreground text-[9px] font-normal leading-none">
                                  <ClipboardList className="h-2.5 w-2.5" />
                                  {pendingApps} <FrenchText text={" Application"} />{pendingApps > 1 ? 's' : ''}
                                </span>
                              )}
                              {pendingSamples > 0 && (
                                <span className="inline-flex items-center gap-1 text-muted-foreground text-[9px] font-normal leading-none">
                                  <Package className="h-2.5 w-2.5" />
                                  {pendingSamples} <FrenchText text={" Sample"} />{pendingSamples > 1 ? 's' : ''}
                                </span>
                              )}
                            </span>
                          )}
                        </span>
                      )}
                      {collapsed && totalBadge > 0 && (
                        <span className="absolute top-0 right-0 w-2 h-2 bg-muted-foreground" />
                      )}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-admin-ai-render-studio" to="/admin/ai-render-studio" className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors" activeClassName="text-foreground font-medium">
                      <Image className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"AI Render Studio"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-admin-tour-analytics" to="/trade/admin/tour-analytics" className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors" activeClassName="text-foreground font-medium">
                      <BarChart3 className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Tour Activity"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-trade-admin-directory-activity" to="/trade/admin/directory-activity" className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors" activeClassName="text-foreground font-medium">
                      <BarChart3 className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Directory Activity"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-trade-admin-studios" to="/trade/admin/studios" className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors" activeClassName="text-foreground font-medium">
                      <Users className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Studios"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-trade-admin-inquiries" to="/trade/admin/inquiries"
                      className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors"
                      activeClassName="text-foreground font-medium"
                    >
                      <span className="relative shrink-0">
                        <Inbox className="h-4 w-4 shrink-0" />
                        {collapsed && pendingInquiryCount > 0 && (
                          <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-accent animate-pulse ring-2 ring-background" />
                        )}
                      </span>
                      {!collapsed && (
                        <span className="flex items-center gap-2">
                          <span><FrenchText text={"Quote Requests"} /></span>
                          {pendingInquiryCount > 0 && (
                            <span
                              aria-label={frenchTemplate("__MA_VALUE_0__ pending quote request__MA_VALUE_1__", [pendingInquiryCount, pendingInquiryCount > 1 ? "s" : ""])}
                              className="relative inline-flex h-4 min-w-[1rem] animate-pulse items-center justify-center rounded-full bg-accent px-1 font-mono text-[9px] leading-none text-white"
                            >
                              {pendingInquiryCount}
                            </span>
                          )}
                        </span>
                      )}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-trade-admin-sales-funnel" to="/trade/admin/sales-funnel"
                      className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors"
                      activeClassName="text-foreground font-medium"
                    >
                      <TrendingDown className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Sales Funnel"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-procurement" to="/trade/admin/procurement-ledger"
                      className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors"
                      activeClassName="text-foreground font-medium"
                    >
                      <Wallet className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Procurement Ledger"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-trade-admin-payment-settings" to="/trade/admin/payment-settings"
                      className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors"
                      activeClassName="text-foreground font-medium"
                    >
                      <Lock className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Payment Settings"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-trade-admin-queue" to="/trade/admin/queue"
                      className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors"
                      activeClassName="text-foreground font-medium"
                    >
                      <Activity className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Event Queue"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-trade-admin-stripe-metrics" to="/trade/admin/stripe-metrics" className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors" activeClassName="text-foreground font-medium">
                      <Activity className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Stripe Monitoring"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-trade-admin-curated-pairings" to="/trade/admin/curated-pairings" className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors" activeClassName="text-foreground font-medium">
                      <Sparkles className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Curated Pairings"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-trade-admin-trade-applications" to="/trade/admin/trade-applications"
                      className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors"
                      activeClassName="text-foreground font-medium"
                    >
                      <Inbox className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Inbound Applications"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-trade-admin-client-acquisitions" to="/trade/admin/client-acquisitions"
                      className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors"
                      activeClassName="text-foreground font-medium"
                    >
                      <Target className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Client Acquisitions"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-trade-admin-kpi-ledger" to="/trade/admin/kpi-ledger"
                      className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors"
                      activeClassName="text-foreground font-medium"
                    >
                      <BarChart3 className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Acquisition KPI Ledger"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-trade-admin-email-deliverability" to="/trade/admin/email-deliverability"
                      className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors"
                      activeClassName="text-foreground font-medium"
                    >
                      <BarChart3 className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Alert Email Deliverability"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink to="/trade/admin/trade-dispatch"
                      className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors"
                      activeClassName="text-foreground font-medium"
                    >
                      <Send className="h-4 w-4 shrink-0" />
                      {!collapsed && <span>Trade Dispatch</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-trade-admin-compliance-sub-processors" to="/trade/admin/compliance/sub-processors"
                      className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors"
                      activeClassName="text-foreground font-medium"
                    >
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Sub-processors"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink data-tour-id="tour-trade-admin-price-list-audit" to="/trade/admin/price-list-audit"
                      className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors"
                      activeClassName="text-foreground font-medium"
                    >
                      <Scan className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Price List Audit"} /></span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <a data-tour-id="tour-locked-gallery"
                      href="/designers-hero-lock"
                      className="flex items-start gap-3 px-3 py-2 font-body text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <Image className="h-4 w-4 shrink-0" />
                      {!collapsed && <span><FrenchText text={"Locked Layout Gallery"} /></span>}
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup></EnglishOnly>
        )}
      </SidebarContent>

      <SidebarFooter className="border-t border-border p-4">
        {!collapsed && <PublicLanguageSwitcher className="mb-3" />}
        {connectionIssue && (
          <div
            role="status"
            aria-live="polite"
            title={frenchCopy("Connection to the studio database is interrupted. Showing your last known menu; retrying automatically.")}
            className={`mb-3 flex items-start gap-2 rounded-sm border border-border bg-muted/60 px-2.5 py-2 ${collapsed ? "justify-center" : ""}`}
          >
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[hsl(var(--gold))] animate-pulse" aria-hidden />
            {!collapsed && (
              <span className="font-body text-[10px] uppercase leading-snug tracking-[0.14em] text-muted-foreground">
                <FrenchText text={"Reconnecting…"} /><span className="mt-0.5 block normal-case tracking-normal text-[10px]">
                  {usingCache || cachedAccess ? frenchCopy("Showing your last known menu") : frenchCopy("Some links may be unavailable")}
                </span>
              </span>
            )}
          </div>
        )}
        {profile && (
          <div className={`flex items-center gap-2.5 mb-2 ${collapsed ? "justify-center" : ""}`}>
            <div className="w-8 h-8 rounded-full overflow-hidden bg-muted border border-border flex items-center justify-center shrink-0">
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="font-display text-[10px] text-muted-foreground">
                  {(profile.first_name?.[0] || "")}{(profile.last_name?.[0] || "")}
                </span>
              )}
            </div>
            {!collapsed && (
              <p className="font-body text-xs text-muted-foreground truncate">
                {profile.first_name} {profile.last_name}
              </p>
            )}
          </div>
        )}
        <button
          onClick={handleSignOut}
          className="flex items-center gap-2 w-full px-3 py-2 font-body text-xs text-muted-foreground hover:text-foreground transition-colors min-h-[44px]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span><FrenchText text={"Sign Out"} /></span>}
        </button>
      </SidebarFooter>
      <StudioBridgeSidebar open={bridgeOpen} onOpenChange={setBridgeOpen} />
    </Sidebar>
  );
}

