import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import Navigation from "@/components/Navigation";
import { CollaboratorInviteProvider } from "@/components/trade/CollaboratorInviteProvider";
import { heldTradePageHeight, setHeldTradePageHeight } from "@/lib/tradePageHeightHold";
import { lazy, Suspense, useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useRealtimeTables } from "@/contexts/RealtimeMultiplexerContext";
import { DotCircleLoader, PageLoader } from "@/components/ui/dot-circle-loader";
import { LayoutDashboard, ChevronUp, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Outlet, Navigate, useLocation, Link } from "@/lib/router-compat";
import { TRADE_SANDBOX_ONLY } from "@/lib/tradeSandboxOnly";
import { Helmet } from "react-helmet-async";
import { motion, AnimatePresence } from "framer-motion";

import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TradeSidebar } from "@/components/trade/TradeSidebar";
import { FelixTour } from "@/components/trade/FelixTour";
import { MobileTradeTourNotice } from "@/components/trade/MobileTradeTourNotice";
import { TradeMobileMenu } from "@/components/trade/TradeMobileMenu";
import ToolsBreadcrumb, { ToolsBreadcrumbProvider } from "@/components/trade/ToolsBreadcrumb";
import ProjectWorkspaceBreadcrumb from "@/components/trade/ProjectWorkspaceBreadcrumb";

import { NotificationBell } from "@/components/trade/NotificationBell";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

import { isTradeDesignerBrowse } from "@/lib/tradeBrowsing";
import ProductDisplayToggle from "@/components/trade/ProductDisplayToggle";
import { useClientSafeMode } from "@/lib/clientSafeMode";
import { useTradePriceMode } from "@/components/trade/TradePriceToggle";
import { GlobalProjectSwitcher } from "@/components/trade/GlobalProjectSwitcher";
import { StudioSwitcher } from "@/components/trade/StudioSwitcher";
import { useStudio } from "@/hooks/useStudio";
import { StudioBrand } from "@/components/trade/StudioBrand";
import { StudioSetupNavigationGate } from "@/components/trade/StudioSetupNavigationGate";
import { isTradeLoginPath, tradeLoginHref } from "@/lib/tradeLoginReturn";
import { isStudioInvitationPath } from "@/lib/studioInvitationLink";


import { MobilePreviewHeaderButton } from "@/components/trade/MobilePreviewHeaderButton";
import { SyncToMobileButton } from "@/components/trade/SyncToMobileButton";
import { markMobileSeen } from "@/components/trade/MobileHandoffDialog";
import { TradeWatermark, TradeNdaGate, useTradeShortcutBlocks } from "@/components/trade/TradeSecurityShell";

function TradeSecurityLayer() {
  useTradeShortcutBlocks();
  return (
    <>
      <TradeWatermark />
      <TradeNdaGate />
    </>
  );
}


const CompareFab = lazy(() => import("@/components/CompareFab"));
const CompareDrawer = lazy(() => import("@/components/CompareDrawer"));
const TradeBottomNav = lazy(() => import("@/components/trade/TradeBottomNav"));
const AIConcierge = lazy(() => import("@/components/trade/AIConcierge").then(m => ({ default: m.AIConcierge })));
const QuickTour = lazy(() => import("@/components/trade/QuickTour").then(m => ({ default: m.QuickTour })));
const BriefWizard = lazy(() => import("@/components/trade/BriefWizard").then(m => ({ default: m.BriefWizard })));
const TradeCopilotOnboarding = lazy(() => import("@/components/trade/TradeCopilotOnboarding"));
const ActivationWelcome = lazy(() => import("@/components/trade/ActivationWelcome"));

