import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { CollectorSignup } from "@/app/legacyShell";

export const Route = createFileRoute("/collector-signup")({
  head: () => ({
    meta: [
      { title: "Private Collector Access — Maison Affluency" },
      {
        name: "description",
        content: "Request Private Collector access to view full pricing and provenance on Maison Affluency's curated masterpieces.",
      },
      { property: "og:title", content: "Private Collector Access — Maison Affluency" },
      {
        property: "og:description",
        content: "Request Private Collector access to view full pricing and provenance on Maison Affluency's curated masterpieces.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <Suspense fallback={null}><CollectorSignup /></Suspense>
  ),
});
