import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { PageLoadingSkeleton, SharedMakerPreview } from "@/app/legacyShell";

export const Route = createFileRoute("/shared_/maker_/$token")({
  head: () => ({ meta: [
    { title: "Private Maker Preview | Maison Affluency" },
    { name: "description", content: "Review how your atelier is presented at Maison Affluency and leave comments for our team." },
    { name: "robots", content: "noindex, nofollow" },
    { property: "og:title", content: "Private Maker Preview | Maison Affluency" },
    { property: "og:description", content: "Review how your atelier is presented at Maison Affluency and leave comments for our team." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => (
    <Suspense fallback={<PageLoadingSkeleton />}><SharedMakerPreview /></Suspense>
  ),
});
