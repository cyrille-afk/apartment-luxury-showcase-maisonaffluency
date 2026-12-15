import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { useCategoryMenuCounts } from "@/hooks/useRoomMenuCounts";
import { catalogueDirectoryCountKey, visibleCatalogueDirectoryLinks } from "./catalogueDirectory";
import { selectProductMenuImages, productMenuImageSizes, type ProductMenuCard, type ProductMenuLink, type ProductMenuRotationState } from "./productMenuImages";
import { seatingCardImage, seatingCardSrcSet } from "./seatingMenuImages";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";

interface Props {
  menu: { key: string; title: string; links: ProductMenuLink[] };
  visit: number;
  rotationState: ProductMenuRotationState;
  cards: ProductMenuCard[];
  onCategoryLink: (category: string, subcategory?: string) => void;
}

export default function ProductCategoryDropdown({ menu, visit, rotationState, cards: pools, onCategoryLink }: Props) {
  const { t } = usePublicLanguage();
  const isSeating = menu.key === "seating";
  const links = menu.links;
  const { data: counts } = useCategoryMenuCounts(links.map((link) => ({ ...link, key: catalogueDirectoryCountKey(link) })));
  const selectedCards = useMemo(() => selectProductMenuImages(pools, visit, rotationState), [pools, visit, rotationState]);
  const visibleLinks = visibleCatalogueDirectoryLinks(links, counts);
  const cards = visibleCatalogueDirectoryLinks(selectedCards, counts);
  const trackImage = (label: string, interaction: "hover" | "click", index: number) => {
    if (isSeating) window.__lovableEvents?.track?.("project.seating_featured_image_interacted", { subcategory: label, interaction, image_index: index });
  };
  return (
    <div data-header-panel data-product-grid-panel={menu.key} className="border-t border-border/40 bg-background">
      <div className="mx-auto flex w-full max-w-[1440px] items-stretch px-10 py-10">
        <div data-product-menu-sidebar data-seating-sidebar={isSeating ? "" : undefined} className="min-h-[220px] w-56 shrink-0 border-r border-border/60 pr-8">
          <div className="mb-5 font-body text-xs font-semibold uppercase tracking-widest text-foreground">{t(menu.title)}</div>
          <div className="flex flex-col gap-0.5">
            {visibleLinks.map((link) => {
              const count = counts?.[catalogueDirectoryCountKey(link)];
              return (
                <Button key={link.label} type="button" variant="ghost"
                  onClick={() => {
                    if (isSeating) window.__lovableEvents?.track?.("project.seating_subcategory_clicked", { subcategory: link.label });
                    onCategoryLink(link.category, link.subcategory);
                  }}
                  className="grid h-auto w-full grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2 whitespace-normal rounded-none px-0 py-1 text-left font-body text-xs font-normal tracking-normal text-muted-foreground transition-colors duration-200 hover:bg-transparent hover:text-foreground focus-visible:outline-hidden">
                  <span className="min-w-0">{t(link.label)}</span>
                  {typeof count === "number" && <span className="shrink-0 text-[10px] tabular-nums opacity-60">{count}</span>}
                </Button>
              );
            })}
          </div>
        </div>
        <div data-product-menu-grid data-seating-grid={isSeating ? "" : undefined} className="grid min-w-0 flex-1 grid-cols-3 gap-5 pl-8 lg:grid-cols-6">
          {cards.map((card) => {
            const { index, image } = card;
            return (
              <Button key={card.label} type="button" variant="ghost"
                onMouseEnter={() => trackImage(card.label, "hover", index)}
                onClick={() => { trackImage(card.label, "click", index); onCategoryLink(card.category, card.subcategory); }}
                className="group flex h-full min-h-[220px] min-w-0 flex-col items-stretch justify-start gap-0 rounded-none p-0 hover:bg-transparent focus-visible:outline-hidden">
                <span className="block min-h-0 w-full flex-1 overflow-hidden bg-accent/30">
                  {image && <img src={seatingCardImage(image)} srcSet={seatingCardSrcSet(image)} sizes={productMenuImageSizes(cards.length)} loading="lazy" decoding="async" width={320} height={400} alt={t(card.label)} className="h-full w-full object-contain transition-opacity duration-500 ease-out group-hover:opacity-90 motion-reduce:transition-none" />}
                </span>
                <span className="flex h-10 shrink-0 items-center justify-center whitespace-normal text-center font-body text-xs font-normal tracking-normal text-muted-foreground transition-colors duration-300 group-hover:text-foreground">{t(card.label)}</span>
              </Button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
