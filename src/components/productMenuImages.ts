import { pickMatchesCategoryFilter, type FilterablePick } from "@/lib/pickCategoryFilter";

export interface ProductMenuLink { label: string; category: string; subcategory?: string }
export interface ProductMenuCard extends ProductMenuLink { images: string[] }
interface MenuPick extends FilterablePick { image?: string; hoverImage?: string }

/** Resolve each slot independently; never substitute a different typology. */
export function resolveProductMenuCards(links: ProductMenuLink[], picks: MenuPick[]): ProductMenuCard[] {
  return links.map((link) => {
    const images = picks
      .filter((pick) => pickMatchesCategoryFilter(pick, link.category, link.subcategory))
      // Rug hover photos are room scenes whose fixed-height crop can show the
      // furniture instead of the rug, so rug cards use the rug's own photo only.
      .flatMap((pick) => (link.category === "Rugs" ? [pick.image] : [pick.image, pick.hoverImage]))
      .filter((image): image is string => Boolean(image?.trim()))
      .map((image) => image.trim());
    return { ...link, images: [...new Set(images)] };
  });
}

interface ImageRotation {
  pool: string[];
  remaining: number[];
  lastImage?: string;
  visit: number;
  index: number;
}
export type ProductMenuRotationState = Map<string, ImageRotation>;

/** Fisher–Yates shuffle bags expose the entire pool before repeating. */
export function selectProductMenuImages(cards: ProductMenuCard[], visit: number, state: ProductMenuRotationState, random = Math.random) {
  const displayed = new Set<string>();
  return cards.map((card) => {
    const key = `${card.category}:${card.subcategory ?? ""}:${card.label}`;
    let rotation = state.get(key);
    if (!rotation || rotation.pool.length !== card.images.length || rotation.pool.some((image, i) => image !== card.images[i])) {
      rotation = { pool: [...card.images], remaining: [], lastImage: rotation?.lastImage, visit: -1, index: 0 };
      state.set(key, rotation);
    }
    if (rotation.visit !== visit) {
      if (!rotation.remaining.length) {
        rotation.remaining = card.images.map((_, index) => index);
        for (let i = rotation.remaining.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [rotation.remaining[i], rotation.remaining[j]] = [rotation.remaining[j], rotation.remaining[i]];
        }
      }
      // Avoid the last photo and duplicate cards wherever this pool permits it.
      const preferred = rotation.remaining.findIndex((index) => card.images[index] !== rotation.lastImage && !displayed.has(card.images[index]));
      const nonRepeat = rotation.remaining.findIndex((index) => card.images[index] !== rotation.lastImage);
      const position = preferred >= 0 ? preferred : nonRepeat >= 0 ? nonRepeat : 0;
      rotation.index = rotation.remaining.splice(position, 1)[0] ?? 0;
      rotation.lastImage = card.images[rotation.index];
      rotation.visit = visit;
    }
    const image = card.images[rotation.index];
    if (image) displayed.add(image);
    return { ...card, index: rotation.index, image };
  });
}

/** One track per visible card, capped at six, so no slot stays empty. */
export function productMenuColumns(cardCount: number): number {
  return Math.min(6, Math.max(1, cardCount));
}

export function productMenuImageSizes(columns: number): string {
  // Panels span the header: 80px page padding, 224px sidebar, 32px grid
  // offset and 24px gaps. Below lg the grid never exceeds three tracks.
  const narrow = Math.min(3, columns);
  return `(min-width: 1024px) calc((100vw - ${336 + (columns - 1) * 24}px) / ${columns}), calc((100vw - ${336 + (narrow - 1) * 24}px) / ${narrow})`;
}

// Uncropped by the CDN: the fixed-height card frames the photo with object-cover.
const MENU_CARD_WIDTHS = [320, 480, 640, 960, 1280];
export const productMenuCardImage = (url: string, width = 640) =>
  url.replace("/image/upload/", `/image/upload/c_limit,w_${width},q_auto,f_auto/`);
export const productMenuCardSrcSet = (url: string) =>
  url.includes("/image/upload/") ? MENU_CARD_WIDTHS.map((width) => `${productMenuCardImage(url, width)} ${width}w`).join(", ") : undefined;
