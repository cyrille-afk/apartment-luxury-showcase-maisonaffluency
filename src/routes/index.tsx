import { localBusinessScripts } from "@/lib/localBusinessSeo";
import { createFileRoute } from "@tanstack/react-router";
import { publicPageLinks } from "@/lib/publicLocalizedRoutes";
import { buildPageHead, STATIC_PAGE_HEADS } from "@/lib/pageHead";
import { Index } from "@/app/legacyShell";

export const Route = createFileRoute("/")({
  head: () => ({
    ...buildPageHead(STATIC_PAGE_HEADS.home),
    links: publicPageLinks("/"),
    scripts: localBusinessScripts,
  }),
  component: () => (
    <Index />
  ),
});
