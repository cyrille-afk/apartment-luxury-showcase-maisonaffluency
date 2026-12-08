import { createFileRoute } from "@tanstack/react-router";
import { publicLanguageLinks } from "@/lib/publicLocalizedRoutes";
import { Suspense } from "react";
import { TermsOfService } from "@/app/legacyShell";

export const Route = createFileRoute("/terms")({
  head: () => ({ links: publicLanguageLinks("/terms") }),
  component: () => (
    <Suspense fallback={null}><TermsOfService /></Suspense>
  ),
});
