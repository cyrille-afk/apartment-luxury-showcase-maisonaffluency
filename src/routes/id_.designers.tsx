import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { PublicDesigners, PageLoadingSkeleton } from "@/app/legacyShell";
import { indonesianPublicHead } from "@/lib/indonesianPublicHead";
import { loadChineseCatalogue } from "@/lib/chineseCatalogueLoader";
import { STATIC_PAGE_HEADS } from "@/lib/pageHead";
const head = indonesianPublicHead({ ...STATIC_PAGE_HEADS.designers, title: "Desainer & Atelier — Maison Affluency", description: "Jelajahi desainer dan atelier pilihan Maison Affluency, temukan furnitur koleksi, pencahayaan, dan desain kontemporer.", path: "/id/designers" });
export const Route = createFileRoute("/id_/designers")({
  loader: ({ context }) => loadChineseCatalogue(context.queryClient),
  head: () => head,
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><PublicDesigners /></Suspense>,
});
