import { createFileRoute, getRouteApi, notFound } from "@tanstack/react-router";
import ProductProfileRoute from "@/components/seo/ProductProfileRoute";
import { getProductHead } from "@/lib/pageHead.functions";
import { chinesePublicHead } from "@/lib/chinesePublicHead";
import { fetchPublicProductPage } from "@/lib/publicProductPageQuery";
import { queryKeys } from "@/lib/queryKeys";
export const Route = createFileRoute("/zh_/designers_/$slug_/$productSlug")({
  loader: async ({ params, context }) => {
    const [seo] = await Promise.all([
      getProductHead({ data: { designerSlug: params.slug, productSlug: params.productSlug, language: "zh-CN" } }),
      context.queryClient.ensureQueryData({ queryKey: queryKeys.publicProductPage(params.slug, params.productSlug),
        queryFn: () => fetchPublicProductPage(params.slug, params.productSlug), staleTime: 300_000 }),
    ]);
    if (!seo) throw notFound();
    return { seo };
  },
  head: ({ loaderData }) => loaderData?.seo ? chinesePublicHead(loaderData.seo)
    : { meta: [{ title: "作品不可用 — Maison Affluency" }, { name: "robots", content: "noindex, follow" }] },
  component: () => {
    const { seo } = getRouteApi("/zh_/designers_/$slug_/$productSlug").useLoaderData();
    return <ProductProfileRoute imagery={seo?.imagery} />;
  },
});
