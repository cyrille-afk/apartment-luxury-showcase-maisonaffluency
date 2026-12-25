import { createFileRoute, getRouteApi, notFound } from "@tanstack/react-router";
import DesignerProfileRoute from "@/components/seo/DesignerProfileRoute";
import { getDesignerHead } from "@/lib/designerSeo.functions";
import { indonesianPublicHead, unavailableIndonesianHead } from "@/lib/indonesianPublicHead";
export const Route = createFileRoute("/id_/designers_/$slug")({
  loader: async ({ params }) => {
    const seo = await getDesignerHead({ data: { slug: params.slug, language: "id" } });
    if (!seo) throw notFound();
    return { seo };
  },
  head: ({ loaderData, params }) => {
    const seo = loaderData?.seo;
    return seo ? indonesianPublicHead({ title: seo.seoTitle, description: seo.description,
      path: `/id/designers/${params.slug}`, image: seo.image, type: "profile" })
      : unavailableIndonesianHead("Profil desainer tidak tersedia");
  },
  component: () => {
    const { seo } = getRouteApi("/id_/designers_/$slug").useLoaderData();
    return <DesignerProfileRoute seo={seo} />;
  },
});
