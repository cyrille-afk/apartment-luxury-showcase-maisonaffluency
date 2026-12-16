import { useCallback, useEffect, useState } from "react";

/** Verification belongs to this mounted visit, never to the browser or a saved tab. */
export function usePrivateLinkVisit(slug: string) {
  const [visit, setVisit] = useState({ slug, token: "" });
  const setToken = useCallback((token: string) => setVisit({ slug, token }), [slug]);
  useEffect(() => {
    const clear = () => setVisit({ slug, token: "" });
    clear();
    const restore = (event: PageTransitionEvent) => { if (event.persisted) clear(); };
    window.addEventListener("pagehide", clear);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("pageshow", restore);
    };
  }, [slug]);
  return [visit.slug === slug ? visit.token : "", setToken] as const;
}