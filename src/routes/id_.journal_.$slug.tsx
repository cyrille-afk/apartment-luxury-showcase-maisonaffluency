import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { JournalArticle, PageLoadingSkeleton } from "@/app/legacyShell";
import { getJournalHead } from "@/lib/pageHead.functions";
import { indonesianPublicHead, unavailableIndonesianHead } from "@/lib/indonesianPublicHead";
export const Route = createFileRoute("/id_/journal_/$slug")({
  loader: async ({ params }) => {
    try {
      return { seo: await getJournalHead({ data: { slug: params.slug } }) };
    } catch {
      return { seo: null };
    }
  },
  head: ({ loaderData, params }) => loaderData?.seo
    ? indonesianPublicHead({ ...loaderData.seo, path: `/id/journal/${params.slug}`,
      description: `${loaderData.seo.title.replace(/ — Maison Affluency$/, "")} — kisah desain dan wawasan kurasi dari Jurnal Maison Affluency.` })
    : unavailableIndonesianHead("Artikel tidak tersedia"),
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><JournalArticle /></Suspense>,
});
