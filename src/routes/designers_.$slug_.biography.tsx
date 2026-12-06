import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { PageLoadingSkeleton, PublicDesignerBiography } from "@/app/legacyShell";
import { getDesignerHead } from "@/lib/designerSeo.functions";
import { publicLanguageLinks } from "@/lib/publicLocalizedRoutes";

export const Route = createFileRoute("/designers_/$slug_/biography")({
  loader: async ({ params }) => ({ seo: await getDesignerHead({ data: { slug: params.slug } }) }),
  head: ({ params, loaderData }) => {
    const name = loaderData?.seo?.title.split(" — ")[0] || params.slug;
    const title = `${name} — Portrait | Maison Affluency`;
    const description = `The full portrait of ${name}: history, craftsmanship and the studio's design philosophy.`;
    return { links: publicLanguageLinks(`/designers/${params.slug}/biography`), meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ] };
  },
  component: () => (
    <Suspense fallback={<PageLoadingSkeleton />}><PublicDesignerBiography /></Suspense>
  ),
});
