import { createFileRoute, getRouteApi, notFound } from "@tanstack/react-router";
import ProductProfileRoute from "@/components/seo/ProductProfileRoute";
import { getProductHead } from "@/lib/pageHead.functions";
import { indonesianPublicHead, unavailableIndonesianHead } from "@/lib/indonesianPublicHead";
import { fetchPublicProductPage } from "@/lib/publicProductPageQuery";
import { queryKeys } from "@/lib/queryKeys";
export const Route = createFileRoute("/id_/designers_/$slug_/$productSlug")({
  loader: async ({ params, context }) => {
    const [seo] = await Promise.all([
      getProductHead({ data: { designerSlug: params.slug, productSlug: params.productSlug, language: "id" } }),
      context.queryClient.ensureQueryData({ queryKey: queryKeys.publicProductPage(params.slug, params.productSlug),
        queryFn: () => fetchPublicProductPage(params.slug, params.productSlug), staleTime: 300_000 }),
    ]);
    if (!seo) throw notFound();
    return { seo };
  },
  head: ({ loaderData }) => loaderData?.seo ? indonesianPublicHead(loaderData.seo) : unavailableIndonesianHead("Karya tidak tersedia"),
  component: () => {
    const { seo } = getRouteApi("/id_/designers_/$slug_/$productSlug").useLoaderData();
    return <ProductProfileRoute imagery={seo?.imagery} />;
  },
});