const ROUTE_TITLES: Record<string, string> = {
  "/trade": "Dashboard",
  "/dashboard": "Dashboard",
  "/trade/the-collection": "The Collection",
  "/trade/favorites": "Favorites",
  "/trade/gallery": "Gallery",
  "/trade/quotes": "Quotes",
  "/trade/designers": "Designers",
  "/trade/concierge": "Trade Concierge",
  "/trade/documents": "Documents",
  "/trade/samples": "Samples",
  "/trade/settings": "Settings",
  "/trade/journal": "Journal",
  "/trade/insights": "Insights",
  "/trade/provenance": "Provenance",
  "/trade/presentations": "Presentations",
  "/trade/boards": "Project Folders",
  "/trade/projects": "Projects",
  "/trade/media": "Media Library",
  "/trade/admin-dashboard": "Admin Dashboard",
  "/trade/order-timeline": "Order Timeline",
  "/trade/ffe-schedule": "FF&E Schedule",
  "/trade/delivery-tracker": "Delivery Tracker",
  "/trade/materials": "Material Library",
  "/trade/tearsheets": "Tearsheet Builder",
  "/trade/annotations": "Markup & Annotation",
  "/trade/shipping-tracker": "Shipping Tracker",
  "/trade/mood-boards": "Mood Board",
  "/trade/budget": "Budget Tracker & Cash-Flow Planner",
  "/trade/po-logs": "Purchase Order Logs",
  "/trade/gantt": "Gantt Chart & Project Timeline",
  "/trade/spec-generator": "Specification Sheet Generator",
  "/trade/clients": "Clients",
  "/trade/client-management": "Client Management",
  "/trade/lead-time-calendar": "Lead Time Calendar",
  "/trade/reorder": "Reorder",
  "/trade/currency-converter": "Currency Converter",
  "/trade/cpd": "CPD & Education",
  "/trade/comparator": "Product Comparator",
  "/trade/tools": "Tools",
};

