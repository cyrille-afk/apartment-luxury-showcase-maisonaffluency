/** Per-guest, per-board cookie; each verified email gets its own token. */
export const boardSessionCookieName = (slug: string) => `ma_bs_${slug.replace(/[^a-z0-9]+/gi, "_")}`;

/**
 * Session-only on purpose (no Max-Age/Expires): closing the browser forgets the
 * verified visit, so reopening a private presentation asks for a new code.
 */
export function boardSessionCookie(slug: string, token: string, secure: boolean) {
  return `${boardSessionCookieName(slug)}=${token}; Path=/shared/board; SameSite=Strict${secure ? "; Secure" : ""}`;
}
