import { buildPageHead, type PageHeadInput } from "./pageHead";
import { absoluteUrl } from "@/config/site";

/** Server-rendered head for /id pages: Indonesian locale tags plus a WebPage record in Indonesian. */
export function indonesianPublicHead(input: PageHeadInput, options: { noindex?: boolean } = {}) {
  const head = buildPageHead(input);
  return { ...head,
    meta: [...head.meta, { property: "og:locale", content: "id_ID" }, { httpEquiv: "Content-Language", content: "id" },
      ...(options.noindex ? [{ name: "robots", content: "noindex, follow" }] : [])],
    scripts: [{ type: "application/ld+json", children: JSON.stringify({
      "@context": "https://schema.org", "@type": "WebPage", name: input.title,
      description: input.description, url: absoluteUrl(input.path), inLanguage: "id",
    }) }],
  };
}

export const unavailableIndonesianHead = (title: string) =>
  ({ meta: [{ title: `${title} — Maison Affluency` }, { name: "robots", content: "noindex, follow" }] });
