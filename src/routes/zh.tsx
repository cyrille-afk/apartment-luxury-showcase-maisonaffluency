import { createFileRoute } from "@tanstack/react-router";
import { publicPageLinks } from "@/lib/publicLocalizedRoutes";
import { buildPageHead, STATIC_PAGE_HEADS } from "@/lib/pageHead";
import { Index } from "@/app/legacyShell";

const head = buildPageHead(STATIC_PAGE_HEADS.homeZh);

export const Route = createFileRoute("/zh")({
  head: () => ({
    ...head,
    meta: [...head.meta, { property: "og:locale", content: "zh_CN" }],
    links: publicPageLinks("/zh"),
  }),
  component: () => <Index />,
});
