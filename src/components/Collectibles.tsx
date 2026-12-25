import { usePublicImageAlt } from "@/hooks/usePublicImageAlt";
import { designerImageAlt } from "@/lib/imageAlt";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { motion } from "framer-motion";
import { CldPicture } from "@/components/ui/CldPicture";
import { useNavigate } from "@/lib/router-compat";
import { englishPublicPath, localizedPublicHref, prefixedLanguageOf } from "@/lib/publicLocalizedRoutes";
import CuratorPicksLegend from "./CuratorPicksLegend";
import { useAuthGate } from "@/hooks/useAuthGate";
import AuthGateDialog from "@/components/AuthGateDialog";
import { GALLERY } from "@/constants/galleryIndex";
import { GALLERY_THUMBNAILS } from "@/constants/galleryThumbnails";
import { useInView } from "framer-motion";
import { useRef, useState, useMemo, useEffect, useCallback, Fragment } from "react";
import { useLightboxSwipe } from "@/hooks/useLightboxSwipe";
import { ChevronDown, ExternalLink, Gem, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Search, X, SlidersHorizontal, MessageSquareQuote, FileDown, CornerDownRight, Scale } from "lucide-react";
import QuoteRequestDialog from "./QuoteRequestDialog";
import PinchZoomImage from "./PinchZoomImage";
import { trackCTA } from "@/lib/analytics";
import { shareProfileOnWhatsApp, buildDesignerOgUrl, buildPieceOgUrl, withOgCacheBust } from "@/lib/whatsapp-share";
import ShareMenu from "./ShareMenu";
import { warmCuratorPickSet } from "@/lib/curatorPickPreload";
import { scrollToSection } from "@/lib/scrollToSection";
import WhatsAppShareButton from "./WhatsAppShareButton";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { useCompare } from "@/contexts/CompareContext";
import { cn } from "@/lib/utils";
import { formatDesignerName } from "@/lib/nameFormat";
import { formatEditionLabel } from "@/lib/editionLabel";
import ProductCardDescriptionOverlay from "@/components/ui/ProductCardDescriptionOverlay";
import LightboxDescriptionDropdown from "@/components/ui/LightboxDescriptionDropdown";
import { useVisibleCollectibleDesigners } from "@/hooks/useCollectibleOverrides";
import type { CollectibleDesigner, CollectiblePick } from "@/lib/collectibleRoster";
import { resolveCuratorPickDescription } from "@/lib/curatorPickDescription";
import { Input } from "@/components/ui/input";
// Accordion removed — now using card grid layout
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Checkbox } from "@/components/ui/checkbox";
import CategorySidebar from "@/components/CategorySidebar";
import { CATEGORY_ORDER, SUBCATEGORY_MAP } from "@/lib/productTaxonomy";
import { categoryUrl } from "@/lib/categorySlugs";
import { readPendingCategoryFilter } from "@/lib/pendingCategoryFilter";

import { VisuallyHidden } from "@radix-ui/react-visually-hidden";

// Designer images
const atelierDemichelisImg = cloudinaryUrl("Screen_Shot_2025-12-11_at_11.44.20_PM_bj90pt", { width: 800, quality: "auto", crop: "fill" });
const kikoLopezImg = cloudinaryUrl("Screen_Shot_2025-12-12_at_1.08.35_AM_uzbbxd", { width: 800, quality: "auto", crop: "fill" });
const nathalieZieglerImg = cloudinaryUrl("Screen_Shot_2025-12-11_at_11.41.17_PM_r8vwke", { width: 800, quality: "auto", crop: "fill" });
const maartenVrolijkImg = cloudinaryUrl("Screen_Shot_2025-12-14_at_7.32.25_AM_wujvd4", { width: 800, quality: "auto", crop: "fill" });
const matthieuGicquelImg = cloudinaryUrl("Screen_Shot_2026-02-26_at_4.13.15_PM_emrclr", { width: 800, quality: "auto", crop: "fill" });
const christopherBootsCollImg = cloudinaryUrl("Screen_Shot_2026-03-30_at_6.50.02_PM_ilziod", { width: 800, quality: "auto", crop: "fill" });
const christopherBootsPrometheusIII = cloudinaryUrl("Screen_Shot_2026-03-30_at_7.30.45_PM_yznarq", { width: 1200, quality: "auto:good", crop: "fill" });

// Curators' Picks images
import demichelisPick1Asset from "@/assets/curators-picks/demichelis-1.jpg.asset.json";
import demichelisPick2Asset from "@/assets/curators-picks/demichelis-2.jpg.asset.json";
import demichelisPick3Asset from "@/assets/curators-picks/demichelis-3.jpg.asset.json";
import demichelisPick4Asset from "@/assets/curators-picks/demichelis-4.jpg.asset.json";
import matthieuGicquelGeodeAsset from "@/assets/curators-picks/matthieu-gicquel-geode.jpg.asset.json";
import maartenVrolijkVesselAsset from "@/assets/curators-picks/maarten-vrolijk-sakura.jpg.asset.json";
import kikoLopezMirrorAsset from "@/assets/curators-picks/kiko-lopez-mirror.jpg.asset.json";
import nathalieZieglerSnakeVesselAsset from "@/assets/curators-picks/nathalie-ziegler-snake-vessel.jpg.asset.json";
const rowinAtelierImg = cloudinaryUrl("Screen_Shot_2025-12-14_at_10.54.13_AM_r7npgu", { width: 800, quality: "auto", crop: "fill" });
import rowinNoneIiLampAsset from "@/assets/curators-picks/rowin-none-ii-lamp.jpg.asset.json";
const marcantonioBrandoliniImg = cloudinaryUrl("Screen_Shot_2025-12-14_at_11.02.28_AM_icg7b9", { width: 800, quality: "auto", crop: "fill" });
import marcantonioCotissiVesselAsset from "@/assets/curators-picks/marcantonio-cotissi-vessel.jpg.asset.json";
const thierryLemaireImg = cloudinaryUrl("thierry-lemaire_heyrtj", { width: 800, quality: "auto", crop: "fill" });
import thierryLemaireOrsayAsset from "@/assets/curators-picks/thierry-lemaire-orsay.jpg.asset.json";
const thierryLemaireNiko300 = cloudinaryUrl("Screen_Shot_2026-03-10_at_3.06.48_PM_kohqxi", { width: 1200, quality: "auto:good", crop: "fill" });
const pierreBonnefilleImg = cloudinaryUrl("pierre-bonnefille", { width: 800, quality: "auto", crop: "fill" });
const pierreBonnefilleBronzePainting = cloudinaryUrl("art-master-bronze_hf6bad", { width: 1200, quality: "auto:good", crop: "fill" });
const pierreBonnefilleBronzePainting208 = cloudinaryUrl("Screen_Shot_2026-02-22_at_6.27.12_PM_haymp0", { width: 1200, quality: "auto:good", crop: "fill" });
const herveVanDerStraetenImg = cloudinaryUrl("Screen_Shot_2025-12-12_at_12.15.28_AM_nraulk", { width: 800, quality: "auto", crop: "fill" });
import herveMicmacAsset from "@/assets/curators-picks/herve-vds-micmac.jpg.asset.json";
const herveArthurLamp = cloudinaryUrl("Screen_Shot_2026-02-23_at_10.47.13_AM_cukmu3", { width: 1200, quality: "auto:good", crop: "fill" });
const herveBubblingLamp = cloudinaryUrl("Screen_Shot_2026-02-23_at_10.50.06_AM_caibdj", { width: 1200, quality: "auto:good", crop: "fill" });
const herveDaphnePendant = cloudinaryUrl("Screen_Shot_2026-02-23_at_10.55.49_AM_loicir", { width: 1200, quality: "auto:good", crop: "fill" });
const herveTourbillonPendant = cloudinaryUrl("Screen_Shot_2026-02-23_at_11.01.34_AM_j7dggg", { width: 1200, quality: "auto:good", crop: "fill" });
const herveFacettedPendant = cloudinaryUrl("Screen_Shot_2026-02-23_at_11.07.41_AM_lbv2zc", { width: 1200, quality: "auto:good", crop: "fill" });
const herveTumulteMirror = cloudinaryUrl("Screen_Shot_2026-02-23_at_11.10.56_AM_un5mxc", { width: 1200, quality: "auto:good", crop: "fill" });
const herveEmpileeConsole = cloudinaryUrl("Screen_Shot_2026-02-23_at_11.16.19_AM_p0jbm0", { width: 1200, quality: "auto:good", crop: "fill" });
const emmanuelBabledImg = cloudinaryUrl("Screen_Shot_2025-12-12_at_2.16.52_PM_fojs2q", { width: 800, quality: "auto", crop: "fill" });
import emmanuelBabledPick1Asset from "@/assets/curators-picks/emmanuel-babled-1.jpg.asset.json";
const emmanuelBabledPick2 = cloudinaryUrl("Screen_Shot_2026-03-05_at_8.08.08_PM_e3yqrd", { width: 1200, quality: "auto:good", crop: "fill" });
import emmanuelBabledPick3Asset from "@/assets/curators-picks/emmanuel-babled-3.jpg.asset.json";
import emmanuelBabledPick4Asset from "@/assets/curators-picks/emmanuel-babled-4.jpg.asset.json";
import emmanuelBabledPick5Asset from "@/assets/curators-picks/emmanuel-babled-5.jpg.asset.json";
import emmanuelBabledPick6Asset from "@/assets/curators-picks/emmanuel-babled-6.jpg.asset.json";
import emmanuelBabledPick7Asset from "@/assets/curators-picks/emmanuel-babled-7.jpg.asset.json";
import sotirioRedParchment1Asset from "@/assets/curators-picks/sotirio-red-parchment-01.png.asset.json";
import sotirioRedParchment2Asset from "@/assets/curators-picks/sotirio-red-parchment-02.png.asset.json";