const TRADE_GATE_COPY: Record<string, { title: string; description: string; h1: string }> = {
  "/trade": {
    title: "Trade Portal Dashboard | Maison Affluency",
    h1: "Maison Affluency Trade Portal",
    description: "Access project folders, trade pricing, spec sheets, quoting tools, FF&E schedules and white-label client documentation for interior design professionals.",
  },
  "/trade/dashboard": {
    title: "Trade Dashboard | Maison Affluency",
    h1: "Trade Dashboard",
    description: "Manage your projects, quotes, and client folders from the Maison Affluency trade dashboard.",
  },
  "/trade/designers": {
    title: "Trade Designers Directory | Maison Affluency",
    h1: "Trade Designers Directory",
    description: "Browse Maison Affluency designers and ateliers for trade projects, with materials, collections, spec sheets and project-folder tools available after sign-in.",
  },
  "/trade/gallery": {
    title: "Trade Gallery | Maison Affluency",
    h1: "Trade Gallery",
    description: "Explore the full trade product gallery with pricing, spec sheets and project-folder tools available to signed-in trade members.",
  },
  "/trade/quotes": {
    title: "Trade Quotes | Maison Affluency",
    h1: "Trade Quotes",
    description: "Build and manage trade quotes, pricing requests and client proposals. Sign in to access your quote history.",
  },
  "/trade/documents": {
    title: "Trade Documents | Maison Affluency",
    h1: "Trade Documents",
    description: "Access white-label client documentation, spec sheets and project exports. Sign in to view your trade documents.",
  },
  "/trade/the-collection": {
    title: "The Collection | Maison Affluency",
    h1: "The Collection",
    description: "Browse curated Gallery collections with trade pricing and project tools available after sign-in.",
  },
  "/trade/samples": {
    title: "Trade Samples | Maison Affluency",
    h1: "Trade Samples",
    description: "Request material and finish samples for your projects. Sign in to manage your sample orders.",
  },
  "/trade/favorites": {
    title: "Trade Favorites | Maison Affluency",
    h1: "Trade Favorites",
    description: "View your saved products and curated collections. Sign in to access your favorites and project folders.",
  },
  "/trade/projects": {
    title: "Trade Projects | Maison Affluency",
    h1: "Trade Projects",
    description: "Manage your client projects, FF&E schedules and order timelines. Sign in to view your project workspace.",
  },
  "/trade/boards": {
    title: "Project Folders | Maison Affluency",
    h1: "Project Folders",
    description: "Organize products into client project folders and share curated selections. Sign in to access your boards.",
  },
  "/trade/presentations": {
    title: "Trade Presentations | Maison Affluency",
    h1: "Trade Presentations",
    description: "Create and share white-label client presentations. Sign in to build and manage your trade presentations.",
  },
  "/trade/tearsheets": {
    title: "Tearsheet Builder | Maison Affluency",
    h1: "Tearsheet Builder",
    description: "Generate product tearsheets and spec exports for your projects. Sign in to access the tearsheet builder.",
  },
  "/trade/order-timeline": {
    title: "Order Timeline | Maison Affluency",
    h1: "Order Timeline",
    description: "Track order status, lead times and delivery schedules. Sign in to view your trade order timeline.",
  },
  "/trade/ffe-schedule": {
    title: "FF&E Schedule | Maison Affluency",
    h1: "FF&E Schedule",
    description: "Build and export FF&E schedules for your projects. Sign in to manage your fixtures, furnishings and equipment.",
  },
  "/trade/mood-boards": {
    title: "Mood Boards | Maison Affluency",
    h1: "Mood Boards",
    description: "Create visual mood boards and material palettes for client presentations. Sign in to access your mood boards.",
  },
  "/trade/clients": {
    title: "Client Address Book | Maison Affluency",
    h1: "Client Address Book",
    description: "Manage your client contacts and project associations. Sign in to access your trade client list.",
  },
  "/trade/media": {
    title: "Media Library | Maison Affluency",
    h1: "Media Library",
    description: "Browse and download high-resolution product images and CAD assets. Sign in to access the trade media library.",
  },
  "/trade/insights": {
    title: "Trade Insights | Maison Affluency",
    h1: "Trade Insights",
    description: "Explore market insights, provenance reports and design intelligence. Sign in for full trade insights access.",
  },
  "/trade/journal": {
    title: "Trade Journal | Maison Affluency",
    h1: "Trade Journal",
    description: "Read design stories, atelier profiles and industry features from the Maison Affluency editorial team.",
  },
  "/trade/provenance": {
    title: "Provenance | Maison Affluency",
    h1: "Provenance",
    description: "Discover the stories, craftsmanship and heritage behind Maison Affluency collections. Sign in for extended provenance data.",
  },
  "/trade/tools": {
    title: "Trade Tools | Maison Affluency",
    h1: "Trade Tools",
    description: "Access spatial fit audits, product comparators and other trade utilities. Sign in to use your trade tools.",
  },
  "/trade/currency-converter": {
    title: "Currency Converter | Maison Affluency",
    h1: "Currency Converter",
    description: "Convert trade pricing across currencies with real-time rates. Sign in to access the trade currency converter.",
  },
  "/trade/lead-time-calendar": {
    title: "Lead Time Calendar | Maison Affluency",
    h1: "Lead Time Calendar",
    description: "View production lead times and plan your project schedules. Sign in to access the trade lead time calendar.",
  },
  "/trade/materials": {
    title: "Material Library | Maison Affluency",
    h1: "Material Library",
    description: "Browse materials, finishes and swatches for your trade projects. Sign in to access the full material library.",
  },
  "/trade/shipping-tracker": {
    title: "Shipping Tracker | Maison Affluency",
    h1: "Shipping Tracker",
    description: "Track shipments and delivery status for your trade orders. Sign in to view your shipping tracker.",
  },
  "/trade/budget": {
    title: "Budget Tracker | Maison Affluency",
    h1: "Budget Tracker",
    description: "Monitor project budgets and spend across your trade orders. Sign in to access the budget tracker.",
  },
  "/trade/gantt": {
    title: "Gantt Chart & Project Timeline | Maison Affluency",
    h1: "Gantt Chart & Project Timeline",
    description: "Track fabrication, delivery and cash milestones on one interactive timeline. Sign in to access it.",
  },
  "/trade/po-logs": {
    title: "Purchase Order Logs | Maison Affluency",
    h1: "Purchase Order Logs",
    description: "Track purchase orders, supplier invoices and vendor payments. Sign in to access the PO logs.",
  },
  "/trade/spec-generator": {
    title: "Specification Sheet Generator | Maison Affluency",
    h1: "Specification Sheet Generator",
    description: "Build branded client specification decks from your project items. Sign in to access the generator.",
  },
  "/trade/reorder": {
    title: "Reorder | Maison Affluency",
    h1: "Reorder",
    description: "Quickly reorder products from your trade history. Sign in to view and manage your reorders.",
  },
  "/trade/cpd": {
    title: "CPD & Education | Maison Affluency",
    h1: "CPD & Education",
    description: "Access continuing professional development resources for interior design professionals. Sign in for full CPD access.",
  },
  "/trade/comparator": {
    title: "Product Comparator | Maison Affluency",
    h1: "Product Comparator",
    description: "Compare products side-by-side with detailed specifications. Sign in to use the trade product comparator.",
  },
  "/trade/me": {
    title: "My Dashboard | Maison Affluency",
    h1: "My Dashboard",
    description: "View your account, saved items and activity. Sign in to access your personal trade dashboard.",
  },
};

