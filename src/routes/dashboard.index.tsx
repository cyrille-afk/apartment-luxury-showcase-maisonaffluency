import { createFileRoute } from "@tanstack/react-router";
import { TradeDashboard } from "@/app/legacyShell";

export const Route = createFileRoute("/dashboard/")({
  head: () => ({ meta: [
    { title: "Trade Dashboard | Maison Affluency" },
    { name: "description", content: "Open your Maison Affluency Trade projects, collections, resources and recent activity." },
    { property: "og:title", content: "Trade Dashboard | Maison Affluency" },
    { property: "og:description", content: "Open your Maison Affluency Trade projects, collections, resources and recent activity." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: () => <TradeDashboard />,
});
