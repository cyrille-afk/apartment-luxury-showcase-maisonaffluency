import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { NewIn, PageLoadingSkeleton } from "@/app/legacyShell";
import { indonesianPublicHead } from "@/lib/indonesianPublicHead";
import { STATIC_PAGE_HEADS } from "@/lib/pageHead";
const head = indonesianPublicHead({ ...STATIC_PAGE_HEADS.newIn, title: "Terbaru & Koleksi Pilihan — Maison Affluency", description: "Jelajahi desainer terbaru, furnitur koleksi, dan koleksi pilihan Maison Affluency.", path: "/id/new-in" });
export const Route = createFileRoute("/id_/new-in")({
  head: () => head,
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><NewIn /></Suspense>,
});