function TradePublicGate({ path }: { path: string }) {
  const copy = TRADE_GATE_COPY[path] ?? TRADE_GATE_COPY["/trade"];
  const canonical = `https://www.maisonaffluency.com${path}`;

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center px-4 py-16">
      <Helmet>
        <title>{copy.title}</title>
        <meta name="description" content={copy.description} />
        <meta property="og:title" content={copy.title} />
        <meta property="og:description" content={copy.description} />
        <meta property="og:url" content={canonical} />
      </Helmet>
      <main className="w-full max-w-2xl text-center space-y-6">
        <Link to="/" className="font-display text-sm uppercase tracking-[0.22em] text-muted-foreground hover:text-foreground transition-colors">
          <FrenchText text={"Maison Affluency"} /></Link>
        <div className="space-y-3">
          <p className="font-body text-xs uppercase tracking-[0.18em] text-muted-foreground"><FrenchText text={"Trade Access"} /></p>
          <h1 className="font-display text-3xl md:text-5xl text-foreground tracking-wide">{copy.h1}</h1>
          <p className="font-body text-sm md:text-base text-muted-foreground leading-relaxed max-w-xl mx-auto">{copy.description}</p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link to="/trade/login" className="w-full sm:w-auto px-7 py-3 bg-foreground text-background font-body text-xs uppercase tracking-[0.16em] rounded-full hover:opacity-90 transition-opacity">
            <FrenchText text={"Sign in"} /></Link>
          <Link to="/trade-program" className="w-full sm:w-auto px-7 py-3 border border-border font-body text-xs uppercase tracking-[0.16em] rounded-full hover:bg-muted transition-colors">
            <FrenchText text={"Apply for access"} /></Link>
        </div>
      </main>
    </div>
  );
}

function BackToTopButton() {
  const frenchCopy = useFrenchCopy();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          key="back-to-top"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed bottom-36 md:bottom-20 right-4 z-[90] w-10 h-10 flex items-center justify-center rounded-full bg-foreground text-background shadow-lg hover:opacity-80 transition-opacity"
          aria-label={frenchCopy("Back to top")}
        >
          <ChevronUp className="h-5 w-5" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}

