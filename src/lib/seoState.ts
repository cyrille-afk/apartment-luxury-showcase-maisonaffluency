import { absoluteUrl } from "@/config/site";

export function slugPageTitle(slug: string): string {
  const label = slug.split("-").filter(Boolean).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
  return `${label || "Collection"} — Maison Affluency`;
}

/** Unknown/failed/restricted records must never inherit the indexable root head. */
export function unavailablePageHead(slug: string, path: string) {
  const title = slugPageTitle(slug);
  return {
    meta: [{ title }, { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: title }, { property: "og:url", content: absoluteUrl(path) }],
  };
}

export function pageRobots({ failed = false, restricted = false }: { failed?: boolean; restricted?: boolean }) {
  return failed || restricted ? "noindex, follow" : "index, follow, max-image-preview:large";
}
