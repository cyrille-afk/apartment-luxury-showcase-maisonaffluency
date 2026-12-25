export function pieceImageAlt(piece?: {
  title?: string | null | undefined;
  designerName?: string | null | undefined;
  materials?: string | null | undefined;
  category?: string | null | undefined;
}, language?: "en" | "zh-CN" | "fr" | "id", translate?: (text: string) => string): string;
export function pieceGalleryImageAlt(alt: string, index: number, language?: "en" | "zh-CN" | "fr" | "id"): string;
export function designerImageAlt(designerName: string | null | undefined, language?: "en" | "zh-CN" | "fr" | "id"): string;
