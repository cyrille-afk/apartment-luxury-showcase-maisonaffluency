import { ROOM_PREVIEW_SCENES } from "@/lib/roomPreviewScenes";
import ProductCategoryDropdown from "@/components/ProductCategoryDropdown";
import AllCategoriesDropdown from "@/components/AllCategoriesDropdown";
import NavigationBackdrop from "@/components/NavigationBackdrop";
import { WA_ICON_PATH } from "@/components/WhatsAppShareButton";
import { CATALOGUE_DIRECTORY_COUNT_ENTRIES } from "@/components/catalogueDirectory";
import { resolveProductMenuCards, selectProductMenuImages, type ProductMenuCard, type ProductMenuRotationState } from "@/components/productMenuImages";
import { nextProductMenuImages, warmProductMenuImages } from "@/components/productMenuPreload";
import { PRODUCT_NAV, type ProductNavKey } from "@/components/productNavigation";
import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from "react";
import { Link, useNavigate, useLocation } from "@/lib/router-compat";
import { Menu, X, Crown, Search, ChevronDown, ChevronRight, ChevronLeft, Calendar, MessageCircle, Mail, LayoutGrid, Image, Palette, Gem, Briefcase, BookOpen, Heart, Pin, User, LogIn, UserPlus, LogOut } from "lucide-react";
import TradeServicesRequestModal from "@/components/trade/TradeServicesRequestModal";
import { useWishlist } from "@/contexts/WishlistContext";
import { useCompare } from "@/contexts/CompareContext";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { trackCTA } from "@/lib/analytics";
import { deferHashScrollUntilSheetClosed } from "@/lib/mobileHashNavigation";
import { scrollToSection } from "@/lib/scrollToSection";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  SignOutConfirmDialog,
  useSignOutConfirmation,
} from "@/components/trade/SignOutConfirmDialog";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { CATEGORY_ORDER, SUBCATEGORY_MAP } from "@/lib/productTaxonomy";
import { categoryUrl } from "@/lib/categorySlugs";
import livingRoomAmbientAsset from "@/assets/living-room-hero.jpg.asset.json";
import diningRoomAmbientAsset from "@/assets/dining-room.jpg.asset.json";
import intimateDiningAmbientAsset from "@/assets/intimate-dining.jpg.asset.json";
import calmingBedroomAmbientAsset from "@/assets/master-suite.jpg.asset.json";
import { useRoomPreviewScene, useWarmRoomPreviewScenes } from "@/hooks/useRoomPreviewScene";
import type { RoomPreviewScene } from "@/lib/roomPreviewScenes";
import { useDbCuratorPicks, useMasterCatalogRawCount } from "@/hooks/useDbCuratorPicks";
import { useRoomMenuCounts, useCategoryMenuCounts } from "@/hooks/useRoomMenuCounts";
import type { RoomSlug } from "@/lib/roomCategories";
import { preloadImage } from "@/lib/curatorPickPreload";
// Interaction-only surfaces: loaded on demand so the header does not drag the
// auth/OAuth + hover-preview code into the first-paint bundle.
const AuthGateDialog = React.lazy(() => import("@/components/AuthGateDialog"));
const GalleryDetailsFloatingNav = React.lazy(() => import("@/components/GalleryDetailsFloatingNav"));

// useFeaturedPublicDocument import removed — AD free-download flow discontinued.
import ShippingDestinationSwitcher from "@/components/ShippingDestinationSwitcher";
import CartNavButton from "@/components/CartNavButton";
import PublicLanguageSwitcher from "@/components/PublicLanguageSwitcher";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { isPublicHomePath } from "@/lib/publicLanguage";
import { englishPublicPath } from "@/lib/publicLocalizedRoutes";

const livingRoomAmbient = livingRoomAmbientAsset.url;
const diningRoomAmbient = diningRoomAmbientAsset.url;
const intimateDiningAmbient = intimateDiningAmbientAsset.url;
const calmingBedroomAmbient = calmingBedroomAmbientAsset.url;
const DESKTOP_PRODUCT_ORDER: ProductNavKey[] = ["furniture", "seating", "tables", "lighting", "rugs", "storage", "decor", "rooms"];
const desktopProductMenus = DESKTOP_PRODUCT_ORDER.flatMap((key) => PRODUCT_NAV.filter((menu) => menu.key === key));

const logoIcon = cloudinaryUrl("affluency-logo-icon_mpchum", { width: 200, quality: "auto", crop: "fill" });

type RoomNavKey = "living" | "dining" | "bedroom" | "lighting" | "office" | "decor";

interface RoomNavCategory {
  label: string;
  category: string;
  subcategories: string[];
}

const roomNavigation: Record<RoomNavKey, RoomNavCategory[]> = {
  living: [
    { label: "Seating", category: "Seating", subcategories: ["Sofas", "Armchairs", "Chairs", "Daybeds & Benches", "Ottomans & Stools"] },
    { label: "Tables", category: "Tables", subcategories: ["Coffee Tables", "Side Tables", "Consoles"] },
    { label: "Storage", category: "Storage", subcategories: ["Buffets, Cabinets And Sideboards", "Bookcases", "Bars"] },
    { label: "Lighting", category: "Lighting", subcategories: ["Floor Lights", "Table Lights", "Wall Lights", "Ceiling Lights"] },
    { label: "Rugs", category: "Rugs", subcategories: ["Hand-Knotted Rugs", "Hand-Tufted Rugs", "Hand-Woven Rugs"] },
    { label: "Décor", category: "Décor", subcategories: ["Mirrors", "Decorative Objects", "Cushions & Throws", "Vases & Vessels"] },
  ],
  dining: [
    { label: "Dining Tables", category: "Tables", subcategories: ["Dining Tables"] },
    { label: "Dining Seating", category: "Seating", subcategories: ["Chairs", "Ottomans & Stools"] },
    { label: "Sideboards & Bars", category: "Storage", subcategories: ["Buffets, Cabinets And Sideboards", "Bars"] },
    { label: "Lighting", category: "Lighting", subcategories: ["Ceiling Lights", "Wall Lights", "Table Lights"] },
    { label: "Tableware", category: "Décor", subcategories: ["Tableware & Linens", "Candle Holders", "Vases & Vessels"] },
    { label: "Rugs", category: "Rugs", subcategories: ["Hand-Knotted Rugs", "Hand-Tufted Rugs", "Hand-Woven Rugs"] },
  ],
  bedroom: [
    { label: "Beds", category: "Bedroom", subcategories: ["Beds", "Bedding", "Sofa-Beds"] },
    { label: "Bedside Tables", category: "Bedroom", subcategories: ["Bedside Tables"] },
    { label: "Bedroom Seating", category: "Seating", subcategories: ["Armchairs", "Daybeds & Benches", "Ottomans & Stools"] },
    { label: "Storage", category: "Storage", subcategories: ["Buffets, Cabinets And Sideboards", "Bookcases"] },
    { label: "Lighting", category: "Lighting", subcategories: ["Table Lights", "Wall Lights", "Floor Lights"] },
    { label: "Textiles & Décor", category: "Décor", subcategories: ["Cushions & Throws", "Mirrors", "Decorative Objects"] },
  ],
  office: [
    { label: "Desks", category: "Tables", subcategories: ["Desks"] },
    { label: "Office Seating", category: "Seating", subcategories: ["Office Chairs", "Armchairs"] },
    { label: "Storage", category: "Storage", subcategories: ["Bookcases", "Buffets, Cabinets And Sideboards"] },
    { label: "Lighting", category: "Lighting", subcategories: ["Table Lights", "Floor Lights"] },
    { label: "Rugs", category: "Rugs", subcategories: ["Hand-Knotted Rugs", "Hand-Woven Rugs"] },
  ],
  lighting: [
    { label: "Ceiling Lights", category: "Lighting", subcategories: ["Ceiling Lights"] },
    { label: "Wall Lights", category: "Lighting", subcategories: ["Wall Lights"] },
    { label: "Table Lights", category: "Lighting", subcategories: ["Table Lights"] },
    { label: "Floor Lights", category: "Lighting", subcategories: ["Floor Lights"] },
    { label: "Bathroom Lights", category: "Lighting", subcategories: ["Bathroom Lights"] },
    { label: "Outdoor Lights", category: "Lighting", subcategories: ["Outdoor Lights"] },
  ],
  decor: [],
};

// Decor mega-menu reads the canonical Décor subcategories (13) from the shared taxonomy.
const DECOR_SUBCATEGORIES = SUBCATEGORY_MAP["Décor"] ?? [];
const DECOR_COLUMNS: string[][] = (() => {
  // Balanced 7 / 6 split for 13 items (2 columns beside the photo panel).
  const cols = 2;
  const base = Math.floor(DECOR_SUBCATEGORIES.length / cols);
  const extra = DECOR_SUBCATEGORIES.length % cols;
  const out: string[][] = [];
  let i = 0;
  for (let c = 0; c < cols; c++) {
    const n = base + (c < extra ? 1 : 0);
    out.push(DECOR_SUBCATEGORIES.slice(i, i + n));
    i += n;
  }
  return out;
})();

const roomFlyouts: Partial<Record<RoomNavKey, { label: string; slug: string }[]>> = {
  living: [{ label: "Living Rooms", slug: "living-room" }],
  office: [{ label: "Office", slug: "office" }],
  dining: [{ label: "Dining", slug: "dining-room" }],
  bedroom: [{ label: "Bedroom", slug: "bedroom" }],
};


const roomAmbientImages: Record<RoomNavKey, { src: string; alt: string }> = {
  living: { src: livingRoomAmbient, alt: "Sculptural furniture in an architectural living room" },
  dining: { src: intimateDiningAmbient, alt: "Intimate dining setting with collectible furniture" },
  bedroom: { src: calmingBedroomAmbient, alt: "Calming bedroom with layered natural materials" },
  lighting: { src: diningRoomAmbient, alt: "Refined dining room with collectible furniture and sculptural lighting" },
  decor: { src: "https://res.cloudinary.com/dif1oamtj/image/upload/v1774842687/IMG_2397-resized_rufbef.jpg", alt: "Curated décor objects and wall art" },
  office: ROOM_PREVIEW_SCENES.office.previewImage,
};

// Download the three room photographs together, rather than waiting for each
// dropdown to mount its own image after the visitor moves across the nav.
const preloadRoomMenuPhotos = () => {
  void Promise.all(
    (["living", "dining", "bedroom", "office"] as const).map((room) =>
      preloadImage(roomAmbientImages[room].src, "low"),
    ),
  );
};

