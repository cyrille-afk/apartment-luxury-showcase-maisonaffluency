import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import DesignerProfileRoute from "@/components/seo/DesignerProfileRoute";
import { loadChineseDesigner } from "@/lib/chineseDesignerLoader";
import { chinesePublicHead } from "@/lib/chinesePublicHead";
export const Route = createFileRoute("/zh_/designers_/$slug")({
  loader: ({ params, context }) => loadChineseDesigner(params.slug, context.queryClient),
  head: ({ loaderData, params }) => {
    const seo = loaderData?.seo;
    return seo ? chinesePublicHead({ title: seo.seoTitle, description: seo.description,
      path: `/zh/designers/${params.slug}`, image: seo.image, type: "profile" })
      : { meta: [{ title: "设计师档案不可用 — Maison Affluency" }, { name: "robots", content: "noindex, follow" }] };
  },
  component: () => {
    const { seo } = getRouteApi("/zh_/designers_/$slug").useLoaderData();
    return <DesignerProfileRoute seo={seo} />;
  },
});
