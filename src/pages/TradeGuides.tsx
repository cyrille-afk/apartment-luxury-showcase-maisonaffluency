import { FrenchText } from "@/components/FrenchText";
import { Link } from "@/lib/router-compat";
import { useEffect, useRef } from "react";
import { BookOpen, Users, ChevronRight, BarChart3, FileSpreadsheet, FileText, Smartphone, Download } from "lucide-react";
import { prefetchGuide } from "./guides/registry";
import { useAuth } from "@/hooks/useAuth";
import { trackEvent, trackGuide } from "@/lib/analytics";

type Guide = {
  slug: string;
  eyebrow: string;
  title: string;
  description: string;
  audience: string;
  pdfUrl?: string;
  icon: any;
};

const guides: Guide[] = [
  {
    slug: "multi-user-studio-shared-filters",
    eyebrow: "Studio essentials",
    title: "Working as a studio in the Trade Portal",
    description:
      "How shared project & designer filters flow across Quotes, Boards and Tearsheets — plus keyboard, accessibility, and multi-user workflow patterns.",
    audience: "All studio members",
    pdfUrl: "/guides/multi-user-studio-shared-filters.pdf",
    icon: Users,
  },
  {
    slug: "ffe-schedule",
    eyebrow: "Specification essentials",
    title: "Building an FF&E Schedule",
    description:
      "How quotes, boards and tearsheets aggregate into a single procurement-ready schedule — with rooms, codes, tags, PDF/CSV exports and revision control.",
    audience: "Specifiers & procurement",
    pdfUrl: "/guides/studio-ffe-schedule.pdf",
    icon: FileSpreadsheet,
  },
  {
    slug: "tearsheets",
    eyebrow: "Specification essentials",
    title: "Building a Tearsheet",
    description:
      "How to assemble client-ready, one-page tearsheets from curator picks and trade products — with branding, spec blocks, pricing toggles and deck exports.",
    audience: "Designers & client-facing leads",
    pdfUrl: "/guides/studio-tearsheets.pdf",
    icon: FileText,
  },
  {
    slug: "pwa-preview-checklist",
    eyebrow: "Mobile essentials",
    title: "Installing Maison Affluency on Your Phone",
    description:
      "How to add Maison Affluency to your iPhone or Android home screen so it opens like a native app — with a short visual checklist to make sure nothing overlaps the notch, status bar or bottom gesture bar.",
    audience: "Designers & architects on mobile",
    pdfUrl: "/guides/studio-pwa-preview-checklist.pdf",
    icon: Smartphone,
  },
];

