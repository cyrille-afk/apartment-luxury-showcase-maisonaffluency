import { createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { NewIn, PageLoadingSkeleton } from "@/app/legacyShell";
import { chinesePublicHead } from "@/lib/chinesePublicHead";
import { STATIC_PAGE_HEADS } from "@/lib/pageHead";
const head = chinesePublicHead({ ...STATIC_PAGE_HEADS.newIn, title: "新品与精选系列 — Maison Affluency", description: "探索 Maison Affluency 最新设计师、收藏级家具与精选系列。", path: "/zh/new-in" });
export const Route = createFileRoute("/zh_/new-in")({
  head: () => ({ ...head, }),
  component: () => <Suspense fallback={<PageLoadingSkeleton />}><NewIn /></Suspense>,
});