// Coordinates are percentages of the displayed, centre-cropped preview frame.
// Scene data is shared with the Room Experience landing page via
// src/lib/roomPreviewScenes.ts so menu and page never drift apart.
const RoomVisualPreview = ({ room, selectedRoomSlug, preparedScene, onPieceNavigate, onRoomNavigate }: { room: RoomNavKey; selectedRoomSlug?: string; preparedScene?: RoomPreviewScene; onPieceNavigate: (href: string) => void; onRoomNavigate: (slug: string) => void }) => {
  const { t } = usePublicLanguage();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(false);
  const [photoReady, setPhotoReady] = useState(false);
  const scene = useRoomPreviewScene(selectedRoomSlug, preparedScene);
  const pieceSources = scene.pieces.map((piece) => piece.src).join("|");
  const [readyPieceSources, setReadyPieceSources] = useState("");
  useEffect(() => {
    let active = true;
    void Promise.all(scene.pieces.map((piece) => preloadImage(piece.src, "auto"))).then(() => {
      if (active) setReadyPieceSources(pieceSources);
    });
    return () => { active = false; };
  }, [pieceSources]);
  const previewImage = selectedRoomSlug === "office" || selectedRoomSlug === "living-room" || selectedRoomSlug === "dining-room" || selectedRoomSlug === "bedroom" ? scene.previewImage : roomAmbientImages[room];
  const roomSlug = selectedRoomSlug ?? (room === "living" ? "living-room" : room === "dining" ? "dining-room" : room);
  const roomHref = `/search?room=${roomSlug}&view=grid`;
  return (
  <div data-room-preview className="sticky top-6 flex min-w-0 flex-1 flex-col items-center self-start bg-[hsl(var(--collection-card-canvas))] px-6 py-6 transition-all duration-300">
    <div className="w-full">
      <div className="relative mb-5 h-[clamp(200px,38vh,520px)] w-full overflow-hidden rounded-sm bg-[hsl(var(--alternative-frame))]">
          <a href={roomHref} aria-label={`Explore the ${roomSlug.replace(/-/g, " ")} curation`}
            onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return; event.preventDefault(); onRoomNavigate(roomSlug); }}
            className="block h-full w-full cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            <img src={previewImage.src} alt={previewImage.alt} onLoad={() => setPhotoReady(true)} className={cn("h-full w-full object-cover object-center transition-opacity duration-300", photoReady ? "opacity-100" : "opacity-0")} />
          </a>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
             <Button type="button" variant="ghost" size="icon" aria-label={`Discover the curation: ${scene.hotspot.label}; highlight curated alternatives`} aria-expanded={open}
              onPointerEnter={(event) => { if (event.pointerType === "mouse") setOpen(true); }}
              onPointerLeave={(event) => { if (event.pointerType === "mouse") setOpen(false); }}
              onClick={() => { setSelected(true); setOpen(true); }}
                style={{ left: `${scene.hotspot.left}%`, top: `${scene.hotspot.top}%` }}
               className="group absolute z-10 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full p-0 hover:bg-transparent focus-visible:ring-2 focus-visible:ring-ring">
               <span className="relative block size-3.5 rounded-full border border-background/90 bg-foreground shadow-lg transition-transform group-hover:scale-110">
                 <span className="absolute left-1/2 top-1/2 h-px w-1.5 -translate-x-1/2 -translate-y-1/2 bg-background" />
                 <span className="absolute left-1/2 top-1/2 h-1.5 w-px -translate-x-1/2 -translate-y-1/2 bg-background" />
              </span>
            </Button>
          </PopoverTrigger>
          <PopoverContent side="top" align="center" sideOffset={2} onOpenAutoFocus={(event) => event.preventDefault()} className="pointer-events-none w-auto rounded-none border-border bg-background/95 px-3 py-1.5 font-body text-xs font-light tracking-tight text-foreground shadow-sm">{t("Discover Curation")}</PopoverContent>
        </Popover>
       </div>
      <div className="w-full border-t border-border/40 pt-4">
        <div className="mb-4 text-center font-body text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">{t("Curated alternatives")}</div>
            <div className={cn("grid w-full grid-cols-3 gap-x-4 gap-y-6 bg-background transition-all duration-300", readyPieceSources === pieceSources && !scene.pending ? "opacity-100" : "opacity-0")}>
            {scene.pieces.map((piece, index) => (
              <a key={piece.src} href={piece.href} aria-disabled={!piece.href}
                onClick={(event) => { if (!piece.href) { event.preventDefault(); return; } if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return; event.preventDefault(); onPieceNavigate(piece.href); }}
                className={cn("group/piece flex w-full flex-col rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring", piece.href ? "cursor-pointer" : "pointer-events-none")}>
                <div className={cn("relative mb-2.5 flex aspect-[4/4.5] w-full items-center justify-center overflow-hidden rounded-sm bg-[hsl(var(--alternative-frame))] transition-shadow duration-300", selected && index === scene.highlightIndex && "ring-1 ring-primary")}>
                  <img src={piece.src} alt={piece.alt} className="max-h-[90%] max-w-[90%] object-contain mix-blend-multiply transition-transform duration-500 group-hover/piece:scale-105" />
               </div>
               {"name" in piece && (
                  <div className="flex w-full flex-col text-center">
                    <div className="mb-0.5 truncate whitespace-nowrap font-body text-[10px] font-bold uppercase leading-tight tracking-wider text-foreground">{piece.designer}</div>
                    <h4 className="truncate font-body text-[10px] font-light leading-snug text-muted-foreground group-hover/piece:text-foreground group-hover/piece:underline underline-offset-4">{piece.name}</h4>
                  </div>
               )}
            </a>
          ))}
        </div>
      </div>
    </div>
    <p className="mt-5 w-full max-w-md border-t border-border/40 pt-4 text-center font-body text-[11px] font-bold leading-relaxed text-crimson-black">
      {t("Leverage our global designers network and sourcing capabilities to elevate your portfolio of projects")}
    </p>
  </div>
  );
};

const SHOP_BY_ROOM_LINKS = [
  { label: "Living Rooms", slug: "living-room", nav: "living" as RoomNavKey },
  { label: "Dining Rooms", slug: "dining-room", nav: "dining" as RoomNavKey },
  { label: "Bedrooms", slug: "bedroom", nav: "bedroom" as RoomNavKey },
  { label: "Office", slug: "office", nav: "office" as RoomNavKey },
];

const ProductDropdownPanel = ({ menuKey, menuVisit, rotationState, cards, roomScenes, onCategoryLink, onRoomNavigate, onFullCatalogue, onPieceNavigate }: {
  menuKey: ProductNavKey;
  menuVisit: number;
  rotationState: ProductMenuRotationState;
  cards: ProductMenuCard[];
  roomScenes: Record<string, RoomPreviewScene>;
  onCategoryLink: (category: string, subcategory?: string) => void;
  onRoomNavigate: (slug: string) => void;
  onFullCatalogue: () => void;
  onPieceNavigate: (href: string) => void;
}) => {
  const { t } = usePublicLanguage();
  const menu = PRODUCT_NAV.find((m) => m.key === menuKey) ?? PRODUCT_NAV[0];
  const showShopByRoom = menuKey === "rooms";
  const isProductGrid = menuKey !== "rooms" && menuKey !== "furniture";
  const [previewRoom, setPreviewRoom] = useState(menu.defaultRoom);
  const { data: rawCatalogCount } = useMasterCatalogRawCount();
  const { data: counts } = useCategoryMenuCounts(menu.links.map((l) => ({ key: l.label, category: l.category, subcategory: l.subcategory ?? null })));
  const previewNav = SHOP_BY_ROOM_LINKS.find((r) => r.slug === previewRoom)?.nav ?? "living";
  if (menuKey === "furniture") {
    return <AllCategoriesDropdown onCategoryLink={onCategoryLink} onFullCatalogue={onFullCatalogue} />;
  }
  if (isProductGrid) {
    return <ProductCategoryDropdown menu={menu} visit={menuVisit} rotationState={rotationState} cards={cards} onCategoryLink={onCategoryLink} />;
  }
  return (
    <div data-header-panel className="relative flex min-h-[470px] items-start overflow-visible bg-[hsl(var(--collection-card-canvas))]">
      <div className="w-56 shrink-0 self-stretch border-r border-border/60 py-6 pl-6 pr-4">
        <button type="button" onClick={onFullCatalogue} className="group -mx-3 -my-2 flex w-[calc(100%+1.5rem)] flex-col items-start px-3 py-3 text-left transition-colors hover:bg-[hsl(var(--accent))]/40 focus-visible:outline-hidden">
          <span className="font-display text-sm font-bold uppercase tracking-[0.18em] text-foreground group-hover:text-primary">{t("All Categories")}</span>
          <span className="mt-1 font-body text-[10px] italic tracking-wide text-muted-foreground">{t("Full Catalogue")}{typeof rawCatalogCount === "number" ? ` (${rawCatalogCount})` : ""}</span>
        </button>
        {menu.links.length > 0 && (<>
        <div className="mb-5 mt-5 border-b border-border/50" />
        <Button type="button" variant="ghost" onClick={() => onCategoryLink(menu.category, menu.subcategory)} className="mb-3 h-auto justify-start rounded-none px-0 py-1 font-body text-xs font-semibold uppercase tracking-widest text-foreground hover:bg-transparent">
          {t(menu.title)}
        </Button>
        <div className="ml-1.5 flex flex-col border-l border-border/60 pl-4">
          {menu.links.map((link) => (
            <Button key={link.label} type="button" variant="ghost" onClick={() => onCategoryLink(link.category, link.subcategory)} className="group flex min-h-8 h-auto w-full items-center justify-between gap-2 whitespace-normal rounded-sm px-2 py-1.5 text-left font-body text-xs font-normal text-muted-foreground hover:bg-transparent hover:font-medium hover:text-foreground">
              <span className="flex-1">{t(link.label)}</span>
              {typeof counts?.[link.label] === "number" && counts[link.label] > 0 && (
                <span className="text-[9px] font-normal tabular-nums tracking-wider text-muted-foreground/70">{counts[link.label]}</span>
              )}
              <ChevronRight className="size-2.5 shrink-0 text-muted-foreground" strokeWidth={1.25} />
            </Button>
          ))}
        </div>
        </>)}
        {showShopByRoom && (<>
        <div className="mb-4 mt-6 border-b border-border/50" />
        <div className="mb-3 font-body text-xs font-bold uppercase tracking-widest text-muted-foreground">{t("Shop By Room")}</div>
        <div className="flex flex-col">
          {SHOP_BY_ROOM_LINKS.map((room) => (
            <Button key={room.slug} type="button" variant="ghost"
              onMouseEnter={() => setPreviewRoom(room.slug)} onFocus={() => setPreviewRoom(room.slug)}
              onClick={() => onRoomNavigate(room.slug)}
              className="h-auto min-h-8 justify-start gap-2.5 rounded-none px-0 py-1 text-left font-body text-xs uppercase tracking-widest hover:bg-transparent">
              <span className={cn("size-1.5 shrink-0 rounded-full transition-all", previewRoom === room.slug ? "scale-100 bg-foreground" : "scale-0")} />
              <span className={cn("tracking-wider", previewRoom === room.slug ? "font-semibold text-foreground" : "font-medium text-muted-foreground/80")}>{t(room.label)}</span>
            </Button>
          ))}
        </div>
        </>)}
      </div>
      <RoomVisualPreview key={previewRoom} room={previewNav} selectedRoomSlug={previewRoom} preparedScene={roomScenes[previewRoom]} onPieceNavigate={onPieceNavigate} onRoomNavigate={onRoomNavigate} />
    </div>
  );
};

interface RoomDropdownPanelProps {
  room: "living" | "dining" | "bedroom" | "office";
  activeCategory: number | null;
  onSelectCategory: (index: number) => void;
  onCategoryNavigate: (roomSlug: string, category: string, subcategory?: string) => void;
  onRoomNavigate: (slug: string) => void;
  onFullCatalogue: () => void;
  onPieceNavigate: (href: string) => void;
}

