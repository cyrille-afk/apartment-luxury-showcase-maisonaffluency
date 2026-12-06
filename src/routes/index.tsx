import { createFileRoute } from "@tanstack/react-router";
import { absoluteUrl } from "@/config/site";
import { buildPageHead, STATIC_PAGE_HEADS } from "@/lib/pageHead";
import { Index } from "@/app/legacyShell";

export const Route = createFileRoute("/")({
  head: () => ({
    ...buildPageHead(STATIC_PAGE_HEADS.home),
    links: [
      { rel: "alternate", hrefLang: "en", href: absoluteUrl("/") },
      { rel: "alternate", hrefLang: "zh-CN", href: absoluteUrl("/zh") },
      { rel: "alternate", hrefLang: "x-default", href: absoluteUrl("/") },
    ],
  }),
  component: () => (
    <Index />
  ),
});
