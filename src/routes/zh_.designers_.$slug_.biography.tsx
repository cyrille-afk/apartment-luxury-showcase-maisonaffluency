import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { PublicDesignerBiography, PageLoadingSkeleton } from "@/app/legacyShell";
import { loadChineseDesigner } from "@/lib/chineseDesignerLoader";
import { chinesePublicHead } from "@/lib/chinesePublicHead";
export const Route = createFileRoute("/zh_/designers_/$slug_/biography")({
  loader: ({ params, context }) => loadChineseDesigner(params.slug, context.queryClient),
  head: ({ loaderData, params }) => {
    const seo = loaderData?.seo;
    return seo ? chinesePublicHead({ title: `${seo.title.split(" — ")[0]} — 完整设计师档案 | Maison Affluency`, description: seo.description,
      path: `/zh/designers/${params.slug}/biography`, image: seo.image, type: "profile" })
      : { meta: [{ title: "设计师档案不可用 — Maison Affluency" }, { name: "robots", content: "noindex, follow" }] };
  },
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><PublicDesignerBiography /></Suspense>,
});
