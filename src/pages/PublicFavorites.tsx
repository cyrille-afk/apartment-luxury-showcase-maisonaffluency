import { usePublicImageAlt } from "@/hooks/usePublicImageAlt";
import { useState, useEffect, useMemo } from "react";
import { FrenchText } from "@/components/FrenchText";
import { CldPicture } from "@/components/ui/CldPicture";
import { Helmet } from "react-helmet-async";
import { Link } from "@/lib/router-compat";
import { ArrowLeft, Heart, Trash2 } from "lucide-react";
import ProductCardDescriptionOverlay from "@/components/ui/ProductCardDescriptionOverlay";
import { motion, AnimatePresence } from "framer-motion";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { supabase } from "@/integrations/supabase/client";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";
import PublicProductLightbox, { type PublicLightboxItem } from "@/components/PublicProductLightbox";
import { useAuth } from "@/hooks/useAuth";
import { useCustomerSavedSync } from "@/hooks/useCustomerSavedSync";
import { customerSavedSync } from "@/lib/customerSavedSync";
import { Button } from "@/components/ui/button";
import {
  FOLDERS_EVENT,
  FAV_EVENT,
  readFolders,
  readAssignments,
  readFavorites,
  removeFavorite as removeSavedFavorite,
  type Folder,
} from "@/lib/favoriteFolders";


const LS_KEY = "public_favorites";

interface FavPick {
  id: string;
  title: string;
  subtitle: string | null;
  image_url: string;
  hover_image_url: string | null;
  materials: string | null;
  materials_description: string | null;
  dimensions: string | null;
  lead_time: string | null;
  origin: string | null;
  description: string | null;
  category: string | null;
  subcategory: string | null;
  pdf_url: string | null;
  pdf_urls?: { label?: string; url: string; filename?: string }[] | null;
  designer_id: string;
  designer_name?: string;
  designer_slug?: string;
  size_variants?: { label?: string; base?: string; top?: string; price_cents?: number }[] | null;
  variant_placeholder?: string | null;
  base_axis_label?: string | null;
  top_axis_label?: string | null;
  gallery_images?: string[] | null;
  variant_image_map?: Record<string, number> | null;
}

