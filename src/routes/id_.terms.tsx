import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { TermsOfService } from "@/app/legacyShell";
import { indonesianPublicHead } from "@/lib/indonesianPublicHead";

const head = indonesianPublicHead({ title: "Ketentuan Layanan — Maison Affluency", description: "Ketentuan layanan yang berlaku untuk penggunaan situs dan pemesanan di Maison Affluency.", path: "/id/terms" });
export const Route = createFileRoute("/id_/terms")({
  head: () => head,
  component: () => <Suspense fallback={null}><TermsOfService /></Suspense>,
});
