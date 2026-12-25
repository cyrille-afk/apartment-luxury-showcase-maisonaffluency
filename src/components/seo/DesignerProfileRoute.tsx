import { PublicDesignerProfile } from "@/app/legacyShell";
import CatalogueInitialContent from "./CatalogueInitialContent";
import type { CatalogueImagery } from "@/lib/publicCatalogueImagery";
import DesignerTradeInvitation from "./DesignerTradeInvitation";

/** Only a successful public-only loader may supply the initial invitation. */
export function publicInvitationName(seo: { seoTitle: string } | null | undefined): string | null {
  if (!seo) return null;
  const name = seo.seoTitle.replace(/ — (?:Collectible Furniture & Lighting|设计师与精选系列|Desainer & Koleksi Pilihan) \| Maison Affluency$/, "").trim();
  return name !== seo.seoTitle && name ? name : null;
}

export default function DesignerProfileRoute({ seo }: { seo: { seoTitle: string; imagery?: CatalogueImagery } | null | undefined }) {
  const name = publicInvitationName(seo);
  return <>
    {name && <div className="bg-background text-foreground"><div className="mx-auto w-full max-w-[1380px] px-4 md:px-6 pt-[calc(var(--header-h)+1.5rem)]"><DesignerTradeInvitation designerName={name} /></div></div>}
    <CatalogueInitialContent imagery={seo?.imagery} belowInvitation><PublicDesignerProfile invitationRendered={Boolean(name)} /></CatalogueInitialContent>
  </>;
}