const RoomDropdownPanel = ({ room, activeCategory, onSelectCategory, onCategoryNavigate, onRoomNavigate, onFullCatalogue, onPieceNavigate }: RoomDropdownPanelProps) => {
  const { t } = usePublicLanguage();
  const [selectedRoom, setSelectedRoom] = useState(0);
  // Single active category: opening one closes any other (across all rooms).
  const [openCategoryKey, setOpenCategoryKey] = useState<string | null>(null);
  const openCategories: Record<string, boolean> = openCategoryKey ? { [openCategoryKey]: true } : {};
  const [openRooms, setOpenRooms] = useState<Record<number, boolean>>({});
  const toggleCategory = (key: string) => setOpenCategoryKey((prev) => (prev === key ? null : key));
  void activeCategory; void onSelectCategory;
  const roomSlug = (roomFlyouts[room]?.[0]?.slug ?? null) as RoomSlug | null;
  const { data: rawCatalogCount } = useMasterCatalogRawCount();
  const { data: roomCounts } = useRoomMenuCounts(roomSlug, roomNavigation[room]);
  return (
   <div data-header-panel className="relative flex min-h-[470px] items-start overflow-visible bg-[hsl(var(--collection-card-canvas))]">
     <div className="w-52 shrink-0 self-stretch border-r border-border/60 py-6 pl-6 pr-4">
      <div className="flex flex-col">
        <button
          type="button"
          onClick={onFullCatalogue}
          className="group -mx-3 -my-2 flex w-[calc(100%+1.5rem)] flex-col items-start rounded-none px-3 py-3 text-left transition-colors duration-200 hover:bg-[hsl(var(--accent))]/40 focus-visible:bg-[hsl(var(--accent))]/40 focus-visible:outline-hidden"
        >
          <span className="font-display text-sm font-bold uppercase tracking-[0.18em] text-foreground transition-colors group-hover:text-primary">
            {t("All Categories")}
          </span>
          <span className="mt-1 font-body text-[10px] italic tracking-wide text-muted-foreground transition-colors group-hover:text-foreground">
            {t("Full Catalogue")}{typeof rawCatalogCount === "number" ? ` (${rawCatalogCount})` : ""}
          </span>
        </button>
        <div className="mb-6 mt-5 border-b border-border/50" />
        <div className="mb-6 font-body text-xs font-bold uppercase tracking-widest text-muted-foreground">{t("Shop By Room")}</div>
        <div className="flex flex-col">
          {roomFlyouts[room]?.map((link, index) => {
            const categories = roomNavigation[room];
            // Single-room menus keep their categories permanently open.
            const roomOpen = true; void openRooms; void setOpenRooms;
            return (
            <div key={link.slug} className="group mb-6 last:mb-0">
              <div className="flex items-center gap-2.5 border-b border-border pb-2">
                <Button type="button" variant="ghost" onClick={() => (selectedRoom === index ? onRoomNavigate(link.slug) : setSelectedRoom(index))} className="h-auto min-h-8 justify-start gap-2.5 rounded-none px-0 py-1 text-left font-body text-xs uppercase tracking-widest hover:bg-transparent">
                  <span className={cn("size-1.5 shrink-0 rounded-full transition-all duration-200", selectedRoom === index ? "scale-100 bg-foreground" : "scale-0 bg-transparent")} />
                  <span className={cn("tracking-wider transition-colors hover:opacity-80", selectedRoom === index ? "font-semibold text-foreground" : "font-medium text-muted-foreground/80")}>{t(link.label)}</span>
                </Button>
              </div>
              {roomOpen && (
                <div className="ml-1.5 flex flex-col space-y-1 border-l border-border/60 pl-4 pt-6">
                  {categories.map((item) => {
                    const key = `${index}-${item.label}`;
                    const hasItems = item.subcategories.length > 0;
                    const isOpen = hasItems && !!openCategories[key];
                    return (
                    <div key={item.label}>
                      <Button
                        type="button" variant="ghost"
                        onClick={() => hasItems ? toggleCategory(key) : onCategoryNavigate(link.slug, item.category)}
                        aria-expanded={hasItems ? isOpen : undefined}
                        className={cn("group flex min-h-8 h-auto w-full items-center justify-between gap-2 whitespace-normal rounded-sm px-2 py-1.5 text-left font-body text-xs transition-all hover:bg-transparent hover:font-medium hover:text-foreground", isOpen ? "font-medium text-foreground" : "font-normal text-muted-foreground")}
                      >
                        <span className="flex-1">{t(item.label)}</span>
                        {typeof roomCounts?.[item.category] === "number" && roomCounts[item.category] > 0 && (
                          <span className="text-[9px] font-normal tabular-nums tracking-wider text-muted-foreground/70">{roomCounts[item.category]}</span>
                        )}
                        {hasItems && <ChevronRight className={cn("size-2.5 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-90 text-foreground")} strokeWidth={1.25} />}
                      </Button>
                      {isOpen && (
                        <div className="mb-2 ml-2 mt-1 flex flex-col border-l border-border/40 pl-4 animate-fade-in">
                          {item.subcategories.map((subcategory) => (
                            <Button key={subcategory} type="button" variant="ghost" onClick={() => onCategoryNavigate(link.slug, item.category, subcategory)} className="min-h-7 h-auto w-full justify-start whitespace-normal rounded-none px-0 py-1 text-left font-body text-xs font-normal leading-snug text-muted-foreground hover:bg-transparent hover:text-foreground">
                              {t(subcategory)}
                            </Button>
                          ))}
                        </div>
                      )}
                    </div>
                    );
                  })}
                </div>
              )}
            </div>
            );
          })}
        </div>
      </div>
    </div>
     <RoomVisualPreview key={roomFlyouts[room]?.[selectedRoom]?.slug ?? room} room={room} selectedRoomSlug={roomFlyouts[room]?.[selectedRoom]?.slug} onPieceNavigate={onPieceNavigate} onRoomNavigate={onRoomNavigate} />
  </div>
  );
};

const leftNavItems = [{
  label: "Designers",
  mobileLabel: "Designers & Makers",
  href: "/designers",
  icon: Palette,
}, {
  label: "Our Gallery",
  mobileLabel: "Our Gallery",
  href: "/gallery",
  icon: Image,
}];


const rightNavItems = [{
  label: "Trade Program",
  href: "/trade-program",
  icon: Briefcase,
}];

const contactOptions = [
  {
    label: "Book an Appointment",
    icon: Calendar,
    action: () => {
      trackCTA.bookAppointment("Navigation");
      scrollToSection("contact");
    }
  },
  {
    label: "WhatsApp",
    icon: MessageCircle,
    action: () => {
      trackCTA.whatsapp("Navigation");
      window.open('https://wa.me/6591393850', '_blank');
    }
  },
  {
    label: "concierge@maisonaffluency.com",
    icon: Mail,
    action: () => {
      trackCTA.email("Navigation");
      window.location.href = 'mailto:concierge@maisonaffluency.com';
    }
  },
];


const navItems = [...leftNavItems, ...rightNavItems];

interface NavigationProps {
  borderless?: boolean;
  alwaysVisible?: boolean;
  surface?: "light" | "dark";
}