const sotirioRedParchment1 = sotirioRedParchment1Asset.url;
const sotirioRedParchment2 = sotirioRedParchment2Asset.url;
const demichelisPick1 = demichelisPick1Asset.url;
const demichelisPick2 = demichelisPick2Asset.url;
const demichelisPick3 = demichelisPick3Asset.url;
const demichelisPick4 = demichelisPick4Asset.url;
const matthieuGicquelGeode = matthieuGicquelGeodeAsset.url;
const maartenVrolijkVessel = maartenVrolijkVesselAsset.url;
const kikoLopezMirror = kikoLopezMirrorAsset.url;
const nathalieZieglerSnakeVessel = nathalieZieglerSnakeVesselAsset.url;
const rowinNoneIiLamp = rowinNoneIiLampAsset.url;
const marcantonioCotissiVessel = marcantonioCotissiVesselAsset.url;
const thierryLemaireOrsay = thierryLemaireOrsayAsset.url;
const herveMicmac = herveMicmacAsset.url;
const emmanuelBabledPick1 = emmanuelBabledPick1Asset.url;
const emmanuelBabledPick3 = emmanuelBabledPick3Asset.url;
const emmanuelBabledPick4 = emmanuelBabledPick4Asset.url;
const emmanuelBabledPick5 = emmanuelBabledPick5Asset.url;
const emmanuelBabledPick6 = emmanuelBabledPick6Asset.url;
const emmanuelBabledPick7 = emmanuelBabledPick7Asset.url;
const emmanuelBabledPick8 = cloudinaryUrl("babled-osmosi-verde-cipria-_rukmyr", { width: 1200, quality: "auto:good", crop: "fill" });
const ericSchmittImg = cloudinaryUrl("Screen_Shot_2026-02-26_at_4.16.30_PM_ijgqlu", { width: 800, quality: "auto", crop: "fill" });
const ericSchmittDrageeConsole = cloudinaryUrl("Screen_Shot_2026-02-22_at_3.45.40_PM_biri0t", { width: 1200, quality: "auto:good", crop: "fill" });
const ericSchmittSaturneTable = cloudinaryUrl("Screen_Shot_2026-03-05_at_8.31.49_PM_clsiml", { width: 1200, quality: "auto:good", crop: "fill" });
const ericSchmittFrameTable = cloudinaryUrl("Screen_Shot_2026-02-22_at_3.51.08_PM_kwaasy", { width: 1200, quality: "auto:good", crop: "fill" });
const ericSchmittAnneauLamp = cloudinaryUrl("Screen_Shot_2026-02-22_at_3.56.09_PM_ocju7w", { width: 1200, quality: "auto:good", crop: "fill" });
const ericSchmittDentelleConsole = cloudinaryUrl("Screen_Shot_2026-02-22_at_3.59.30_PM_jxhhdg", { width: 1200, quality: "auto:good", crop: "fill" });
const ericSchmittFloatingTable = cloudinaryUrl("Screen_Shot_2026-02-22_at_4.00.57_PM_tkv0sz", { width: 1200, quality: "auto:good", crop: "fill" });
const ericSchmittRocwoodTable = cloudinaryUrl("Screen_Shot_2026-02-22_at_4.02.38_PM_ttd1me", { width: 1200, quality: "auto:good", crop: "fill" });
export const collectibleDesigners: Array<{
  id?: string;
  name: string;
  founder?: string;
  specialty: string;
  image: string;
  biography: string;
  notableWorks: string;
  notableWorksLink?: { text: string; galleryIndex: number };
  philosophy: string;
  curatorPicks: Array<{
    image: string;
    hoverImage?: string;
    title: string;
    category: string;
    subcategory?: string;
    materials: string;
    dimensions: string;
    lead_time?: string;
    edition?: string;
    tags?: string[];
    description?: string;
    pdfUrl?: string;
    pdfFilename?: string;
  }>;
  links: Array<{ type: string; url?: string }>;
}> = [
  {
    id: "atelier-demichelis",
    name: "Atelier Demichelis",
    founder: "Laura Demichelis",
    specialty: "Limited Edition Lighting & Artisan Craftsmanship",
    image: atelierDemichelisImg,
    biography:
      "Atelier Demichelis is a contemporary design studio specializing in limited edition lighting fixtures. Each piece is meticulously handcrafted, combining traditional techniques with innovative design. Their Bud Table Lamp represents their commitment to creating functional art objects with exceptional attention to detail.",
    notableWorks: "Limited Edition Bud Table Lamp, Artisan Lighting Collection",
    notableWorksLink: { text: "Bud Table Lamp", galleryIndex: GALLERY.UNIQUE_BY_DESIGN_VIGNETTE },
    philosophy: "We create lighting that elevates everyday moments into experiences of beauty and contemplation.",
    curatorPicks: [
      { image: demichelisPick1, hoverImage: "https://res.cloudinary.com/dif1oamtj/image/upload/w_1200,q_auto:good,f_auto/v1773313356/IMG_2556_1_uuj7c3.jpg", title: "Babel Table Lamp", category: "Lighting", subcategory: "Table Lamps", materials: "Bronze • Brass • Ash wood • White fabric shade", dimensions: "Ø45 × H60.9 cm", edition: "Numbered edition of 20" },
      { image: demichelisPick4, title: "Echo Floor Lamp", category: "Lighting", subcategory: "Floor Lamps", materials: "Patinated and varnished brass", dimensions: "Ø38 × H166 cm", edition: "Numbered edition of 20" },
      { image: demichelisPick2, hoverImage: "https://res.cloudinary.com/dif1oamtj/image/upload/w_1200,q_auto:good,f_auto/v1772085686/bedroom-alt_yk0j0d.jpg", title: "Bud Table Lamp", category: "Lighting", subcategory: "Table Lamps", materials: "Bronze • White oak • Hand-made fabric shade", dimensions: "Ø40 × H71 cm", edition: "Numbered edition of 20" },
      { image: demichelisPick3, title: "Table d'appoint RHINO", category: "Tables", subcategory: "Side Tables", materials: "Patinated bronze • Raw brass • Brown cowhide leather top", dimensions: "H43.5 × L35 cm", edition: "Numbered edition of 8 + 2 APs" },
    ],
    links: [
      { type: "Instagram", url: "https://instagram.com/atelier_demichelis" },
      { type: "Curators' Picks" },
    ],
  },
  {
    id: "emmanuel-babled",
    name: "Emmanuel Babled",
    specialty: "Sculptural Glass & Marble Design",
    image: emmanuelBabledImg,
    biography: "Emmanuel Babled is a French-Italian designer renowned for his limited edition sculptural objects in glass and marble. His Osmosi Series represents the pinnacle of material exploration and artistic vision, blending organic forms with exceptional craftsmanship. Each piece is a unique work of art that pushes the boundaries of material possibilities.",
    notableWorks: "Osmosi Series Sculptured Book Cover, Glass Sculptures, Marble Objects",
    notableWorksLink: { text: "Sculptured Book Cover from the Osmosi Series", galleryIndex: GALLERY.PANORAMIC_CITYSCAPE_VIEWS },
    philosophy: "I explore the boundaries between art and design, creating objects that challenge perception and celebrate material beauty.",
    curatorPicks: [
      { image: emmanuelBabledPick1, title: "Osmosi — Console", category: "Tables", subcategory: "Console", materials: "Carrara marble, Murano blown glass", dimensions: "H80 × L160 × D35 cm", edition: "" },
      { image: emmanuelBabledPick2, title: "Coral Coffee Table", category: "Tables", subcategory: "Coffee Table", materials: "Bianco Carrara marble, plexiglass", dimensions: "L150 × W100 × H28 cm", edition: "" },
      { image: emmanuelBabledPick3, title: "Pyros Marini — Vase", category: "Decorative Object", subcategory: "Vase", materials: "Murano blown glass (Venini)", dimensions: "H45 × Ø30 cm", edition: "" },
      { image: emmanuelBabledPick4, title: "Quark Bronze Coffee Table", category: "Tables", subcategory: "Coffee Table", materials: "Bronze", dimensions: "H30 × L122.5 × W83 cm", edition: "" },
      { image: emmanuelBabledPick5, title: "Siliceaarenaria — Vessels", category: "Decorative Object", subcategory: "Vessel", materials: "Murano blown glass (Venini)", dimensions: "Ø25 × H22 cm (each)", edition: "" },
      { image: emmanuelBabledPick6, title: "Etna Cabinet — Stripes", category: "Storage", subcategory: "Cabinet", materials: "Murano glass doors • Lava stone legs", dimensions: "H85 × L120 × D45 cm", edition: "" },
      { image: emmanuelBabledPick7, title: "Osmosi — Side Table", category: "Tables", subcategory: "Side Table", materials: "Carrara marble • Murano blown glass", dimensions: "H55 × Ø60 cm", edition: "" },
      { image: emmanuelBabledPick8, title: "OSMOSIS Series — Sculptural Book Cover", category: "Decorative Object", subcategory: "Sculptural Object", materials: "Murano blown glass", dimensions: "", edition: "" },
    ],
    links: [
      { type: "Instagram", url: "https://instagram.com/emmanuelbabled" },
      { type: "Curators' Picks" },
    ],
  },
  {
    id: "eric-schmitt-studio",
    name: "Éric Schmitt Studio",
    specialty: "Sculptural Bronze & Marble Design",
    image: ericSchmittImg,
    biography: "French designer Éric Schmitt believes that 'a piece of furniture needs to exude silence so it can be loved for a long time.' Rather than explaining his work, he prefers to let his objects speak for themselves. His sculptural forms—from the graceful arch of a marble cabinet to the enduring silhouette of a Jarre table—echo the Romanesque churches and medieval architecture of his native Burgundy region. Represented by Carpenters Workshop Gallery, his pieces blur the line between collectible design and fine art.",
    notableWorks: "Chairie (dining chair featured at Maison Affluency), Jarre Table, Marble Cabinet Series, Table Soleil",
    notableWorksLink: { text: "Chairie Dining Chair", galleryIndex: GALLERY.PANORAMIC_CITYSCAPE_VIEWS },
    philosophy: "A piece of furniture needs to exude silence so it can be loved for a long time.",
    curatorPicks: [
      { image: ericSchmittDrageeConsole, title: "Dragée Console", category: "Tables", subcategory: "Console", materials: "Bronze and lacquered polyester resin or pink marble tops", dimensions: "H 85 × L 120 cm", edition: "8 copies and 4 artist's proofs" },
      { image: ericSchmittSaturneTable, title: "Saturne Coffee Table", category: "Tables", subcategory: "Coffee Table", materials: "Two shades of patinated bronze or patinated and nickel plated bronze", dimensions: "H 45 × Ø 90 cm", edition: "24 copies and 4 artist's proofs" },
      { image: ericSchmittFrameTable, title: "Frame Table Low Side Table", category: "Tables", subcategory: "Side Table", materials: "Black patinated and polished bronze", dimensions: "L 50 × W 29 × H 40 cm", edition: "" },
      { image: ericSchmittAnneauLamp, title: "Anneau Pendant Lamp", category: "Lighting", subcategory: "Ceiling Lights", materials: "Alabaster, bronze & brass", dimensions: "Ø 70 / 80 / 90 / 100 cm", edition: "" },
      { image: ericSchmittDentelleConsole, title: "Dentelle Console", category: "Tables", subcategory: "Console", materials: "Silver plated bronze and steel", dimensions: "L 90 × W 40 × H 96 cm", edition: "4 copies and 4 artist's proofs" },
      { image: ericSchmittFloatingTable, title: "Floating Table One Foot", category: "Tables", subcategory: "Dining Table", materials: "Wood top and legs, blown glass bases", dimensions: "Ø 130 × H 75 cm", edition: "" },
      { image: ericSchmittRocwoodTable, title: "Rocwood Dining Table", category: "Tables", subcategory: "Dining Table", materials: "Patinated bronze base, black tinted walnut top", dimensions: "L 330 × W 120 × H 75 cm — Made to measure on request", edition: "24 copies and 4 artist's proofs" },
    ],
    links: [
      { type: "Instagram", url: "https://www.instagram.com/studio_eric_schmitt_/" },
      { type: "Curators' Picks" },
    ],
  },
  {
    id: "herve-van-der-straeten",
    name: "Hervé van der Straeten",
    specialty: "Bronze Sculpture & Lighting Design",
    image: herveVanDerStraetenImg,
    biography:
      "Hervé van der Straeten is a renowned French designer and sculptor who began his career as a jewelry designer for haute couture houses. His transition to furniture and lighting brought his expertise in bronze work to larger scale. His chandeliers and furniture pieces are characterized by their organic forms and masterful metalwork.",
    notableWorks: "Mic Mac Chandelier, Bronze Console Series, Sculptural Mirrors",
    notableWorksLink: { text: "Mic Mac Chandelier", galleryIndex: GALLERY.A_MASTERFUL_SUITE },
    philosophy:
      "I work with bronze as a jeweler works with precious metals—creating pieces that capture light and movement.",
    curatorPicks: [
      { image: herveEmpileeConsole, title: "Empilée Console", category: "Furniture", subcategory: "Consoles", materials: "Precariously balanced wood lacquered slabs resting on bronze wedges, characteristic of the designer's research into structure", dimensions: "L 200 x l 45 x H 85 cm - 72 kg", edition: "Edition of 20" },
      { image: herveDaphnePendant, title: "Daphne Pendant", category: "Lighting", subcategory: "Pendants", materials: "Golden-brown patinated bronze", dimensions: "Ø 100 x H 140 cm - 57kg", edition: "Edition of 40" },
      { image: herveTumulteMirror, title: "Tumulte Convex Mirror", category: "Decorative Objects", subcategory: "Mirrors", materials: "Constellation of lacquered, bubble-like pebbles in Prussian blue, set in a swirling vortex of bronze", dimensions: "W 127 x H 138 cm - 56kg", edition: "Edition of 3" },
      { image: herveArthurLamp, title: "Arthur Lamp", category: "Lighting", subcategory: "Table Lamps", materials: "Patinated bronze Vison Nuancé and Montblanc fabric lampshade", dimensions: "Ø 39 x H 51.5 cm - 8kg" },
      { image: herveBubblingLamp, title: "Bubbling Lamp", category: "Lighting", subcategory: "Table Lamps", materials: "Bronze with a golden brown patina, diffuses a soft light which is surreptitiously captured by the crystal spheres adorning its base.\nAlso available in bronze with a black or silver patina – possibility to change lampshade colour", dimensions: "Ø 32 x H 51.5 cm - 4 kg" },
      { image: herveFacettedPendant, title: "Facetted Pendant", category: "Lighting", subcategory: "Pendants", materials: "Golden brown patinated Bronze\nAlso available in large size, with patinated or lacquered bronze", dimensions: "Ø 40cm x H 155 cm - 15kg" },
      { image: herveTourbillonPendant, title: "Tourbillon Pendant", category: "Lighting", subcategory: "Pendants", materials: "Golden-brown patinated bronze", dimensions: "Ø 40 x H 129.3 cm" },
      { image: "https://res.cloudinary.com/dif1oamtj/image/upload/w_1200,q_auto:good,c_fill,f_auto/v1773196208/Screen_Shot_2026-03-11_at_10.29.03_AM_givmmu.png", title: "MicMac Chandelier", category: "Lighting", subcategory: "Chandeliers", materials: "Cage of bronze with a golden brown patina", dimensions: "70 × 70 × 55 cm / 40 kg", edition: "Edition of 40", description: "At once organic with a hint of botanical aspect, this chandelier is fashioned into a cage of bronze with a golden brown patina to diffuse a soft, warm light, creating an infinite shadow show.\n1 LED bulb 17.5 W", pdfUrl: "https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/assets/specs%2Fmicmac-chandelier-472.pdf", pdfFilename: "MicMac-Chandelier-472-Spec.pdf" },
    ],
    links: [
      { type: "Instagram", url: "https://instagram.com/hervevanderstraetengalerie" },
      { type: "Curators' Picks" },
    ],
  },
  {
    id: "kiko-lopez",
    name: "Kiko Lopez",
    specialty: "Artisan Mirrors & Reflective Surfaces",
    image: kikoLopezImg,
    biography:
      "Kiko Lopez is a French master mirror artisan renowned for creating extraordinary reflective surfaces that blur the line between functional object and sculptural art. Using traditional techniques combined with innovative approaches to glass and metal, his mirrors transform spaces with their unique textural qualities and light-capturing properties. His Silver Glass Hammer Mirror and Shadow Drawings Mirror exemplify his distinctive style of treating mirrors as artistic statements.",
    notableWorks: "Silver Glass Hammer Mirror, Shadow Drawings Mirror, Antiqued Mirror Collection, Sculptural Reflective Surfaces",
    notableWorksLink: { text: "Silver Glass Hammer Mirror", galleryIndex: GALLERY.DESIGN_TABLEAU },
    philosophy: "A mirror is not merely a reflection—it is a portal that transforms light and space into something magical.",
    curatorPicks: [
      { image: kikoLopezMirror, title: "Shadow Drawings Mirror", category: "Decorative Object", subcategory: "Mirrors", materials: "Antiqued glass • Bronze patina frame", dimensions: "H100 × W70 cm", edition: "Unique Piece" },
    ],
    links: [
      { type: "Instagram", url: "https://instagram.com/kikolumieres" },
      { type: "Curators' Picks" },
    ],
  },
  {
    id: "maarten-vrolijk",
    name: "Maarten Vrolijk",
    specialty: "Contemporary Handblown Glass Art & Sculptural Vessels",
    image: maartenVrolijkImg,
    biography:
      "Maarten Vrolijk is a Dutch designer known for his sculptural approach to furniture design. His work explores the intersection of art and functionality, creating pieces that challenge conventional forms while remaining inherently practical. Each creation reflects his deep understanding of materials and his commitment to pushing the boundaries of contemporary design.",
    notableWorks: "Sakura TRP 22001, Sculptural Glass Vessels, Unique Art Pieces",
    notableWorksLink: { text: "Sakura TRP 22001", galleryIndex: GALLERY.AN_INVITING_LOUNGE_AREA },
    philosophy: "Furniture should be a conversation between form and function—each piece tells a story of material and intention.",
    curatorPicks: [
      { image: maartenVrolijkVessel, title: "Sakura TRP 22001", category: "Decorative Object", subcategory: "Vessels", materials: "Handblown & sculpted glass, unique piece with certificate", dimensions: "H 52 cm × W 40 cm × D 41 cm", edition: "Unique Piece" },
    ],
    links: [
      { type: "Instagram", url: "https://instagram.com/maartenvrolijk" },
      { type: "Curators' Picks" },
    ],
  },
  {
    id: "marcantonio-brandolini-dadda",
    name: "Marcantonio Brandolini D'Adda",
    specialty: "Glass Art & Sculptural Vessels",
    image: marcantonioBrandoliniImg,
    biography:
      "Marcantonio Brandolini D'Adda is an Italian glass artist whose work represents the finest traditions of Murano glassmaking combined with contemporary artistic vision. His vessels are celebrated for their organic forms and exceptional craftsmanship.",
    notableWorks: "Unknow N.83 Cotissi Vessel, Murano Glass Sculptures",
    notableWorksLink: { text: "Unknow N.83 Cotissi Vessel", galleryIndex: GALLERY.THE_DETAILS_MAKE_THE_DESIGN },
    philosophy: "Glass is a living material that captures light and transforms space into poetry.",
    curatorPicks: [
      { image: marcantonioCotissiVessel, title: "Unknow N.83 Cotissi Vessel", category: "Decorative Object", subcategory: "Vessels", materials: "Hand-blown Murano glass", dimensions: "H32 × Ø37 cm", edition: "Unique Piece" },
    ],
    links: [
      { type: "Instagram", url: "https://www.instagram.com/marcantoniobrandolinistudio/" },
      { type: "Curators' Picks" },
    ],
  },
  {
    id: "christopher-boots",
    name: "Christopher Boots",
    specialty: "Sculptural Crystal & Bronze Lighting",
    image: christopherBootsCollImg,
    biography:
      "Christopher Boots is a Melbourne-based lighting designer whose work occupies the rare intersection of geology, sculpture, and illumination. Since founding his eponymous studio, Boots has developed a distinctive practice centred on the transformation of raw natural materials — quartz crystals, marble, alabaster, and semi-precious stones — into dramatic, large-scale luminaires.",
    notableWorks: "Prometheus III Astraea, Ouranos Series, Q Series Diamond Chandeliers",
    philosophy: "I want to make objects that outlast their owners. Crystal has been forming underground for millions of years. The least I can do is give it a setting worthy of that patience.",
    curatorPicks: [
      { image: christopherBootsPrometheusIII, title: "Prometheus III Astraea", category: "Lighting", subcategory: "Pendant", materials: "Brass, Lapis Lazuli, Quartz Crystal", dimensions: "900 x 65 mm", tags: ["Genesis Collection"] },
    ],
    links: [
      { type: "Instagram", url: "https://www.instagram.com/christopherboots/" },
      { type: "Curators' Picks" },
    ],
  },
  {
    id: "pierre-bonnefille",
    name: "Pierre Bonnefille",
    specialty: "Patinated Surfaces, Paintings & Furniture",
    image: pierreBonnefilleImg,
    biography:
      "Pierre Bonnefille is a French artist, painter, designer and 'Maître d'Art' — a title awarded by the French Ministry of Culture to masters of exceptional craft. A graduate of École Boulle and École Nationale Supérieure des Arts Décoratifs, he creates his own materials from mineral powder, limestone, lava, marble, earth, natural pigments and metallic powders. His Bronze Paintings are monumental works where material and color become inseparable.",
    notableWorks: "Bronze Painting 204 (Maison Affluency), Café Marly at the Louvre, Mineral Painting Series",
    notableWorksLink: { text: "Bronze Painting 204", galleryIndex: GALLERY.A_DESIGN_TREASURE_TROVE },
    philosophy: "The material, colors and light are inseparable in my work. I create my own textures from the earth itself.",
    curatorPicks: [
      { image: pierreBonnefilleBronzePainting208, title: "Bronze Painting 208, 2024", category: "Wall Art", tags: ["Wall Art", "Art"], materials: "Mixed media on metallic mesh", dimensions: "H 225 x W 515 cm" },
      { image: "https://res.cloudinary.com/dif1oamtj/image/upload/w_1200,q_auto:good,f_auto/v1773620660/Screen_Shot_2026-03-16_at_8.23.51_AM_u4u9b8.png", hoverImage: "https://res.cloudinary.com/dif1oamtj/image/upload/w_1200,q_auto:good,f_auto/v1773620318/AffluencySG_075_1_2_1_kge9am.jpg", title: "Bronze Painting 204, 2023", category: "Wall Art", tags: ["Wall Art", "Art"], materials: "(Signed & Dated)\nMixed Media On Metallic Mesh", dimensions: "130 × 130 cm" },
    ],
    links: [
      { type: "Curators' Picks" },
    ],
  },
  {
    id: "rowin-atelier",
    name: "RoWin' Atelier",
    founder: "Rochette Frederic & Winkler Hervé",
    specialty: "Artisan Ceramics & Sculptural Objects",
    image: rowinAtelierImg,
    biography:
      "RoWin' Atelier is a French ceramics studio renowned for creating exceptional handcrafted pieces that blend traditional techniques with contemporary design. Each creation showcases meticulous attention to detail and a deep understanding of material properties.",
    notableWorks: "None II Table Lamp",
    notableWorksLink: { text: "None II Table Lamp", galleryIndex: GALLERY.REFINED_DETAILS },
    philosophy: "Every piece of clay holds the potential for extraordinary beauty when shaped by skilled hands.",
    curatorPicks: [
      { image: cloudinaryUrl("Screen_Shot_2026-03-12_at_9.59.04_PM_jysfm3", { width: 800, quality: "auto", crop: "fill" }), hoverImage: cloudinaryUrl("IMG_2744_pgfojp", { width: 800, quality: "auto", crop: "fill" }), title: "None II Table Lamp", category: "Lighting", subcategory: "Table Lamps", materials: "Cippolino Verde Marble, Silver-Plated brass", dimensions: "39 cm × 22.5 cm × H 58 cm", edition: "Unique Piece" },
      
    ],
    links: [
      { type: "Instagram", url: "https://www.instagram.com/rowin_atelier/" },
      { type: "Curators' Picks" },
    ],
  },
  {
    id: "thierry-lemaire-collectible",
    name: "Thierry Lemaire",
    specialty: "Sculptural Furniture & Limited Editions",
    image: thierryLemaireImg,
    biography:
      "A French Star Architect, Interior Designer and Designer, Thierry Lemaire is known for his sculptural approach to furniture design. His pieces blend fine craftsmanship with contemporary aesthetics, creating limited edition works that are as much art as they are functional objects. His Orsay Coffee Table exemplifies his signature style of elegant forms with unexpected details.",
    notableWorks: "Orsay Coffee Table. Limited and numbered edition (12 copies).",
    notableWorksLink: { text: "Orsay Coffee Table", galleryIndex: GALLERY.A_SOPHISTICATED_LIVING_ROOM },
    philosophy: "Each piece is a unique statement that transforms everyday furniture into collectible design objects.",
    curatorPicks: [
      { image: thierryLemaireOrsay, title: "Orsay MDS Coffee Table", category: "Tables", subcategory: "Coffee Tables", materials: "Alabastrino Travertine & Ocean Onyx", dimensions: "L 170 × P 100 × H 40 cm", edition: "Edition of 12 signed" },
    ],
    links: [
      { type: "Instagram", url: "https://www.instagram.com/thierrylemaire_/?hl=en" },
      { type: "Curators' Picks" },
    ],
  },
  {
    id: "achille-salvagni-atelier",
    name: "Achille Salvagni Atelier",
    founder: "Achille Salvagni",
    specialty: "Sculptural Furniture & Lighting — Collectible Design from Rome to New York",
    image: "https://res.cloudinary.com/dif1oamtj/image/upload/w_1200,c_fill,q_auto:good,f_auto/achille-salvagni-portrait",
    biography:
      "Achille Salvagni Atelier is the Rome-based design studio creating sculptural furniture, lighting and objects of extraordinary craftsmanship under the creative direction of architect and designer Achille Salvagni. Each piece is produced by a network of master artisans across Italy: bronze is hand-cast and patinated in Tuscan foundries; Murano glass is mouth-blown by Venetian maestri; rare marbles are sourced from historic quarries and finished to exacting standards in Roman workshops. Represented exclusively by Maison Gerard in New York, the Atelier maintains Galleries in Rome and London.",
    notableWorks: "Octopus Chandelier, Spider Sconce, Toro Console, Linneo Consolle Blu",
    philosophy: "Every piece must feel as if it has existed for centuries and yet could only have been made now.",
    curatorPicks: [
      { image: "https://res.cloudinary.com/dif1oamtj/image/upload/v1774839458/Screen_Shot_2026-03-30_at_10.55.06_AM_zha34n.png", title: "Amboseli Armchair", category: "Seating", subcategory: "Armchair", materials: "Brown ash wood, bronze, fabric", dimensions: "H 67 cm × W 79 cm × D 77 cm", edition: "Limited Edition of 20 Pieces + AP", description: "Brown ash wooden armchair with cast bronze details and upholstered cushions. Inspired by the moments of everyday African life, weaving a refined dialogue between the tribal aesthetic evocation and the Italian touch.", tags: ["limited-edition"], pdfUrl: "https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/spec-sheets/achille-salvagni%2F2018-Amboseli_Spec-Sheet.pdf", pdfFilename: "2018-Amboseli_Spec-Sheet.pdf" },
      { image: "https://res.cloudinary.com/dif1oamtj/image/upload/v1774848165/Screen_Shot_2026-03-30_at_1.22.01_PM_quignb.png", title: "Spider Mini", category: "Lighting", subcategory: "Chandeliers", materials: "Gold plated bronze and lacquered bronze, onyx, light fittings", dimensions: 'H 38.2" W 51" D 55" | H 97 W 130 D 140 cm', edition: "Edition of 20", pdfUrl: "https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/spec-sheets/achille-salvagni/AS_Spider-mini_Spec-Sheet.pdf", pdfFilename: "AS_Spider-mini_Spec-Sheet.pdf" },
      { image: "https://res.cloudinary.com/dif1oamtj/image/upload/v1774847883/Screen_Shot_2026-03-30_at_1.16.46_PM_lyrmbx.png", title: "Linneo Consolle Blu", category: "Tables", subcategory: "Console", materials: "Patinated cast bronze with patinated and natural cast bronze organic shaped lamp", dimensions: "H 130 × W 100 × D 35 cm", edition: "Limited Edition of 6 Pieces + AP", description: "A tribute to the Swedish botanist Carl Linnaeus. The lamp shape abstracts the Ginkgo foliage, a symbol of health and happy life in Chinese culture.", tags: ["limited-edition"], pdfUrl: "https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/spec-sheets/linneo-consolle-blu-spec-sheet.pdf", pdfFilename: "Linneo Consolle Blu Spec Sheet" },
      { image: "https://res.cloudinary.com/dif1oamtj/image/upload/v1774848017/Screen_Shot_2026-03-30_at_1.19.20_PM_qukrjr.png", title: "Cosmedin Aluminium", category: "Tables", subcategory: "Side Table", materials: "Breccia Capraia marble base, aluminium top", dimensions: "H 50 × W 43 × D 54 cm", edition: "Edition of 10", tags: ["limited-edition"], pdfUrl: "https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/spec-sheets/cosmedin-aluminium-spec-sheet.pdf", pdfFilename: "Cosmedin Aluminium Spec Sheet" },
      { image: sotirioRedParchment1, hoverImage: sotirioRedParchment2, title: "Sotirio Red", category: "Lighting", subcategory: "Table Lamps", materials: "Base: Bronze\nLampshade: Silk and parchment\nLight source: 2 x 40W Clear E27", dimensions: "H 65 × W 47 × D 27 cm", lead_time: "18–20 weeks", edition: "Edition of 20 plus 1 AP (#17/20)", description: "Originally inspired by a photograph Salvagni discovered of Sotirios Voulgaris, Greek founder of his eponymous fashion brand, Bulgari, in Rome which depicted him wearing a very elegant pair of flared flannel trousers which Salvagni has envisioned as the base of the lamp. The shade is in a fine organic silk and the lamp has a contrasting bronze base which nods to the shoes Bulgari was wearing.", tags: ["limited-edition"] },
      { image: "https://res.cloudinary.com/dif1oamtj/image/upload/v1774848456/Screen_Shot_2026-03-30_at_1.27.18_PM_fnu2tq.png", title: "Cher", category: "Tables", subcategory: "Dining Table", materials: "Bronze and marble top, wood base", dimensions: "H 74 × W 140 × D 140 cm", edition: "Edition of 6", tags: ["limited-edition"], pdfUrl: "https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/spec-sheets/cher-dining-table-spec-sheet.pdf", pdfFilename: "AS_Cher_Spec-Sheet.pdf" },
      { image: "https://res.cloudinary.com/dif1oamtj/image/upload/v1774848583/Screen_Shot_2026-03-30_at_1.29.21_PM_lwrtc3.png", title: "Garda", category: "Seating", subcategory: "Sofa", materials: "Lacquered wood, brass, Toyine fabric upholstery", dimensions: "H 74 × W 300 × D 150 cm", edition: "Edition of 6", tags: ["limited-edition"], pdfUrl: "https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/spec-sheets/garda-sofa-spec-sheet.pdf", pdfFilename: "AS_Toyine-Garda_Spec-Sheet.pdf" },
      { image: "https://res.cloudinary.com/dif1oamtj/image/upload/v1774848665/Screen_Shot_2026-03-30_at_1.30.47_PM_kpcgnn.png", title: "Drop", category: "Tables", subcategory: "Side Table", materials: "Bronze, parchment", dimensions: "H 70 × W 86 × D 86 cm", edition: "Edition of 10", tags: ["limited-edition"], pdfUrl: "https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/spec-sheets/drop-breakfast-table-spec-sheet.pdf", pdfFilename: "AS_Drop-Breakfast-Table_Spec-Sheet.pdf" },
      { image: "https://res.cloudinary.com/dif1oamtj/image/upload/v1774848801/Screen_Shot_2026-03-30_at_1.32.40_PM_ayewh6.png", title: "Thor", category: "Lighting", subcategory: "Floor Lamps", materials: "Bronze, onyx, light fittings", dimensions: "H 176 × W 67 × D 71 cm", edition: "Edition of 20", tags: ["limited-edition"], pdfUrl: "https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/spec-sheets/thor-floor-lamp-spec-sheet.pdf", pdfFilename: "AS_Thor_Spec-Sheet.pdf" },
      { image: "https://res.cloudinary.com/dif1oamtj/image/upload/v1774848886/Screen_Shot_2026-03-30_at_1.34.13_PM_fulduk.png", title: "Vittoria Mini", category: "Seating", subcategory: "Armchair", materials: "Velvet, blue lacquered wood, brass details", dimensions: "H 60 × W 60 × D 82 cm", edition: "Edition of 20 + AP", tags: ["limited-edition"], pdfUrl: "https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/spec-sheets/vittoria-mini-spec-sheet.pdf", pdfFilename: "AS_Vittoria-Mini.pdf" },
      { image: "https://res.cloudinary.com/dif1oamtj/image/upload/v1774849026/Screen_Shot_2026-03-30_at_1.36.27_PM_intn4l.png", title: "Bench", category: "Seating", subcategory: "Bench", materials: "Bronze, European walnut, upholstery", dimensions: "H 45 × W 147 × D 54 cm", edition: "Edition of 10", tags: ["limited-edition"], pdfUrl: "https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/spec-sheets/bench-spec-sheet.pdf", pdfFilename: "AS_Bench_Spec-Sheet.pdf" },
      { image: "https://res.cloudinary.com/dif1oamtj/image/upload/v1774849096/Screen_Shot_2026-03-30_at_1.37.51_PM_bpnvcj.png", title: "Freida BB", category: "Lighting", subcategory: "Wall Lamps", materials: "Bronze, Murano glass, LED light fittings", dimensions: "H 25 × W 30 × D 12 cm", edition: "Edition of 20", tags: ["limited-edition"], pdfUrl: "https://dcrauiygaezoduwdjmsm.supabase.co/storage/v1/object/public/spec-sheets/freida-bb-spec-sheet.pdf", pdfFilename: "AS_Freida-BB_Spec-Sheet.pdf" },
    ],
    links: [
      { type: "Instagram", url: "https://www.instagram.com/achillesalvagni/" },
      { type: "Curators' Picks" },
    ],
  },
];

