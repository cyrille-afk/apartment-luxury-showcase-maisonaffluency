import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { PublicGallery, PageLoadingSkeleton } from "@/app/legacyShell";
import { indonesianPublicHead } from "@/lib/indonesianPublicHead";
import { STATIC_PAGE_HEADS } from "@/lib/pageHead";
const head = indonesianPublicHead({ ...STATIC_PAGE_HEADS.gallery, title: "Galeri Ruang — Maison Affluency", description: "Jelajahi furnitur koleksi, pencahayaan bespoke, dan karpet buatan tangan pilihan Maison Affluency berdasarkan ruang.", path: "/id/gallery" });
export const Route = createFileRoute("/id_/gallery")({
  head: () => head,
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><PublicGallery /></Suspense>,
});
