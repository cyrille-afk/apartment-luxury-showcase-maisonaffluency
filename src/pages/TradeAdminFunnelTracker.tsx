import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { Suspense, lazy } from "react";
import { Helmet } from "react-helmet-async";
import { Navigate } from "@/lib/router-compat";
import { useAuth } from "@/hooks/useAuth";
import AdminPanelSkeleton from "@/components/admin/AdminPanelSkeleton";

const LiveTransactionFunnelTracker = lazy(
  () => import("@/components/admin/LiveTransactionFunnelTracker")
);
const GitHubSyncStatusPanel = lazy(
  () => import("@/components/admin/GitHubSyncStatusPanel")
);

export default function TradeAdminFunnelTracker() {
  const frenchCopy = useFrenchCopy();
  const { isAdmin, loading } = useAuth();
  if (loading) return null;
  if (!isAdmin) return <Navigate to="/trade" replace />;

  return (
    <>
      <Helmet>
        <title>{frenchCopy("Funnel Tracker — Trade Portal — Maison Affluency")}</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className="max-w-5xl space-y-6">
        <div>
          <h1 className="font-display text-2xl text-foreground"><FrenchText text={"Live Transaction Funnel Tracker"} /></h1>
          <p className="font-body text-sm text-muted-foreground mt-1"> <FrenchText text={"Model views, cart adds, checkout and purchases across markets."} /> </p>
        </div>
        <Suspense fallback={<AdminPanelSkeleton rows={2} height="h-28" />}>
          <GitHubSyncStatusPanel />
        </Suspense>
        <Suspense fallback={<AdminPanelSkeleton rows={4} height="h-56" />}>
          <LiveTransactionFunnelTracker />
        </Suspense>
      </div>
    </>
  );
}
