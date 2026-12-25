import { designerImageAlt, pieceGalleryImageAlt, pieceImageAlt } from "./imageAlt";
import type { PublicLanguage } from "./publicLanguage";

export interface CatalogueImage {
  src: string;
  title: string;
  designerName: string;
  materials?: string | null;
  category?: string | null;
  portrait?: boolean;
  view?: number;
}
export interface CatalogueImagery { name: string; images: CatalogueImage[] }
export const isCataloguePhoto = (src: unknown): src is string => typeof src === "string" && /^https:\/\//i.test(src) && !/\.(?:mp4|webm|mov|pdf)(?:[?#]|$)/i.test(src) && !/(?:youtube\.com|youtu\.be|vimeo\.com)/i.test(src);

/** Preserve the product page's recorded gallery order, including its final logo. */
export function productImagery(pick: { title: string; image_url?: string | null; hover_image_url?: string | null; gallery_images?: string[] | null; materials?: string | null; materials_description?: string | null; category?: string | null; subcategory?: string | null }, maker: string): CatalogueImagery {
  const gallery = (pick.gallery_images ?? []).filter(isCataloguePhoto);
  const sources = gallery.length ? gallery : [...new Set([pick.image_url, pick.hover_image_url].filter(isCataloguePhoto))];
  return { name: pick.title, images: sources.map((src, view) => ({ src, title: pick.title, designerName: maker, materials: pick.materials || pick.materials_description, category: pick.subcategory || pick.category, view })) };
}
export function catalogueImageAlt(image: CatalogueImage, language: PublicLanguage, translate: (s: string) => string): string {
  return image.portrait ? designerImageAlt(image.designerName, language)
    : pieceGalleryImageAlt(pieceImageAlt(image, language, translate), image.view ?? 0, language);
}
export function catalogueImageObjects(imagery: CatalogueImagery, language: PublicLanguage, translate: (s: string) => string) {
  return imagery.images.map(image => ({ "@type": "ImageObject", url: image.src, contentUrl: image.src,
    caption: catalogueImageAlt(image, language, translate), creator: { "@type": "Organization", name: image.designerName },
    copyrightHolder: { "@type": "Organization", name: "Maison Affluency" }, creditText: "Maison Affluency" }));
}
