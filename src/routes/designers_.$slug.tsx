import { unavailablePageHead } from "@/lib/seoState";
import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import DesignerProfileRoute from "@/components/seo/DesignerProfileRoute";
import { getDesignerHead } from "@/lib/designerSeo.functions";
import { publicPageLinks } from "@/lib/publicLocalizedRoutes";

export const Route = createFileRoute("/designers_/$slug")({
  // Server-rendered per-designer preview tags; a lookup failure must never block the page.
  loader: async ({ params }) => {
    try {
      return { seo: await getDesignerHead({ data: { slug: params.slug } }) };
    } catch {
      return { seo: null };
    }
  },
  head: ({ loaderData, params }) => {
    const seo = loaderData?.seo;
    if (!seo) return unavailablePageHead(params.slug, `/designers/${params.slug}`);
    return {
      links: publicPageLinks(new URL(seo.url).pathname),
      meta: [
        { title: seo.seoTitle },
        { name: "robots", content: "index, follow, max-image-preview:large" },
        { name: "description", content: seo.description },
        { property: "og:type", content: seo.type },
        { property: "og:site_name", content: "Maison Affluency" },
        { property: "og:title", content: seo.title },
        { property: "og:description", content: seo.description },
        { property: "og:url", content: seo.url },
        { property: "og:image", content: seo.image },
        { property: "og:image:secure_url", content: seo.image },
        ...(seo.imageType ? [{ property: "og:image:type", content: seo.imageType }] : []),
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: seo.imageAlt },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: seo.title },
        { name: "twitter:description", content: seo.description },
        { name: "twitter:image", content: seo.image },
      ],
    };
  },
  component: () => {
    const { seo } = getRouteApi("/designers_/$slug").useLoaderData();
    return <DesignerProfileRoute seo={seo} />;
  },
});
