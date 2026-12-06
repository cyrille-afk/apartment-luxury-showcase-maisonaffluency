import { createFileRoute } from "@tanstack/react-router";
import { absoluteUrl } from "@/config/site";
import { buildPageHead, STATIC_PAGE_HEADS } from "@/lib/pageHead";
import { Index } from "@/app/legacyShell";

const head = buildPageHead(STATIC_PAGE_HEADS.homeZh);

export const Route = createFileRoute("/zh")({
  head: () => ({
    ...head,
    meta: [...head.meta, { property: "og:locale", content: "zh_CN" }],
    links: [
      { rel: "alternate", hrefLang: "en", href: absoluteUrl("/") },
      { rel: "alternate", hrefLang: "zh-CN", href: absoluteUrl("/zh") },
      { rel: "alternate", hrefLang: "x-default", href: absoluteUrl("/") },
    ],
  }),
  component: () => <Index />,
});
