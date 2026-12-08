import { createFileRoute } from "@tanstack/react-router";
import { STATIC_PAGE_HEADS } from "@/lib/pageHead";
import { indonesianPublicHead } from "@/lib/indonesianPublicHead";
import { Index } from "@/app/legacyShell";

const head = indonesianPublicHead({ ...STATIC_PAGE_HEADS.home, title: "Maison Affluency | Furnitur Mewah & Desain Koleksi",
  description: "Temukan furnitur koleksi istimewa, interior bespoke, dan desain kontemporer karya desainer dan atelier ternama dunia. Berbasis di Singapura.", path: "/id" });
export const Route = createFileRoute("/id")({
  head: () => head,
  component: () => <Index />,
});
