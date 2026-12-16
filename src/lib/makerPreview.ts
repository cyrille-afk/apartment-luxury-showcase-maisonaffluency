/** Shared shapes and pure helpers for private maker previews (invited maker teams reviewing their own page). */
export type MakerPreviewComment = {
  id: string; pick_id: string | null; author_email: string; from_staff: boolean;
  body: string; resolved: boolean; created_at: string;
};

export const MAKER_COMMENT_MAX = 2000;

/** Comments for one piece, or the page-level notes when pieceId is null, oldest first. */
export function commentsFor<T extends { pick_id: string | null; created_at: string }>(comments: T[], pieceId: string | null): T[] {
  return comments.filter(comment => comment.pick_id === pieceId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/** Number of notes still waiting on the team: guest notes that are not marked done. */
export function openMakerComments(comments: { from_staff: boolean; resolved: boolean }[]): number {
  return comments.filter(comment => !comment.from_staff && !comment.resolved).length;
}

export type MakerInviteState = "active" | "expired" | "ended";
export function makerInviteState(invite: { status: string; expires_at: string }, now = Date.now()): MakerInviteState {
  if (invite.status !== "active") return "ended";
  return Date.parse(invite.expires_at) <= now ? "expired" : "active";
}

/** Media belongs to the expanded editorial renderer, never the plain-text teaser. */
function isBiographyMediaParagraph(paragraph: string): boolean {
  const url = paragraph.split(/\s*\|\s*/)[0]?.trim() ?? "";
  return /^https?:\/\/\S+\.(?:avif|gif|jpe?g|png|webp)(?:\?\S*)?$/i.test(url)
    || /^https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)[\w-]{11}\S*$/i.test(url)
    || /^https?:\/\/(?:www\.)?vimeo\.com\/\d+\S*$/i.test(url)
    || /^https?:\/\/res\.cloudinary\.com\/.+\/(?:image|video)\/upload\/\S+$/i.test(url);
}

/** Stored biographies carry light markup; previews show plain paragraphs only. */
export function biographyParagraphs(biography: string | null | undefined): string[] {
  return (biography ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, "").replace(/\*\*|__/g, "")
    .split(/\n\s*\n/).map(paragraph => paragraph.replace(/\s+/g, " ").trim()).filter(Boolean)
    .filter(paragraph => !isBiographyMediaParagraph(paragraph));
}

export function validMakerComment(body: string): boolean {
  const length = body.trim().length;
  return length >= 1 && length <= MAKER_COMMENT_MAX;
}

/** Invitations sent before readable addresses carried a 48-character token in the address. */
export function isLegacyMakerPreviewToken(segment: string): boolean {
  return /^[0-9a-f]{48}$/.test(segment);
}
