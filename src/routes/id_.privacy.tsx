import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { PrivacyPolicy } from "@/app/legacyShell";
import { indonesianPublicHead } from "@/lib/indonesianPublicHead";

const head = indonesianPublicHead({ title: "Kebijakan Privasi & Cookie — Maison Affluency", description: "Cara Maison Affluency mengumpulkan, menggunakan, dan melindungi data pribadi Anda, serta penggunaan cookie.", path: "/id/privacy" });
export const Route = createFileRoute("/id_/privacy")({
  head: () => head,
  component: () => <Suspense fallback={null}><PrivacyPolicy /></Suspense>,
});