const PublicFavorites = () => {
  const imageAlt = usePublicImageAlt();
  const { user, loading: authLoading } = useAuth();
  const savedSync = useCustomerSavedSync();
  const syncLoading = authLoading || savedSync.status === "loading" || savedSync.userId !== (user?.id ?? null);
  const syncError = savedSync.status === "error";
  const [favIds, setFavIds] = useState<string[]>([]);
  const [picks, setPicks] = useState<FavPick[]>([]);
  const [loading, setLoading] = useState(true);
  const [lightboxItem, setLightboxItem] = useState<PublicLightboxItem | null>(null);

  const [folders, setFolders] = useState<Folder[]>([]);
  const [assignments, setAssignments] = useState<Record<string, string[]>>({});
  const [activeFolder, setActiveFolder] = useState<string | null>(null); // null = All

  // Keep folders/assignments in sync with localStorage changes
  useEffect(() => {
    const sync = () => {
      setFolders(readFolders());
      setAssignments(readAssignments());
      try {
        const raw = localStorage.getItem(LS_KEY);
        setFavIds(raw ? JSON.parse(raw) : []);
      } catch { /* noop */ }
    };
    sync();
    window.addEventListener(FOLDERS_EVENT, sync);
    window.addEventListener(FAV_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(FOLDERS_EVENT, sync);
      window.removeEventListener(FAV_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  // Fetch picks data for the favorited IDs
  useEffect(() => {
    if (favIds.length === 0) {
      setPicks([]);
      setLoading(false);
      return;
    }


    const fetchPicks = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("designer_curator_picks_public")
        .select("id, title, subtitle, image_url, hover_image_url, materials, materials_description, dimensions, lead_time, origin, description, category, subcategory, pdf_url, pdf_urls, designer_id, size_variants, variant_placeholder, base_axis_label, top_axis_label, gallery_images, variant_image_map")
        .in("id", favIds);

      if (!data || data.length === 0) {
        setPicks([]);
        setLoading(false);
        return;
      }

      // Fetch designer names
      const designerIds = [...new Set(data.map((p) => p.designer_id).filter((id): id is string => id !== null))];
      const { data: designers } = await supabase
        .from("designers")
        .select("id, name, slug")
        .in("id", designerIds);

      const designerMap = new Map(designers?.map((d) => [d.id, d]) || []);

      const enriched: FavPick[] = data.map((p) => {
        const d = p.designer_id === null ? undefined : designerMap.get(p.designer_id);
        return {
          id: p.id,
          title: p.title!,
          subtitle: p.subtitle,
          image_url: p.image_url!,
          hover_image_url: p.hover_image_url,
          materials: p.materials,
          materials_description: (p as any).materials_description ?? null,
          dimensions: p.dimensions,
          lead_time: (p as any).lead_time ?? null,
          origin: (p as any).origin ?? null,
          description: p.description,
          category: p.category,
          subcategory: p.subcategory,
          pdf_url: p.pdf_url || ((p as any).pdf_urls as any[] | null)?.[0]?.url || null,
          pdf_urls: ((p as any).pdf_urls as any) ?? null,
          designer_id: p.designer_id!,
          designer_name: d?.name || "",
          designer_slug: d?.slug || "",
          size_variants: (p as any).size_variants ?? null,
          variant_placeholder: (p as any).variant_placeholder ?? null,
          base_axis_label: (p as any).base_axis_label ?? null,
          top_axis_label: (p as any).top_axis_label ?? null,
          gallery_images: (p as any).gallery_images ?? null,
          variant_image_map: (p as any).variant_image_map ?? null,
        };
      });

      // Preserve the order the user favorited them
      const orderMap = new Map(favIds.map((id, i) => [id, i]));
      enriched.sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));

      setPicks(enriched);
      setLoading(false);
    };

    fetchPicks();
  }, [favIds]);

  const removeFavorite = (id: string) => {
    if (syncLoading || syncError) return;
    removeSavedFavorite(id);
    setFavIds(readFavorites());
  };

  const clearAll = () => {
    if (syncLoading || syncError) return;
    for (const id of favIds) removeSavedFavorite(id);
    setFavIds([]);
  };

  const lightboxItems: PublicLightboxItem[] = useMemo(
    () =>
      picks.map((p) => ({
        id: p.id,
        title: p.title!,
        subtitle: p.subtitle,
        image_url: p.image_url!,
        hover_image_url: p.hover_image_url,
        brand_name: p.designer_name || "",
        materials: p.materials,
        materials_description: p.materials_description,
        dimensions: p.dimensions,
        lead_time: p.lead_time,
        origin: p.origin,
        description: p.description,
        category: p.category,
        subcategory: p.subcategory,
        pdf_url: p.pdf_url,
        pdf_urls: (p.pdf_urls as any) ?? null,
        slug: (p as any).slug ?? null,
        designer_slug: p.designer_slug || null,
        size_variants: (p as any).size_variants ?? null,
        variant_placeholder: (p as any).variant_placeholder ?? null,
        base_axis_label: (p as any).base_axis_label ?? null,
        top_axis_label: (p as any).top_axis_label ?? null,
        gallery_images: (p as any).gallery_images ?? null,
        variant_image_map: (p as any).variant_image_map ?? null,
      })),
    [picks]
  );

  return (
    <>
      <Helmet>
        <title>{""}<FrenchText text={"My Favorites — Maison Affluency"} />{""}</title>
        <meta name="description" content="Your curated selection of favorite pieces from Maison Affluency." />
      </Helmet>

      <div className="min-h-screen bg-background text-foreground">
        <Navigation />

        <div className="max-w-6xl mx-auto px-4 md:px-12 pt-[var(--header-h)] pb-20">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" />
            <FrenchText text={"Back to Gallery"} />
          </Link>

          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="font-display text-2xl md:text-3xl tracking-wide">{""}<FrenchText text={"My Favorites"} />{""}</h1>
              <p className="text-sm text-muted-foreground mt-1">
                {picks.length} <FrenchText text={picks.length === 1 ? "piece" : "pieces"} />{" "}<FrenchText text={"saved"} />{""}</p>
            </div>
            {picks.length > 0 && (
              <button
                onClick={clearAll}
                disabled={syncLoading || syncError}
                className="text-xs text-muted-foreground hover:text-destructive transition-colors tracking-wide uppercase"
              >
                <FrenchText text={"Clear All"} />
              </button>
            )}
          </div>

          {syncError && <div role="alert" className="mb-6 flex flex-wrap items-center gap-3 border-b border-border pb-4 text-sm text-destructive"><span>{""}<FrenchText text={"We couldn’t reconnect your saved collection. Your existing saves are safe."} />{""}</span><Button variant="outline" size="sm" onClick={() => void customerSavedSync.retry()}>{""}<FrenchText text={"Retry"} />{""}</Button></div>}
          {savedSync.status === "saving" && <p role="status" className="mb-4 text-sm text-muted-foreground">{""}<FrenchText text={"Saving your collection…"} />{""}</p>}

          {/* Folder tabs (Artemest-style) */}
          {(folders.length > 0 || picks.length > 0) && (
            <div className="mb-6 flex flex-wrap gap-2">
              <button
                onClick={() => setActiveFolder(null)}
                className={cn(
                  "px-3 py-1.5 rounded-full font-body text-[11px] uppercase tracking-[0.12em] border transition-colors",
                  activeFolder === null
                    ? "bg-foreground text-background border-foreground"
                    : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/40"
                )}
              >{""}<FrenchText text={"All ("} />{""}{picks.length})
              </button>
              {folders.map((f) => {
                const count = picks.filter((p) => (assignments[p.id] ?? []).includes(f.id)).length;
                const active = activeFolder === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => setActiveFolder(f.id)}
                    className={cn(
                      "px-3 py-1.5 rounded-full font-body text-[11px] uppercase tracking-[0.12em] border transition-colors",
                      active
                        ? "bg-foreground text-background border-foreground"
                        : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/40"
                    )}
                  >
                    {f.name} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {(() => {
            const visiblePicks = activeFolder
              ? picks.filter((p) => (assignments[p.id] ?? []).includes(activeFolder))
              : picks;
            if (loading || syncLoading) {
              return (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="aspect-[3/4] rounded-lg bg-muted animate-pulse" />
                  ))}
                </div>
              );
            }
            if (picks.length === 0) {
              return (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <Heart className="w-12 h-12 text-muted-foreground/30 mb-4" />
                  <h2 className="font-display text-lg tracking-wide mb-2">{""}<FrenchText text={"No favorites yet"} />{""}</h2>
                  <p className="text-sm text-muted-foreground max-w-md">
                    <FrenchText text={"Browse our designers and click the heart icon on any piece to save it here."} />
                  </p>
                  <Link
                    to="/designers"
                    className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                  >
                    <FrenchText text={"Explore Designers"} />
                  </Link>
                </div>
              );
            }
            if (visiblePicks.length === 0) {
              return (
                <div className="flex flex-col items-center justify-center py-20 text-center">
                  <p className="text-sm text-muted-foreground">
                    <FrenchText text={"No pieces in this folder yet. Click the heart on any piece to add it here."} />
                  </p>
                </div>
              );
            }
            return (
              <motion.div
                className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"
                initial="hidden"
                animate="visible"
                variants={{ visible: { transition: { staggerChildren: 0.04 } } }}
              >
                <AnimatePresence>
                  {visiblePicks.map((pick) => (

                  <motion.div
                    key={pick.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.25 }}
                    className="group relative cursor-pointer"
                  >
                    <div
                      className="aspect-[3/4] rounded-lg overflow-hidden bg-muted"
                      onClick={() => {
                        const item = lightboxItems.find((li) => li.id === pick.id);
                        if (item) setLightboxItem(item);
                      }}
                    >
                      <CldPicture
                        src={pick.image_url}
                        alt={imageAlt.piece({ title: pick.title, designerName: pick.designer_name, materials: pick.materials, category: pick.subcategory || pick.category })}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                      <ProductCardDescriptionOverlay description={pick.description} />
                    </div>

                    {/* Remove button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeFavorite(pick.id);
                      }}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                      title="Remove from favorites"
                      disabled={syncLoading || syncError}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <div className="mt-2 px-0.5">
                      <p className="font-display text-xs tracking-wide truncate">{pick.title}</p>
                      {pick.designer_name && (
                        <Link
                          to={`/designers/${pick.designer_slug}`}
                          className="text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {pick.designer_name}
                        </Link>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
            );
          })()}
        </div>


        <Footer />
      </div>

      <PublicProductLightbox
        product={lightboxItem}
        allPicks={lightboxItems}
        onClose={() => setLightboxItem(null)}
        onSelectRelated={(item) => setLightboxItem(item)}
      />
    </>
  );
};

export default PublicFavorites;
