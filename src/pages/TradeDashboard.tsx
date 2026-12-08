import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState, useEffect, useRef, forwardRef, useImperativeHandle } from "react";
import { Helmet } from "react-helmet-async";
import { useSearchParams } from "@/lib/router-compat";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import {
  Image, FileText, FolderOpen, FolderClosed,
  Clock, FileDown, MapPin, Box, Users, Sparkles, Clapperboard, Play, ArrowUpRight, RotateCcw,
} from "lucide-react";
import { startFelixTour } from "@/components/trade/felixTourUtils";
import { DashboardWelcomeGuide } from "@/components/trade/DashboardWelcomeGuide";
import { TourCompletionNote } from "@/components/trade/TourCompletionNote";
import { WhiteLabelTourBanner } from "@/components/trade/WhiteLabelTourBanner";
import { ActivityRowSkeleton, BrandFolderSkeleton } from "@/components/trade/skeletons";
import { MostPopularProducts } from "@/components/trade/MostPopularProducts";
import { NewInquiriesAlert } from "@/components/trade/NewInquiriesAlert";
import { BoardRecommendations } from "@/components/trade/BoardRecommendations";
import { Link } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { loadName, DEFAULT_NAME } from "@/components/trade/conciergeGreeting";
import { useAIGuideName } from "@/hooks/useAIGuideName";
import { useDesktopTradeTour } from "@/components/trade/useDesktopTradeTour";
import { MobileTradeTourNotice } from "@/components/trade/MobileTradeTourNotice";
import { useProjects } from "@/hooks/useProjects";
import { useDashboardDataSync } from "@/hooks/useDashboardDataSync";
import { projectDefaultUrl, useProjectBoardTree } from "@/hooks/useProjectBoardTree";
import { useTradeDiscount } from "@/hooks/useTradeDiscount";
import { useTradePriceMode } from "@/components/trade/TradePriceToggle";
import { useTierVolumeLocale } from "@/hooks/useTierVolumeLocale";
import { useStudio } from "@/hooks/useStudio";
import { isSampleProject } from "@/lib/onboardingProject";
import { Button } from "@/components/ui/button";
import dashboard3dStudioImageAsset from "@/assets/dashboard-3d-style-neutrals.jpg.asset.json";
import dashboardWalkthroughImageAsset from "@/assets/studio-after-render.jpg.asset.json";

const dashboard3dStudioImage = dashboard3dStudioImageAsset.url;
const dashboardWalkthroughImage = dashboardWalkthroughImageAsset.url;

interface BrandFolder {
  brand_name: string;
  doc_count: number;
}

interface ActivityItem {
  id: string;
  type: "document" | "quote";
  title: string;
  subtitle: string;
  date: string;
  link?: string;
}

const thumb = (id: string, gravity?: string) =>
  cloudinaryUrl(id, { width: 600, height: 400, quality: "auto", crop: "fill", gravity: (gravity as any) || "auto" });

