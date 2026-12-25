/**
 * Single source of truth for the production origin.
 *
 * Every canonical, sitemap <loc>, structured-data URL and share link must be
 * built from this constant. Staging hosts (*.lovable.app), localhost and the
 * other aliases are never allowed to leak into emitted SEO URLs.
 * The approved SEO origin is non-www; the primary-domain setting must match.
 */
export const BASE_URL = "https://maisonaffluency.com";

/** Build an absolute production URL from an internal route path. */
export function absoluteUrl(pathname: string): string {
  if (/^https?:\/\//.test(pathname) && !/^https?:\/\/(?:www\.)?maisonaffluency\.com(?:[/?#]|$)/.test(pathname)) return pathname;
  const internal = pathname.replace(/^https?:\/\/(?:www\.)?maisonaffluency\.com/, "").split(/[?#]/)[0] || "/";
  const path = internal.startsWith("/") ? internal : `/${internal}`;
  // Strip any trailing slash (except the root) so bots never bounce through a
  // redirect between /designers/ and /designers.
  const clean = path.length > 1 ? path.replace(/\/+$/, "") : "/";
  return `${BASE_URL}${clean}`;
}
