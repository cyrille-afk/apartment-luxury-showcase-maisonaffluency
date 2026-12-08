import { createFileRoute } from "@tanstack/react-router";
import { publicLanguageLinks } from "@/lib/publicLocalizedRoutes";
import { Suspense } from "react";
import { PrivacyPolicy } from "@/app/legacyShell";

export const Route = createFileRoute("/privacy")({
  head: () => ({ links: publicLanguageLinks("/privacy") }),
  component: () => (
    <Suspense fallback={null}><PrivacyPolicy /></Suspense>
  ),
});
