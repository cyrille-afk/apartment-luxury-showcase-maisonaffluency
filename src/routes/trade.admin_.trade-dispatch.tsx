import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { PageLoadingSkeleton, TradeAdminTradeDispatch } from "@/app/legacyShell";

export const Route = createFileRoute("/trade/admin_/trade-dispatch")({
  component: () => (
    <Suspense fallback={<PageLoadingSkeleton />}><TradeAdminTradeDispatch /></Suspense>
  ),
});
