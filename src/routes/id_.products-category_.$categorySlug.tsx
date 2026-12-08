import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { CategoryRoute, PageLoadingSkeleton } from "@/app/legacyShell";
import { buildCategoryHead } from "@/lib/categoryHead";
import { loadChineseCatalogue } from "@/lib/chineseCatalogueLoader";
export const Route = createFileRoute("/id_/products-category_/$categorySlug")({
  loader: ({ context }) => loadChineseCatalogue(context.queryClient),
  head: ({ params }) => buildCategoryHead(params.categorySlug, undefined, "id"),
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><CategoryRoute /></Suspense>,
});