const Navigation = (_props: NavigationProps) => {
  const { language, t, homePath } = usePublicLanguage();
  // Menu catalogue warm-up is deferred: it starts on the first header
  // interaction, or once the browser is idle after load on desktop widths.
  // Running it during startup blocked the homepage main thread (mobile TBT).
  const [menuWarm, setMenuWarm] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [headerKeyboardInteraction, setHeaderKeyboardInteraction] = useState(false);
  useEffect(() => {
    const useKeyboard = () => setHeaderKeyboardInteraction(true);
    const usePointer = () => setHeaderKeyboardInteraction(false);
    document.addEventListener("keydown", useKeyboard, true);
    document.addEventListener("pointerdown", usePointer, true);
    document.addEventListener("pointermove", usePointer, { passive: true });
    return () => {
      document.removeEventListener("keydown", useKeyboard, true);
      document.removeEventListener("pointerdown", usePointer, true);
      document.removeEventListener("pointermove", usePointer);
    };
  }, []);
  useEffect(() => {
    const updateScrollSurface = () => setHeaderScrolled(window.scrollY > 0);
    updateScrollSurface();
    window.addEventListener("scroll", updateScrollSurface, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollSurface);
  }, []);
  const warmMenus = useCallback(() => setMenuWarm(true), []);
  useEffect(() => {
    if (menuWarm) return;
    if (!window.matchMedia("(min-width: 768px)").matches) return;
    let idleId: number | null = null;
    let timerId: number | null = null;
    const schedule = () => {
      const ric = (window as any).requestIdleCallback as ((cb: () => void, opts?: { timeout: number }) => number) | undefined;
      timerId = window.setTimeout(() => {
        if (ric) idleId = ric(() => setMenuWarm(true), { timeout: 4000 });
        else setMenuWarm(true);
      }, 2500);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      window.removeEventListener("load", schedule);
      if (timerId !== null) window.clearTimeout(timerId);
      if (idleId !== null) (window as any).cancelIdleCallback?.(idleId);
    };
  }, [menuWarm]);
  useEffect(() => {
    if (menuWarm) preloadRoomMenuPhotos();
  }, [menuWarm]);
  const { data: menuCatalogueData } = useDbCuratorPicks({ enabled: menuWarm });
  const menuCatalogue = menuWarm ? menuCatalogueData : undefined;
  useMasterCatalogRawCount({ enabled: menuWarm });
  useCategoryMenuCounts([...CATALOGUE_DIRECTORY_COUNT_ENTRIES, ...PRODUCT_NAV.flatMap((menu) => menu.links.map((link) => ({ ...link, key: `${menu.key}:${link.label}` })))], { enabled: menuWarm });
  const menuPools = useMemo(() => {
    if (!menuCatalogue) return {} as Record<string, ReturnType<typeof resolveProductMenuCards>>;
    const picks = menuCatalogue.map((item) => item.pick);
    return Object.fromEntries(PRODUCT_NAV.map((menu) => [menu.key,
      resolveProductMenuCards(menu.links, picks).filter((card) => card.images.length > 0),
    ]));
  }, [menuCatalogue]);
  const { user, isTradeUser, rolesLoaded, signOut } = useAuth();
  const tradePartner = Boolean(user && rolesLoaded && isTradeUser);
  const queryClient = useQueryClient();
  const handlePublicSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    setAccountMenuOpen(false);
    navigate("/favorites", { replace: true });
  };
  const handleTradeSignOut = async () => {
    setTradeMenuOpen(false);
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    navigate("/trade/login", { replace: true });
  };
  const {
    open: signOutConfirmOpen,
    setOpen: setSignOutConfirmOpen,
    requestSignOut: requestTradeSignOut,
  } = useSignOutConfirmation(() => closeMobileMenu());
  const visibleLeftNavItems = leftNavItems;
  const { items: pinItems, setIsComparing } = useCompare();
  const [authGateOpen, setAuthGateOpen] = useState(false);
  const [authGateMounted, setAuthGateMounted] = useState(false);
  useEffect(() => {
    if (authGateOpen) setAuthGateMounted(true);
  }, [authGateOpen]);
  const [authGateMode, setAuthGateMode] = useState<"prompt" | "signup" | "login">("prompt");
  // Global wishlist state (localStorage-backed, shared via WishlistProvider)
  const { count: favCount } = useWishlist();
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = englishPublicPath(location.pathname);
  const isHome = isPublicHomePath(location.pathname);
  const isOnCategoryRoute = basePath.startsWith("/products-category/");
  const isRouteActive = (href: string) => {
    if (!href.startsWith("/")) return false;
    if (href === "/") return isHome;
    // Designers nav should NOT light up while browsing /products-category/*
    // — that's handled by the "All Categories" mega-menu trigger instead.
    if (href === "/designers" && isOnCategoryRoute) return false;
    const targetBase = englishPublicPath(href);
    return basePath === targetBase || basePath.startsWith(targetBase + "/");
  };
  const [isOpen, setIsOpen] = useState(false);
  const [pendingSection, setPendingSection] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState("#home");
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const [categoryPanelOpen, setCategoryPanelOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [accountMenuAnchor, setAccountMenuAnchor] = useState<HTMLDivElement | null>(null);
  const accountMenuCloseTimer = useRef<number | null>(null);
  const cancelAccountMenuClose = () => {
    if (accountMenuCloseTimer.current !== null) {
      window.clearTimeout(accountMenuCloseTimer.current);
      accountMenuCloseTimer.current = null;
    }
  };
  const openAccountMenu = () => {
    cancelAccountMenuClose();
    setContactMenuOpen(false);
    setMegaMenuOpen(false);
    setActiveRoomMenu(null);
    setTradeMenuOpen(false);
    setAccountMenuOpen(true);
  };
  const scheduleAccountMenuClose = () => {
    cancelAccountMenuClose();
    accountMenuCloseTimer.current = window.setTimeout(() => setAccountMenuOpen(false), 200);
  };
  useEffect(() => () => {
    if (accountMenuCloseTimer.current !== null) window.clearTimeout(accountMenuCloseTimer.current);
  }, []);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [menuVisits, setMenuVisits] = useState<Partial<Record<ProductNavKey, number>>>({});
  const roomScenes = useWarmRoomPreviewScenes(menuCatalogue, `${menuVisits.rooms ?? 0}:${menuVisits.furniture ?? 0}`);
  const productImageRotations = useRef<ProductMenuRotationState>(new Map());
  useEffect(() => {
    for (const menu of PRODUCT_NAV) {
      if (menu.key === "rooms" || menu.key === "furniture") continue;
      const pools = menuPools[menu.key] ?? [];
      const visit = menuVisits[menu.key] ?? 0;
      const current = selectProductMenuImages(pools, Math.max(1, visit), productImageRotations.current);
      const next = visit === 0 ? current : nextProductMenuImages(pools, visit + 1, productImageRotations.current);
      warmProductMenuImages(next.map((card) => ({ ...card, images: card.image ? [card.image] : [] })));
    }
  }, [menuPools, menuVisits]);
  const [contactExpanded, setContactExpanded] = useState(false);
  const [contactMenuOpen, setContactMenuOpen] = useState(false);
  const contactMenuCloseTimer = useRef<number | null>(null);
  const contactTriggerRef = useRef<HTMLButtonElement>(null);
  const cancelContactMenuClose = () => {
    if (contactMenuCloseTimer.current !== null) window.clearTimeout(contactMenuCloseTimer.current);
    contactMenuCloseTimer.current = null;
  };
  const openContactMenu = () => {
    cancelContactMenuClose();
    cancelAccountMenuClose();
    if (tradeMenuCloseTimer.current !== null) window.clearTimeout(tradeMenuCloseTimer.current);
    if (roomMenuCloseTimer.current !== null) window.clearTimeout(roomMenuCloseTimer.current);
    setMegaMenuOpen(false);
    setActiveRoomMenu(null);
    setTradeMenuOpen(false);
    setAccountMenuOpen(false);
    setContactMenuOpen(true);
  };
  const scheduleContactMenuClose = () => {
    cancelContactMenuClose();
    contactMenuCloseTimer.current = window.setTimeout(() => setContactMenuOpen(false), 200);
  };
  useEffect(() => () => {
    if (contactMenuCloseTimer.current !== null) window.clearTimeout(contactMenuCloseTimer.current);
  }, []);
  const [tradeMenuOpen, setTradeMenuOpen] = useState(false);
  // Delayed close so a stray cursor movement doesn't instantly kill the TRADE dropdown
  const tradeMenuCloseTimer = useRef<number | null>(null);
  const openTradeMenu = () => {
    if (tradeMenuCloseTimer.current !== null) {
      window.clearTimeout(tradeMenuCloseTimer.current);
      tradeMenuCloseTimer.current = null;
    }
    // Isolate the trade dropdown from every other navigation list state so
    // its card never stacks on top of an open mega menu or account menu.
    setMegaMenuOpen(false);
    setActiveRoomMenu(null);
    setAccountMenuOpen(false);
    setContactMenuOpen(false);
    setTradeMenuOpen(true);
  };
  const scheduleTradeMenuClose = () => {
    if (tradeMenuCloseTimer.current !== null) window.clearTimeout(tradeMenuCloseTimer.current);
    tradeMenuCloseTimer.current = window.setTimeout(() => setTradeMenuOpen(false), 200);
  };
  useEffect(() => () => {
    if (tradeMenuCloseTimer.current !== null) window.clearTimeout(tradeMenuCloseTimer.current);
  }, []);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [mobileTradeExpanded, setMobileTradeExpanded] = useState(false);
  const [activeRoomMenu, setActiveRoomMenu] = useState<RoomNavKey | ProductNavKey | null>(null);
  const [activeRoomCategory, setActiveRoomCategory] = useState<number | null>(null);
  const [roomMenuOverflow, setRoomMenuOverflow] = useState(0);
  const [activeMegaCat, setActiveMegaCat] = useState<string | null>(null);
  const [activeMegaSub, setActiveMegaSub] = useState<string | null>(null);
  const megaMenuRef = useRef<HTMLDivElement>(null);
  const desktopRoomNavRef = useRef<HTMLElement>(null);
  const lightingTriggerRef = useRef<HTMLButtonElement>(null);
  const decorTriggerRef = useRef<HTMLButtonElement>(null);
  const [lightingDecorCenter, setLightingDecorCenter] = useState<number | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const nav = desktopRoomNavRef.current;
      const lighting = lightingTriggerRef.current;
      const decor = decorTriggerRef.current;
      if (!nav || !lighting || !decor) return;
      const lightingRect = lighting.getBoundingClientRect();
      const decorRect = decor.getBoundingClientRect();
      const navRect = nav.getBoundingClientRect();
      setLightingDecorCenter((lightingRect.left + lightingRect.width / 2 + decorRect.left + decorRect.width / 2) / 2 - navRect.left);
    };
    measure();
    window.addEventListener("resize", measure);
    document.fonts.ready.then(measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  useLayoutEffect(() => {
    if (!megaMenuOpen || !activeRoomMenu || !megaMenuRef.current) return;
    const measure = () => {
      const menu = megaMenuRef.current;
      if (!menu) return;
      // Undo the prior shift before measuring so switching between rooms never compounds it.
      const naturalRight = 0;
      setRoomMenuOverflow(Math.max(0, Math.ceil(naturalRight - window.innerWidth + 24)));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [megaMenuOpen, activeRoomMenu, roomMenuOverflow]);

  const roomMenuCloseTimer = useRef<number | null>(null);
  // featuredDoc removed — AD free-download flow discontinued.

  const isContactRoute = location.pathname === "/contact";
  const closeContactView = () => {
    if (location.key !== "default" && window.history.length > 1) navigate(-1);
    else navigate("/");
  };
  const resetMobilePanels = () => {
    setCategoryPanelOpen(false);
    setMobileRoomsExpanded(false);
    setExpandedCategory(null);
    setContactExpanded(false);
  };

  const closeMobileMenu = () => {
    resetMobilePanels();
    setIsOpen(false);
  };

  const handleMobileMenuOpenChange = (open: boolean) => {
    resetMobilePanels();
    setIsOpen(open);
  };

  // Allow other components (e.g. FloatingScrollNav on Gallery) to open the
  // mobile menu via a custom event.
  const [mobileRoomsExpanded, setMobileRoomsExpanded] = useState(false);
  useEffect(() => {
    const openMenu = () => setIsOpen(true);
    const openCategories = () => {
      setIsOpen(true);
      setCategoryPanelOpen(true);
      setExpandedCategory(null);
    };
    const openRooms = () => {
      if (window.matchMedia("(min-width: 768px)").matches) {
        setContactMenuOpen(false);
        setAccountMenuOpen(false);
        setTradeMenuOpen(false);
        setActiveRoomMenu("rooms");
        setMegaMenuOpen(true);
      } else {
        setCategoryPanelOpen(false);
        setMobileRoomsExpanded(true);
        setIsOpen(true);
      }
    };
    window.addEventListener("open-main-menu", openMenu);
    window.addEventListener("open-all-categories", openCategories);
    window.addEventListener("open-by-rooms", openRooms);
    return () => {
      window.removeEventListener("open-main-menu", openMenu);
      window.removeEventListener("open-all-categories", openCategories);
      window.removeEventListener("open-by-rooms", openRooms);
    };
  }, []);


  useEffect(() => {
    // All page section IDs in order
    const allSectionIds = ["home", "overview", "gallery", "curating-team", "designers", "collectibles", "brands", "details", "contact"];

    // Map each nav item href to the section(s) it should highlight for
    const sectionToNav: Record<string, string> = {
      home: "#overview",
      overview: "#overview",
      gallery: "/gallery",
      "curating-team": "#overview",
      designers: "/designers",

      details: "/trade-program",
      contact: "/trade-program",
    };

    const visibleSections = new Set<string>();

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            visibleSections.add(entry.target.id);
          } else {
            visibleSections.delete(entry.target.id);
          }
        });

        // Pick the bottommost visible section (last in page order) so the
        // section you just scrolled into takes priority
        let current: string | undefined;
        for (const id of allSectionIds) {
          if (visibleSections.has(id)) current = id;
        }
        if (current) {
          // On /products-category/* the route owns the highlight (All Categories).
          // Don't let an in-page #designers section steal it.
          if (englishPublicPath(window.location.pathname).startsWith("/products-category/")) {
            setActiveSection("");
          } else {
            setActiveSection(sectionToNav[current] ?? `#${current}`);
          }
        }
      },
      { rootMargin: "-10% 0px -60% 0px", threshold: 0 }
    );

    allSectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  // Close mega menu on outside click
  useEffect(() => {
    if (!megaMenuOpen) return;
    const handleClick = (e: MouseEvent) => {
      const nav = document.querySelector('nav');
      if (nav && !nav.contains(e.target as Node)) {
        setMegaMenuOpen(false);
      }
    };
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [megaMenuOpen]);

  // Sync mega-menu highlight when filter is cleared externally (e.g. ProductGrid "Clear Filter")
  useEffect(() => {
    const handleExternalClear = (e: CustomEvent) => {
      const { category: cat, subcategory: sub } = e.detail || {};
      setActiveMegaCat(cat || null);
      setActiveMegaSub(sub || null);
    };
    window.addEventListener('setDesignerCategory', handleExternalClear as EventListener);
    return () => window.removeEventListener('setDesignerCategory', handleExternalClear as EventListener);
  }, []);

  useEffect(() => {
    if (isOpen || !pendingSection || !isPublicHomePath(window.location.pathname)) return;

    return deferHashScrollUntilSheetClosed({
      id: pendingSection,
      onScroll: (id) => {
        setPendingSection((current) => (current === id ? null : current));
        scrollToSection(id);
      },
    });
  }, [isOpen, pendingSection]);

  const scrollToTop = () => {
    sessionStorage.removeItem("__scroll_y");
    if (!isPublicHomePath(window.location.pathname)) {
      navigate(homePath);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNavClick = (href: string) => {
    const isMobileSheetNav = isOpen && window.innerWidth < 1100;

    if (href.startsWith("/")) {
      if (href === "/gallery") {
        sessionStorage.removeItem('openGalleryIndex');
        sessionStorage.removeItem('gallerySourceId');
        sessionStorage.removeItem('galleryFilterDesigner');
        sessionStorage.removeItem('galleryOpenIntentAt');
      }
      closeMobileMenu();
      // Trade Program: force the 3-step application form back to a clean step 1,
      // even when already on the page after a "Thank You" submission.
      if (href.startsWith("/trade-program")) {
        localStorage.removeItem("tradeProgramApplication");
        navigate(href, { state: { smoothScroll: true, resetApplication: Date.now() } });
        return;
      }
      // Soften top-level menu transitions with an opt-in smooth scroll-to-top.
      navigate(href, { state: { smoothScroll: true } });
      return;
    }

    const id = href.replace(/^#/, "");

    // If not on the homepage, navigate there first with the hash
    if (!isPublicHomePath(window.location.pathname)) {
      closeMobileMenu();
      navigate(`${homePath}${href}`);
      return;
    }

    if (isMobileSheetNav) {
      setPendingSection(id);
      closeMobileMenu();
      return;
    }

    closeMobileMenu();
    scrollToSection(id);
  };

  const renderCategoryBlock = (cat: string) => (
    <div key={cat} className="flex flex-col">
      <button
        onClick={() => {
          setActiveMegaCat(cat);
          setActiveMegaSub(null);
          setMegaMenuOpen(false);
          const target = categoryUrl(cat, null);
          if (englishPublicPath(window.location.pathname) === target) {
            window.dispatchEvent(new CustomEvent("syncCategoryFilter", {
              detail: { category: cat, subcategory: null, source: "designers" },
            }));
            const el = document.getElementById("designers") || document.getElementById("featured-designers");
            if (el instanceof HTMLElement) el.scrollIntoView({ behavior: "smooth", block: "start" });
          } else {
            navigate(target);
          }
        }}
        className={cn(
          "font-display text-[13px] uppercase tracking-[0.22em] font-light transition-colors duration-300 text-left w-full pb-2 border-b border-border/20 mb-2",
          activeMegaCat === cat && !activeMegaSub ? "text-foreground" : "text-foreground/90 hover:text-foreground"
        )}
      >
        {t(cat)}
      </button>
      {SUBCATEGORY_MAP[cat] && (
        <div className="flex flex-col space-y-1 group/list">
          {SUBCATEGORY_MAP[cat].map(sub => (
            <button
              key={sub}
              onClick={() => {
                setActiveMegaCat(cat);
                setActiveMegaSub(sub);
                setMegaMenuOpen(false);
                const target = categoryUrl(cat, sub);
                if (englishPublicPath(window.location.pathname) === target) {
                  window.dispatchEvent(new CustomEvent("syncCategoryFilter", {
                    detail: { category: cat, subcategory: sub, source: "designers" },
                  }));
                  const el = document.getElementById("product-grid") || document.getElementById("designers") || document.getElementById("featured-designers");
                  if (el instanceof HTMLElement) el.scrollIntoView({ behavior: "smooth", block: "start" });
                } else {
                  navigate(target);
                }
              }}
              className={cn(
                "text-left text-[13px] font-serif font-normal tracking-[0.02em] leading-relaxed text-neutral-500 transition-all duration-300 group-hover/list:text-neutral-900 group-hover/list:opacity-60 hover:opacity-100",
                activeMegaSub === sub && activeMegaCat === cat ? "text-foreground opacity-100" : ""
              )}
            >
              {t(sub)}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const navigateFromMegaMenu = (category: string, subcategory: string | null = null) => {
    setActiveMegaCat(category);
    setActiveMegaSub(subcategory);
    setMegaMenuOpen(false);
    navigate(categoryUrl(category, subcategory));
  };

  const openRoomMenu = (room: RoomNavKey | ProductNavKey) => {
    if (room === "seating" && (activeRoomMenu !== room || !megaMenuOpen)) {
      window.__lovableEvents?.track?.("project.seating_dropdown_opened", {});
    }
    if (PRODUCT_NAV.some((menu) => menu.key === room) && (activeRoomMenu !== room || !megaMenuOpen)) {
      setMenuVisits((visits) => ({ ...visits, [room]: (visits[room as ProductNavKey] ?? 0) + 1 }));
    }
    if (roomMenuCloseTimer.current !== null) window.clearTimeout(roomMenuCloseTimer.current);
    if (activeRoomMenu !== room || !megaMenuOpen) setActiveRoomCategory(null);
    setContactMenuOpen(false);
    setAccountMenuOpen(false);
    setActiveRoomMenu(room);
    setMegaMenuOpen(true);
    setTradeMenuOpen(false);
  };
  const navigateToRoom = (room: string) => {
    setMegaMenuOpen(false);
    setActiveRoomMenu(null);
    navigate(`/search?room=${room}&view=grid`);
  };

  const navigateToPiece = (href: string) => {
    setMegaMenuOpen(false);
    setActiveRoomMenu(null);
    navigate(href);
  };

  const navigateToRoomCategory = (room: string, category: string, subcategory?: string) => {
    setMegaMenuOpen(false);
    setActiveRoomMenu(null);
    const params = new URLSearchParams({ room, view: "grid", category });
    if (subcategory) params.set("subcategory", subcategory);
    navigate(`/search?${params.toString()}`);
  };

  const scheduleRoomMenuClose = () => {
    if (roomMenuCloseTimer.current !== null) window.clearTimeout(roomMenuCloseTimer.current);
    roomMenuCloseTimer.current = window.setTimeout(() => {
      setMegaMenuOpen(false);
      setActiveRoomMenu(null);
    }, 140);
  };

  const keepRoomMenuOpen = () => {
    if (roomMenuCloseTimer.current !== null) window.clearTimeout(roomMenuCloseTimer.current);
  };

  const closeAllDropdowns = () => {
    if (roomMenuCloseTimer.current !== null) window.clearTimeout(roomMenuCloseTimer.current);
    if (tradeMenuCloseTimer.current !== null) window.clearTimeout(tradeMenuCloseTimer.current);
    cancelContactMenuClose();
    cancelAccountMenuClose();
    setMegaMenuOpen(false);
    setActiveRoomMenu(null);
    setTradeMenuOpen(false);
    setAccountMenuOpen(false);
    setContactMenuOpen(false);
  };

  useEffect(() => {
    closeAllDropdowns();
  }, [location.pathname, location.search]);
  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (contactMenuOpen) contactTriggerRef.current?.focus();
      closeAllDropdowns();
    };
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [contactMenuOpen]);

  const anyDropdownOpen = megaMenuOpen || tradeMenuOpen || accountMenuOpen || contactMenuOpen;
  // Floating page overlays (e.g. the trade CTA) hide while a header menu is open.
  useEffect(() => {
    document.body.toggleAttribute("data-nav-dropdown-open", anyDropdownOpen);
    return () => document.body.removeAttribute("data-nav-dropdown-open");
  }, [anyDropdownOpen]);

  return <>
    {anyDropdownOpen && (
      <NavigationBackdrop onDismiss={closeAllDropdowns} subtle={megaMenuOpen && activeRoomMenu === "furniture"} />
    )}
    <nav data-site-header data-global-overlay="true" data-header-keyboard={headerKeyboardInteraction ? "true" : undefined} data-header-surface={_props.surface} data-homepage={isHome ? "true" : "false"} data-designers-page={basePath === "/designers" ? "true" : undefined} data-menu-active={anyDropdownOpen ? "true" : undefined} data-header-scrolled={headerScrolled ? "true" : undefined} onPointerEnter={warmMenus} onFocusCapture={warmMenus} onTouchStartCapture={warmMenus} className="global-overlay-header absolute inset-x-0 top-0 z-50 pt-[env(safe-area-inset-top)]">

      <div className="header-width-frame mx-auto w-full px-4 min-[360px]:px-6 lg:px-10">
        {/* Mobile: single row */}
        <div data-header-mobile-row className="relative flex h-20 xsp:h-24 items-center justify-between md:hidden">
          <Sheet open={isOpen} onOpenChange={handleMobileMenuOpenChange}>
            {/* Left-side group: burger + flag; fixed width to mirror right group so the logo stays dead-center */}
            <div className="relative z-10 flex items-center gap-0 w-[76px] min-[360px]:w-[80px] min-[390px]:w-[96px] shrink-0 -ml-2 xsp:-ml-1">
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="h-12 w-12 text-primary" aria-label={t("Toggle menu")}>
                  {isOpen ? <X className="h-8 w-8" strokeWidth={3} /> : <Menu className="h-8 w-8" strokeWidth={3} />}
                </Button>
              </SheetTrigger>

              {/* Currency / shipping-destination flag — between burger and the centered logo */}
              <ShippingDestinationSwitcher compact flagClassName="text-lg" className="min-w-0 px-0" />
            </div>

            {/* Brand — absolutely centered in the viewport; side groups reserve equal space */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="flex flex-col items-center max-w-[calc(100%-176px)] xsp:max-w-[calc(100%-192px)] pointer-events-auto">
                <button onClick={scrollToTop} className="group flex min-h-[44px] cursor-pointer items-center whitespace-nowrap">
                  <span data-testid="mobile-brand-logo" className="font-brand text-[11px] min-[360px]:text-[13px] min-[390px]:text-[15px] font-normal tracking-normal text-foreground transition-all duration-300 group-hover:text-primary">
                    MAISON AFFLUENCY
                  </span>
                </button>
                <div className="flex items-center gap-2 -mt-0.5 brand-lockup">
                  <span className="h-px w-5 bg-foreground" />
                  <span className="font-body text-[7px] uppercase tracking-[0.3em] text-foreground font-bold">Est. 2017</span>
                  <span className="h-px w-5 bg-foreground" />
                </div>
              </div>
            </div>

            {/* Right-side group: sign-in + cart; fixed width to mirror left group so the logo stays dead-center */}
            <div
              className={cn(
                "relative z-10 flex items-center justify-end gap-1 w-[76px] min-[360px]:w-[80px] min-[390px]:w-[96px] shrink-0"
              )}
            >
              {tradePartner ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="font-body text-xs text-primary">{t("Studio")}</Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="bg-background border border-border">
                    <DropdownMenuItem onClick={() => navigate("/trade")} className="font-body cursor-pointer">{t("Go to Studio")}</DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate("/trade/quotes")} className="font-body cursor-pointer">{t("My Quotes")}</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => void handleTradeSignOut()} className="font-body cursor-pointer text-destructive">{t("Sign Out")}</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="My account"><User className="size-5" strokeWidth={1.5} /></Button></DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => navigate("/favorites")}>{t("My Favorites & Folders")}</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => void handlePublicSignOut()}>{t("Sign Out")}</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : <button
                type="button"
                onClick={() => {
                  if (user) {
                    navigate("/favorites");
                  } else {
                    setAuthGateMode("login");
                    setAuthGateOpen(true);
                  }
                }}
                aria-label={user ? "My account" : "Sign in"}
                className="relative flex items-center justify-center w-10 h-10 text-foreground hover:text-primary transition-colors"
              >
                <User className="w-[20px] h-[20px]" strokeWidth={1.5} />
              </button>}
              <CartNavButton iconClassName="w-[20px] h-[20px] text-foreground" />
              {isContactRoute && (
                <button
                  type="button"
                  onClick={closeContactView}
                  aria-label="Close contact view and go back"
                  className="relative flex items-center justify-center w-10 h-10 text-foreground hover:text-primary transition-colors"
                >
                  <X className="w-[20px] h-[20px]" strokeWidth={1.5} />
                </button>
              )}
            </div>

            <SheetContent side="left" className="w-full overflow-y-auto flex flex-col" aria-describedby={undefined}>
              <div className="sr-only">
                <h2>{t("Navigation Menu")}</h2>
              </div>
              {/* Header branding visible in menu */}
              <div className="flex flex-col items-center pt-2 pb-4 border-b border-border/30 mb-6">
                <button onClick={() => { closeMobileMenu(); scrollToTop(); }} className="group cursor-pointer whitespace-nowrap">
                  <span className="font-brand text-[1.4rem] font-bold tracking-widest text-foreground transition-all duration-300 group-hover:text-primary">
                    MAISON <span className="group-hover:text-accent transition-colors duration-300">A</span>FFLUENCY
                  </span>
                </button>
                <div className="flex items-center gap-2 mt-0.5 brand-lockup">
                  <span className="h-px w-6 bg-foreground" />
                  <span className="font-body text-[8px] md:text-[7px] uppercase tracking-[0.3em] text-foreground font-bold">Est. 2017</span>
                  <span className="h-px w-6 bg-foreground" />
                </div>
              </div>
              <div className="mb-3 flex justify-end">
                <PublicLanguageSwitcher onSelect={closeMobileMenu} />
              </div>
              <div className="flex flex-col gap-0 pb-40">
                {mobileRoomsExpanded && (
                  <div className="mb-4 border-b border-border/30 pb-4">
                    <p className="font-body text-[15px] font-semibold uppercase tracking-wide">{t("By Rooms")}</p>
                    {SHOP_BY_ROOM_LINKS.map((room) => (
                      <button key={room.slug} type="button"
                        onClick={() => { closeMobileMenu(); navigateToRoom(room.slug); }}
                        className="flex min-h-11 w-full items-center justify-between py-2 text-left font-body text-sm uppercase tracking-wide">
                        {t(room.label)}<ChevronRight className="h-4 w-4" />
                      </button>
                    ))}
                  </div>
                )}
                {/* New In — first */}
                <button
                  onClick={() => handleNavClick("/new-in")}
                  className="font-body text-[15px] uppercase tracking-wide text-left transition-colors py-2.5 w-full flex items-center justify-between text-[hsl(var(--gold))] hover:text-primary font-bold animate-fade-in opacity-0"
                  style={{ animationDelay: `0ms`, animationFillMode: 'forwards' }}
                >
                  {t("New In")}
                  <ChevronRight className="h-4 w-4" />
                </button>

                {/* All Categories — second */}
                <div
                  className="animate-fade-in opacity-0 border-t border-border/30 pt-2 mb-2"
                  style={{ animationDelay: `120ms`, animationFillMode: 'forwards' }}
                >
                  <button
                    onClick={() => { setCategoryPanelOpen(true); setExpandedCategory(null); }}
                    className="font-body text-[15px] uppercase tracking-wide text-left transition-colors py-2.5 w-full flex items-center justify-between text-foreground hover:text-primary font-semibold"
                  >
                    <span className="flex items-center gap-1.5">
                      <LayoutGrid className="h-3.5 w-3.5 text-[hsl(var(--accent))]" />
                      {t("All Categories")}
                    </span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {visibleLeftNavItems.map((item, index) => (
                  <button
                    key={item.href}
                    onClick={() => handleNavClick(item.href)}
                    className="font-body text-[15px] uppercase tracking-wide text-left transition-colors py-2.5 w-full flex items-center justify-between text-foreground hover:text-primary font-semibold animate-fade-in opacity-0"
                    style={{ animationDelay: `${(index + 2) * 120}ms`, animationFillMode: 'forwards' }}
                  >
                    {t(item.mobileLabel)}
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ))}

                {/* Journal */}
                <button
                  onClick={() => handleNavClick("/journal")}
                  className="font-body text-[15px] uppercase tracking-wide text-left transition-colors py-2.5 w-full flex items-center justify-between text-foreground hover:text-primary font-semibold animate-fade-in opacity-0"
                  style={{ animationDelay: `${(visibleLeftNavItems.length + 2) * 120}ms`, animationFillMode: 'forwards' }}
                >
                  {t("Journal")}
                  <ChevronRight className="h-4 w-4" />
                </button>

                {/* Favorites & Selection */}
                <div
                  className="mt-6 pt-4 border-t border-border/50 space-y-0 animate-fade-in opacity-0"
                  style={{ animationDelay: `${(visibleLeftNavItems.length + 2) * 120}ms`, animationFillMode: 'forwards' }}
                >
                  <button
                    onClick={() => { closeMobileMenu(); navigate("/favorites"); }}
                    className="font-body text-[15px] uppercase tracking-wide text-left transition-colors py-2.5 w-full flex items-center justify-between text-foreground hover:text-primary font-semibold"
                  >
                    <span className="flex items-center gap-2">
                      <Heart className="h-4 w-4" />
                      {t("My Favorites")}
                      {favCount > 0 && (
                        <span className="min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px] font-bold leading-none px-1">
                          {favCount}
                        </span>
                      )}
                    </span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  {pinItems.length > 0 && (
                    <button
                      onClick={() => { closeMobileMenu(); setIsComparing(true); }}
                      className="font-body text-[15px] uppercase tracking-wide text-left transition-colors py-2.5 w-full flex items-center justify-between text-foreground hover:text-primary font-semibold"
                    >
                      <span className="flex items-center gap-2">
                        <Pin className="h-4 w-4" />
                        {t("My Selection")}
                        <span className="min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px] font-bold leading-none px-1">
                          {pinItems.length}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {!tradePartner && (
                  <button
                    onClick={() => { closeMobileMenu(); navigate("/collector-signup"); }}
                    className="font-body text-[15px] uppercase tracking-wide text-left transition-colors py-2.5 w-full flex items-center justify-between text-foreground hover:text-primary font-semibold animate-fade-in opacity-0"
                    style={{ animationDelay: `${(visibleLeftNavItems.length + 3) * 120}ms`, animationFillMode: 'forwards' }}
                  >
                    <span className="flex items-center gap-2">
                      <Crown className="h-4 w-4" />
                      {t("Private Collector Access")}
                    </span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                )}

                {/* Trade — expandable accordion */}
                <div
                  className="mt-6 pt-4 border-t border-border/50 animate-fade-in opacity-0"
                  style={{ animationDelay: `${(visibleLeftNavItems.length + 3) * 120}ms`, animationFillMode: 'forwards' }}
                >
                  <button
                    onClick={() => setMobileTradeExpanded((o) => !o)}
                    aria-expanded={mobileTradeExpanded}
                    className="font-body text-[15px] uppercase tracking-wide text-left transition-colors py-2.5 w-full flex items-center justify-between text-foreground hover:text-primary font-semibold"
                  >
                    <span className="flex items-center gap-1.5">
                      {tradePartner ? t("Trade Dashboard") : t("Trade")}
                      <span aria-hidden="true" className="inline-flex items-center rounded-full border border-[hsl(var(--gold))]/30 bg-[hsl(var(--gold))]/10 px-1.5 py-0.5 font-body text-[8px] font-semibold uppercase leading-none tracking-[0.15em] text-[hsl(var(--gold))]">PRO</span>
                    </span>

                    <ChevronRight className={`h-4 w-4 transition-transform duration-200 ${mobileTradeExpanded ? "rotate-90" : ""}`} />
                  </button>
                  {mobileTradeExpanded && (tradePartner ? (
                    <div className="ml-4 mb-1 border-l border-border/30 pl-4 flex flex-col">
                      <button
                        onClick={() => { closeMobileMenu(); navigate("/trade"); }}
                        className="flex min-h-[48px] items-center gap-3 text-left font-body text-[15px] text-foreground transition-colors active:text-primary"
                      >
                        <Briefcase className="h-4 w-4 shrink-0 text-muted-foreground" />
                        {t("Studio")}
                      </button>
                      <button
                        onClick={() => { closeMobileMenu(); navigate("/trade/quotes"); }}
                        className="flex min-h-[48px] items-center gap-3 text-left font-body text-[15px] text-foreground transition-colors active:text-primary"
                      >
                        <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
                        {t("My Quotes")}
                      </button>
                      <button
                        onClick={requestTradeSignOut}
                        className="flex min-h-[48px] items-center gap-3 text-left font-body text-[15px] text-destructive transition-colors"
                      >
                        <LogOut className="h-4 w-4 shrink-0" />
                        {t("Sign Out")}
                      </button>
                    </div>
                  ) : (
                    <div className="ml-4 mb-1 border-l border-border/30 pl-4 flex flex-col">
                      <button onClick={() => { closeMobileMenu(); handleNavClick("/trade/login"); }} className="text-left font-body text-[12px] uppercase tracking-[0.15em] text-muted-foreground hover:text-primary transition-colors py-2 font-semibold">{t("Sign-In")}</button>
                      <button onClick={() => { closeMobileMenu(); handleNavClick("/trade-program?intent=apply"); }} className="text-left font-body text-[12px] uppercase tracking-[0.15em] text-muted-foreground hover:text-primary transition-colors py-2 font-semibold">{t("Join")}</button>
                      <button onClick={() => { closeMobileMenu(); setServicesOpen(true); }} className="text-left font-body text-[12px] uppercase tracking-[0.15em] text-muted-foreground hover:text-primary transition-colors py-2 font-semibold">{t("Request Services")}</button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sticky bottom toolbar — My Account / Wishlist / Contact Us */}
              <div className="mt-auto sticky bottom-0 border-t border-border bg-muted/50 backdrop-blur-sm grid grid-cols-3 py-3">
                <button
                  onClick={() => { closeMobileMenu(); user ? navigate(tradePartner ? "/trade" : "/favorites") : setAuthGateOpen(true); }}
                  className="flex flex-col items-center gap-1 text-foreground hover:text-primary transition-colors"
                >
                  {tradePartner ? <Briefcase className="h-5 w-5" /> : <User className="h-5 w-5" />}
                  <span className="font-body text-[9px] uppercase tracking-[0.15em] font-semibold">{tradePartner ? t("Studio") : t("My Account")}</span>
                </button>
                <button
                  onClick={() => { closeMobileMenu(); navigate("/favorites"); }}
                  className="relative flex flex-col items-center gap-1 text-foreground hover:text-primary transition-colors"
                >
                  <Heart className="h-5 w-5" />
                  {favCount > 0 && (
                    <span className="absolute -top-1 right-1/4 min-w-[16px] h-[16px] flex items-center justify-center rounded-full bg-primary text-primary-foreground text-[9px] font-bold leading-none px-0.5">
                      {favCount}
                    </span>
                  )}
                  <span className="font-body text-[9px] uppercase tracking-[0.15em] font-semibold">{t("Wishlist")}</span>
                </button>
                <a
                  href="https://wa.me/6591393850"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => { closeMobileMenu(); trackCTA.whatsapp("Mobile Menu"); }}
                  className="flex flex-col items-center gap-1 text-foreground hover:text-primary transition-colors"
                >
                  <MessageCircle className="h-5 w-5" />
                  <span className="font-body text-[9px] uppercase tracking-[0.15em] font-semibold">WhatsApp</span>
                </a>
              </div>

              {/* Category overlay panel — slides over the menu */}
              <div
                className={`absolute inset-0 bg-background z-10 flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${categoryPanelOpen ? "translate-x-0 pointer-events-auto" : "translate-x-full pointer-events-none"}`}
              >
                {/* Dark header bar */}
                <div className="bg-foreground text-background flex items-center px-4 py-3.5">
                  <button
                    onClick={() => {
                      setCategoryPanelOpen(false);
                      setExpandedCategory(null);
                    }}
                    className="flex items-center gap-1 text-background/80 hover:text-background transition-colors"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <span className="flex-1 text-center font-body text-sm uppercase tracking-[0.2em] font-semibold">
                    {t("All Categories")}
                  </span>
                  <div className="w-6" />
                </div>

                {/* Category list */}
                <div className="flex-1 overflow-y-auto px-6 py-4 pb-24">
                  {CATEGORY_ORDER.map(cat => (
                    <div key={cat} className="border-b border-border/30">
                      <button
                        onClick={() => setExpandedCategory(expandedCategory === cat ? null : cat)}
                        className="text-left font-body text-[15px] uppercase tracking-wide transition-colors py-3.5 w-full text-foreground hover:text-primary font-semibold flex items-center justify-between"
                      >
                        {t(cat)}
                        <ChevronRight className={`h-4 w-4 transition-transform duration-200 ${expandedCategory === cat ? "rotate-90" : ""}`} />
                      </button>
                      {expandedCategory === cat && SUBCATEGORY_MAP[cat]?.length > 0 && (
                        <div className="pb-3 space-y-0">
                          <button
                            onClick={() => {
                              closeMobileMenu();
                              navigate(categoryUrl(cat, null));
                            }}
                            className="block w-full text-left text-[13px] tracking-[0.1em] font-body text-foreground hover:text-primary transition-colors py-2 pl-4 font-semibold"
                          >
                            {language === "zh-CN" ? `全部${t(cat)}` : language === "fr" ? `${t("All")} — ${t(cat)}` : language === "id" ? `${t("All")} ${t(cat)}` : `All ${cat}`}
                          </button>
                          {SUBCATEGORY_MAP[cat].map(sub => (
                            <button
                              key={sub}
                              onClick={() => {
                                closeMobileMenu();
                                navigate(categoryUrl(cat, sub));
                              }}
                              className="block w-full text-left text-[13px] tracking-[0.1em] font-body text-muted-foreground hover:text-foreground transition-colors py-2 pl-4"
                            >
                              {t(sub)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  <div className="flex justify-end mt-6 mb-2">
                    <button
                      onClick={() => {
                        window.dispatchEvent(new CustomEvent('setDesignerCategory', { detail: { category: null, subcategory: null } }));
                        closeMobileMenu();
                      }}
                      className="font-body text-[10px] uppercase tracking-[0.15em] transition-all duration-300 px-4 py-1.5 rounded-full bg-background border border-border hover:border-foreground text-muted-foreground hover:text-foreground"
                    >
                      {t("Clear All")}
                    </button>
                  </div>
                </div>

                {/* Floating quick-actions — bottom-right of the categories panel */}
                <React.Suspense fallback={null}>
                  <GalleryDetailsFloatingNav
                    showImmediately
                    forceDisplay
                    azHref="/designers"
                    onAllCategoriesClick={closeMobileMenu}
                    className="md:hidden"
                  />
                </React.Suspense>
              </div>
            </SheetContent>
          </Sheet>
        </div>

        <div data-header-editorial-row className="header-editorial-row md:hidden">
          <Button variant="ghost" className="group cursor-pointer" onClick={() => handleNavClick("/designers")}><span className="link-underline-grow">{t("Designers")}</span></Button>
          <Button variant="ghost" className="group cursor-pointer" onClick={() => handleNavClick("/gallery")}><span className="link-underline-grow">{t("Our Gallery")}</span></Button>
          <Button variant="ghost" className="group cursor-pointer" onClick={() => handleNavClick("/journal")}><span className="link-underline-grow">{t("Journal")}</span></Button>
        </div>
        <div className="header-mobile-collections md:hidden" aria-label="Product collections">
          {(["living", "dining", "bedroom", "office", "lighting", "decor"] as RoomNavKey[]).map((room) => (
            <Button key={room} variant="ghost" onClick={() => navigateToRoom(room === "living" ? "living-room" : room === "dining" ? "dining-room" : room)}>{t(room)}</Button>
          ))}
        </div>

        {/* Desktop: contact, brand utilities, and consolidated collections. */}
        <div data-header-desktop className="hidden md:flex flex-col items-stretch w-full">
          <div data-header-contact-row className="header-contact-row">
            <div className="flex items-center gap-2 whitespace-nowrap">
              <a href="tel:+6591393850" className="text-[11.5px] font-medium tracking-[0.14em] hover:underline underline-offset-4 decoration-current/50">+65 9139 3850</a>
              <span aria-hidden="true" className="text-[11.5px] font-medium tracking-[0.14em] opacity-50">/</span>
              <a href="tel:+33616237480" className="text-[11.5px] font-medium tracking-[0.14em] hover:underline underline-offset-4 decoration-current/50">+33 6 16 23 74 80</a>
            </div>
            <div className="relative" onMouseEnter={openContactMenu} onMouseLeave={scheduleContactMenuClose}>
              <button ref={contactTriggerRef} type="button" aria-haspopup="dialog" aria-expanded={contactMenuOpen}
                aria-controls="header-contact-card" className="header-contact-trigger flex items-center gap-1.5"
                onClick={openContactMenu}
                onKeyDown={(event) => { if (event.key === "ArrowDown") { event.preventDefault(); openContactMenu(); } }}>
                <span>{t("Contact Us")} · {t("Appointment")}</span>
                <ChevronDown className="size-3 shrink-0" strokeWidth={1.5} aria-hidden="true" />
              </button>
              {contactMenuOpen && (
                <div id="header-contact-card" data-header-panel role="dialog" aria-label={t("Contact Us")}
                  className="header-contact-card absolute right-0 top-full z-[60] mt-2 w-[340px] border border-border bg-background p-6 text-foreground shadow-lg"
                  onMouseEnter={cancelContactMenuClose} onMouseLeave={scheduleContactMenuClose}>
                  <p className="mb-5 font-display text-xl">{t("Visit Us By Appointment")}</p>
                  <div className="space-y-4 border-b border-border pb-5">
                    <div><p className="mb-1 font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground">{t("Singapore Atelier")}</p>
                      <div className="flex items-center justify-between"><a href="tel:+6591393850" className="font-body text-sm">+65 9139 3850</a>
                        <a href="https://wa.me/6591393850" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp Singapore" className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-current/20 hover:bg-muted" onClick={() => trackCTA.whatsapp("Header — Singapore")}><svg className="size-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={WA_ICON_PATH} /></svg></a></div></div>
                    <div><p className="mb-1 font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground">{t("Paris Atelier")}</p>
                      <div className="flex items-center justify-between"><a href="tel:+33616237480" className="font-body text-sm">+33 6 16 23 74 80</a>
                        <a href="https://wa.me/33616237480" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp France" className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-current/20 hover:bg-muted" onClick={() => trackCTA.whatsapp("Header — France")}><svg className="size-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={WA_ICON_PATH} /></svg></a></div></div>
                  </div>
                  <div className="mt-5 flex flex-col gap-3">
                    <Button asChild className="hero-collection-action rounded-none font-body text-[10px] uppercase tracking-[0.15em]"><Link to="/contact?subject=Appointment%20request" onClick={() => { closeAllDropdowns(); trackCTA.bookAppointment("Header"); }}>{t("Book an Appointment")}</Link></Button>
                    <Button asChild variant="outline" className="rounded-none font-body text-[10px] uppercase tracking-[0.15em]"><Link to="/contact" onClick={closeAllDropdowns}>{t("Write to Us")}</Link></Button>
                    <a href={`mailto:${contactOptions[2]?.label ?? ""}`} onClick={() => trackCTA.email("Header")} className="mt-1 flex items-center gap-2 font-body text-xs"><Mail className="size-4 shrink-0" strokeWidth={1.5} /><span>{contactOptions[2]?.label}</span></a>
                  </div>
                </div>
              )}
            </div>
          </div>
          {/* ROW 2 — wordmark centered independently of its date badge */}
          <div data-header-top-row className="relative flex min-h-16 items-center justify-between py-3">
            <div className="header-utility-left relative z-20 flex shrink-0 items-center gap-4 xl:gap-7">
                <div className="flex shrink-0 items-center gap-2.5 xl:gap-4">
                  {language === "en" && (
                    <>
                      <ShippingDestinationSwitcher compact showIso hoverPreview flagClassName="text-base lg:text-lg" />
                      <span className="h-3 w-px bg-current opacity-35 shrink-0" aria-hidden="true" />
                    </>
                  )}
                  <PublicLanguageSwitcher />
                </div>
                <span className="header-utility-divider mx-1 h-4 w-px bg-current opacity-25 shrink-0" aria-hidden="true" />
                <div
                  className="header-trade-entry flex items-center"
                  onMouseEnter={openTradeMenu}
                  onMouseLeave={scheduleTradeMenuClose}
                >
                  <Button
                    type="button"
                    variant="ghost"
                    aria-haspopup="menu"
                    aria-expanded={tradeMenuOpen}
                    data-utility-trade
                    onClick={openTradeMenu}
                    className="group/trade header-trade-trigger flex h-auto items-center gap-1.5 rounded-none px-2.5 py-1 font-body text-[10px] tracking-[0.15em]"
                  >
                    <span>TRADE PROGRAM</span>
                    <ChevronDown className="size-3 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  </Button>

                  <div
                    role="menu"
                    className={cn(
                      // Invisible hover bridge above the card keeps the menu open while the
                      // cursor travels from the TRADE link down into the panel.
                      "absolute left-0 top-full z-[60] header-trade-menu transition-opacity duration-200",
                      "before:absolute before:-top-4 before:left-0 before:h-4 before:w-full before:content-['']",
                      tradeMenuOpen ? "opacity-100 visible" : "opacity-0 invisible"
                    )}
                  >
                    <div className="w-[300px] border border-border bg-background py-6 px-8 shadow-lg flex flex-col gap-4">
                      {tradePartner ? (
                        <>
                          <Button variant="ghost" role="menuitem" onClick={() => { setTradeMenuOpen(false); navigate("/trade"); }} className="h-auto justify-start rounded-none p-0 text-left font-body text-sm text-foreground hover:bg-transparent hover:text-muted-foreground">{t("Go to Studio")}</Button>
                          <Button variant="ghost" role="menuitem" onClick={() => { setTradeMenuOpen(false); navigate("/trade/quotes"); }} className="h-auto justify-start rounded-none p-0 text-left font-body text-sm text-foreground hover:bg-transparent hover:text-muted-foreground">{t("My Quotes")}</Button>
                          <Button variant="ghost" role="menuitem" onClick={() => void handleTradeSignOut()} className="h-auto justify-start rounded-none p-0 text-left font-body text-sm text-foreground hover:bg-transparent hover:text-muted-foreground">{t("Sign Out")}</Button>
                        </>
                      ) : <>
                      <button role="menuitem" onClick={() => { setTradeMenuOpen(false); setMegaMenuOpen(false); handleNavClick("/trade/login"); }} className="text-left font-body text-sm text-foreground hover:text-muted-foreground transition-colors">
                        {t("Affluency Trade Program Sign-In")}
                      </button>
                      <button role="menuitem" onClick={() => { setTradeMenuOpen(false); setMegaMenuOpen(false); handleNavClick("/trade-program?intent=apply"); }} className="text-left font-body text-sm text-foreground hover:text-muted-foreground transition-colors">
                        {t("Join The Affluency Trade Program")}
                      </button>
                      <button role="menuitem" onClick={() => { setTradeMenuOpen(false); setServicesOpen(true); }} className="text-left font-body text-sm text-foreground hover:text-muted-foreground transition-colors">
                        {t("Request Affluency Trade Services")}
                      </button>
                      </>}
                    </div>
                  </div>
                </div>
            </div>

            <div className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap">
              <div className="relative">
                <button onClick={scrollToTop} className="group relative cursor-pointer">
                <span className="header-masthead font-brand text-[34px] tracking-[0.16em] lg:text-[38px] leading-none font-normal text-foreground transition-opacity duration-300 group-hover:opacity-70">
                  MAISON AFFLUENCY
                </span>
                <span className="pointer-events-none absolute left-full top-1/2 ml-3 hidden -translate-y-1/2 items-center gap-2 whitespace-nowrap lg:inline-flex" aria-hidden="true">
                  <span className="h-3 w-px bg-current opacity-40" />
                  <span className="font-body text-[9px] font-normal uppercase tracking-[0.22em] opacity-80">Est. 2017</span>
                </span>
              </button>
              </div>

            </div>

            <div className="header-utility-right relative z-20 flex shrink-0 items-center gap-5">

              <Button asChild variant="ghost" className="flex h-auto items-center gap-2 rounded-none p-1 font-body text-xs text-foreground hover:bg-transparent"><Link to="/search" aria-label={t("Search")} title={t("Search")} onClick={closeAllDropdowns}><span className="header-utility-label">{t("Search")}</span><Search className="size-4" strokeWidth={1.25} /></Link></Button>
              <CartNavButton label={t("Cart")} />
              <div ref={setAccountMenuAnchor} className="header-account-entry">
              <DropdownMenu modal={false} open={accountMenuOpen} onOpenChange={(open) => { cancelAccountMenuClose(); setAccountMenuOpen(open); if (open) { setTradeMenuOpen(false); setContactMenuOpen(false); setMegaMenuOpen(false); setActiveRoomMenu(null); } }}>
                <DropdownMenuTrigger asChild>
                <Button variant="ghost" type="button" aria-label="Account menu" className="relative group flex h-auto items-center gap-2 rounded-none p-1 font-body text-xs outline-hidden hover:bg-transparent"
                  onPointerEnter={(event) => { if (event.pointerType === "mouse") openAccountMenu(); }}
                  onPointerLeave={(event) => { if (event.pointerType === "mouse") scheduleAccountMenuClose(); }}>
                  <span className="header-utility-label">{t("Account")}</span>
                  <User className="w-[16px] h-[16px] text-muted-foreground group-hover:text-foreground transition-colors" strokeWidth={1.25} />
                </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent portalContainer={accountMenuAnchor} align="end" sideOffset={4} avoidCollisions={false}
                  onPointerEnter={(event) => { if (event.pointerType === "mouse") cancelAccountMenuClose(); }}
                  onPointerLeave={(event) => { if (event.pointerType === "mouse") scheduleAccountMenuClose(); }}
                  className="border-0 bg-transparent p-0 header-account-menu shadow-none z-[60] min-w-[200px]" data-header-panel>
                  <div className="rounded-md border border-border bg-background p-1 shadow-lg">
                  {tradePartner ? (
                    <>
                      <DropdownMenuItem onClick={() => navigate("/trade")}>{t("Go to Studio")}</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => navigate("/trade/quotes")}>{t("My Quotes")}</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => void handleTradeSignOut()}>{t("Sign Out")}</DropdownMenuItem>
                    </>
                  ) : user ? (
                    <>
                      <div className="px-4 py-2.5 border-b border-border">
                        <p className="font-body text-xs text-muted-foreground truncate">{user.email}</p>
                      </div>
                      <DropdownMenuItem
                        onClick={() => navigate("/favorites")}
                        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted transition-colors"
                      >
                        <Heart className="h-4 w-4 text-primary" />
                        <span className="font-body text-sm">{t("My Favorites & Folders")}</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => navigate("/collector-signup")}
                        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted transition-colors"
                      >
                        <Crown className="h-4 w-4 text-primary" />
                        <span className="font-body text-sm">{t("Private Collector Access")}</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => void handlePublicSignOut()}
                        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted transition-colors text-destructive"
                      >
                        <LogOut className="h-4 w-4" />
                        <span className="font-body text-sm">{t("Sign Out")}</span>
                      </DropdownMenuItem>
                    </>
                  ) : (
                    <>
                      <DropdownMenuItem
                        onClick={() => { setAuthGateMode("signup"); setAuthGateOpen(true); }}
                        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted transition-colors"
                      >
                        <UserPlus className="h-4 w-4 text-primary" />
                        <span className="font-body text-sm">{t("Sign Up")}</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => { setAuthGateMode("login"); setAuthGateOpen(true); }}
                        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted transition-colors"
                      >
                        <LogIn className="h-4 w-4 text-primary" />
                        <span className="font-body text-sm">{t("Log In")}</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => navigate("/favorites")}
                        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted transition-colors"
                      >
                        <Heart className="h-4 w-4 text-primary" />
                        <span className="font-body text-sm">{t("My Favorites & Folders")}</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => navigate("/collector-signup")}
                        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted transition-colors"
                      >
                        <Crown className="h-4 w-4 text-primary" />
                        <span className="font-body text-sm">{t("Private Collector Access")}</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => navigate("/trade-program")}
                        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted transition-colors"
                      >
                        <Briefcase className="h-4 w-4 text-primary" />
                        <span className="font-body text-sm">{t("Trade Program")}</span>
                      </DropdownMenuItem>
                    </>
                  )}
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
              </div>

            </div>
          </div>

          <nav ref={desktopRoomNavRef} data-header-primary-row data-full-width-menu={megaMenuOpen && activeRoomMenu === "furniture" ? "true" : undefined} aria-label="Product collections" className="header-collection-row relative">
            <div className="header-main-links flex items-center gap-4 xl:gap-6">
              {desktopProductMenus.map((menu) => (
                <React.Fragment key={menu.key}>
                <div
                  className="static"
                  onMouseEnter={keepRoomMenuOpen}
                  onMouseLeave={scheduleRoomMenuClose}
                >
                  <Button
                    ref={menu.key === "lighting" ? lightingTriggerRef : menu.key === "decor" ? decorTriggerRef : undefined}
                    type="button"
                    variant="ghost"
                    onMouseEnter={() => { preloadRoomMenuPhotos(); openRoomMenu(menu.key); }}
                    onFocus={() => openRoomMenu(menu.key)}
                    onClick={() => openRoomMenu(menu.key)}
                    aria-expanded={megaMenuOpen && activeRoomMenu === menu.key}
                    className={cn(
                      "group relative h-auto rounded-none p-0 font-body text-[12px] uppercase tracking-[0.2em] font-normal text-muted-foreground hover:bg-transparent hover:text-foreground whitespace-nowrap",
                      megaMenuOpen && activeRoomMenu === menu.key && "text-foreground"
                    )}
                  >
                    <span className="link-underline-grow">{t(menu.label)}</span>
                  </Button>

                  {megaMenuOpen && activeRoomMenu === menu.key && (
                    <div ref={megaMenuRef} data-room-menu={menu.key} className={cn("absolute top-full z-50 bg-background max-h-[calc(100dvh-var(--header-h)-1rem)] overflow-y-auto overscroll-contain", menu.key === "furniture" ? "left-0 right-0 w-full shadow-lg" : "left-1/2 mt-1 w-[min(74rem,calc(100vw-48px))] shadow-xl")} style={menu.key === "furniture" ? undefined : { translate: "-50% 0" }}>
                      <ProductDropdownPanel
                        menuKey={menu.key}
                        menuVisit={menuVisits[menu.key] ?? 0}
                        rotationState={productImageRotations.current}
                        cards={menuPools[menu.key] ?? []}
                        roomScenes={roomScenes}
                        onCategoryLink={(category, subcategory) => navigateFromMegaMenu(category, subcategory ?? null)}
                        onRoomNavigate={navigateToRoom}
                        onFullCatalogue={() => { setMegaMenuOpen(false); setActiveRoomMenu(null); navigate("/search?view=grid"); }}
                        onPieceNavigate={navigateToPiece}
                      />
                    </div>
                  )}
                </div>
                {menu.key === "furniture" && <Button variant="ghost" className="group" onClick={() => { closeAllDropdowns(); handleNavClick("/designers"); }}><span className="link-underline-grow">{t("Designers")}</span></Button>}
                </React.Fragment>
              ))}
            </div>
            <div className="header-editorial-links flex items-center gap-4 xl:gap-6">
              <Button variant="ghost" className="group" onClick={() => { closeAllDropdowns(); handleNavClick("/gallery"); }}><span className="link-underline-grow">{t("Our Gallery")}</span></Button>
              <Button variant="ghost" className="group" data-nav-journal onClick={() => { closeAllDropdowns(); handleNavClick("/journal"); }}><span className="link-underline-grow">{t("Journal")}</span></Button>
            </div>
          </nav>
        </div>
      </div>
    </nav>
    <TradeServicesRequestModal open={servicesOpen} onOpenChange={setServicesOpen} />
    {authGateMounted && (
      <React.Suspense fallback={null}>
        <AuthGateDialog open={authGateOpen} onClose={() => setAuthGateOpen(false)} action="access your account" initialMode={authGateMode} />
      </React.Suspense>
    )}
    <SignOutConfirmDialog
      open={signOutConfirmOpen}
      onOpenChange={setSignOutConfirmOpen}
      onConfirm={() => void handleTradeSignOut()}
    />
    </>;
};
export default Navigation;