export default function TradeGuides() {
  const { isAdmin } = useAuth();
  const bannerRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    trackEvent("trade_guides_list_open", { event_category: "Trade Guides" });
  }, []);

  // Fire one impression event per page-load when the pinned banner enters the viewport.
  useEffect(() => {
    const el = bannerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      trackGuide.bannerImpression("pwa-preview-checklist", "guides_top_banner");
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            trackGuide.bannerImpression("pwa-preview-checklist", "guides_top_banner");
            obs.disconnect();
            break;
          }
        }
      },
      { threshold: 0.4 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div className="max-w-5xl mx-auto space-y-10">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="font-body text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            <FrenchText text={"Trade Portal"} /></p>
          <h1 className="font-display text-2xl md:text-3xl text-foreground tracking-wide mt-1">
            <FrenchText text={"Guides"} /></h1>
          <p className="font-body text-sm text-muted-foreground mt-2 max-w-2xl">
            <FrenchText text={"Concise playbooks for design studios using Maison Affluency. Each guide is available to read in-app and as a downloadable PDF you can share with your team."} /></p>
        </div>
        {isAdmin && (
          <Link
            to="/trade/guides/analytics"
            className="shrink-0 inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2 font-body text-xs uppercase tracking-wider text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors"
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <FrenchText text={"Analytics"} /></Link>
        )}
      </header>

      <a
        ref={bannerRef}
        href="/guides/studio-pwa-preview-checklist.pdf"
        download
        onClick={() => {
          trackGuide.bannerClick("pwa-preview-checklist", "guides_top_banner");
          trackGuide.pdfDownload("pwa-preview-checklist", "guides_top_banner", {
            file_name: "studio-pwa-preview-checklist.pdf",
          });
        }}
        className="group flex items-center gap-4 rounded-md border border-[hsl(var(--pdf-red))]/30 bg-[hsl(var(--pdf-red))]/5 p-4 hover:bg-[hsl(var(--pdf-red))]/10 transition-colors"
      >
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[hsl(var(--pdf-red))]/10 border border-[hsl(var(--pdf-red))]/30 text-[hsl(var(--pdf-red))]">
          <Smartphone className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            <FrenchText text={"Latest update · Mobile essentials"} /></p>
          <h2 className="font-display text-base md:text-lg text-foreground leading-snug mt-0.5">
            <FrenchText text={"Installing Maison Affluency on Your Phone"} /></h2>
          <p className="font-body text-xs text-muted-foreground mt-0.5">
            <FrenchText text={"Get the updated PDF — share with designers and architects on your team."} /></p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[hsl(var(--pdf-red))] px-3 py-2 font-body text-xs text-white group-hover:opacity-90 transition-opacity">
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <FrenchText text={"Download PDF"} /></span>
      </a>

      <div className="grid gap-4 md:grid-cols-2">
        {guides.map((g) => {
          const Icon = g.icon;
          return <GuideCard key={g.slug} guide={g} Icon={Icon} />;
        })}
      </div>

      <aside className="rounded-md border border-border bg-muted/20 p-5">
        <div className="flex items-start gap-3">
          <BookOpen className="h-4 w-4 text-muted-foreground mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-body text-sm text-foreground">
              <FrenchText text={"More guides are on the way."} /></p>
            <p className="font-body text-xs text-muted-foreground mt-1">
              <FrenchText text={"Tearsheets, FF&E and Order Timeline playbooks are coming next. If you'd like a custom walkthrough for your team, get in touch with your Maison Affluency contact."} /></p>
          </div>
        </div>
      </aside>
    </div>
  );
}

function GuideCard({ guide: g, Icon }: { guide: Guide; Icon: any }) {
  const ref = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      // Fallback: prefetch immediately if IO unsupported.
      prefetchGuide(g.slug);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            prefetchGuide(g.slug);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: "200px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [g.slug]);

  const handlePrefetch = () => prefetchGuide(g.slug);

  return (
    <Link
      ref={ref}
      to={`/trade/guides/${g.slug}`}
      onMouseEnter={handlePrefetch}
      onFocus={handlePrefetch}
      onTouchStart={handlePrefetch}
      className="group flex flex-col gap-3 rounded-md border border-border bg-card p-5 transition-colors hover:border-primary/40 hover:bg-muted/30"
    >
      <div className="flex items-center gap-3">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-foreground">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="font-body text-[10px] uppercase tracking-wider text-muted-foreground">
          {g.eyebrow}
        </span>
      </div>
      <h2 className="font-display text-lg text-foreground leading-snug">
        {g.title}
      </h2>
      <p className="font-body text-sm text-muted-foreground">{g.description}</p>
      <div className="mt-auto flex items-center justify-between pt-3 border-t border-border">
        <span className="font-body text-xs text-muted-foreground">
          {g.audience}
        </span>
        <div className="flex items-center gap-3">
          {g.pdfUrl && (
            <a
              href={g.pdfUrl}
              download
              onClick={(e) => {
                e.stopPropagation();
                trackGuide.pdfDownload(g.slug, "guides_list_card", {
                  file_name: g.pdfUrl!.split("/").pop() || g.pdfUrl!,
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-[hsl(var(--pdf-red))]/10 border border-[hsl(var(--pdf-red))]/30 px-2.5 py-1.5 font-body text-xs text-[hsl(var(--pdf-red))] hover:bg-[hsl(var(--pdf-red))]/20 transition-colors"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              <FrenchText text={"Download PDF"} /></a>
          )}
          <span className="inline-flex items-center gap-1 font-body text-xs text-foreground group-hover:text-primary">
            <FrenchText text={"Read guide "} /><ChevronRight className="h-3 w-3" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
