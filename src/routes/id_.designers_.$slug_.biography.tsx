import { createFileRoute, notFound } from "@tanstack/react-router";
import { Suspense } from "react";
import { PublicDesignerBiography, PageLoadingSkeleton } from "@/app/legacyShell";
import { getDesignerHead } from "@/lib/designerSeo.functions";
import { indonesianPublicHead, unavailableIndonesianHead } from "@/lib/indonesianPublicHead";
export const Route = createFileRoute("/id_/designers_/$slug_/biography")({
  loader: async ({ params }) => {
    const seo = await getDesignerHead({ data: { slug: params.slug, language: "id" } });
    if (!seo) throw notFound();
    return { seo };
  },
  head: ({ loaderData, params }) => {
    const seo = loaderData?.seo;
    return seo ? indonesianPublicHead({ title: `${seo.title.split(" — ")[0]} — Profil Lengkap | Maison Affluency`, description: seo.description,
      path: `/id/designers/${params.slug}/biography`, image: seo.image, type: "profile" })
      : unavailableIndonesianHead("Profil desainer tidak tersedia");
  },
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><PublicDesignerBiography /></Suspense>,
});
