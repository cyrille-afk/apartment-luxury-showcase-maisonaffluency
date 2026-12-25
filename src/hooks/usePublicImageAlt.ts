import { useMemo } from "react";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { designerImageAlt, pieceGalleryImageAlt, pieceImageAlt } from "@/lib/imageAlt";

type PieceAltInput = NonNullable<Parameters<typeof pieceImageAlt>[0]>;

/** Curatorial image descriptions in the visitor's language, with recorded metadata as the fallback. */
export function usePublicImageAlt() {
  const { language, t } = usePublicLanguage();
  return useMemo(() => ({
    piece: (piece: PieceAltInput) => pieceImageAlt(piece, language, t),
    view: (alt: string, index: number) => pieceGalleryImageAlt(alt, index, language),
    designer: (name: string | null | undefined) => designerImageAlt(name, language),
  }), [language, t]);
}
