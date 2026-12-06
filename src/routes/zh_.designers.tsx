import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { PublicDesigners, PageLoadingSkeleton } from "@/app/legacyShell";
import { chinesePublicHead } from "@/lib/chinesePublicHead";
import { STATIC_PAGE_HEADS } from "@/lib/pageHead";
import { loadChineseCatalogue } from "@/lib/chineseCatalogueLoader";
const head = chinesePublicHead({ ...STATIC_PAGE_HEADS.designers, title: "设计师与工艺坊 — Maison Affluency", description: "探索 Maison Affluency 精选设计师与工艺坊，发现收藏级家具、灯具与当代设计。", path: "/zh/designers" });
export const Route = createFileRoute("/zh_/designers")({
  loader: ({ context }) => loadChineseCatalogue(context.queryClient),
  head: () => ({ ...head, }),
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><PublicDesigners /></Suspense>,
});
