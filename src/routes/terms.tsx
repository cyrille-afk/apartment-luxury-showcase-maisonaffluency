import { createFileRoute } from "@tanstack/react-router";
import { publicPageLinks } from "@/lib/publicLocalizedRoutes";
import { Suspense } from "react";
import { TermsOfService } from "@/app/legacyShell";

export const Route = createFileRoute("/terms")({
  head: () => ({ links: publicPageLinks("/terms") }),
  component: () => (
    <Suspense fallback={null}><TermsOfService /></Suspense>
  ),
});
