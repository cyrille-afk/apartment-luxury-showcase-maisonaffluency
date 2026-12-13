import { normalizeBrandToParent } from "@/lib/brandNormalization";

type Card = { brand_name: string; product_name: string; image_url?: string | null; reedition_by?: string | null };

const fold = (value: string | null | undefined) =>
  (value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

const brandKey = (brand: string) => fold(normalizeBrandToParent(brand));
const nameKey = (card: Card) => `${brandKey(card.brand_name)}::${fold(card.product_name)}`;

/** Photo identity: the file name, ignoring host, transformations and query. */
export const imageFileKey = (url: string | null | undefined) =>
  ((url || "").split("?")[0] ?? "").split("/").pop()?.toLowerCase() ?? "";

/**
 * Hardcoded cards that the database has since renamed: same photo, different
 * title, filed under the same maker or under the house that edits the live
 * designer's piece. The live record is the edited truth, so the hardcoded card
 * is dropped instead of showing the piece twice.
 */
export function isRenamedStaticDuplicate(staticCard: Card, liveCards: readonly Card[]): boolean {
  const file = imageFileKey(staticCard.image_url);
  if (!file) return false;
  const brand = brandKey(staticCard.brand_name);
  const key = nameKey(staticCard);
  let samePhoto = false;
  for (const live of liveCards) {
    const sameMaker = brandKey(live.brand_name) === brand;
    if (sameMaker && nameKey(live) === key) return false; // merges by name as before
    const sameHouse = !!live.reedition_by && brandKey(live.reedition_by) === brand;
    if ((sameMaker || sameHouse) && imageFileKey(live.image_url) === file) samePhoto = true;
  }
  return samePhoto;
}
