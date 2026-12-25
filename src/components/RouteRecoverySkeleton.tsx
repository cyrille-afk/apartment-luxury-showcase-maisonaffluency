import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import SEOHead from "@/components/seo/SEOHead";
import { RECOVERY_RETRY_DELAYS_MS } from "@/components/AppRecoveryBoundary";

export default function RouteRecoverySkeleton({ reset }: { reset: () => void }) {
  const router = useRouter();
  useEffect(() => {
    let stopped = false;
    let running = false;
    let attempt = 0;
    let timer: number | undefined;
    const schedule = () => {
      if (stopped) return;
      const delay = RECOVERY_RETRY_DELAYS_MS[Math.min(attempt++, RECOVERY_RETRY_DELAYS_MS.length - 1)] ?? 30000;
      timer = window.setTimeout(() => { void retry(); }, delay);
    };
    const retry = async () => {
      if (stopped || running) return;
      window.clearTimeout(timer);
      running = true;
      try {
        // Invalidate first: resetting alone does not rerun failed route reads.
        await router.invalidate();
        if (!stopped) reset();
      } catch (error) {
        console.error("[app] route recovery failed", error);
      } finally {
        running = false;
        schedule();
      }
    };
    const online = () => { void retry(); };
    window.addEventListener("online", online);
    schedule();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.removeEventListener("online", online);
    };
  }, [router, reset]);

  return <><meta name="robots" content="noindex, follow" /><SEOHead failed /><PageLoadingSkeleton /></>;
}