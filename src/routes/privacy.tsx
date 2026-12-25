import { createFileRoute } from "@tanstack/react-router";
import { buildPageHead, STATIC_PAGE_HEADS } from "@/lib/pageHead";
import { Suspense } from "react";
import { PrivacyPolicy } from "@/app/legacyShell";

export const Route = createFileRoute("/privacy")({
  head: () => buildPageHead(STATIC_PAGE_HEADS.privacy),
  component: () => (
    <Suspense fallback={null}><PrivacyPolicy /></Suspense>
  ),
});
