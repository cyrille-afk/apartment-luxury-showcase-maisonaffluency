import { useEffect } from "react";
import { isProductionHost } from "@/lib/environmentIndexingGuard";
import { pageRobots } from "@/lib/seoState";

/** Mirror into route-owned tags, never append a second title/description via Helmet. */
export default function SEOHead({ title, description, failed = false, restricted = false }: {
  title?: string; description?: string; failed?: boolean; restricted?: boolean;
}) {
  const robots = pageRobots({ failed, restricted });
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    if (title) {
      const previous = document.title;
      document.title = title;
      cleanups.push(() => { if (document.title === title) document.title = previous; });
    }
    const sync = (attribute: "name" | "property", key: string, value: string) => {
      const tags = [...document.head.querySelectorAll<HTMLMetaElement>(`meta[${attribute}="${key}"]`)];
      if (tags.length === 0) {
        const tag = document.createElement("meta");
        tag.setAttribute(attribute, key);
        tag.content = value;
        document.head.appendChild(tag);
        cleanups.push(() => tag.remove());
      } else {
        for (const tag of tags) {
          const previous = tag.content;
          tag.content = value;
          cleanups.push(() => { if (tag.isConnected && tag.content === value) tag.content = previous; });
        }
      }
    };
    if (title) {
      sync("property", "og:title", title);
      sync("name", "twitter:title", title);
    }
    if (description) {
      sync("name", "description", description);
      sync("property", "og:description", description);
      sync("name", "twitter:description", description);
    }
    // Preview remains denied by the environment guard; it must not be weakened.
    if (isProductionHost() || failed || restricted) sync("name", "robots", robots);
    return () => { cleanups.reverse().forEach(cleanup => cleanup()); };
  }, [robots, title, description, failed, restricted]);
  return null;
}
