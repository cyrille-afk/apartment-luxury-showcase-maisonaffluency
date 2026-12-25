import { createContext, Suspense, useContext, useEffect, useState, type ReactNode } from "react";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { catalogueImageAlt, catalogueImageObjects, type CatalogueImagery } from "@/lib/publicCatalogueImagery";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import OptimizedImage from "@/components/OptimizedImage";

const InitialGalleryContext = createContext<ReactNode>(null);
export const useCatalogueInitialGallery = () => useContext(InitialGalleryContext);

/** Visible HTML for both visitors and crawlers; replaced by the existing interactive layout once ready. */
export default function CatalogueInitialContent({ imagery, children, belowInvitation = false }: { imagery?: CatalogueImagery | null; children: ReactNode; belowInvitation?: boolean }) {
  const { language, t } = usePublicLanguage();
  const [interactive, setInteractive] = useState(false);
  useEffect(() => setInteractive(true), []);
  if (!imagery?.images.length) return <Suspense fallback={<PageLoadingSkeleton />}>{children}</Suspense>;
  const gallery = <section data-testid="initial-catalogue-gallery" aria-label={imagery.name} className={`mx-auto min-h-dvh max-w-[1380px] px-4 md:px-6 ${belowInvitation ? "pt-6" : "pt-[calc(var(--header-h)+1.5rem)]"} pb-12`}>
    <h1 className="font-display text-3xl text-foreground mb-6">{imagery.name}</h1>
    <div className="grid gap-6 md:grid-cols-2">
      {imagery.images.map((image, index) => <figure key={`${image.src}-${index}`} className="m-0 min-w-0">
        <OptimizedImage src={image.src} alt={catalogueImageAlt(image, language, t)} width={1200} height={1200} priority={index === 0} sizes="(min-width: 768px) 50vw, 100vw" className="w-full aspect-square object-contain" />
      </figure>)}
    </div>
  </section>;
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": catalogueImageObjects(imagery, language, t) }).replace(/</g, "\\u003c");
  return <InitialGalleryContext.Provider value={gallery}>
    <script type="application/ld+json" data-catalogue-images="true" dangerouslySetInnerHTML={{ __html: json }} />
    {interactive ? <Suspense fallback={gallery}>{children}</Suspense> : gallery}
  </InitialGalleryContext.Provider>;
}
