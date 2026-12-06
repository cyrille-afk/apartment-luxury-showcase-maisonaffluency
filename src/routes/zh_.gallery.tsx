import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { PublicGallery, PageLoadingSkeleton } from "@/app/legacyShell";
import { chinesePublicHead } from "@/lib/chinesePublicHead";
import { STATIC_PAGE_HEADS } from "@/lib/pageHead";
const head = chinesePublicHead({ ...STATIC_PAGE_HEADS.gallery, title: "空间画廊 — Maison Affluency", description: "按空间探索 Maison Affluency 精选收藏级家具、定制灯具与手工地毯。", path: "/zh/gallery" });
export const Route = createFileRoute("/zh_/gallery")({
  head: () => ({ ...head, }),
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><PublicGallery /></Suspense>,
});
