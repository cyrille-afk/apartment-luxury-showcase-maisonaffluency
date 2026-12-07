import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useParams, Navigate } from "@/lib/router-compat";
import { DotCircleLoader, PageLoader } from "@/components/ui/dot-circle-loader";
import { lazy, Suspense, useMemo, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { GUIDE_LOADERS, GUIDE_SLUG_ALIASES } from "./guides/registry";
import { trackEvent } from "@/lib/analytics";
import { supabase } from "@/integrations/supabase/client";
import logoMarkAsset from "@/assets/maison-affluency-mark.jpg.asset.json";

const logoMark = logoMarkAsset.url;

export default function TradeGuideDetail() {
  const frenchCopy = useFrenchCopy();
  const { slug } = useParams();

  // Redirect legacy slugs to their canonical form.
  const aliasTarget = slug ? GUIDE_SLUG_ALIASES[slug] : undefined;

  const GuideComponent = useMemo(() => {
    if (!slug || aliasTarget) return null;
    const loader = GUIDE_LOADERS[slug];
    if (!loader) return null;
    return lazy(loader as () => Promise<{ default: React.ComponentType }>);
  }, [slug, aliasTarget]);

  useEffect(() => {
    if (!slug || !GUIDE_LOADERS[slug]) return;

    // Session-based dedupe: ignore repeat views of the same slug within the window.
    const DEDUPE_WINDOW_MS = 30 * 60 * 1000; // 30 minutes
    const storageKey = `guide_view_seen:${slug}`;
    try {
      const last = sessionStorage.getItem(storageKey);
      if (last && Date.now() - Number(last) < DEDUPE_WINDOW_MS) return;
      sessionStorage.setItem(storageKey, String(Date.now()));
    } catch {
      // sessionStorage unavailable (private mode, SSR) — fall through and log.
    }

    trackEvent("trade_guide_view", {
      event_category: "Trade Guides",
      event_label: slug,
      guide_slug: slug,
    });
    // Best-effort persisted log for the internal analytics dashboard.
    (async () => {
      const { data } = await supabase.auth.getUser();
      await supabase.from("guide_views").insert({
        slug,
        user_id: data.user?.id ?? null,
      });
    })().catch(() => {
      // Swallow — analytics must never break UX.
    });
  }, [slug]);

  if (aliasTarget) return <Navigate to={`/trade/guides/${aliasTarget}`} replace />;
  if (!slug || !GuideComponent) return <Navigate to="/trade/guides" replace />;

  return (
    <Suspense
      fallback={
        <PageLoader />
      }
    >
      <GuideComponent />
      <footer className="max-w-3xl mx-auto mt-16 pt-8 border-t border-border">
        <div className="flex flex-col items-center gap-3 text-center">
          <img
            src={logoMark}
            alt={frenchCopy("Maison Affluency")}
            className="h-10 w-auto opacity-80"
            loading="lazy"
          />
          <p className="font-body text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            <FrenchText text={"© 2026 Maison Affluency · Trade Portal Guide"} /></p>
        </div>
      </footer>
    </Suspense>
  );
}
