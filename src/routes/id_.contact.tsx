import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { ContactPage, PageLoadingSkeleton } from "@/app/legacyShell";
import { indonesianPublicHead } from "@/lib/indonesianPublicHead";
import { STATIC_PAGE_HEADS } from "@/lib/pageHead";
const head = indonesianPublicHead({ ...STATIC_PAGE_HEADS.contact, title: "Hubungi Kami — Maison Affluency", description: "Hubungi Maison Affluency untuk pertanyaan tentang desainer, karya, proyek, dan layanan kurasi kami.", path: "/id/contact" });
export const Route = createFileRoute("/id_/contact")({
  head: () => head,
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><ContactPage /></Suspense>,
});