const TradeLayout = () => {
  const frenchCopy = useFrenchCopy();
  // Last rendered page height, used to hold layout while the next page loads.
  const outletObserver = useRef<ResizeObserver | null>(null);
  const outletHeightRef = useCallback((el: HTMLDivElement | null) => {
    outletObserver.current?.disconnect();
    if (!el || typeof ResizeObserver === "undefined") return;
    outletObserver.current = new ResizeObserver(([entry]) => {
      if (!el.querySelector("[data-trade-page-loading]")) setHeldTradePageHeight(entry.contentRect.height);
    });
    outletObserver.current.observe(el);
  }, []);
  const { user, loading, sessionExpired, applicationStatus, isAdmin, isTradeUser, profile, rolesLoaded, lookupFailed, refreshRoles, signOut } = useAuth();
  const [retryingRecovery, setRetryingRecovery] = useState(false);
  // Once the shell has rendered, never unmount it again for a transient auth
  // re-check (tab focus fires SIGNED_IN/TOKEN_REFRESHED, flipping `loading`).
  // Unmounting the Outlet here destroyed open editors mid-edit.
  const didMountShellRef = useRef(false);
  if (!loading) didMountShellRef.current = true;
  const showInitialLoader = loading && !didMountShellRef.current;
  // If the first load hangs (database outage), swap the spinner for a clear
  // outage screen with a retry action instead of spinning forever.
  const [loaderStalled, setLoaderStalled] = useState(false);
  useEffect(() => {
    if (!showInitialLoader) { setLoaderStalled(false); return; }
    const t = window.setTimeout(() => setLoaderStalled(true), 12000);
    return () => window.clearTimeout(t);
  }, [showInitialLoader]);
  const { showTradePrice } = useTradePriceMode();
  const { currentStudio, isStudioSetupComplete, studioSetupLoading } = useStudio();
  const studioLocked = rolesLoaded && isTradeUser && !isStudioSetupComplete;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [submittedCount, setSubmittedCount] = useState(0);
  const location = useLocation();
  const { clientSafe } = useClientSafeMode();
  const productRoute = /^\/trade\/products\//.test(location.pathname);
  const collectionRoute = location.pathname.replace(/\/+$/, "") === "/trade/the-collection";
  const designerRoute = isTradeDesignerBrowse(location.pathname);
  // Quotes carry trade pricing, so the Client View switch stays reachable
  // there too — and the tour can highlight it when returning to Studio View.
  const quotesRoute = location.pathname.replace(/\/+$/, "") === "/trade/quotes";
  const presentation = (productRoute || collectionRoute || designerRoute) && clientSafe;

  // Strip a bare trailing "#" left in the URL by in-page anchor scrolls.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash === "" && window.location.href.endsWith("#")) {
      const clean = window.location.pathname + window.location.search;
      window.history.replaceState(null, "", clean);
    }
  }, [location.pathname, location.search, location.hash]);

  // If the trade portal opens on a mobile viewport (or as a standalone PWA),
  // remember it — this suppresses the desktop continuity banner.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const isMobile = window.matchMedia("(max-width: 767px)").matches;
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches
      || (window.navigator as any).standalone === true;
    if (isMobile || isStandalone) markMobileSeen();
  }, []);




  const pageTitle = useMemo(() => {
    const path = location.pathname;
    // Exact match first
    if (ROUTE_TITLES[path]) return ROUTE_TITLES[path];
    // Try parent path for nested routes like /trade/designers/ecart
    const parentPath = path.split("/").slice(0, 3).join("/");
    return ROUTE_TITLES[parentPath] || "Trade Portal";
  }, [location.pathname]);

  // Remember last viewed trade section (excluding the dashboard itself) for personalised welcome copy
  useEffect(() => {
    const path = location.pathname;
    if (path === "/trade" || path === "/trade/") return;
    const parentPath = path.split("/").slice(0, 3).join("/");
    const label = ROUTE_TITLES[path] || ROUTE_TITLES[parentPath];
    if (label) {
      try {
        localStorage.setItem("trade_last_section", JSON.stringify({ path: parentPath, label }));
      } catch {}
    }
  }, [location.pathname]);

  // Fetch submitted quotes count for admin badge (shared between sidebar & mobile menu)
  const fetchSubmittedCount = useCallback(async () => {
    if (!isAdmin) return;
    const { count } = await supabase
      .from("trade_quotes")
      .select("id", { count: "exact", head: true })
      .eq("status", "submitted");
    setSubmittedCount(count || 0);
  }, [isAdmin]);

  useEffect(() => {
    void fetchSubmittedCount();
  }, [fetchSubmittedCount]);

  useRealtimeTables("trade_quotes", () => void fetchSubmittedCount(), isAdmin);

  if (showInitialLoader) {
    if (loaderStalled) {
      return (
        <div role="alert" className="min-h-screen bg-background flex items-center justify-center px-6">
          <div className="max-w-md text-center">
            <p className="font-body text-[10px] uppercase tracking-[0.25em] text-muted-foreground"><FrenchText text={"Maison Affluency — Trade Portal"} /></p>
            <h1 className="mt-4 font-display text-3xl text-foreground"><FrenchText text={"We can't reach the studio right now"} /></h1>
            <p className="mt-4 font-body text-sm leading-relaxed text-muted-foreground">
              <FrenchText text={"Your account and workspace couldn't be loaded because our servers aren't responding. Nothing has been lost — your projects, quotes and boards are safe. Please try again in a moment."} /></p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-8 inline-flex items-center justify-center rounded-full bg-foreground px-6 py-2.5 font-body text-[11px] uppercase tracking-[0.2em] text-background transition-opacity hover:opacity-90"
            >
              <FrenchText text={"Retry connection"} /></button>
            <p className="mt-6 flex items-center justify-center gap-2 font-body text-[11px] text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--gold))] animate-pulse" aria-hidden />
              <FrenchText text={"Still trying automatically in the background"} /></p>
          </div>
        </div>
      );
    }
    return (
      <PageLoader />
    );
  }

  if (!user) {
    // During navigation the old layout can still render with the incoming
    // login location. Never wrap that pending destination in another login.
    if (isTradeLoginPath(location.pathname)) return null;
    if (sessionExpired) {
      return (
        <main className="min-h-screen bg-background text-foreground flex flex-col px-6 sm:px-10">
          <header className="w-full max-w-6xl mx-auto border-b border-border py-7 sm:py-9">
            <Link to="/" className="font-display uppercase text-lg sm:text-xl"><FrenchText text={"Maison Affluency"} /></Link>
          </header>
          <section role="alert" aria-labelledby="session-expired-title" className="w-full max-w-6xl mx-auto flex-1 flex flex-col justify-center py-20">
            <p className="font-body text-xs uppercase text-primary mb-6"><FrenchText text={"Trade Studio"} /></p>
            <h1 id="session-expired-title" className="font-display text-4xl sm:text-5xl leading-tight mb-6"><FrenchText text={"Your session has expired"} /></h1>
            <p className="font-body text-base text-muted-foreground leading-relaxed max-w-lg mb-8">
              <FrenchText text={"Please sign in again to continue. Your saved projects, quotes and studio settings are still here."} /></p>
            <Button asChild size="lg" className="self-start font-body">
              <Link to={tradeLoginHref(location.pathname, location.search)}><LogIn aria-hidden="true" /><FrenchText text={"Sign in"} /></Link>
            </Button>
          </section>
        </main>
      );
    }
    const publicGatePath = location.pathname.replace(/\/$/, "") || "/trade";
    if (TRADE_GATE_COPY[publicGatePath]) return <TradePublicGate path={publicGatePath} />;
    return <Navigate to={tradeLoginHref(location.pathname, location.search)} replace />;
  }

  // Admins bypass application status checks
  if (!isAdmin && applicationStatus === "pending") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <h1 className="font-display text-2xl text-foreground mb-4"><FrenchText text={"Application Under Review"} /></h1>
          <p className="font-body text-sm text-muted-foreground mb-6">
            <FrenchText text={"Thank you for applying. Our team is reviewing your trade application and will get back to you within 1-2 business days."} /></p>
          <p className="font-body text-xs text-muted-foreground">
            <FrenchText text={"Questions? Contact us at"} />{" "}
            <a href="mailto:concierge@maisonaffluency.com" className="underline underline-offset-4">
              <FrenchText text={"concierge@maisonaffluency.com"} /></a>
          </p>
        </div>
      </div>
    );
  }

  if (!isAdmin && applicationStatus === "rejected") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <h1 className="font-display text-2xl text-foreground mb-4"><FrenchText text={"Application Not Approved"} /></h1>
          <p className="font-body text-sm text-muted-foreground mb-6">
            <FrenchText text={"Unfortunately, your trade application was not approved at this time. Please contact us for more information."} /></p>
          <a href="mailto:concierge@maisonaffluency.com" className="font-body text-sm text-foreground underline underline-offset-4">
            <FrenchText text={"concierge@maisonaffluency.com"} /></a>
        </div>
      </div>
    );
  }

  // Customers save publicly; preserve the existing exact studio-invitation and settings flows.
  if (rolesLoaded && !isAdmin && !isTradeUser && applicationStatus === "none") {
    const path = location.pathname.replace(/\/$/, "");
    if (path !== "/trade/settings" && !isStudioInvitationPath(path, location.search)) {
      return <Navigate to="/favorites" replace />;
    }
  }

  // Sandbox-only mode: the portal home lands straight on the Visualiser.
  if (TRADE_SANDBOX_ONLY && location.pathname.replace(/\/$/, "") === "/trade") {
    return <Navigate to="/trade/visualiser" replace />;
  }

  // The Visualiser runs as a fixed-viewport workspace: no page scroll, no main padding.
  const fullBleed = location.pathname.replace(/\/$/, "") === "/trade/visualiser";

  return (
    <CollaboratorInviteProvider><SidebarProvider>
       <div
         className={`trade-portal-shell flex w-full bg-background ${fullBleed ? "h-screen overflow-hidden" : "min-h-screen"}`}
        data-price-view={showTradePrice ? "trade" : "client"}
        data-presentation={presentation ? "" : undefined}
      >
        {/* Sidebar — desktop only */}
         <AnimatePresence initial={false}>
           {!presentation && <motion.div key="product-workspace-sidebar" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, width: 0 }} transition={{ duration: 0.25 }} className="hidden md:block">
             <div data-trade-sidebar data-trade-sensitive className={studioLocked ? "opacity-50" : undefined}><TradeSidebar /></div>
           </motion.div>}
         </AnimatePresence>

        <div className="relative flex-1 flex flex-col min-w-0 transition-[padding-right] duration-300 ease-out xl:pr-[var(--felix-dock-w,0px)]">
          {presentation && <Navigation />}
          <header className={`trade-editorial-header ${presentation ? "mt-[var(--header-h)]" : ""} min-h-14 h-auto grid grid-cols-[auto_minmax(0,1fr)] gap-y-2 py-1 md:h-16 md:flex md:py-0 items-center border-b border-border px-3 md:px-8 bg-background sticky top-0 z-30 print:hidden pt-[env(safe-area-inset-top)]`}>
            {/* Mobile: burger left */}
            <div className="flex items-center gap-2 md:flex-1">
               <div data-trade-sensitive className={studioLocked ? "opacity-50" : undefined}><TradeMobileMenu
                open={mobileMenuOpen}
                onOpenChange={setMobileMenuOpen}
                submittedCount={submittedCount}
               /></div>
              {/* Desktop: sidebar collapse trigger */}
               <span data-trade-sensitive><SidebarTrigger className="hidden md:inline-flex mr-2 md:mr-3" /></span>
              {/* Desktop: Trade Portal branding */}
               {!presentation && (
                 <div className="hidden md:flex items-center gap-2">
                   {showTradePrice ? <span data-trade-sensitive className="inline-flex items-center gap-2"><LayoutDashboard className="h-[18px] w-[18px] text-muted-foreground" /><span className="font-display text-sm text-foreground uppercase tracking-[0.15em]"><FrenchText text={"Trade Portal"} /></span></span> : <StudioBrand studio={currentStudio} />}
                 </div>
               )}
            </div>
            {/* Mobile: centered Trade Portal label removed to avoid overlap with studio switcher */}
            {/* Right: project switcher + trade price toggle + notification bell */}
            <div className={`ml-auto flex min-w-0 max-w-full justify-end items-center gap-1 md:gap-4`} data-felix-target="account-panel">
               {showTradePrice && <span className="min-w-0" data-trade-sensitive><StudioSwitcher /></span>}
               <span className="hidden md:block" data-trade-sensitive><GlobalProjectSwitcher /></span>
              {/* The display-mode toggle only affects product, collection and
                  designer-gallery routes — hide it elsewhere so it can't be a
                  no-op that silently hides the sidebar. */}
              {/* While Client View is on it hides the sidebar on every route,
                  so the switch must stay reachable to bring it back. */}
              {(productRoute || collectionRoute || designerRoute || quotesRoute || clientSafe) && (
                <div className="shrink-0" data-felix-target="header-client-view">
                  <ProductDisplayToggle />
                </div>
              )}
                {showTradePrice && <span data-trade-sensitive><NotificationBell /></span>}
               <span data-trade-sensitive><MobilePreviewHeaderButton /></span>
            </div>
          </header>
          <main className={`trade-editorial-main flex-1 ${presentation && (productRoute || designerRoute) ? "p-0" : fullBleed ? "min-h-0 overflow-hidden p-0" : "p-4 md:p-8 lg:p-12 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-10 lg:pb-14"}`}>
            {lookupFailed && (
              <div role="alert" className="mb-6 rounded-md border border-accent/40 bg-accent/10 px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 max-w-xl">
                    <p className="font-body text-sm font-semibold text-foreground"><FrenchText text={"We couldn't load your trade settings"} /></p>
                    <p className="mt-1 font-body text-sm text-muted-foreground">
                      <FrenchText text={"This is usually a brief connection hiccup. Try again — if it persists, refresh the page or sign in again. Your account, tier and projects are safe."} /></p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      disabled={retryingRecovery}
                      onClick={async () => {
                        setRetryingRecovery(true);
                        try { await refreshRoles(); } finally { setRetryingRecovery(false); }
                      }}
                    >
                      {retryingRecovery ? frenchCopy("Retrying…") : frenchCopy("Try again")}
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => window.location.reload()}>
                      <FrenchText text={"Refresh page"} /></Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        await signOut();
                        const next = `${window.location.pathname}${window.location.search}`;
                        window.location.href = `/trade/login?next=${encodeURIComponent(next)}`;
                      }}
                    >
                      <FrenchText text={"Sign in again"} /></Button>
                  </div>
                </div>
              </div>
            )}
            <ToolsBreadcrumbProvider>
              {!fullBleed && !presentation && location.pathname.replace(/\/+$/, "") !== "/trade/the-collection" && (
                 <div data-trade-breadcrumb-bar data-trade-sensitive className="relative md:sticky md:top-16 z-20 -mx-4 md:-mx-8 lg:-mx-12 -mt-4 md:-mt-8 lg:-mt-12 mb-4 bg-background/95 backdrop-blur-sm px-4 md:px-8 lg:px-12 pt-4 md:pt-5 pb-3 border-b border-border/40">
                  <ToolsBreadcrumb className="mb-0" />
                  <ProjectWorkspaceBreadcrumb />
                </div>
              )}
              <div ref={outletHeightRef}>
              <Suspense fallback={
                // Holds the outgoing page's height so the browser never snaps the
                // window up while the next page (e.g. a product) is loading.
                <div data-trade-page-loading role="status" aria-label={frenchCopy("Loading workspace")} style={{ minHeight: heldTradePageHeight() || undefined }} className="relative">
                  <PageLoader />
                </div>
              }>
                <StudioSetupNavigationGate locked={studioLocked} ready={!isTradeUser || (rolesLoaded && !studioSetupLoading)}>
                  {isTradeUser && !["/trade", "/trade/", "/trade/dashboard", "/dashboard", "/dashboard/"].includes(location.pathname) && <MobileTradeTourNotice />}
                  <Outlet />
                </StudioSetupNavigationGate>
              </Suspense>
              </div>
            </ToolsBreadcrumbProvider>
          </main>

          <Suspense fallback={null}>
             <div data-trade-sensitive className={studioLocked ? "opacity-50" : undefined}><TradeBottomNav /></div>
          </Suspense>
        </div>
      </div>
      <TradeSecurityLayer />
      <Suspense fallback={null}>
         <FelixTour />
         <div data-trade-sensitive><CompareFab /><CompareDrawer /><AIConcierge /><ActivationWelcome /><QuickTour /><BriefWizard /><TradeCopilotOnboarding /></div>
        <BackToTopButton />
      </Suspense>
    </SidebarProvider></CollaboratorInviteProvider>
  );
};

export default TradeLayout;
