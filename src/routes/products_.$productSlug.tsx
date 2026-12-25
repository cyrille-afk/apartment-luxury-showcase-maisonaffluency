import { unavailablePageHead } from "@/lib/seoState";
import { createFileRoute } from "@tanstack/react-router";
import { buildPageHead } from "@/lib/pageHead";
import { getProductHead } from "@/lib/pageHead.functions";
import { Suspense } from "react";
import { PageLoadingSkeleton, ProductPageContainer } from "@/app/legacyShell";

export const Route = createFileRoute("/products_/$productSlug")({
  loader: async ({ params }) => {
    try {
      return { seo: await getProductHead({ data: { productSlug: params.productSlug } }) };
    } catch {
      return { seo: null };
    }
  },
  head: ({ loaderData, params }) => (loaderData?.seo ? buildPageHead(loaderData.seo) : unavailablePageHead(params.productSlug, `/products/${params.productSlug}`)),
  component: () => (
    <Suspense fallback={<PageLoadingSkeleton />}><ProductPageContainer isInsideTradePortal={false} /></Suspense>
  ),
});
