import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { AdminOnly, PageLoadingSkeleton, TradeAxonometric } from "@/app/legacyShell";

export const Route = createFileRoute("/admin/ai-render-studio")({
  head: () => ({ meta: [
    { title: "AI Render Studio | Maison Affluency Admin" },
    { name: "description", content: "Internal Maison Affluency admin studio for axonometric and photorealistic eye-level interior rendering." },
    { property: "og:title", content: "AI Render Studio | Maison Affluency Admin" },
    { property: "og:description", content: "Internal Maison Affluency admin studio for axonometric and photorealistic eye-level interior rendering." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: () => (
    <AdminOnly redirectTo="/dashboard">
      <Suspense fallback={<PageLoadingSkeleton />}><TradeAxonometric /></Suspense>
    </AdminOnly>
  ),
});
