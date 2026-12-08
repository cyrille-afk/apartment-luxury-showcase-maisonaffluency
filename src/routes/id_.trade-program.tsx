import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { TradeLanding } from "@/app/legacyShell";
import { indonesianPublicHead } from "@/lib/indonesianPublicHead";
import { STATIC_PAGE_HEADS } from "@/lib/pageHead";
const head = indonesianPublicHead({ ...STATIC_PAGE_HEADS.tradeProgram, title: "Program Trade — Maison Affluency", description: "Program Trade Maison Affluency untuk desainer interior dan arsitek: harga trade, sumber global, dan layanan proyek.", path: "/id/trade-program" });
export const Route = createFileRoute("/id_/trade-program")({
  head: () => head,
  component: () => <Suspense fallback={null}><TradeLanding /></Suspense>,
});
