import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { Journal, PageLoadingSkeleton } from "@/app/legacyShell";
import { indonesianPublicHead } from "@/lib/indonesianPublicHead";
import { STATIC_PAGE_HEADS } from "@/lib/pageHead";
const head = indonesianPublicHead({ ...STATIC_PAGE_HEADS.journal, title: "Jurnal — Maison Affluency", description: "Kisah desain dan wawasan kurasi dari Jurnal Maison Affluency.", path: "/id/journal" });
export const Route = createFileRoute("/id_/journal")({
  head: () => head,
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><Journal /></Suspense>,
});