const resolveCollectiblePickDescription = (
  pick:
    | {
        description?: string;
        title: string;
        category?: string;
        subcategory?: string;
        materials?: string;
        dimensions?: string;
        edition?: string;
      }
    | undefined,
  designerName?: string
) => {
  if (!pick) return null;

  return resolveCuratorPickDescription({ description: pick.description });
};

const Collectibles = () => {
  const navigate = useNavigate();
  const { language } = usePublicLanguage();
  const imageAlt = usePublicImageAlt();
  const ref = useRef<HTMLElement>(null);
  const visibleCollectibles = useVisibleCollectibleDesigners();
  const rosterRef = useRef(visibleCollectibles);
  rosterRef.current = visibleCollectibles;
  const isInView = useInView(ref, { once: true, margin: "-100px" });
  const { isPinned, togglePin, items: compareItems } = useCompare();
  const { requireAuth, gateOpen, gateAction, closeGate } = useAuthGate();
  const [selectedImage, setSelectedImage] = useState<{ name: string; image: string } | null>(null);
  const [openDesigners, setOpenDesigners] = useState<string[]>([]);
  const [curatorPicksDesigner, setCuratorPicksDesigner] = useState<CollectibleDesigner | null>(null);
  const [curatorPickIndex, setCuratorPickIndex] = useState(0);
  const [picksHovered, setPicksHovered] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const imageZoomedRef = useRef(false);
  const picksSwipeRef = useRef<HTMLDivElement>(null);

  // Deep-link handler: expand designer from URL hash
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail.section !== "collectible") return;
      const designer = rosterRef.current.find(d => d.id === detail.id || d.name === detail.id);
      if (designer) {
        const designerId = designer.id ?? designer.name;
        setOpenDesigners(prev => prev.includes(designerId) ? prev : [...prev, designerId]);
        setTimeout(() => {
          const el = document.getElementById(`collectible-${designerId}`);
          if (el) {
            const navHeight = document.querySelector('nav')?.getBoundingClientRect().height ?? 64;
            const top = el.getBoundingClientRect().top + window.scrollY - navHeight - 8;
            window.scrollTo({ top, behavior: "smooth" });
          }
        }, 400);
      }
    };
    window.addEventListener("deeplink-open-profile", handler);
    return () => window.removeEventListener("deeplink-open-profile", handler);
  }, []);

  useEffect(() => {
    const handleCuratorsPick = async (e: Event) => {
      const hash = (e as CustomEvent).detail as string;
      const match = hash.match(/#\/?curators\/([^/]+)(?:\/(\d+))?$/);
      if (!match) return;
      const designerId = match[1];
      const index = match[2] ? parseInt(match[2], 10) : 0;
      const aliasToCollectibleId: Record<string, string> = {
        "pierre-bonnefille-collectible": "pierre-bonnefille",
        "atelier-demichelis-collectible": "atelier-demichelis",
      };
      const resolvedDesignerId = aliasToCollectibleId[designerId] ?? designerId;
      const designer = rosterRef.current.find(d => d.id === resolvedDesignerId);
      if (designer && designer.curatorPicks?.length) {
        await warmCuratorPickSet(designer.curatorPicks, index);
        setCuratorPicksDesigner(designer);
        setCuratorPickIndex(index);
        setIsZoomed(false);
      }
    };
    window.addEventListener('open-curators-pick', handleCuratorsPick);
    return () => window.removeEventListener('open-curators-pick', handleCuratorsPick);
  }, []);

  // Preload all curator pick images when lightbox opens
  // Staggered preload all curator pick images when lightbox opens
  useEffect(() => {
    if (!curatorPicksDesigner?.curatorPicks?.length) return;
    warmCuratorPickSet(curatorPicksDesigner.curatorPicks, curatorPickIndex);
  }, [curatorPicksDesigner, curatorPickIndex]);

  // History state: push when lightbox opens so browser back button returns to lightbox.
  // Track whether close was initiated by popstate to avoid double history.back().
  const closedViaPopstateRef = useRef(false);

  useEffect(() => {
    if (!curatorPicksDesigner) return;

    closedViaPopstateRef.current = false;
    window.history.pushState({ curatorPicksLightbox: true }, '');

    const handlePopState = () => {
      closedViaPopstateRef.current = true;
      const shouldRestore = !!sessionStorage.getItem('__gallery_hotspot_restore');
      setCuratorPicksDesigner(null);
      setCuratorPickIndex(0);
      setIsZoomed(false);
      if (shouldRestore) {
        setTimeout(() => window.dispatchEvent(new Event('gallery-hotspot-return')), 200);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [curatorPicksDesigner]);

  
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedCategory, setSelectedCategoryRaw] = useState<string | null>(null);
  const [selectedSubcategory, setSelectedSubcategoryRaw] = useState<string | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [designerGridCols, setDesignerGridCols] = useState<3 | 5>(3);
  const [productGridCols, setProductGridCols] = useState<3 | 4>(3);

  const broadcastFilter = useCallback((cat: string | null, sub: string | null) => {
    window.dispatchEvent(new CustomEvent('syncCategoryFilter', { detail: { category: cat, subcategory: sub, source: 'collectibles' } }));
    // Sync URL to /products-category/:cat/:sub when on the homepage tree
    try {
      const current = window.location.pathname;
      const lang = prefixedLanguageOf(current) ?? "en";
      const target = localizedPublicHref(categoryUrl(cat, sub), lang);
      const base = englishPublicPath(current);
      const onHomeOrCategory = base === "/" || base.startsWith("/products-category/");
      if (onHomeOrCategory && current !== target) {
        window.history.pushState({}, "", target + window.location.hash);
      }
    } catch {}
  }, []);

  const setSelectedCategory = useCallback((cat: string | null, skipBroadcast?: boolean) => {
    setSelectedCategoryRaw(cat);
    setSelectedSubcategoryRaw(null);
    if (!skipBroadcast) {
      broadcastFilter(cat, null);
    }
  }, [broadcastFilter]);

  const setSelectedSubcategory = useCallback((sub: string | null) => {
    setSelectedSubcategoryRaw(sub);
    broadcastFilter(selectedCategory, sub);
  }, [selectedCategory, broadcastFilter]);

  useEffect(() => {
    // Hydrate on mount in case we landed here from /products-category/* and
    // the section was lazy-loaded after the initial broadcast.
    const pending = readPendingCategoryFilter();
    if (pending && (pending.category || pending.subcategory)) {
      setSelectedCategoryRaw(pending.category);
      setSelectedSubcategoryRaw(pending.subcategory);
    }

    const handleCategorySync = (e: CustomEvent) => {
      const { category, subcategory, source } = e.detail || {};
      // Only sync from designers (Navigation mega-menu); ignore brands to avoid cross-section jumps
      if (source !== 'designers') return;
      setSelectedCategoryRaw(category || null);
      setSelectedSubcategoryRaw(subcategory || null);
    };
    window.addEventListener('syncCategoryFilter', handleCategorySync as EventListener);
    return () => window.removeEventListener('syncCategoryFilter', handleCategorySync as EventListener);
  }, []);
  // Collapse all when a filter is applied
  useEffect(() => {
    if (selectedCategory || selectedSubcategory) {
      setOpenDesigners([]);
    }
  }, [selectedCategory, selectedSubcategory]);

  const lastTapRef = useRef<number>(0);
  const minSwipeDistance = 50;

  const categoryMap = SUBCATEGORY_MAP;

  const categories = useMemo(() => {
    const extra = Object.keys(categoryMap).filter(cat => !CATEGORY_ORDER.includes(cat));
    return [...CATEGORY_ORDER, ...extra];
  }, [categoryMap]);

  const normalizeFilterLabel = (value?: string) => (value || "")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b(\w+?)s\b/g, "$1");

  const labelsMatch = (a?: string, b?: string) => {
    const na = normalizeFilterLabel(a);
    const nb = normalizeFilterLabel(b);
    if (!na || !nb) return false;
    return na === nb || na.includes(nb) || nb.includes(na);
  };

  /** Stricter match for top-level categories — word-boundary only */
  const categoryMatchLocal = (pickValue?: string, cat?: string) => {
    const na = normalizeFilterLabel(pickValue);
    const nb = normalizeFilterLabel(cat);
    if (!na || !nb) return false;
    if (na === nb) return true;
    const regex = new RegExp(`(^|\\s)${nb.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`);
    return regex.test(na);
  };

  const filteredDesigners = useMemo(() => {
    let designers = visibleCollectibles;
    
    const normalizeSearch = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    
    if (searchQuery.trim()) {
      const query = normalizeSearch(searchQuery);
      designers = designers.filter(designer => 
        normalizeSearch(designer.name).includes(query) ||
        normalizeSearch(designer.specialty).includes(query) ||
        normalizeSearch(designer.biography).includes(query)
      );
    }
    
    
    return designers;
  }, [searchQuery, selectedCategory, selectedSubcategory]);

  // When a category/subcategory is active, collect all matching curator picks across all collectible designers
  const filteredPicks = useMemo(() => {
    if (!selectedCategory && !selectedSubcategory) return null;
    const SUB_TAGS: Record<string, string[]> = {
      "Sofas": ["Sofa"], "Armchairs": ["Armchair", "Armchairs"], "Chairs": ["Chair"],
      "Daybeds & Benches": ["Daybed", "Bench"], "Ottomans & Stools": ["Ottoman", "Stool"],
      "Bar Stools": ["Bar Stool"], "Consoles": ["Console"], "Coffee Tables": ["Coffee Table"],
      "Desks": ["Desk"], "Dining Tables": ["Dining Table"], "Side Tables": ["Side Table"],
      "Wall Lights": ["Wall Light", "Wall Lights", "Wall Lamp", "Wall Lamps", "Sconce", "Sconces"], "Ceiling Lights": ["Ceiling Light", "Ceiling Lights", "Chandelier", "Chandeliers", "Pendant", "Pendants", "Pendant Light", "Pendant Lights", "Pendant Lamp", "Pendant Lamps", "Suspension", "Suspensions"],
      "Floor Lights": ["Floor Light", "Floor Lights", "Floor Lamp", "Floor Lamps"], "Table Lights": ["Table Light", "Table Lights", "Table Lamp", "Table Lamps", "Desk Lamp", "Desk Lamps", "Portable Lamp", "Portable Lamps", "Lantern", "Lanterns"],
      "Bookcases": ["Bookcase"], "Cabinets": ["Cabinet"],
      "Hand-Knotted Rugs": ["Hand-Knotted Rug", "Textile"], "Hand-Tufted Rugs": ["Hand-Tufted Rug"],
      "Hand-Woven Rugs": ["Hand-Woven Rug"], "Vases & Vessels": ["Vase", "Vessel"],
      "Mirrors": ["Mirror"], "Books": ["Book"], "Candle Holders": ["Candle Holder"],
      "Decorative Objects": ["Decorative Object", "Object", "Sculpture"],
    };
    const picks: { pick: CollectiblePick; designer: CollectibleDesigner; pickIndex: number }[] = [];
    const matchPick = (pick: any) => {
      if (selectedSubcategory) {
        const tags = SUB_TAGS[selectedSubcategory] || [selectedSubcategory];
        return tags.some(tag =>
          categoryMatchLocal(pick.subcategory, tag) || categoryMatchLocal(pick.subcategory, selectedSubcategory) ||
          categoryMatchLocal(pick.category, tag) ||
          (pick.tags && pick.tags.some((t: string) => categoryMatchLocal(t, tag)))
        );
      }
      return categoryMatchLocal(pick.category, selectedCategory || undefined) || (pick.tags && pick.tags.some((t: string) => categoryMatchLocal(t, selectedCategory || undefined)));
    };
    for (const designer of visibleCollectibles) {
      designer.curatorPicks?.forEach((pick, idx) => {
        if (matchPick(pick)) {
          picks.push({ pick, designer, pickIndex: idx });
        }
      });
    }
    return picks;
  }, [selectedCategory, selectedSubcategory]);

  // Helper: check if a curator pick matches the active subcategory/category filter
  const pickMatchesFilter = useMemo(() => {
    if (!selectedSubcategory && !selectedCategory) return () => true;
    const SUB_TAGS: Record<string, string[]> = {
      "Sofas": ["Sofa"], "Armchairs": ["Armchair", "Armchairs"], "Chairs": ["Chair"],
      "Daybeds & Benches": ["Daybed", "Bench"], "Ottomans & Stools": ["Ottoman", "Stool"],
      "Bar Stools": ["Bar Stool"], "Consoles": ["Console"], "Coffee Tables": ["Coffee Table"],
      "Desks": ["Desk"], "Dining Tables": ["Dining Table"], "Side Tables": ["Side Table"],
      "Wall Lights": ["Wall Light", "Wall Lights", "Wall Lamp", "Wall Lamps", "Sconce", "Sconces"], "Ceiling Lights": ["Ceiling Light", "Ceiling Lights", "Chandelier", "Chandeliers", "Pendant", "Pendants", "Pendant Light", "Pendant Lights", "Pendant Lamp", "Pendant Lamps", "Suspension", "Suspensions"],
      "Floor Lights": ["Floor Light", "Floor Lights", "Floor Lamp", "Floor Lamps"], "Table Lights": ["Table Light", "Table Lights", "Table Lamp", "Table Lamps", "Desk Lamp", "Desk Lamps", "Portable Lamp", "Portable Lamps", "Lantern", "Lanterns"],
      "Bookcases": ["Bookcase"], "Cabinets": ["Cabinet"],
      "Hand-Knotted Rugs": ["Hand-Knotted Rug", "Textile"], "Hand-Tufted Rugs": ["Hand-Tufted Rug"],
      "Hand-Woven Rugs": ["Hand-Woven Rug"], "Vases & Vessels": ["Vase", "Vessel"],
      "Mirrors": ["Mirror"], "Books": ["Book"], "Candle Holders": ["Candle Holder"],
      "Decorative Objects": ["Decorative Object", "Object", "Sculpture"],
    };
    return (pick: any) => {
      if (selectedSubcategory) {
        const tags = SUB_TAGS[selectedSubcategory] || [selectedSubcategory];
        return tags.some(tag =>
          categoryMatchLocal(pick.subcategory, tag) ||
          categoryMatchLocal(pick.subcategory, selectedSubcategory) ||
          categoryMatchLocal(pick.category, tag) ||
          (pick.tags && pick.tags.some((t: string) => categoryMatchLocal(t, tag)))
        );
      }
      return categoryMatchLocal(pick.category, selectedCategory || undefined) || (pick.tags && pick.tags.some((t: string) => categoryMatchLocal(t, selectedCategory || undefined)));
    };
  }, [selectedSubcategory, selectedCategory]);

  const openCuratorPicks = (designer: CollectibleDesigner) => {
    if (designer.curatorPicks && designer.curatorPicks.length > 0) {
      // Show all picks but start at the first matching one
      setCuratorPicksDesigner(designer);
      const firstMatch = designer.curatorPicks.findIndex((pick: any) => pickMatchesFilter(pick));
      setCuratorPickIndex(firstMatch >= 0 ? firstMatch : 0);
      setIsZoomed(false);
    }
  };

  const closeCuratorPicks = () => {
    const shouldRestore = !!sessionStorage.getItem('__gallery_hotspot_restore');
    setCuratorPicksDesigner(null);
    setCuratorPickIndex(0);
    setIsZoomed(false);
    if (!closedViaPopstateRef.current) {
      window.history.back();
    }
    if (shouldRestore) {
      setTimeout(() => window.dispatchEvent(new Event('gallery-hotspot-return')), 200);
    }
  };

  const goToPreviousPick = () => {
    if (curatorPicksDesigner?.curatorPicks) {
      setCuratorPickIndex(prev => 
        prev === 0 ? curatorPicksDesigner.curatorPicks!.length - 1 : prev - 1
      );
      setIsZoomed(false);
      setPicksHovered(false);
    }
  };

  const goToNextPick = () => {
    if (curatorPicksDesigner?.curatorPicks) {
      setCuratorPickIndex(prev => 
        prev === curatorPicksDesigner.curatorPicks!.length - 1 ? 0 : prev + 1
      );
      setIsZoomed(false);
      setPicksHovered(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") goToPreviousPick();
    if (e.key === "ArrowRight") goToNextPick();
    if (e.key === "Escape") closeCuratorPicks();
  };

  useLightboxSwipe({
    containerRef: picksSwipeRef,
    enabled: !!curatorPicksDesigner,
    imageZoomedRef,
    onSwipeLeft: goToNextPick,
    onSwipeRight: goToPreviousPick,
  });

  const handleDoubleTap = () => {
    const now = Date.now();
    const timeSinceLastTap = now - lastTapRef.current;
    if (timeSinceLastTap < 300) {
      setIsZoomed(!isZoomed);
    }
    lastTapRef.current = now;
  };

  return (
    <>
      <section id="collectibles" ref={ref} className="relative py-6 px-4 md:py-24 md:px-12 lg:px-20 bg-background scroll-header-offset">

        <div className="mx-auto max-w-[1240px]">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8 }}
            className="mb-12 md:mb-16 text-left"
          >
            <div className="flex flex-col md:flex-row gap-6 md:gap-8 items-center">
              <div className="hidden md:block w-[320px] flex-shrink-0 aspect-[4/3] bg-muted/20 rounded-lg overflow-hidden">
                <CldPicture src="https://design-milk.com/images/2024/02/draga-aurel-flare-collection-15.jpg" alt="Collectible Design" className="w-full h-full object-contain" />
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-end gap-3 md:gap-4 mb-2">
                  <h2 className="text-2xl md:text-3xl lg:text-4xl font-serif text-foreground">
                    Collectible Design <span className="text-[10px] tracking-[0.2em] uppercase font-body align-middle italic text-[hsl(var(--gold))]">On View</span>
                  </h2>
                </div>
                <p className="font-body text-sm md:text-base text-muted-foreground max-w-3xl leading-relaxed mb-4 text-justify">
                  Collectible design refers to unique or limited-edition, often handmade, functional art pieces—such as furniture, lighting, and ceramics—that bridge the gap between art and utility. These items, characterized by high-level craftsmanship, storytelling, and investment potential, are often sought after for their artistic value and ability to enhance.
                </p>
                <ShareMenu
                  url={withOgCacheBust("https://www.maisonaffluency.com/collectibles-og.html")}
                  message={`Collectible Design On View — Maison Affluency: ${withOgCacheBust("https://www.maisonaffluency.com/collectibles-og.html")}`}
                />
              </div>
            </div>
          </motion.div>

          <div className="relative">

          {(searchQuery || (selectedCategory && !selectedSubcategory)) && (
            <p className="text-left text-[10px] text-muted-foreground mb-4 font-body tracking-wider">
              {filteredPicks
                ? `${filteredPicks.length} piece${filteredPicks.length !== 1 ? 's' : ''} found`
                : `${filteredDesigners.length} designer${filteredDesigners.length !== 1 ? 's' : ''} found`}
              {selectedCategory && !selectedSubcategory && <span> · {selectedCategory}</span>}
            </p>
          )}

          {/* Filter + Grid toggle + search — single row above grid (desktop) */}
          <div className="hidden md:flex items-center gap-2 mb-4">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-foreground text-foreground transition-colors relative"
              aria-label="Filter"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="text-[11px] font-body uppercase tracking-[0.15em] font-semibold">Filter</span>
              {selectedCategory && (
                <span className="absolute -top-1.5 -right-1.5 bg-primary text-primary-foreground text-[9px] w-4 h-4 flex items-center justify-center rounded-full">
                  1
                </span>
              )}
            </button>
            <div className="flex-1" />
            <button
              onClick={() => {
                if (filteredPicks) {
                  setProductGridCols(productGridCols === 3 ? 4 : 3);
                } else {
                  setDesignerGridCols(designerGridCols === 3 ? 5 : 3);
                }
              }}
              className="p-1.5 rounded border border-foreground text-foreground transition-colors"
              aria-label={filteredPicks ? (productGridCols === 3 ? "Switch to 4 columns" : "Switch to 3 columns") : (designerGridCols === 3 ? "Switch to 5 columns" : "Switch to 3 columns")}
            >
              {filteredPicks ? (
                productGridCols === 3 ? (
                  <svg width="28" height="28" viewBox="0 0 18 18" fill="none"><rect x="2" y="2" width="3" height="14" rx="0.5" fill="currentColor"/><rect x="7.5" y="2" width="3" height="14" rx="0.5" fill="currentColor"/><rect x="13" y="2" width="3" height="14" rx="0.5" fill="currentColor"/></svg>
                ) : (
                  <svg width="28" height="28" viewBox="0 0 18 18" fill="none"><rect x="1" y="2" width="2.5" height="14" rx="0.5" fill="currentColor"/><rect x="5.5" y="2" width="2.5" height="14" rx="0.5" fill="currentColor"/><rect x="10" y="2" width="2.5" height="14" rx="0.5" fill="currentColor"/><rect x="14.5" y="2" width="2.5" height="14" rx="0.5" fill="currentColor"/></svg>
                )
              ) : (
                designerGridCols === 3 ? (
                  <svg width="28" height="28" viewBox="0 0 18 18" fill="none"><rect x="2" y="2" width="3" height="14" rx="0.5" fill="currentColor"/><rect x="7.5" y="2" width="3" height="14" rx="0.5" fill="currentColor"/><rect x="13" y="2" width="3" height="14" rx="0.5" fill="currentColor"/></svg>
                ) : (
                  <svg width="28" height="28" viewBox="0 0 18 18" fill="none"><rect x="1" y="2" width="2" height="14" rx="0.5" fill="currentColor"/><rect x="4.5" y="2" width="2" height="14" rx="0.5" fill="currentColor"/><rect x="8" y="2" width="2" height="14" rx="0.5" fill="currentColor"/><rect x="11.5" y="2" width="2" height="14" rx="0.5" fill="currentColor"/><rect x="15" y="2" width="2" height="14" rx="0.5" fill="currentColor"/></svg>
                )
              )}
            </button>
            <div className="relative w-56">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Designer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-8 h-9 text-sm bg-background border-[hsl(var(--gold))] shadow-sm rounded-full focus:border-primary/60 focus:shadow-md font-body"
              />
              {searchQuery && (
                <button
                  onClick={() => { setSearchQuery(""); ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Mobile: Filter + Search row */}
          <div className="flex md:hidden items-center gap-3 mb-4">
            <Popover open={filterOpen} onOpenChange={(open) => {
              setFilterOpen(open);
              if (!open && selectedCategory) {
                broadcastFilter(selectedCategory, selectedSubcategory);
              }
            }}>
              <PopoverTrigger asChild>
                <button className="flex items-center gap-1.5 px-3 h-8 rounded-full border border-[hsl(var(--gold))] bg-background shadow-sm hover:shadow-md text-foreground transition-all duration-300 relative" aria-label="Filter">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span className="text-[10px] font-body uppercase tracking-[0.15em] font-semibold">Filter</span>
                  {selectedCategory && (
                    <span className="absolute -top-1.5 -right-1.5 bg-primary text-primary-foreground text-[9px] w-4 h-4 flex items-center justify-center rounded-full">1</span>
                  )}
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-[260px] p-4 max-h-[400px] overflow-y-auto">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-serif text-sm text-foreground flex items-center gap-2"><SlidersHorizontal className="h-3.5 w-3.5" /> Filter</h4>
                  <div className="flex items-center gap-2">
                    {selectedCategory && (
                      <button
                        onClick={() => { setSelectedCategory(null); }}
                        className="px-3 py-1 rounded-full border border-[hsl(var(--gold))] bg-white text-xs font-body font-medium text-foreground shadow-sm hover:shadow-md transition-all duration-200"
                      >Clear</button>
                    )}
                    <button onClick={() => setFilterOpen(false)} className="p-1.5 rounded-full bg-muted hover:bg-muted-foreground/20 text-foreground transition-colors" aria-label="Close filter"><X className="h-4 w-4" /></button>
                  </div>
                </div>
                {(() => {
                  const SUB_TAGS_LOCAL: Record<string, string[]> = {
                    "Sofas": ["Sofa"], "Armchairs": ["Armchair", "Armchairs"], "Chairs": ["Chair"],
                    "Daybeds & Benches": ["Daybed", "Bench"], "Ottomans & Stools": ["Ottoman", "Stool"],
                    "Bar Stools": ["Bar Stool"], "Consoles": ["Console"], "Coffee Tables": ["Coffee Table"],
                    "Desks": ["Desk"], "Dining Tables": ["Dining Table"], "Side Tables": ["Side Table"],
                    "Wall Lights": ["Wall Light", "Wall Lamp", "Sconce"], "Ceiling Lights": ["Ceiling Light", "Chandelier", "Pendant", "Suspension"],
                    "Floor Lights": ["Floor Light", "Floor Lamp"], "Table Lights": ["Table Light", "Table Lamp", "Lantern"],
                    "Bookcases": ["Bookcase"], "Cabinets": ["Cabinet"],
                    "Hand-Knotted Rugs": ["Hand-Knotted Rug", "Textile"], "Hand-Tufted Rugs": ["Hand-Tufted Rug"],
                    "Hand-Woven Rugs": ["Hand-Woven Rug"], "Vases & Vessels": ["Vase", "Vessel"],
                    "Mirrors": ["Mirror"], "Books": ["Book"], "Candle Holders": ["Candle Holder"],
                    "Decorative Objects": ["Decorative Object", "Object", "Sculpture"],
                  };
                  const counts: Record<string, number> = {};
                  Object.entries(SUB_TAGS_LOCAL).forEach(([sub, tags]) => {
                    let total = 0;
                    visibleCollectibles.forEach(d => {
                      d.curatorPicks?.forEach(pick => {
                        if (tags.some(tag =>
                          categoryMatchLocal(pick.subcategory, tag) || categoryMatchLocal(pick.subcategory, sub) ||
                          categoryMatchLocal(pick.category, tag) ||
                          (pick.tags && pick.tags.some((t: string) => categoryMatchLocal(t, tag)))
                        )) total++;
                      });
                    });
                    counts[sub] = total;
                  });
                  return (
                    <CategorySidebar
                      activeCategory={selectedCategory}
                      activeSubcategory={selectedSubcategory}
                      onSelect={(cat, sub) => {
                        setSelectedCategoryRaw(cat);
                        setSelectedSubcategoryRaw(sub);
                        broadcastFilter(cat, sub);
                        setFilterOpen(false);
                      }}
                      itemCounts={counts}
                      sectionLabel="Collectible Design"
                    />
                  );
                })()}
              </PopoverContent>
            </Popover>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-8 h-8 text-xs bg-background border-[hsl(var(--gold))] shadow-sm rounded-full font-body"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors">
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* Desktop: Sidebar + Grid flex layout */}
          <div className="hidden md:flex gap-6">
            {(() => {
              const SUB_TAGS_DESK: Record<string, string[]> = {
                "Sofas": ["Sofa"], "Armchairs": ["Armchair", "Armchairs"], "Chairs": ["Chair"],
                "Daybeds & Benches": ["Daybed", "Bench"], "Ottomans & Stools": ["Ottoman", "Stool"],
                "Bar Stools": ["Bar Stool"], "Consoles": ["Console"], "Coffee Tables": ["Coffee Table"],
                "Desks": ["Desk"], "Dining Tables": ["Dining Table"], "Side Tables": ["Side Table"],
                "Wall Lights": ["Wall Light", "Wall Lamp", "Sconce"], "Ceiling Lights": ["Ceiling Light", "Chandelier", "Pendant", "Suspension"],
                "Floor Lights": ["Floor Light", "Floor Lamp"], "Table Lights": ["Table Light", "Table Lamp", "Lantern"],
                "Bookcases": ["Bookcase"], "Cabinets": ["Cabinet"],
                "Hand-Knotted Rugs": ["Hand-Knotted Rug", "Textile"], "Hand-Tufted Rugs": ["Hand-Tufted Rug"],
                "Hand-Woven Rugs": ["Hand-Woven Rug"], "Vases & Vessels": ["Vase", "Vessel"],
                "Mirrors": ["Mirror"], "Books": ["Book"], "Candle Holders": ["Candle Holder"],
                "Decorative Objects": ["Decorative Object", "Object", "Sculpture"],
              };
              const counts: Record<string, number> = {};
              Object.entries(SUB_TAGS_DESK).forEach(([sub, tags]) => {
                let total = 0;
                visibleCollectibles.forEach(d => {
                  d.curatorPicks?.forEach(pick => {
                    if (tags.some(tag =>
                      categoryMatchLocal(pick.subcategory, tag) || categoryMatchLocal(pick.subcategory, sub) ||
                      categoryMatchLocal(pick.category, tag) ||
                      (pick.tags && pick.tags.some((t: string) => categoryMatchLocal(t, tag)))
                    )) total++;
                  });
                });
                counts[sub] = total;
              });
              return (
                <CategorySidebar
                  activeCategory={selectedCategory}
                  activeSubcategory={selectedSubcategory}
                  onSelect={(cat, sub) => {
                    setSelectedCategoryRaw(cat);
                    setSelectedSubcategoryRaw(sub);
                    broadcastFilter(cat, sub);
                  }}
                  itemCounts={counts}
                  sectionLabel="Collectible Design"
                  onOpenChange={setSidebarOpen}
                  isOpen={sidebarOpen}
                />
              );
            })()}

            <motion.div
              className="flex-1 min-w-0"
              initial={{ opacity: 0, y: 20 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <div className={cn(
                "grid gap-6 md:gap-8 grid-cols-2",
                sidebarOpen
                  ? (filteredPicks
                      ? (productGridCols === 3 ? "md:grid-cols-3" : "md:grid-cols-4")
                      : "md:grid-cols-4")
                  : filteredPicks
                    ? (productGridCols === 3 ? "md:grid-cols-3" : "md:grid-cols-4")
                    : (designerGridCols === 3 ? "md:grid-cols-3" : "md:grid-cols-5")
              )}>
                {filteredPicks ? (
                  filteredPicks.map(({ pick, designer, pickIndex }, i) => (
                    <button
                      key={`${designer.id}-${pickIndex}`}
                      type="button"
                      onClick={() => {
                        setCuratorPicksDesigner(designer);
                        setCuratorPickIndex(pickIndex);
                        setIsZoomed(false);
                        setPicksHovered(false);
                      }}
                      className="group block w-full text-left rounded-xl overflow-hidden border border-border hover:border-foreground/30 transition-all hover:shadow-xl bg-background"
                    >
                      <div className="aspect-square bg-muted/20 overflow-hidden relative">
                        {pick.image ? (
                          <CldPicture src={pick.image} alt={imageAlt.piece({ title: pick.title, designerName: designer.name, materials: pick.materials, category: pick.subcategory || pick.category })} className="w-full h-full object-cover transition-all duration-700 group-hover:scale-110 group-hover:brightness-[0.65]" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-muted/10"><span className="font-display text-3xl text-muted-foreground/20">{pick.title.charAt(0)}</span></div>
                        )}
                        <ProductCardDescriptionOverlay description={resolveCollectiblePickDescription(pick, designer.name)} />
                        <div className="absolute inset-x-0 bottom-0 px-4 pt-10 pb-4 bg-gradient-to-t from-black/70 via-black/30 to-transparent">
                          <p className="font-display text-sm md:text-[15px] text-white tracking-wide leading-tight drop-shadow-sm">{pick.title}</p>
                          <p className="font-body text-[9px] text-white/50 mt-1 uppercase tracking-wider">
                            {formatDesignerName(designer.name).brand || formatDesignerName(designer.name).person}
                          </p>
                        </div>
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300 px-4">
                          {pick.materials && <p className="font-body text-[11px] text-white/85 text-center leading-relaxed line-clamp-3 mb-2 max-w-[90%]">{pick.materials}</p>}
                          {pick.dimensions && <p className="font-body text-[10px] text-white/60 text-center mb-4">{pick.dimensions}</p>}
                          <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-white/40 bg-white/10 backdrop-blur-sm text-white font-body text-[10px] uppercase tracking-[0.15em] hover:bg-white/20 transition-colors">View</span>
                        </div>
                      </div>
                    </button>
                  ))
                ) : (
                  filteredDesigners
                    .slice()
                    .sort((a, b) => a.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").localeCompare(b.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "")))
                    .map((designer) => {
                      const heroProduct = designer.curatorPicks?.[0];
                      return (
                        <div
                          key={designer.id}
                          id={`collectible-card-${designer.id}`}
                          role="link"
                          tabIndex={0}
                          onClick={() => navigate(`/designers/${designer.id}?from=designers`)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") navigate(`/designers/${designer.id}?from=designers`);
                          }}
                          className="group block w-full text-left rounded-xl overflow-hidden border border-border hover:border-foreground/30 transition-all hover:shadow-xl bg-background"
                        >
                          <div className="aspect-square bg-muted/20 overflow-hidden relative">
                            {heroProduct?.image ? (
                              <CldPicture src={heroProduct.image} alt={imageAlt.piece({ title: heroProduct.title, designerName: designer.name, materials: heroProduct.materials, category: heroProduct.subcategory || heroProduct.category })} className="w-full h-full object-cover transition-all duration-700 group-hover:scale-110 group-hover:brightness-[0.65]" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-muted/10"><span className="font-display text-3xl text-muted-foreground/20">{designer.name.charAt(0)}</span></div>
                            )}

                             {/* Name — top overlay */}
                             <div className="absolute inset-x-0 top-0 px-4 pb-10 pt-3 bg-gradient-to-b from-black/60 via-black/25 to-transparent">
                               <div className="flex-1 min-w-0">
                                 <p className="font-display text-sm md:text-[15px] text-white tracking-wide leading-tight drop-shadow-sm">
                                   {formatDesignerName(designer.name).brand || formatDesignerName(designer.name).person}
                                 </p>
                                 {designer.founder && (
                                 <p className={cn("font-body text-[9px] md:text-[10px] text-white/60 tracking-wider mt-0.5 drop-shadow-sm", designerGridCols === 5 && "hidden")}>
                                   {designer.founder}
                                 </p>
                                 )}
                               </div>
                             </div>

                              {/* Share — below the card so the image/view area remains fully accessible */}

                             {/* Designer portrait thumbnail + IG handle — bottom-right */}
                             <div className="absolute bottom-3 right-3 z-10 flex flex-col items-end gap-1">
                               <div className="w-24 h-24 md:w-28 md:h-28 rounded overflow-hidden border-2 border-white backdrop-blur-sm shadow-md">
                                 <CldPicture src={designer.image} alt={designerImageAlt(designer.name, language)} className="w-full h-full object-cover" />
                               </div>
                               {(() => {
                                 const igLink = designer.links?.find(l => l.type === "Instagram" && l.url);
                                 if (!igLink?.url) return null;
                                 const handle = '@' + igLink.url.split('?')[0].replace(/\/+$/, '').split('/').pop();
                                 return (
                                   <a
                                     href={igLink.url}
                                     target="_blank"
                                     rel="noopener noreferrer"
                                     onClick={(e) => e.stopPropagation()}
                                     className={cn("font-body text-[8px] text-white/40 hover:text-white transition-colors tracking-wide drop-shadow-sm", designerGridCols === 5 && "hidden")}
                                     aria-label={`${designer.name} on Instagram`}
                                   >
                                     {handle}
                                   </a>
                                 );
                               })()}
                             </div>

                              {/* Hover overlay */}
                             <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300 px-4">
                               <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-white/40 bg-white/10 backdrop-blur-sm text-white font-body text-[10px] uppercase tracking-[0.15em] hover:bg-white/20 transition-colors">
                                 View Profile
                               </span>
                             </div>
                          </div>
                            <div className="px-3 py-2 border-t border-border bg-background">
                              {(() => {
                                const shareUrl = heroProduct ? buildPieceOgUrl(designer.name, heroProduct.title) : buildDesignerOgUrl(designer.name);
                                return (
                                  <ShareMenu
                                    url={shareUrl}
                                    message={heroProduct ? `${heroProduct.title} by ${designer.name} — Maison Affluency: ${shareUrl}` : `Check out ${designer.name} at Maison Affluency: ${shareUrl}`}
                                    className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors"
                                    iconSize="w-3.5 h-3.5"
                                    labelSize="text-[9px]"
                                  />
                                );
                              })()}
                            </div>
                        </div>
                      );
                    })
                )}
              </div>
            </motion.div>
          </div>{/* end sidebar+grid flex */}

          {/* Mobile-only grid (no sidebar) */}
          <motion.div
            className="md:hidden"
            initial={{ opacity: 0, y: 20 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            <div className="grid gap-6 grid-cols-2">
              {filteredPicks ? (
                filteredPicks.map(({ pick, designer, pickIndex }) => (
                  <button
                    key={`${designer.id}-${pickIndex}-mobile`}
                    type="button"
                    onClick={() => {
                      setCuratorPicksDesigner(designer);
                      setCuratorPickIndex(pickIndex);
                      setIsZoomed(false);
                    }}
                    className="group block w-full text-left rounded-xl overflow-hidden border border-border bg-background"
                  >
                    <div className="aspect-square bg-muted/20 overflow-hidden relative">
                      {pick.image && <CldPicture src={pick.image} alt={imageAlt.piece({ title: pick.title, designerName: designer.name, materials: pick.materials, category: pick.subcategory || pick.category })} className="w-full h-full object-cover" />}
                      <div className="absolute inset-x-0 bottom-0 px-3 pt-8 pb-3 bg-gradient-to-t from-black/70 via-black/30 to-transparent">
                        <p className="font-display text-xs text-white tracking-wide leading-tight drop-shadow-sm">{pick.title}</p>
                        <p className="font-body text-[8px] text-white/50 mt-0.5 uppercase tracking-wider">
                          {formatDesignerName(designer.name).brand || formatDesignerName(designer.name).person}
                        </p>
                      </div>
                    </div>
                  </button>
                ))
              ) : (
                filteredDesigners
                  .slice()
                  .sort((a, b) => a.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").localeCompare(b.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "")))
                  .map((designer) => {
                    const heroProduct = designer.curatorPicks?.[0];
                    return (
                      <div
                        key={`${designer.id}-mobile`}
                        role="link"
                        tabIndex={0}
                        onClick={() => navigate(`/designers/${designer.id}?from=designers`)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") navigate(`/designers/${designer.id}?from=designers`);
                        }}
                        className="group block w-full text-left rounded-xl overflow-hidden border border-border bg-background"
                      >
                        <div className="aspect-square bg-muted/20 overflow-hidden relative">
                          {heroProduct?.image ? (
                            <CldPicture src={heroProduct.image} alt={imageAlt.piece({ title: heroProduct.title, designerName: designer.name, materials: heroProduct.materials, category: heroProduct.subcategory || heroProduct.category })} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-muted/10"><span className="font-display text-2xl text-muted-foreground/20">{designer.name.charAt(0)}</span></div>
                          )}
                           {/* Name — top overlay */}
                           <div className="absolute inset-x-0 top-0 px-3 pb-8 pt-2 bg-gradient-to-b from-black/60 via-black/25 to-transparent">
                             <p className="font-display text-xs text-white tracking-wide leading-tight drop-shadow-sm">
                               {formatDesignerName(designer.name).brand || formatDesignerName(designer.name).person}
                             </p>
                           </div>
                             {/* Share — below the card so it never blocks tap targets on mobile */}
                           {/* Designer portrait + IG handle — bottom-right */}
                           <div className="absolute bottom-2 right-2 z-10 flex flex-col items-end gap-1">
                             <div className="w-20 h-20 rounded overflow-hidden border-2 border-white backdrop-blur-sm shadow-md">
                               <CldPicture src={designer.image} alt={designerImageAlt(designer.name, language)} className="w-full h-full object-cover" />
                             </div>
                             {(() => {
                               const igLink = designer.links?.find(l => l.type === "Instagram" && l.url);
                               if (!igLink?.url) return null;
                               const handle = '@' + igLink.url.split('?')[0].replace(/\/+$/, '').split('/').pop();
                               return (
                                 <a
                                   href={igLink.url}
                                   target="_blank"
                                   rel="noopener noreferrer"
                                   onClick={(e) => e.stopPropagation()}
                                   className="font-body text-[7px] text-white/40 hover:text-white transition-colors tracking-wide drop-shadow-sm"
                                   aria-label={`${designer.name} on Instagram`}
                                 >
                                   {handle}
                                 </a>
                               );
                             })()}
                           </div>
                         </div>
                          <div className="px-2.5 py-2 border-t border-border bg-background">
                            {(() => {
                              const shareUrl = heroProduct ? buildPieceOgUrl(designer.name, heroProduct.title) : buildDesignerOgUrl(designer.name);
                              return (
                                <ShareMenu
                                  url={shareUrl}
                                  message={heroProduct ? `${heroProduct.title} by ${designer.name} — Maison Affluency: ${shareUrl}` : `Check out ${designer.name} at Maison Affluency: ${shareUrl}`}
                                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
                                  iconSize="w-3 h-3"
                                  labelSize="text-[8px]"
                                />
                              );
                            })()}
                          </div>
                      </div>
                    );
                  })
              )}
            </div>
          </motion.div>

          </div>
        </div>
      </section>

      {/* Curators' Picks Dialog - Full screen dark modal like FeaturedDesigners */}
      <Dialog modal={false} open={!!curatorPicksDesigner} onOpenChange={(open) => !open && closeCuratorPicks()}>
        <DialogContent 
          className="!fixed !inset-0 !left-0 !top-0 !translate-x-0 !translate-y-0 !max-w-none !max-h-[100dvh] !w-[100dvw] !h-[100dvh] p-0 bg-black/95 border-none overflow-hidden [&>button.absolute]:hidden" 
          onKeyDown={handleKeyDown}
          aria-describedby={undefined}
        >
          <VisuallyHidden>
            <DialogTitle>
              {curatorPicksDesigner?.name} - Curators' Picks
            </DialogTitle>
          </VisuallyHidden>
          
          {curatorPicksDesigner?.curatorPicks && curatorPicksDesigner.curatorPicks.length > 0 && (
            <div 
              ref={picksSwipeRef}
              className="relative w-full h-full flex items-start justify-start md:items-center md:justify-center overflow-hidden overscroll-contain"
            >
              {/* Desktop Close button moved inside image container below */}

              {/* Previous button */}
              {curatorPicksDesigner.curatorPicks.length > 1 && (
                <button 
                  onClick={goToPreviousPick}
                  className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 z-50 p-3 bg-background/20 hover:bg-background/40 rounded-full transition-colors" 
                  aria-label="Previous image"
                >
                  <ChevronLeft className="h-8 w-8 text-white" />
                </button>
              )}

              {/* Image container */}
              <div
                ref={(el) => {
                  if (!el) return;
                  const indicator = el.parentElement?.querySelector('[data-scroll-indicator]') as HTMLElement | null;
                  if (!indicator) return;
                  const checkScroll = () => {
                    const hasMore = el.scrollHeight > el.clientHeight + 20;
                    const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 30;
                    indicator.style.opacity = (hasMore && !nearBottom) ? '1' : '0';
                  };
                  checkScroll();
                  el.addEventListener('scroll', checkScroll, { passive: true });
                  const observer = new MutationObserver(checkScroll);
                  observer.observe(el, { childList: true, subtree: true });
                  setTimeout(checkScroll, 500);
                }}
                className={`flex h-full w-full flex-col items-center justify-start md:h-auto md:w-auto md:justify-center px-4 md:px-16 transition-all duration-300 overflow-y-auto md:overflow-visible select-none ${isZoomed ? 'max-h-full md:max-h-[95vh] pb-4 pt-4' : 'max-h-full md:max-h-[85vh] pb-4 pt-4'}`}
                style={{ WebkitUserSelect: 'none' }}>
                <div 
                  className={`relative overflow-visible transition-all duration-300 ${isZoomed ? 'max-h-[85vh]' : ''}`}
                  onClick={handleDoubleTap}
                >
                  {!isZoomed && curatorPicksDesigner.curatorPicks[curatorPickIndex]?.edition && (
                    <div className="flex items-center gap-2 mb-2">
                      <span className="inline-block px-2 py-0.5 text-[10px] uppercase tracking-wider font-body bg-white/10 text-white/80 rounded-full border border-white/20">
                        {formatEditionLabel(curatorPicksDesigner.curatorPicks[curatorPickIndex])}
                      </span>
                    </div>
                  )}
                  <div className="relative inline-block overflow-visible"
                    onMouseEnter={() => { if (curatorPicksDesigner.curatorPicks[curatorPickIndex]?.hoverImage) setPicksHovered(true); }}
                    onMouseLeave={() => setPicksHovered(false)}
                  >
                    <div className="absolute top-3 right-3 z-20">
                      <LightboxDescriptionDropdown
                        description={resolveCollectiblePickDescription(
                          curatorPicksDesigner.curatorPicks[curatorPickIndex],
                          curatorPicksDesigner.name
                        )}
                      />
                    </div>
                    {/* Active filter indicator */}
                    {!isZoomed && (selectedCategory || selectedSubcategory) && (
                      <button
                        onClick={() => { setSelectedCategory(null); setSelectedSubcategoryRaw(null); broadcastFilter(null, null); }}
                        className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1 text-[10px] uppercase tracking-wider font-body bg-black/50 text-white/90 rounded-full border border-white/20 backdrop-blur-sm hover:bg-black/70 transition-all duration-200 cursor-pointer"
                        aria-label="Clear filter"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        <span>{selectedSubcategory || selectedCategory}</span>
                        <X className="w-3 h-3 ml-0.5 opacity-70" />
                      </button>
                    )}
                    {(() => {
                      const currentPick = curatorPicksDesigner.curatorPicks[curatorPickIndex];
                      const isFiltered = !pickMatchesFilter(currentPick);
                      return (
                        <>
                          <PinchZoomImage 
                            key={curatorPickIndex}
                            src={currentPick?.image} 
                            alt={currentPick ? imageAlt.piece({ title: currentPick.title, designerName: curatorPicksDesigner.name, materials: currentPick.materials, category: currentPick.subcategory || currentPick.category }) : ""} 
                            className={`object-contain transition-all duration-300 select-none ${isZoomed ? 'max-w-none w-[150vw] md:w-auto md:max-w-full md:max-h-[80vh]' : 'max-w-[85vw] max-h-[55vh] md:max-w-[70vw] md:max-h-[60vh]'} ${isFiltered ? 'blur-sm opacity-40' : ''} ${picksHovered && currentPick?.hoverImage ? 'opacity-0' : 'opacity-100'}`}
                            draggable={false}
                            onZoomChange={(z) => { imageZoomedRef.current = z; }}
                          />
                          {currentPick?.hoverImage && (
                            <CldPicture
                              src={currentPick.hoverImage}
                              alt={imageAlt.view(imageAlt.piece({ title: currentPick.title, designerName: curatorPicksDesigner.name, materials: currentPick.materials, category: currentPick.subcategory || currentPick.category }), 1)}
                              className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-500 select-none pointer-events-none ${picksHovered ? 'opacity-100' : 'opacity-0'} ${isZoomed ? 'max-w-none' : ''}`}
                              draggable={false} />
                          )}
                        </>
                      );
                    })()}
                    {/* Desktop hover overlay — click to enlarge hint */}
                    {!isZoomed && (
                      <div
                        className="hidden md:flex absolute inset-0 items-center justify-center transition-all duration-500 ease-out cursor-zoom-in z-[5] group"
                        onClick={(e) => { e.stopPropagation(); setIsZoomed(true); }}
                      >
                        <div className="absolute right-4 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-all duration-500 ease-out">
                          <Search size={24} className="text-foreground drop-shadow-lg" />
                        </div>
                      </div>
                    )}
                    {/* Desktop Close button — bottom-right (outside) */}
                    <button
                      onClick={closeCuratorPicks}
                      className="hidden md:flex absolute bottom-2 -right-12 lg:-right-14 p-2.5 rounded-full bg-white/15 text-white/85 hover:text-white hover:bg-white/30 backdrop-blur-sm transition-all duration-300 z-20 border border-white/20"
                      aria-label="Close lightbox"
                    >
                      <X className="h-5 w-5" />
                    </button>
                    {/* Mobile Pin button — bottom-left (replaces expand icon) */}
                    {!isZoomed && (() => {
                      const cp = curatorPicksDesigner.curatorPicks[curatorPickIndex];
                      const did = curatorPicksDesigner.id ?? curatorPicksDesigner.name;
                      const dn = curatorPicksDesigner.name;
                      return (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            togglePin({ pick: cp, designerName: dn, designerId: did, section: "collectibles" });
                          }}
                          className={cn(
                            "md:hidden absolute bottom-2 left-2 z-10 p-2 rounded-full backdrop-blur-sm transition-all duration-300",
                            isPinned(cp.title, did)
                              ? "bg-[hsl(var(--gold)/0.3)] border border-[hsl(var(--gold)/0.6)] text-white"
                              : "bg-black/40 text-white/70 hover:text-white hover:bg-black/60",
                            compareItems.length >= 3 && !isPinned(cp.title, did) && "opacity-40 pointer-events-none"
                          )}
                          aria-label={isPinned(cp.title, did) ? "Remove from selection" : "Pin"}
                        >
                          <Scale size={14} />
                        </button>
                      );
                    })()}
                    {/* PDF download button */}
                    {curatorPicksDesigner.curatorPicks[curatorPickIndex]?.pdfUrl && !isZoomed && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          requireAuth(async () => {
                            const pick = curatorPicksDesigner.curatorPicks[curatorPickIndex];
                            try {
                              const res = await fetch(pick.pdfUrl!);
                              const blob = await res.blob();
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = pick.pdfFilename || `${pick.title?.replace(/\s+/g, '_') || 'specification'}.pdf`;
                              document.body.appendChild(a);
                              a.click();
                              document.body.removeChild(a);
                              URL.revokeObjectURL(url);
                            } catch {
                              window.open(pick.pdfUrl!, '_blank');
                            }
                          }, "download this spec sheet");
                        }}
                        className="absolute bottom-2 right-2 flex items-center gap-1 px-2.5 py-1.5 md:px-3 md:py-2 rounded-full bg-[#d32f2f]/80 text-white hover:bg-[#d32f2f] backdrop-blur-sm transition-all duration-300 z-10"
                        aria-label="Download PDF specification"
                      >
                        <FileDown size={14} className="md:hidden" />
                        <FileDown size={16} className="hidden md:block" />
                        <span className="text-[10px] md:text-xs font-medium leading-none">PDF</span>
                      </button>
                    )}
                    {/* Desktop Quote + Pin — stacked vertically under PDF */}
                    {!isZoomed && (() => {
                      const currentPick = curatorPicksDesigner.curatorPicks[curatorPickIndex];
                      const designerId = curatorPicksDesigner.id ?? curatorPicksDesigner.name;
                      const designerName = curatorPicksDesigner.name;
                      return (
                        <div className="hidden md:flex absolute top-full -right-20 mt-4 flex-col items-end gap-2 z-20">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setQuoteOpen(true);
                            }}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/5 border border-white/15 text-white/60 hover:text-white hover:bg-white/10 transition-all duration-300 cursor-pointer whitespace-nowrap"
                            aria-label="Request a Quote"
                          >
                            <MessageSquareQuote size={14} className="shrink-0" />
                            <span className="text-[10px] font-display uppercase tracking-[0.08em] leading-none">Request a Quote</span>
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePin({ pick: currentPick, designerName, designerId, section: "collectibles" });
                            }}
                            className={cn(
                              "flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border transition-all duration-300 cursor-pointer whitespace-nowrap",
                              isPinned(currentPick.title, designerId)
                                ? "bg-[hsl(var(--gold)/0.2)] border-[hsl(var(--gold)/0.4)] text-white/80"
                                : "bg-white/5 border-white/15 text-white/60 hover:text-white hover:bg-white/10",
                              compareItems.length >= 3 && !isPinned(currentPick.title, designerId) && "opacity-40 pointer-events-none"
                            )}
                            aria-label={isPinned(currentPick.title, designerId) ? "Remove from selection" : "Pin your selection of 3"}
                          >
                            <Scale size={14} className="shrink-0" />
                            <span className="text-[10px] font-display uppercase tracking-[0.08em] leading-none">
                              {isPinned(currentPick.title, designerId) ? "Pinned" : "Pin your selection of 3"}
                            </span>
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {!isZoomed && <div className="hidden md:block h-16" aria-hidden="true" />}

                {/* Mobile: close (left) + quote (right) */}
                {!isZoomed && (
                  <div className="md:hidden flex justify-between items-center w-full mt-4 pl-2">
                    <div>
                      <button
                        onClick={closeCuratorPicks}
                        className="p-1.5 rounded-full bg-white/10 text-white/70 hover:text-white hover:bg-white/20 backdrop-blur-sm transition-all duration-300 border border-white/20"
                        aria-label="Close"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="flex items-center gap-2 ml-auto">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setQuoteOpen(true);
                        }}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/15 backdrop-blur-sm border border-white/30 text-white hover:bg-white/25 transition-all duration-300 cursor-pointer"
                        aria-label="Request a Quote"
                      >
                        <MessageSquareQuote size={14} />
                        <span className="text-[10px] font-display font-bold uppercase tracking-[0.08em] leading-none">Quote</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className={`mt-2 transition-all duration-300 ${isZoomed ? 'opacity-0 h-0 overflow-hidden' : 'opacity-100'}`}>
                  <CuratorPicksLegend
                    pick={curatorPicksDesigner.curatorPicks[curatorPickIndex]}
                    designerId={curatorPicksDesigner.id ?? curatorPicksDesigner.name}
                    designerName={curatorPicksDesigner.name}
                  />

                  {/* Thumbnail strip */}
                  {curatorPicksDesigner.curatorPicks.length > 1 && (
                    <div className="mt-6 flex items-center gap-2 overflow-x-auto scrollbar-hide justify-center flex-wrap md:flex-nowrap px-4">
                      {curatorPicksDesigner.curatorPicks.map((pick, idx) => {
                        const matches = pickMatchesFilter(pick);
                        return (
                        <button
                          key={idx}
                          onClick={() => { setCuratorPickIndex(idx); setIsZoomed(false); }}
                          aria-label={`View ${pick.title}`}
                          className={`flex-none relative w-10 h-10 md:w-12 md:h-12 rounded overflow-hidden transition-all duration-300 ${
                            curatorPickIndex === idx
                              ? 'ring-2 ring-white scale-110 opacity-100'
                              : 'ring-1 ring-white/20 opacity-50 hover:opacity-90 hover:ring-white/50'
                          } ${!matches ? 'blur-[2px] opacity-30' : ''}`}
                        >
                          <CldPicture src={pick.image} alt={imageAlt.piece({ title: pick.title, designerName: curatorPicksDesigner.name, materials: pick.materials, category: pick.subcategory || pick.category })} sizes="(max-width: 767px) 40px, 48px" className="w-full h-full object-cover" />
                        </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Mobile scroll indicator */}
              {!isZoomed && (
                <div
                  data-scroll-indicator
                  className="md:hidden absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none transition-opacity duration-300"
                  style={{ opacity: 0 }}
                >
                  <div className="animate-bounce bg-black/40 backdrop-blur-sm rounded-full p-1.5">
                    <ChevronDown className="w-4 h-4 text-white/70" />
                  </div>
                </div>
              )}

              {/* Next button */}
              {curatorPicksDesigner.curatorPicks.length > 1 && (
                <button 
                  onClick={goToNextPick}
                  className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 z-50 p-3 bg-background/20 hover:bg-background/40 rounded-full transition-colors" 
                  aria-label="Next image"
                >
                  <ChevronRight className="h-8 w-8 text-white" />
                </button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    <QuoteRequestDialog
      open={quoteOpen}
      onOpenChange={setQuoteOpen}
      productName={curatorPicksDesigner?.curatorPicks[curatorPickIndex]?.title}
      designerName={curatorPicksDesigner?.name}
    />
    <AuthGateDialog open={gateOpen} onClose={closeGate} action={gateAction} />
    </>
  );
};

export default Collectibles;
