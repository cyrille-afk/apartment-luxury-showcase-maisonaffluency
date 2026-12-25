import { unavailablePageHead } from "@/lib/seoState";
import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { buildPageHead } from "@/lib/pageHead";
import { getProductHead } from "@/lib/pageHead.functions";
import ProductProfileRoute from "@/components/seo/ProductProfileRoute";

export const Route = createFileRoute("/products_/$productSlug")({
  loader: async ({ params }) => {
    try {
      return { seo: await getProductHead({ data: { productSlug: params.productSlug } }) };
    } catch {
      return { seo: null };
    }
  },
  head: ({ loaderData, params }) => (loaderData?.seo ? buildPageHead(loaderData.seo) : unavailablePageHead(params.productSlug, `/products/${params.productSlug}`)),
  component: () => {
    const { seo } = getRouteApi("/products_/$productSlug").useLoaderData();
    return <ProductProfileRoute imagery={seo?.imagery} />;
  },
});
