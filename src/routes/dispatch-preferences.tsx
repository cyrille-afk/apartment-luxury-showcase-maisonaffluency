import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { TradeDispatchPreferences } from "@/app/legacyShell";

export const Route = createFileRoute("/dispatch-preferences")({
  head: () => ({ meta: [
    { title: "Trade Dispatch Preferences | Maison Affluency" },
    { name: "description", content: "Choose whether you receive the weekly Maison Affluency Trade Dispatch." },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: () => (
    <Suspense fallback={null}><TradeDispatchPreferences /></Suspense>
  ),
});