// Dashboard card definitions – each has a section_heroes key for admin overrides
const DASH_CARDS = [
  { key: "dash-showroom", title: "Curated Gallery", description: "Hand-picked pieces staged in our Singapore gallery", icon: MapPin, to: "/trade/the-collection", fallbackId: null as string | null, fallbackImage: "https://res.cloudinary.com/dif1oamtj/image/upload/w_1200,c_fill,q_auto:good,f_auto/v1/living-room-hero_zxfcxl", defaultGravity: "center" },
  { key: "dash-gallery", title: "Full Catalogue", description: "Browse the complete collection with trade pricing", icon: Image, to: "/trade/gallery", fallbackId: null as string | null, fallbackImage: "https://res.cloudinary.com/dif1oamtj/image/upload/v1773811405/IMG_6996_tfx4bp.jpg", defaultGravity: "south" },
  { key: "dash-library", title: "Resources", description: "Access catalogues, inventory & spec sheets", icon: FolderOpen, to: "/trade/documents", fallbackId: null as string | null, fallbackImage: "https://res.cloudinary.com/dif1oamtj/image/upload/w_600,h_400,c_fill,g_auto,q_auto,f_auto/v1774172614/2.-Digital-Resources_qbsqxs.jpg", defaultGravity: "auto" },
  { key: "dash-designers", title: "Designers & Ateliers Library", description: "Discover 32 ateliers and 274 designers", icon: Users, to: "/trade/designers", fallbackId: null as string | null, fallbackImage: "https://res.cloudinary.com/dif1oamtj/image/upload/w_600,h_400,c_fill,g_auto,q_auto,f_auto/v1773838925/1_6Jp3vJWe7VFlFHZ9WhSJng_u6ai93.jpg", defaultGravity: "auto" },
  { key: "dash-quotes", title: "Quote Builder", description: "Create branded quotes for your clients", icon: FileText, to: "/trade/quotes", fallbackId: null as string | null, fallbackImage: "https://res.cloudinary.com/dif1oamtj/image/upload/e_contrast:20,e_saturation:15/v1773799140/Screen_Shot_2026-03-18_at_9.57.16_AM_mpvvpg.png", defaultGravity: "auto" },
  { key: "dash-3d-studio", title: "3D Studio", description: "Submit drawings for 3D renders & browse gallery", icon: Box, to: "/trade/axonometric-requests", fallbackId: null as string | null, fallbackImage: dashboard3dStudioImage as string | null, defaultGravity: "auto" },
  { key: "dash-ai-walkthrough", title: "Visualiser & Walkthrough", description: "Arrange your room in 3D, then record a cinematic walkthrough", icon: Clapperboard, to: "/trade/visualiser?view=walkthrough", fallbackId: null as string | null, fallbackImage: dashboardWalkthroughImage as string | null, defaultGravity: "center" },
];

// Hover/focus preview of the member's latest completed walkthrough render,
// layered over the dashboard card image. RLS scopes video_render_jobs to the
// signed-in user, so this only ever surfaces their own renders.
interface WalkthroughCardPreviewHandle {
  // Returns true when the tap was consumed to start the preview (touch only).
  startTouchPreview: () => boolean;
}

