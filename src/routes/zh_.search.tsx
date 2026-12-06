import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { RoomSearch, PageLoadingSkeleton } from "@/app/legacyShell";
import { chinesePublicHead } from "@/lib/chinesePublicHead";

const head = chinesePublicHead({ title: "搜索精选系列 — Maison Affluency", description: "搜索 Maison Affluency 设计师、收藏级家具与精选作品。", path: "/zh/search" });
export const Route = createFileRoute("/zh_/search")({
  head: () => ({ ...head,
    meta: [...head.meta, { name: "robots", content: "noindex, follow" }], }),
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><RoomSearch /></Suspense>,
});
