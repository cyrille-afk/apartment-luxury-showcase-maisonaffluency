import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { usePublishedMakerCount } from "@/hooks/usePublishedMakerCount";
import { useState, useEffect, useCallback, useRef } from "react";
import { Helmet } from "react-helmet-async";
import { ShoppingCart, MapPin, Grid3X3, Search } from "lucide-react";
import { useSearchParams, useNavigate } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import QuoteDrawer from "@/components/trade/QuoteDrawer";
import Gallery from "@/components/Gallery";
import VisualSearchPanel from "@/components/trade/VisualSearchPanel";
import ShowroomDesignerDirectory from "@/components/trade/ShowroomDesignerDirectory";
import { cn } from "@/lib/utils";
import GallerySkeleton from "@/components/trade/GallerySkeleton";
import { Button } from "@/components/ui/button";
import { createActiveDraftQuote, fetchScopedDraftQuotes, rememberActiveQuoteId } from "@/lib/activeProjectId";

interface DraftQuote {
  id: string;
  created_at: string;
}

type ViewTab = "gallery" | "designers" | "search";

const TradeShowroom = () => {
  const frenchCopy = useFrenchCopy();
  const makerCount = usePublishedMakerCount();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [activeTab, setActiveTab] = useState<ViewTab>(
    tabParam === "designers"
      ? "designers"
      : tabParam === "search"
        ? "search"
        : "gallery",
  );

  const [draftQuotes, setDraftQuotes] = useState<DraftQuote[]>([]);
  const [activeQuoteId, setActiveQuoteId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerRefreshKey, setDrawerRefreshKey] = useState(0);

  // Fetch draft quotes — scoped to the active project or the current session quote.
  useEffect(() => {
    if (!user) return;
    const fetchDrafts = async () => {
      const drafts = await fetchScopedDraftQuotes(user.id);
      setDraftQuotes(drafts);
      setActiveQuoteId(drafts.length > 0 ? drafts[0].id : null);
    };
    fetchDrafts();
  }, [user]);


  const addProductToQuote = useCallback(
    async (
      product: {
        product_name: string;
        designer_name: string | null;
        product_image_url: string | null;
        materials: string | null;
        dimensions: string | null;
      },
      quoteId: string,
    ) => {
      if (!user) return;
      const { error } = await supabase.rpc("add_gallery_product_to_quote", {
        _user_id: user.id,
        _quote_id: quoteId,
        _product_name: product.product_name,
        _brand_name: product.designer_name || "Unknown",
        _category: "",
        _image_url: product.product_image_url || undefined,
        _dimensions: product.dimensions || undefined,
        _materials: product.materials || undefined,
        _quantity: 1,
      });
      if (error) {
        toast({ title: frenchCopy("Error"), description: error.message, variant: "destructive" });
      } else {
        setDrawerRefreshKey((k) => k + 1);
        setDrawerOpen(true);
        toast({
          title: frenchCopy("Added to quote"),
          description: `${product.product_name} added to QU-${quoteId.slice(0, 6).toUpperCase()}`,
        });
      }
    },
    [user, toast],
  );

  const handleHotspotAddToQuote = useCallback(
    async (product: {
      product_name: string;
      designer_name: string | null;
      product_image_url: string | null;
      materials: string | null;
      dimensions: string | null;
    }) => {
      if (!user) return;

      if (activeQuoteId) {
        await addProductToQuote(product, activeQuoteId);
      } else {
        const { data, error } = await createActiveDraftQuote(user.id);

        if (error || !data) {
          toast({ title: frenchCopy("Error creating quote"), description: error?.message, variant: "destructive" });
          return;
        }
        const newQuote = data as DraftQuote;
        setDraftQuotes((prev) => [newQuote, ...prev]);
        setActiveQuoteId(newQuote.id);
        await addProductToQuote(product, newQuote.id);
      }
    },
    [user, activeQuoteId, addProductToQuote, toast],
  );

  const handleQuoteCreated = useCallback((quote: { id: string; created_at: string }) => {
    rememberActiveQuoteId(quote.id);
    setDraftQuotes((prev) => [quote, ...prev]);
    setActiveQuoteId(quote.id);
  }, []);

  return (
    <>
      <Helmet>
        <title>The Collection — Trade Portal — Maison Affluency</title>
      </Helmet>
      <div className="w-full">
        {/* Editorial header: pure white, no banner */}
        <div data-felix-collection-header className="bg-background py-14 md:py-20 lg:py-24">
          <div className="flex items-start justify-between gap-6">
            <div>
              <h1 data-felix-target="collection-overview" className="font-display text-3xl md:text-4xl lg:text-5xl font-light text-foreground tracking-tight">
                <FrenchText text={"The Collection"} /></h1>
              <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-muted-foreground/70 mt-4">
                <FrenchText text={"A MATRICULATED INDEX OF "} />{makerCount ?? "…"} <FrenchText text={" COLLECTIBLE DESIGNERS, ATELIERS, AND CURATED RESIDENTIAL GALLERIES."} /></p>
            </div>
            <button data-trade-sensitive
              onClick={() => setDrawerOpen(true)}
              className="shrink-0 p-2 border border-border rounded-md text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors"
              title={frenchCopy("View active quote")}
            >
              <ShoppingCart className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Sub-header workspace navigation */}
        <div data-felix-collection-tabs className="sticky top-14 md:top-16 z-10 -mx-4 md:-mx-8 lg:-mx-12 mb-10 flex flex-wrap items-center gap-x-8 gap-y-2 border-b border-border bg-background/95 px-4 md:px-8 lg:px-12 pb-3 pt-3 backdrop-blur-sm">
          {([
            { id: "gallery", label: "Interactive Gallery", Icon: MapPin },
            { id: "designers", label: "Designers & Ateliers", Icon: Grid3X3 },
            { id: "search", label: "Visual Search", Icon: Search },
          ] as const).map(({ id, label, Icon }) => (
            <Button
              variant="ghost"
              key={id}
              data-felix-collection-tab={id}
              data-felix-target={id === "gallery" || id === "designers" ? "collection-overview" : undefined}
              onClick={() => setActiveTab(id)}
              className={cn(
                "h-auto rounded-none p-0 flex items-center gap-2 font-body text-[13px] leading-[16.5px] uppercase tracking-[0.15em] transition-colors hover:bg-transparent",
                activeTab === id
                  ? "font-medium text-foreground underline decoration-foreground underline-offset-[10px]"
                  : "text-muted-foreground/70 hover:text-foreground",
              )}
            >
              <Icon className="h-3 w-3" />
              {label}
            </Button>
          ))}
        </div>

        {/* Tab content */}
        {activeTab === "gallery" ? (
          <GalleryWithSkeleton>
            <Gallery onHotspotAddToQuote={handleHotspotAddToQuote} hideIntro />
          </GalleryWithSkeleton>
        ) : activeTab === "designers" ? (
          <ShowroomDesignerDirectory
            onSelectDesigner={(designer) => {
              navigate(`/trade/gallery/${designer.slug}`, {
                state: { from: "/trade/the-collection?tab=designers" },
              });
            }}
          />
        ) : (
          <VisualSearchPanel />
        )}
      </div>

      <div data-trade-sensitive><QuoteDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        quoteId={activeQuoteId}
        refreshKey={drawerRefreshKey}
      /></div>
    </>
  );
};

/** Overlays the skeleton until the first gallery photo has painted, then fades it out. */
const GalleryWithSkeleton = ({ children }: { children: React.ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const started = Date.now();
    const id = window.setInterval(() => {
      const imgs = ref.current?.querySelectorAll("img") ?? [];
      const loaded = Array.from(imgs).some((i) => i.complete && i.naturalWidth > 0);
      if (loaded || Date.now() - started > 8000) {
        setReady(true);
        window.clearInterval(id);
        window.dispatchEvent(new Event("resize")); // let the tour re-measure its target
      }
    }, 100);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="relative">
      <div ref={ref} className={cn("transition-opacity duration-500", ready ? "opacity-100" : "opacity-0")}>
        {children}
      </div>
      <div
        aria-hidden={ready}
        className={cn(
          "absolute inset-x-0 top-0 transition-opacity duration-500",
          ready ? "pointer-events-none opacity-0" : "opacity-100",
        )}
      >
        <GallerySkeleton />
      </div>
    </div>
  );
};

export default TradeShowroom;
