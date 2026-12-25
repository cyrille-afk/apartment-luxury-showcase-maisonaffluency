import { createFileRoute } from "@tanstack/react-router";
import { publicPageLinks } from "@/lib/publicLocalizedRoutes";
import { Suspense } from "react";
import { PrivacyPolicy } from "@/app/legacyShell";

export const Route = createFileRoute("/privacy")({
  head: () => ({ links: publicPageLinks("/privacy") }),
  component: () => (
    <Suspense fallback={null}><PrivacyPolicy /></Suspense>
  ),
});