const WalkthroughCardPreview = forwardRef<WalkthroughCardPreviewHandle>(
  function WalkthroughCardPreview(_props, ref) {
  const frenchCopy = useFrenchCopy();
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  // On touch devices there is no hover: first tap previews, second tap opens the page.
  const [touchPreviewing, setTouchPreviewing] = useState(false);
  const isTouch = () =>
    typeof window !== "undefined" && window.matchMedia("(hover: none)").matches;

  useImperativeHandle(ref, () => ({
    startTouchPreview: () => {
      if (!isTouch() || touchPreviewing || !videoUrl) return false;
      setTouchPreviewing(true);
      void videoRef.current?.play().catch(() => undefined);
      return true;
    },
  }), [touchPreviewing, videoUrl]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      // Members can pin a render from the AI layout history; otherwise use the latest.
      let chosenId: string | null = null;
      try { chosenId = localStorage.getItem("ma-dashboard-walkthrough-preview"); } catch { /* ignore */ }
      let query = supabase
        .from("video_render_jobs")
        .select("video_url")
        .eq("state", "completed")
        .not("video_url", "is", null);
      if (chosenId) {
        query = query.eq("job_id", chosenId).limit(1);
      } else {
        query = query.order("created_at", { ascending: false }).limit(1);
      }
      let { data } = await query;
      // Pinned render missing or no longer completed — fall back to the latest.
      if (chosenId && (!data || data.length === 0)) {
        ({ data } = await supabase
          .from("video_render_jobs")
          .select("video_url")
          .eq("state", "completed")
          .not("video_url", "is", null)
          .order("created_at", { ascending: false })
          .limit(1));
      }
      if (!cancelled && data && data.length > 0 && data[0].video_url) {
        setVideoUrl(data[0].video_url);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (!videoUrl) return null;

  return (
    <>
      <video
        ref={videoRef}
        src={videoUrl}
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={frenchCopy("Preview of your latest walkthrough render, shown when you hover over or tab to this card")}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100 ${touchPreviewing ? "opacity-100" : "opacity-0"}`}
        onMouseEnter={(e) => { void e.currentTarget.play().catch(() => undefined); }}
        onMouseLeave={(e) => { e.currentTarget.pause(); }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 right-3 z-10 hidden items-center gap-1.5 bg-background/90 px-2 py-1 font-body text-[9px] uppercase tracking-[0.15em] text-muted-foreground transition-opacity duration-300 [@media(hover:none)]:hidden group-hover:opacity-0 group-focus-visible:opacity-0 sm:inline-flex"
      >
        <Play className="h-2.5 w-2.5" />
        <FrenchText text={"Hover to preview"} /></span>
      {!touchPreviewing && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 right-3 z-10 hidden items-center gap-1.5 bg-background/90 px-2 py-1 font-body text-[9px] uppercase tracking-[0.15em] text-muted-foreground [@media(hover:hover)]:hidden [@media(hover:none)]:inline-flex"
        >
          <Play className="h-2.5 w-2.5" />
          <FrenchText text={"Tap to preview"} /></span>
      )}
    </>
  );
  }
);

const GRAVITY_TO_POSITION: Record<string, string> = {
  east: "object-right",
  west: "object-left",
  north: "object-top",
  south: "object-bottom",
  center: "object-center",
  auto: "",
};

const typeLabels: Record<string, string> = {
  tearsheet: "Tearsheet",
  catalogue: "Catalogue",
  pricelist: "Price List",
  specification: "Specification",
};

const formatRelativeDate = (dateStr: string) => {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

// Warm the galleries chunk so Step 2 → Step 3 swaps instantly.
if (typeof window !== "undefined") { setTimeout(() => { void import("./TradeShowroom"); }, 1500); }

const TradeDashboard = () => {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const guideName = useAIGuideName();
  const desktopTour = useDesktopTradeTour();
  const { profile, user } = useAuth();
  const { canEdit } = useStudio();
  const [firstWelcome, setFirstWelcome] = useState(() => {
    try {
      return document.documentElement.dataset.felixTourActive === "true" || !localStorage.getItem("felix_dashboard_tour_seen_v1");
    } catch { return true; }
  });
  useEffect(() => {
    const syncWelcome = () => {
      try {
        setFirstWelcome(document.documentElement.dataset.felixTourActive === "true" || !localStorage.getItem("felix_dashboard_tour_seen_v1"));
      } catch { setFirstWelcome(true); }
    };
    window.addEventListener("felix-tour:state", syncWelcome);
    window.addEventListener("storage", syncWelcome);
    return () => {
      window.removeEventListener("felix-tour:state", syncWelcome);
      window.removeEventListener("storage", syncWelcome);
    };
  }, []);
  const { tier, tierLabel, config: tierConfig } = useTradeDiscount();
  const { showTradePrice } = useTradePriceMode();
  const tierVolume = useTierVolumeLocale();
  const { projects: activeProjects } = useProjects({ activeOnly: true });
  const syncedItemsByProject = useDashboardDataSync();
  const projectBoards = useProjectBoardTree(activeProjects.map((project) => project.id));
  const [searchParams, setSearchParams] = useSearchParams();
  const [brands, setBrands] = useState<BrandFolder[]>([]);
  const walkthroughPreviewRef = useRef<WalkthroughCardPreviewHandle>(null);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  // Cached overrides render instantly; until loaded, no default cover shows (prevents old-cover flash).
  const [heroOverrides, setHeroOverrides] = useState<Record<string, { image_url: string; gravity: string }> | null>(() => {
    try { return JSON.parse(localStorage.getItem("ma-dash-hero-overrides-v1") || "null"); } catch { return null; }
  });
  const [studioStats, setStudioStats] = useState<{ count: number; latestImage: string | null }>({ count: 0, latestImage: null });
  const [spendCents, setSpendCents] = useState<number | null>(null);

  // Rolling 12-month confirmed spend drives the tier volume tracker.
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    supabase
      .from("profiles")
      .select("trade_tier_12mo_spend_cents")
      .eq("id", user.id)
      .single()
      .then(({ data }) => {
        if (cancelled) return;
        setSpendCents(((data as any)?.trade_tier_12mo_spend_cents as number | null) ?? 0);
      });
    return () => { cancelled = true; };
  }, [user?.id]);

  // Arriving from /trade-onboarding ("Enter Workspace") — confirm the copilot
  // is live with a single non-intrusive toast at the base of the sidebar.
  useEffect(() => {
    if (searchParams.get("onboarded") !== "1") return;
    const name = loadName() || DEFAULT_NAME;
    toast.success(`${name} is fully initialized and active in your studio workspace.`, {
      position: "bottom-left",
    });
    searchParams.delete("onboarded");
    setSearchParams(searchParams, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      // Fetch dashboard hero overrides
      const { data: heroes } = await supabase
        .from("section_heroes")
        .select("section_key, image_url, gravity")
        .like("section_key", "dash-%");
      const map: Record<string, { image_url: string; gravity: string }> = {};
      (heroes || []).forEach((h: any) => { map[h.section_key] = { image_url: h.image_url, gravity: h.gravity }; });
      setHeroOverrides(map);
      if (heroes) { try { localStorage.setItem("ma-dash-hero-overrides-v1", JSON.stringify(map)); } catch { /* ignore */ } }

      // Fetch brands
      const { data: docs } = await supabase
        .from("trade_documents")
        .select("brand_name");
      const countMap = new Map<string, number>();
      if (docs) {
        for (const row of docs) {
          countMap.set(row.brand_name, (countMap.get(row.brand_name) || 0) + 1);
        }
      }
      const { data: products } = await supabase
        .from("trade_products")
        .select("brand_name");
      if (products) {
        for (const p of products) {
          if (!countMap.has(p.brand_name)) countMap.set(p.brand_name, 0);
        }
      }
      setBrands(
        [...countMap.entries()]
          .map(([brand_name, doc_count]) => ({ brand_name, doc_count }))
          .sort((a, b) => a.brand_name.localeCompare(b.brand_name))
      );

      // Fetch recent activity: latest documents + user's quotes
      const items: ActivityItem[] = [];

      const { data: recentDocs } = await supabase
        .from("trade_documents")
        .select("id, title, brand_name, document_type, created_at")
        .order("created_at", { ascending: false })
        .limit(5);
      if (recentDocs) {
        for (const d of recentDocs) {
          items.push({
            id: `doc-${d.id}`,
            type: "document",
            title: d.title,
            subtitle: `${d.brand_name} · ${typeLabels[d.document_type] || d.document_type}`,
            date: d.created_at,
            link: `/trade/documents?brand=${encodeURIComponent(d.brand_name)}`,
          });
        }
      }

      const { data: recentQuotes } = await supabase
        .from("trade_quotes")
        .select("id, client_name, status, updated_at, currency")
        .order("updated_at", { ascending: false })
        .limit(5);
      if (recentQuotes) {
        for (const q of recentQuotes) {
          items.push({
            id: `quote-${q.id}`,
            type: "quote",
            title: q.client_name || frenchCopy("Untitled Quote"),
            subtitle: `${frenchCopy(q.status.charAt(0).toUpperCase() + q.status.slice(1))} · ${q.currency}`,
            date: q.updated_at,
            link: `/trade/quotes`,
          });
        }
      }

      // Sort all activity by date descending, take top 8
      items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setActivity(items.slice(0, 8));

      // Fetch 3D Studio gallery stats
      const { count: galleryCount } = await (supabase as any)
        .from("axonometric_gallery")
        .select("*", { count: "exact", head: true })
        .eq("is_published", true);
      const { data: latestRender } = await (supabase as any)
        .from("axonometric_gallery")
        .select("image_url")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(1);
      setStudioStats({
        count: galleryCount || 0,
        latestImage: latestRender?.[0]?.image_url || null,
      });

      setLoading(false);
    };
    fetchData();
  }, []);

  const getCardImage = (card: typeof DASH_CARDS[number]) => {
    if (!heroOverrides) return "";
    const override = heroOverrides[card.key];
    if (override) return override.image_url;
    // 3D Studio: editorial brand fallback. Latest render surfaced inside the page.
    if (card.key === "dash-3d-studio") return dashboard3dStudioImage;
    if (card.fallbackImage) return card.fallbackImage;
    if (card.fallbackId) return thumb(card.fallbackId);
    return "";
  };

  const getCardPosition = (card: typeof DASH_CARDS[number]) => {
    const override = heroOverrides?.[card.key];
    const gravity = override ? override.gravity : card.defaultGravity;
    return GRAVITY_TO_POSITION[gravity] || "";
  };

  return (
    <>
      <Helmet><title>Dashboard — Trade Portal — Maison Affluency</title></Helmet>
    <div className="trade-dashboard w-full max-w-[1500px] mx-auto">
      <NewInquiriesAlert />
      {desktopTour && <WhiteLabelTourBanner />}
      <div className="mb-6 md:mb-14 lg:mb-16 border-b border-border pb-6 md:pb-9">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0" data-felix-target="greeting">
            <h1 className="font-display text-3xl md:text-4xl lg:text-5xl font-normal text-foreground leading-tight md:leading-none break-words">
               {firstWelcome ? frenchCopy("Welcome to the Trade Program") : frenchCopy("Welcome back")}{profile?.first_name ? `, ${profile.first_name}` : ""}
            </h1>
            {profile?.company && showTradePrice && (
              <p className="trade-micro-label mt-4 font-body uppercase text-muted-foreground">
                {profile.company} — <span className="underline decoration-1 underline-offset-4">{tierLabel} <FrenchText text={" partner"} /></span>
              </p>
            )}
            {desktopTour && (firstWelcome ? (
               <button
                type="button"
                onClick={startFelixTour}
                aria-label={frenchTemplate("Meet __MA_VALUE_0__", [guideName])}
                className="felix-inline group/felix trade-micro-label mt-3 inline-flex items-center gap-1.5 font-body uppercase"
              >
                <Sparkles aria-hidden className="h-3 w-3" strokeWidth={1.25} />
                <span className="felix-inline-text"><FrenchText text={"Meet "} />{guideName}</span>
              </button>
            ) : (
               <button
                type="button"
                onClick={startFelixTour}
                aria-label={frenchCopy("Replay the onboarding tour")}
                className="felix-inline group/replay trade-micro-label relative mt-3 inline-flex items-center gap-1.5 font-body uppercase"
              >
                <Sparkles aria-hidden className="h-3 w-3" strokeWidth={1.25} />
                <span className="felix-inline-text"><FrenchText text={"Meet Felix"} /></span>
                <RotateCcw aria-hidden className="h-3 w-3 transition-transform duration-500 group-hover/replay:-rotate-180" strokeWidth={1.25} />
                <span
                  role="tooltip"
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 top-full z-20 mt-3 translate-y-1 whitespace-nowrap normal-case rounded-sm border border-[hsl(var(--felix-bronze-deep)/0.3)] bg-background px-2.5 py-1 font-display text-[11px] italic tracking-[0.01em] text-[hsl(var(--felix-bronze-ink))] opacity-0 transition-all duration-200 group-hover/replay:translate-y-0 group-hover/replay:opacity-100"
                >
                  <FrenchText text={"Replay the Onboarding Tour"} /></span>
              </button>
            ))}
            <MobileTradeTourNotice />
          </div>
          {spendCents !== null && tier !== "platinum" && tierConfig.gold.min_spend_cents > 0 && (() => {
            const nextCfg = tier === "silver" ? tierConfig.gold : tierConfig.platinum;
            const prevThreshold = tier === "silver" ? tierConfig.silver.min_spend_cents : tierConfig.gold.min_spend_cents;
            const progressPct = Math.min(100, Math.max(0,
              ((spendCents - prevThreshold) / (nextCfg.min_spend_cents - prevThreshold)) * 100
            ));
            const fmt = (cents: number) => tierVolume.format(tierVolume.amount(cents));
            const nextMilestone = tier === "silver" ? tierVolume.gold : tierVolume.platinum;
            return (
              <div data-felix-target="tier-volume-tracker" data-trade-sensitive className="hidden lg:block w-[340px] shrink-0 self-center rounded-md border border-border px-5 py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="trade-micro-label uppercase text-muted-foreground"><FrenchText text={"Tier Volume Tracker"} /></p>
                  <p className="font-body text-[11px] text-muted-foreground tabular-nums">
                    {fmt(spendCents)} <span className="opacity-60">/ {tierVolume.format(nextMilestone)}</span>
                  </p>
                </div>
                <div className="mt-3 h-1 w-full bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-accent rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                </div>
                <p className="mt-2 font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                  <FrenchText text={"Rolling 12-month confirmed spend · next: "} />{nextCfg.label} {Math.round(nextCfg.discount_pct * 100)}%
                </p>
              </div>
            );
          })()}
        </div>
      </div>

      <TourCompletionNote />
      <DashboardWelcomeGuide />

      <nav aria-label={frenchCopy("Dashboard quick actions")} data-trade-sensitive className="mb-8 grid grid-cols-2 gap-2 md:hidden">
        {[
          { title: "Projects", to: "/trade/projects", icon: FolderOpen },
          { title: "Quotes", to: "/trade/quotes", icon: FileText },
          { title: "Designers & Ateliers", to: "/trade/designers", icon: Users },
          { title: "Resources", to: "/trade/documents", icon: FileDown },
        ].map((action) => (
          <Button key={action.to} asChild variant="outline" className="h-auto min-h-14 min-w-0 justify-start gap-2 px-3 py-3 font-body text-xs whitespace-normal text-left">
            <Link to={action.to}><action.icon aria-hidden="true" /><span className="min-w-0 flex-1 break-words">{frenchCopy(action.title)}</span><ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
          </Button>
        ))}
      </nav>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 content-start items-start gap-x-5 gap-y-5 md:gap-y-20">
        {DASH_CARDS.map((card, index) => (
          <Link
            key={card.to}
            to={card.to}
            data-felix-target={card.key === "dash-showroom" ? "dashboard-showroom" : undefined}
            data-tour-target={card.key === "dash-designers" ? "designers" : card.key === "dash-library" ? "resources" : undefined}
            data-tap-preview={card.key === "dash-ai-walkthrough" ? "true" : undefined}
            className={`group ${card.key === "dash-showroom" ? "group/radar flex flex-col" : "grid grid-cols-[104px_minmax(0,1fr)] gap-4 sm:flex sm:flex-col sm:gap-0"} min-w-0 h-full pb-2 md:pb-4 tour-target ${index === 0 ? "lg:col-span-7" : index === 1 ? "lg:col-span-5" : "lg:col-span-4"}`}
            onClickCapture={(e) => {
              // Touch devices: first tap on the walkthrough card previews the video
              // instead of navigating; the second tap opens the page.
              if (card.key === "dash-ai-walkthrough" && walkthroughPreviewRef.current?.startTouchPreview()) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
          >
            <div className={`relative overflow-hidden bg-muted ${index === 0 ? "aspect-[16/9]" : index === 1 ? "aspect-square sm:aspect-[10/9]" : "aspect-square sm:aspect-[4/3]"}`}>
              {getCardImage(card) ? (
                <img
                  src={getCardImage(card)}
                  alt={frenchCopy(card.title)}
                  loading="lazy"
                  className={`w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.025] ${getCardPosition(card)}`}
                />
              ) : (
                <div className="w-full h-full bg-muted flex items-center justify-center">
                  <card.icon className="w-8 h-8 text-muted-foreground/30" />
                </div>
              )}
              <div className="absolute inset-0 bg-foreground/0 group-hover:bg-foreground/10 transition-colors" />
              {card.key === "dash-ai-walkthrough" && <WalkthroughCardPreview ref={walkthroughPreviewRef} />}
              {card.key === "dash-showroom" && (
                <button
                  type="button"
                  data-felix-hotspot
                  aria-label={frenchCopy("Enter The Collection")}
                  className="absolute inset-0 z-10 hidden items-center justify-center cursor-pointer"
                >
                  <span className="relative flex items-center justify-center transition-transform duration-500 ease-out group-hover/radar:scale-110">
                    <span className="absolute h-12 w-12 rounded-full bg-stone-400/15 animate-radar-ping motion-reduce:animate-none" />
                    <span className="relative h-2.5 w-2.5 rounded-full bg-stone-900 border border-white shadow-sm" />
                  </span>
                </button>
              )}
              {card.key === "dash-3d-studio" && studioStats.count > 0 && (
                <span className="absolute top-3 right-3 inline-flex items-center px-2 py-1 bg-background/90 font-body text-[10px] uppercase tracking-[0.15em] text-foreground">
                  {studioStats.count} <FrenchText text={" render"} />{studioStats.count !== 1 ? "s" : ""}
                </span>
              )}
            </div>
            <div className={`min-w-0 border-t border-border ${index === 0 ? "mt-3 min-h-[92px] pt-4" : "pt-2 sm:mt-3 sm:min-h-[92px] sm:pt-4"} md:min-h-[104px]`}>
              <p className="trade-micro-label text-muted-foreground mb-1">0{index + 1} <FrenchText text={" — Collection"} /></p>
              <h3 className="font-display text-lg md:text-xl text-foreground mb-1">{frenchCopy(card.title)}</h3>
              <p className="trade-card-description font-body text-xs leading-relaxed">{frenchCopy(card.description)}</p>
            </div>
          </Link>
        ))}
      </div>

      {activeProjects.length > 0 && (
        <section className="mt-14 border-t border-border pt-6 md:mt-20" aria-label={frenchCopy("Active workspace projects")}>
          <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex sm:items-baseline sm:justify-between">
            <h2 className="font-display text-2xl text-foreground"><FrenchText text={"Projects & Interventions"} /></h2>
            <Button asChild variant="ghost" className="h-auto min-h-11 shrink-0 px-2 text-xs font-body"><Link to="/trade/projects" aria-label={frenchCopy("View all projects")}><FrenchText text={"View all "} /><ArrowUpRight aria-hidden="true" /></Link></Button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {activeProjects.slice(0, 4).map((project, index) => (
              <div
                key={project.id}
                className="group flex min-h-36 flex-col justify-between border border-border bg-background p-5 transition-colors hover:border-foreground/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <FolderOpen className="h-5 w-5 text-muted-foreground/70" aria-hidden="true" />
                  {isSampleProject(project) && <span className="border border-accent px-2 py-0.5 font-body text-[10px] uppercase text-accent"><FrenchText text={"Sample project"} /></span>}
                </div>
                <div className="mt-6">
                  <p className="trade-micro-label text-muted-foreground">{String(index + 1).padStart(2, "0")} <FrenchText text={" — Active project"} /></p>
                  <Link to={projectDefaultUrl(project.id, projectBoards)} className="block min-h-11 py-2 sm:py-0 hover:underline">
                    <h3 className="mt-1 font-display text-lg text-foreground">{project.name}</h3>
                  </Link>
                  {project.location && <p className="mt-1 font-body text-xs text-muted-foreground">{project.location}</p>}
                  {(syncedItemsByProject[project.id] || []).map((item) => (
                    <p key={item.boardItemId} className="mt-2 font-body text-xs text-muted-foreground">
                      {item.productName} · {item.designer}
                    </p>
                  ))}
                  {isSampleProject(project) && canEdit && <Button asChild variant="link" className="mt-3 h-auto p-0 text-xs"><Link to={`/trade/projects?convert=${encodeURIComponent(project.id)}`}><FrenchText text={"Create my first real project →"} /></Link></Button>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Most Popular */}
      <MostPopularProducts />

      {/* Project-Aware Recommendations */}
      <BoardRecommendations />

      {/* Recent Activity */}
      <div className="mt-16 md:mt-24">
        <h2 className="font-display text-2xl text-foreground mb-6 flex items-center gap-3">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <FrenchText text={"Recent Activity"} /></h2>
        {loading ? (
          <div className="divide-y divide-border border-y border-border">
            {Array.from({ length: 4 }).map((_, i) => <ActivityRowSkeleton key={i} />)}
          </div>
        ) : activity.length === 0 ? (
          <div className="border-y border-border py-12 text-center">
            <p className="font-body text-sm text-muted-foreground">
              <FrenchText text={"No recent activity yet. Start by browsing the gallery or uploading documents."} /></p>
          </div>
        ) : (
          <div className="divide-y divide-border border-y border-border">
            {activity.map((item) => {
              const inner = (
                <>
                  {item.type === "document" ? (
                    <FileDown className="h-4 w-4 text-[hsl(var(--pdf-red))] shrink-0" />
                  ) : (
                    <FileText className="h-4 w-4 text-primary shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-body text-sm text-foreground truncate">{item.title}</p>
                    <p className="trade-card-description font-body text-[10px]">{item.subtitle}</p>
                  </div>
                  <span className="font-body text-[10px] text-muted-foreground shrink-0">
                    {formatRelativeDate(item.date)}
                  </span>
                </>
              );
              return item.link ? (
                <Link
                  key={item.id}
                  to={item.link}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30 transition-colors group"
                >
                  {inner}
                </Link>
              ) : (
                <div
                  key={item.id}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  {inner}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Brand Folders */}
      <div className="mt-16 md:mt-24">
        <h2 className="font-display text-2xl text-foreground mb-6"><FrenchText text={"Brands"} /></h2>
        {loading ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 md:gap-3">
            {Array.from({ length: 10 }).map((_, i) => <BrandFolderSkeleton key={i} />)}
          </div>
        ) : brands.length === 0 ? (
          <div className="border-y border-border py-12 text-center">
            <p className="font-body text-sm text-muted-foreground">
              <FrenchText text={"No brands available yet."} /></p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 border-t border-l border-border">
            {brands.map((brand) => {
              const isEmpty = brand.doc_count === 0;
              return (
                <Link
                  key={brand.brand_name}
                  to={`/trade/documents?brand=${encodeURIComponent(brand.brand_name)}`}
                  className={`group flex min-h-36 flex-col items-center justify-center gap-3 border-r border-b border-border p-5 transition-colors hover:bg-muted/40 ${
                    isEmpty
                      ? "opacity-60 hover:opacity-80"
                      : ""
                  }`}
                >
                  {isEmpty ? (
                    <FolderClosed className="h-8 w-8 text-muted-foreground/40 group-hover:text-muted-foreground/60 transition-colors" />
                  ) : (
                    <FolderOpen className="h-8 w-8 text-accent group-hover:text-foreground transition-colors" />
                  )}
                  <span className="font-body text-xs text-foreground text-center leading-relaxed break-words w-full">
                    {brand.brand_name}
                  </span>
                  <span className={`font-body text-[10px] ${isEmpty ? "text-muted-foreground/50" : "text-muted-foreground"}`}>
                    {isEmpty ? frenchCopy("Empty") : `${brand.doc_count} ${brand.doc_count === 1 ? frenchCopy("file") : frenchCopy("files")}`}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
    </>
  );
};

export default TradeDashboard;
