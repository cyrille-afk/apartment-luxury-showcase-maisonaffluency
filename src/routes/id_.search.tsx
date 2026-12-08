import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { RoomSearch, PageLoadingSkeleton } from "@/app/legacyShell";
import { indonesianPublicHead } from "@/lib/indonesianPublicHead";

const head = indonesianPublicHead({ title: "Cari Koleksi — Maison Affluency", description: "Cari desainer, furnitur koleksi, dan karya pilihan Maison Affluency.", path: "/id/search" }, { noindex: true });
export const Route = createFileRoute("/id_/search")({
  head: () => head,
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><RoomSearch /></Suspense>,
});
