import { useFrenchArticles } from "@/hooks/useFrenchArticles";
import type { JournalArticle } from "@/lib/journal";
import { useState, useEffect, useCallback } from "react";
import { Link, useLocation } from "@/lib/router-compat";
import { X, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORY_LABELS, type JournalCategory } from "@/lib/journal";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { englishPublicPath } from "@/lib/publicLocalizedRoutes";

interface FeaturedArticle {
  slug: string;
  title: string;
  category: JournalCategory;
  author: string;
}

const DISMISS_KEY = "featured-read-dismissed";

const FeaturedReadBanner = () => {
  const [sourceArticle, setArticle] = useState<JournalArticle | null>(null);
  const article = useFrenchArticles(sourceArticle ? [sourceArticle] : [])[0] ?? null;
  const [visible, setVisible] = useState(false);
  const [navHeight, setNavHeight] = useState(96);
  const location = useLocation();
  const { t } = usePublicLanguage();

  // On the homepage the nav is position:fixed, so we need position:fixed too.
  // On journal/article pages the nav is position:sticky in normal flow, so we stay in flow.
  const isHomepage = location.pathname === "/" || location.pathname === "/zh" || location.pathname === "/id";
  const isJournal = location.pathname.startsWith("/journal");
  const isDesigners = englishPublicPath(location.pathname).startsWith("/designers");

  useEffect(() => {
    // Defer the featured-article fetch off the LCP critical path — the banner
    // sits at the top but is not the LCP element, and holding this off idle
    // removes ~2s from Lighthouse's critical request chain.
    let cancelled = false;
    const load = async () => {
      const { data: featured } = await supabase
        .from("journal_articles")
        .select("*")
        .eq("is_published", true)
        .eq("is_featured", true)
        .limit(1);
      if (cancelled) return;
      if (featured && featured.length > 0) {
        setArticle(featured[0] as JournalArticle);
        setVisible(true);
      }
    };
    const kick = () => { void load(); };
    const idleId = (window as any).requestIdleCallback
      ? (window as any).requestIdleCallback(kick, { timeout: 4000 })
      : window.setTimeout(kick, 2000);
    return () => {
      cancelled = true;
      if ((window as any).cancelIdleCallback && typeof idleId === "number") {
        (window as any).cancelIdleCallback(idleId);
      } else {
        clearTimeout(idleId as any);
      }
    };
  }, []);


  // Measure the fixed nav height (homepage only)
  const measureNav = useCallback(() => {
    const nav = document.querySelector("nav");
    if (!nav) return false;
    const measured = nav.getBoundingClientRect().height;
    if (measured > 0) {
      setNavHeight(measured);
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    if (!isHomepage) return;

    const hasMeasuredImmediately = measureNav();
    const interval = window.setInterval(() => {
      const measured = measureNav();
      if (measured) window.clearInterval(interval);
    }, hasMeasuredImmediately ? 600 : 150);

    window.addEventListener("resize", measureNav);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("resize", measureNav);
    };
  }, [isHomepage, measureNav]);

  const dismiss = () => {
    setVisible(false);
  };

  const inner = (
    <div className="max-w-7xl mx-auto px-4 md:px-12 lg:px-20 lg:pl-[calc(5rem+130px)] py-2 flex items-center justify-between gap-4">
      <Link
        to={`/journal/${article?.slug}`}
        className="flex items-center gap-3 min-w-0 group"
      >
        <span className="shrink-0 font-body text-[9px] uppercase tracking-[0.18em] text-primary font-semibold">
          {t("Featured Read")}
        </span>
        <span className="hidden sm:inline text-border/60">|</span>
        <span className="font-display text-sm text-foreground group-hover:text-primary transition-colors truncate">
          {article?.title}
        </span>
        <span className="hidden md:inline font-body text-[10px] uppercase tracking-[0.12em] text-muted-foreground shrink-0">
          {article ? CATEGORY_LABELS[article.category] : ""}
        </span>
        <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
      </Link>
      <button
        onClick={dismiss}
        className="shrink-0 p-1 text-muted-foreground hover:text-foreground transition-colors"
        aria-label={t("Dismiss")}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  if (isJournal || isDesigners) return null;

  return (
    <AnimatePresence>
      {visible && article && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          data-featured-read-banner
          className={
            isHomepage
              ? "fixed left-0 right-0 z-40 border-b border-border bg-background"
              : "border-b border-border bg-primary/[0.04]"
          }
          style={isHomepage ? { top: navHeight } : undefined}
        >
          {inner}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default FeaturedReadBanner;
