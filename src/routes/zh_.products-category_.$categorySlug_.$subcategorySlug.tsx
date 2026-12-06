import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { CategoryRoute, PageLoadingSkeleton } from "@/app/legacyShell";
import { buildCategoryHead } from "@/lib/categoryHead";
import { loadChineseCatalogue } from "@/lib/chineseCatalogueLoader";
export const Route = createFileRoute("/zh_/products-category_/$categorySlug_/$subcategorySlug")({
  loader: ({ context }) => loadChineseCatalogue(context.queryClient),
  head: ({ params }) => buildCategoryHead(params.categorySlug, params.subcategorySlug, "zh-CN"),
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><CategoryRoute /></Suspense>,
});
