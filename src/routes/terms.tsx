import { createFileRoute } from "@tanstack/react-router";
import { buildPageHead, STATIC_PAGE_HEADS } from "@/lib/pageHead";
import { Suspense } from "react";
import { TermsOfService } from "@/app/legacyShell";

export const Route = createFileRoute("/terms")({
  head: () => buildPageHead(STATIC_PAGE_HEADS.terms),
  component: () => (
    <Suspense fallback={null}><TermsOfService /></Suspense>
  ),
});
