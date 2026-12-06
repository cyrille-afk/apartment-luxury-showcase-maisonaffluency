import { buildPageHead, type PageHeadInput } from "./pageHead";
import { absoluteUrl } from "@/config/site";

export function chinesePublicHead(input: PageHeadInput) {
  const head = buildPageHead(input);
  return { ...head,
    meta: [...head.meta, { property: "og:locale", content: "zh_CN" }, { httpEquiv: "Content-Language", content: "zh-CN" }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify({
      "@context": "https://schema.org", "@type": "WebPage", name: input.title,
      description: input.description, url: absoluteUrl(input.path), inLanguage: "zh-CN",
    }) }],
  };
}