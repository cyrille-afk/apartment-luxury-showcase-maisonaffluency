import { usePublicImageAlt } from "@/hooks/usePublicImageAlt";
import { designerImageAlt, pieceImageAlt } from "@/lib/imageAlt";
import CatalogueReadFailure from "@/components/seo/CatalogueReadFailure";
import React, { useMemo, useState, useCallback, useRef, useEffect, createContext, useContext } from "react";
import { FrenchText } from "@/components/FrenchText";
import { CldPicture } from "@/components/ui/CldPicture";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import { useNavigate, useLocation, useSearchParams } from "@/lib/router-compat";
import { useDesignerFinishFamilies } from "@/hooks/useDesignerFinishFamilies";
import { Link } from "@/lib/router-compat";
import { motion, AnimatePresence, useInView } from "framer-motion";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Search, X, Layers, Plus, SlidersHorizontal, Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/lib/queryKeys";
import { getCachedCatalog } from "@/lib/catalogSource";
import { filterPublicPicks } from "@/lib/publicCatalogVisibility";
import { fetchPublicDesignerCredits } from "@/lib/publicDesignerCredits";
import { useAllDesigners, type Designer } from "@/hooks/useDesigner";
import { useAuth } from "@/hooks/useAuth";
import { shouldShowCatalogueFootnote } from "@/lib/catalogueFootnote";
import { useAuthGate } from "@/hooks/useAuthGate";
import AuthGateDialog from "@/components/AuthGateDialog";
import { useParentBrandDesigners } from "@/hooks/useParentBrandDesigners";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Checkbox } from "@/components/ui/checkbox";
import CategorySidebar from "@/components/CategorySidebar";
import DesignerFacetsSidebar from "@/components/DesignerFacetsSidebar";
import { trackCTA } from "@/lib/analytics";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORY_ORDER, SUBCATEGORY_MAP, normalizeCategory, normalizeSubcategory } from "@/lib/productTaxonomy";
import { pickMatchesCategoryFilter } from "@/lib/pickCategoryFilter";
import ProductCardDescriptionOverlay from "@/components/ui/ProductCardDescriptionOverlay";
import { useShippingDestination } from "@/lib/shippingDestination";
import { curateGrid, useImageTones } from "@/lib/curateGrid";
import { usePublicRrpMap, formatPublicRrp, formatPublicRrpForDestination, type PublicRrpRow } from "@/hooks/usePublicRrp";
import { withOgCacheBust } from "@/lib/whatsapp-share";
import ShareMenu from "./ShareMenu";
import { cldResponsiveImg } from "@/lib/cloudinary";
import { ECART_REEDITION_LABEL, formatCuratorialEditionLine, isEcartReedition, getHouseEditionLabel } from "@/lib/editionLabel";

import { GALLERY } from "@/constants/galleryIndex";
import { scrollToSection } from "@/lib/scrollToSection";
import { getDesignersDirectoryAnchor, getDesignersDirectoryAnchorId } from "@/lib/designersDirectoryAnchors";
import { getDesignersDirectoryLayout } from "@/lib/designersDirectoryAnchors";
import { jumpToDesignerLetter } from "@/lib/jumpToDesignerLetter";
import { getCategoryHero } from "@/constants/categoryHeroes";
import FavoriteFolderPicker from "@/components/FavoriteFolderPicker";
import { useIsMobile } from "@/hooks/use-mobile";
import { isPwaStandaloneDisplay } from "@/lib/pwaMode";

import { categoryUrl, categoryFromSlug, subcategoryFromSlugs } from "@/lib/categorySlugs";
import { englishPublicPath, localizedPublicHref } from "@/lib/publicLocalizedRoutes";
import { readPendingCategoryFilter } from "@/lib/pendingCategoryFilter";
import { cleanBrandLine, composeTitle } from "@/lib/curatorPickLegend";
import { applyCuratorPickOrder, sortCuratorPicks } from "@/lib/curatorPickSort";
import { lastNameInitial, sortNameKey } from "@/lib/nameFormat";
import { originToCountry, originToCountries } from "@/lib/productOrigin";
import AlphabetDesignerPicker from "@/components/trade/AlphabetDesignerPicker";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { translatePublicPrice } from "@/lib/publicLanguage";

const LETTERS = [...("ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")), "#"];

// ─── Image loading budget ────────────────────────────────────────────────────
// The directory renders hundreds of designer cards, many of them hot-linked from
// third-party origins at full resolution. Only the cards that can actually be in
// the first visible row load eagerly; everything else is lazy + low priority so
// the browser's connection pool isn't saturated by off-screen images.
/** Desktop grid is `md:grid-cols-4`, so 4 cards can sit in the first row. */
const FIRST_ROW_CARDS = 4;
/** Mobile A–Z carousel shows one full card plus a peek of the next. */
const FIRST_ROW_CARDS_MOBILE = 2;


const normalizeDesignerKey = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

// Produce candidate keys for fuzzy designer matching.
// E.g. "Garnier & Linker - Guillaume Garnier & Florent Linker" → also "garnier & linker"
// E.g. "Garnier & Linker for Théorème Editions" → also "garnier & linker"
const designerKeyStems = (value: string): string[] => {
  const norm = normalizeDesignerKey(value);
  const stems = new Set<string>([norm]);
  const seps = [" for ", " - ", " — ", " – ", " by ", " x ", " × ", ", "];
  for (const sep of seps) {
    const idx = norm.indexOf(sep);
    if (idx > 0) stems.add(norm.slice(0, idx).trim());
  }
  return [...stems].filter(Boolean);
};

const IMAGE_IDENTIFIER_TO_INDEX: Record<string, number> = {
  "An Inviting Lounge Area": GALLERY.AN_INVITING_LOUNGE_AREA,
  "A Sophisticated Living Room": GALLERY.A_SOPHISTICATED_LIVING_ROOM,
  "Panoramic Cityscape Views": GALLERY.PANORAMIC_CITYSCAPE_VIEWS,
  "A Sun Lit Reading Corner": GALLERY.A_SUN_LIT_READING_CORNER,
  "A Dreamy Tuscan Landscape": GALLERY.A_DREAMY_TUSCAN_LANDSCAPE,
  "A Highly Customised Dining Room": GALLERY.A_HIGHLY_CUSTOMISED_DINING_ROOM,
  "A Relaxed Setting": GALLERY.A_RELAXED_SETTING,
  "A Colourful Nook": GALLERY.A_COLOURFUL_NOOK,
  "A Sophisticated Boudoir": GALLERY.A_SOPHISTICATED_BOUDOIR,
  "A Jewelry Box Like Setting": GALLERY.A_JEWELRY_BOX_LIKE_SETTING,
  "A Serene Decor": GALLERY.A_SERENE_DECOR,
  "A Design Treasure Trove": GALLERY.A_DESIGN_TREASURE_TROVE,
  "A Masterful Suite": GALLERY.A_MASTERFUL_SUITE,
  "Design Tableau": GALLERY.DESIGN_TABLEAU,
  "A Venitian Cocoon": GALLERY.A_VENITIAN_COCOON,
  "Unique By Design Vignette": GALLERY.UNIQUE_BY_DESIGN_VIGNETTE,
  "An Artistic Statement": GALLERY.AN_ARTISTIC_STATEMENT,
  "Compact Elegance": GALLERY.COMPACT_ELEGANCE,
  "Yellow Crystalline": GALLERY.YELLOW_CRYSTALLINE,
  "Golden Hour": GALLERY.GOLDEN_HOUR,
  "A Workspace of Distinction": GALLERY.A_WORKSPACE_OF_DISTINCTION,
  "Refined Details": GALLERY.REFINED_DETAILS,
  "Light & Focus": GALLERY.LIGHT_AND_FOCUS,
  "Design & Fine Art Books Corner": GALLERY.DESIGN_AND_FINE_ART_BOOKS_CORNER,
  "Curated Vignette": GALLERY.CURATED_VIGNETTE,
  "The Details Make The Design": GALLERY.THE_DETAILS_MAKE_THE_DESIGN,
  "Light & Texture": GALLERY.LIGHT_AND_TEXTURE,
  "Craftsmanship At Every Corner": GALLERY.CRAFTSMANSHIP_AT_EVERY_CORNER,
};

// ─── Gallery room thumbnails (keyed by DB slug) ─────────────────────────────
const CARD_THUMBNAILS: Record<string, string[]> = {
  "okha": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085686/bedroom-alt_yk0j0d.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1774340485/AffluencySG_030_1_pncaim.jpg"],
  "alexander-lamont": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085716/bespoke-sofa_gxidtx.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085533/art-master-bronze_hf6bad.jpg"],
  "leo-aerts-alinea": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085743/dining-room_ey0bu5.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085856/intimate-lounge_tf4sm1.jpg"],
  "apparatus-studio": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085919/small-room-personality_wvxz6y.png", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085690/bedroom-second_cyfmdj.jpg"],
  "atelier-fevrier": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085716/bespoke-sofa_gxidtx.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772599861/IMG_2040_clunsw.jpg"],
  "atelier-pendhapa": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085848/intimate-dining_ux4pee.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/v1774342970/6C3ABF9A-8DF6-4BAB-941D-A1343031CBBA_sw6tri.jpg"],
  "bina-baitel": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772087851/IMG_2133_wtxd62.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1774336201/AffluencySG_191_2_jthubs.jpg"],
  "bruno-de-maistre": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085726/boudoir_ll5spn.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772177400/70CFDC93-4CFC-4A13-804C-EE956BC3A159_aa1meq.jpg"],
  "emmanuel-levet-stenne": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085743/dining-room_ey0bu5.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1774330412/AffluencySG_107_2_s4nfeb.jpg"],
  "entrelacs-creation": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1774855454/AffluencySG_094-Bloom_35_color_gimp_correction_okyphd.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/v1772085802/home-office-desk_g0ywv2.png"],
  "felix-agostini": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772177400/70CFDC93-4CFC-4A13-804C-EE956BC3A159_aa1meq.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_north,y_0,q_auto,f_auto/v1774348120/PHOTO-2024-11-15-15-13-10_rj8jic.jpg"],
  "robicara": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1774340767/AffluencySG_178_1_esvjq2.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772087460/AffluencySG_204_1_qbbpqb.jpg"],
  "forest-giaconia": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085856/intimate-lounge_tf4sm1.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772087851/IMG_2133_wtxd62.jpg"],
  "garnier-linker": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772536395/AffluencySG_194-22.jpg_macpwj.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1774336947/eaa39674-f12c-4297-8e77-3c4407f1dce9_oaceoq.jpg"],
  "hamrei": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085864/intimate-table-detail_aqxvvm.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772177400/70CFDC93-4CFC-4A13-804C-EE956BC3A159_aa1meq.jpg"],
  "jean-michel-frank": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085877/living-room-hero_zxfcxl.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/v1774343324/IMG_2491_cirrjv.jpg"],
  "jeremy-maxwell-wintrebert": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085848/intimate-dining_ux4pee.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1774338139/AffluencySG_131_1_fz2esj.jpg"],
  "leo-sentou": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1774842687/IMG_2402-resized_swt5iy.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085877/living-room-hero_zxfcxl.jpg"],
  "kira": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085726/boudoir_ll5spn.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/v1774342944/IMG_2498_qwza44.jpg"],
  "man-of-parts": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_north,q_auto,f_auto/v1772085907/small-room-chair_aobzyb.jpg"],
  "milan-pekar": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1774338136/AffluencySG_210_1_vdtca1.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085920/small-room-vase_s3nz5o.jpg"],
  "nathalie-ziegler": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085726/boudoir_ll5spn.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/v1774343095/9105eaeb-d531-4e20-8efe-f1963c4e4356_n8wwgq.jpg"],
  "olivia-cognet": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085877/living-room-hero_zxfcxl.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772087732/IMG_2397-resized_rufbef.jpg"],
  "pierre-bonnefille": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1774340153/AffluencySG_073_1_m4j7uv.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085533/art-master-bronze_hf6bad.jpg"],
  "reda-amalou": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1774855454/AffluencySG_094-Bloom_35_color_gimp_correction_okyphd.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085919/small-room-personality_wvxz6y.png"],
  "thierry-lemaire": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085716/bespoke-sofa_gxidtx.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085877/living-room-hero_zxfcxl.jpg"],
  "tristan-auer": ["https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1772085769/home-office-3_t39msw.jpg", "https://res.cloudinary.com/dif1oamtj/image/upload/w_200,h_200,c_fill,g_auto,q_auto,f_auto/v1773200000/Screen_Shot_2026-03-11_at_11.11.33_AM_p0wtix.png"],
};

// ─── Instagram links (keyed by DB slug) ─────────────────────────────────────
const INSTAGRAM_LINKS: Record<string, string> = {
  // okha: see entry below (deduplicated)
  "alexander-lamont": "https://instagram.com/alexanderlamont",
  "leo-aerts-alinea": "https://www.instagram.com/alinea_design_objects/",
  "apparatus-studio": "https://instagram.com/apparatusstudio",
  "atelier-fevrier": "https://instagram.com/atelierfevrier",
  "atelier-pendhapa": "https://instagram.com/pendhapa.architects",
  "bina-baitel": "https://www.instagram.com/binabaitel/",
  "bruno-de-maistre": "https://instagram.com/bruno_de_maistre_bdm",
  "emmanuel-levet-stenne": "https://instagram.com/emanuellelevetstenne",
  "entrelacs-creation": "https://instagram.com/entrelacs_lightings",
  "felix-agostini": "https://www.instagram.com/maisoncharlesparis/",
  "robicara": "https://www.instagram.com/robicaradesign/",
  "forest-giaconia": "https://www.instagram.com/forest.giaconia/",
  "garnier-linker": "https://www.instagram.com/garnieretlinker/",
  "hamrei": "https://instagram.com/hamrei",
  "jeremy-maxwell-wintrebert": "https://www.instagram.com/jmw_studio",
  "leo-sentou": "https://www.instagram.com/leosentou",
  "kira": "https://www.instagram.com/madeinkira/",
  "man-of-parts": "https://www.instagram.com/manofparts/",
  "milan-pekar": "https://www.instagram.com/pekarmilan/",
  "nathalie-ziegler": "https://instagram.com/nathaliezieglerpasqua",
  "olivia-cognet": "https://www.instagram.com/olivia_cognet",
  
  "reda-amalou": "https://www.instagram.com/redaamaloudesign/",
  "thierry-lemaire": "https://www.instagram.com/thierrylemaire_/",
  "tristan-auer": "https://www.instagram.com/tristanauer/",
  "ecart": "https://instagram.com/ecart.paris",
  "cc-tapis": "https://instagram.com/cc_tapis",
  "veronese": "https://www.instagram.com/veronese_/",
  "theoreme-editions": "https://instagram.com/theoreme_editions",
  "ozone-light": "https://www.instagram.com/ozone_light/",
  "la-chance": "https://www.instagram.com/lachance_paris/",
  "marta-sala-editions": "https://www.instagram.com/martasalaeditions/",
  "mmairo": "https://www.instagram.com/mmairo_design/",
  "pouenat": "https://www.instagram.com/pouenat.official/",
  "de-la-espada": "https://www.instagram.com/delaespada/",
  "delcourt-collection": "https://instagram.com/delcourtcollection",
  "collection-particuliere": "https://www.instagram.com/collection_particuliere/",
  "entrelacs": "https://www.instagram.com/entrelacs_lightings/",
  "haymann-editions": "https://instagram.com/haymanneditions",
  "achille-salvagni-atelier": "https://www.instagram.com/achillesalvagniatelier/",
  "atelier-demichelis": "https://instagram.com/atelier_demichelis",
  "okha": "https://instagram.com/__okha",
  "arredoluce": "https://www.instagram.com/angelolelii/",
  "jean-michel-frank": "https://www.instagram.com/ecart.paris/",
};

// ─── Hover-pick image overrides (keyed by DB slug) ───────────────────────────
// Used for the card hover/tap reveal that normally shows the first curator pick.
const HOVER_PICK_OVERRIDES: Record<string, string> = {
  "gilles-boissier":
    "https://res.cloudinary.com/dif1oamtj/image/upload/v1792116642/Screen_Shot_2026-10-16_at_10.09.56_AM_db4xmh.png",
  "amelie-vermersch":
    "https://res.cloudinary.com/dif1oamtj/image/upload/v1787568580/maison%20affluency/curators-picks/Amelie%20Vermersch/maj-stool-variants-01.jpg",
  "arnold-madsen":
    "https://res.cloudinary.com/dif1oamtj/image/upload/v1785828968/Screenshot_2026-08-04_at_3.34.44_PM_kewvrk.png",
};

// ─── Hook: fetch designer→category mapping from curator picks ────────────────
function useDesignerCategories() {
  return useQuery({
    queryKey: queryKeys.designerCategoryMap(),
    queryFn: async () => {
      // Anonymous visitors read the CDN-cached manifest instead of Postgres.
      const cached = await getCachedCatalog();
      if (cached) {
        return cached.picks.map((p) => ({
          designer_id: p.designer_id,
          category: p.category,
          subcategory: p.subcategory,
          tags: p.tags,
          origin: p.origin,
        }));
      }
      const { data, error } = await supabase
        .from("designer_curator_picks_public")
        .select("designer_id, category, subcategory, tags, origin");
      if (error) throw error;
      return data || [];
    },
    staleTime: 5 * 60 * 1000,
  });
}

// ─── Hook: fetch first curator pick image per designer (for hover reveal) ────
function useDesignerFirstPickImage() {
  return useQuery({
    queryKey: queryKeys.designerFirstPickImage(),
    queryFn: async () => {
      const cached = await getCachedCatalog();
      let data: Array<{ designer_id: string; image_url: string | null }> | null = null;
      if (cached) {
        data = [...cached.picks]
          .filter((p) => p.image_url)
          .sort((a, b) => {
            const ao = a.sort_order ?? Number.MAX_SAFE_INTEGER;
            const bo = b.sort_order ?? Number.MAX_SAFE_INTEGER;
            if (ao !== bo) return ao - bo;
            return String(a.created_at || "").localeCompare(String(b.created_at || ""));
          })
          .map((p) => ({ designer_id: p.designer_id, image_url: p.image_url }));
      } else {
        const res = await supabase
          .from("designer_curator_picks_public")
          .select("designer_id, image_url, sort_order, created_at")
          .not("image_url", "is", null)
          .order("sort_order", { ascending: true, nullsFirst: false })
          .order("created_at", { ascending: true });
        if (res.error) throw res.error;
        data = (res.data || []) as Array<{ designer_id: string; image_url: string | null }>;
      }
      const map: Record<string, string> = {};
      for (const row of (data || []) as Array<{ designer_id: string; image_url: string | null }>) {
        if (!row.designer_id || !row.image_url) continue;
        if (!map[row.designer_id]) map[row.designer_id] = row.image_url;
      }
      return map;
    },
    staleTime: 10 * 60 * 1000,
  });
}

// Context so nested cards can access the first-pick map without prop drilling.
const FirstPickImageContext = createContext<Record<string, string>>({});

// ─── Hook: fetch fallback gallery indices per designer from gallery hotspots ──
function useDesignerHotspotFallbacks() {
  return useQuery({
    queryKey: queryKeys.designerHotspotFallbacks(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("gallery_hotspots")
        .select("designer_name, image_identifier")
        .not("designer_name", "is", null)
        .not("image_identifier", "is", null);

      if (error) throw error;

      const countsByDesigner: Record<string, Record<number, number>> = {};
      for (const row of data || []) {
        const designerName = (row as { designer_name?: string }).designer_name;
        const imageIdentifier = (row as { image_identifier?: string }).image_identifier;
        if (!designerName || !imageIdentifier) continue;

        const index = IMAGE_IDENTIFIER_TO_INDEX[imageIdentifier];
        if (index === undefined) continue;

        for (const key of designerKeyStems(designerName)) {
          if (!countsByDesigner[key]) countsByDesigner[key] = {};
          countsByDesigner[key][index] = (countsByDesigner[key][index] || 0) + 1;
        }
      }

      const rankedByDesigner: Record<string, number[]> = {};
      for (const [designerKey, countMap] of Object.entries(countsByDesigner)) {
        rankedByDesigner[designerKey] = Object.entries(countMap)
          .sort((a, b) => b[1] - a[1])
          .map(([idx]) => Number(idx));
      }

      return rankedByDesigner;
    },
    staleTime: 10 * 60 * 1000,
  });
}

// ─── Hook: fetch full curator picks for product card rendering ───────────────
type PickItem = {
  id: string;
  designer_id: string;
  sort_order: number | null;
  created_at: string | null;
  image_url: string;
  hover_image_url?: string | null;
  title: string;
  subtitle: string | null;
  category: string | null;
  subcategory: string | null;
  tags: string[] | null;
  materials: string | null;
  dimensions: string | null;
  description?: string | null;
  pdf_url?: string | null;
  pdf_urls?: any | null;
  origin?: string | null;
  designer_name?: string;
  designer_slug?: string;
  designer_founder?: string | null;
  is_trade_only?: boolean;
  edition?: string | null;
  edition_number?: string | null;
  edition_signing?: string | null;

};

function useFullCuratorPicks(enabled: boolean) {
  return useQuery(fullCuratorPicksQueryOptions(enabled));
}

export function fullCuratorPicksQueryOptions(enabled = true) {
  return queryOptions({
    queryKey: queryKeys.curatorPicksDirectory(),
    queryFn: async () => {
      const cached = await getCachedCatalog();
      let picks: any[] | null;
      let designers: Array<{ id: string; name: string; slug: string; founder?: string | null; is_published?: boolean | null; trade_only?: boolean | null }> | null;
      if (cached) {
        picks = cached.picks as any[];
        designers = cached.designers as any[];
      } else {
        const [picksRes, designerCredits] = await Promise.all([
          applyCuratorPickOrder(
            supabase
              .from("designer_curator_picks_public")
              .select("id, designer_id, sort_order, created_at, image_url, hover_image_url, title, subtitle, category, subcategory, tags, materials, dimensions, pdf_url, origin, edition, edition_number, edition_signing")
          ),
          fetchPublicDesignerCredits(),
        ]);
        picks = picksRes.data as any[] | null;
        designers = designerCredits;
      }
      if (!picks) return [];
      const designerMap = new Map((designers || []).map((d: any) => [d.id, { name: d.name, slug: d.slug, founder: d.founder }]));
      // Public grids use each product's own publication state. Trade Only
      // maker profiles and unpublished/uncredited makers stay excluded.
      // Finish-specific duplicates (e.g. Clam Chair "Oiled Walnut") are tagged
      // "profile-only": they belong on the designer profile, never in category grids.
      const visiblePicks = filterPublicPicks(picks as any[], designers).filter(
        (p) => !((p.tags as string[] | null) || []).includes("profile-only"),
      );
      return sortCuratorPicks(visiblePicks).map((p): PickItem => {

        const d = designerMap.get(p.designer_id);
        return {
          ...p,
          designer_name: d?.name || "",
          designer_slug: d?.slug || "",
          designer_founder: d?.founder || null,
          is_trade_only: false,
        };
      });


    },
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}



/** Parse names into [displayName, parentLabel] for correct card rendering */
function parseDesignerDisplayName(item: Designer): { displayName: string; parentLabel: string | null } {
  if (item.slug === "kerstens") {
    return { displayName: "Kerstens", parentLabel: null };
  }

  // Independent designers also listed under a parent atelier (e.g. Fabrice Ausset)
  // should appear as standalone cards in the alpha listing with no parent label.
  const isIndependent = (item as any).is_independent === true;
  if (item.founder && item.founder !== item.name) {
    return {
      displayName: item.display_name || item.name,
      parentLabel: isIndependent ? null : item.founder,
    };
  }
  if (!item.founder && item.display_name && item.display_name !== item.name) {
    return { displayName: item.display_name, parentLabel: item.name };
  }
  const dashIdx = item.name.indexOf(" - ");
  if (dashIdx > 0) {
    const atelier = item.name.substring(0, dashIdx).trim();
    const designer = item.name.substring(dashIdx + 3).trim();
    return { displayName: item.display_name || designer, parentLabel: atelier };
  }
  return { displayName: item.display_name || item.name, parentLabel: null };
}

// ─── Sub-Designers Grid ──────────────────────────────────────────────────────
function ParentSubGrid({ parentName, onClose, autoScroll }: { parentName: string; onClose: () => void; autoScroll?: boolean }) {
  const { language } = usePublicLanguage();
  const { data: designers = [] } = useParentBrandDesigners(parentName);
  const { data: designersWithIgPosts = new Set<string>() } = useQuery({
    queryKey: queryKeys.designersWithIgPosts(),
    queryFn: async () => {
      const { data } = await supabase
        .from("designer_instagram_posts")
        .select("designer_id")
        .eq("hidden", false);
      if (!data) return new Set<string>();
      return new Set(data.map((r: any) => r.designer_id as string));
    },
    staleTime: 1000 * 60 * 10,
  });
  const rootRef = useRef<HTMLDivElement>(null);


  useEffect(() => {
    if (!autoScroll) return;
    if (!designers.length) return;
    // Wait for layout + AnimatePresence to settle, then align the sub-grid
    // header just below the sticky navigation so the first row isn't truncated.
    const align = () => {
      const el = rootRef.current;
      if (!el) return;
      const nav = document.querySelector("nav");
      const navHeight = nav?.getBoundingClientRect().height ?? 96;
      const y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - navHeight - 12);
      window.scrollTo({ top: y, behavior: "smooth" });
    };
    const t1 = setTimeout(align, 220);
    const t2 = setTimeout(align, 600);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [autoScroll, designers.length]);

  return (
    <motion.div
      ref={rootRef}
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="overflow-hidden col-span-full"
    >
      <div className="pt-4 pb-2">
        <div className="flex items-center gap-2 mb-3 px-1">
          <Layers className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="font-body text-[11px] text-muted-foreground uppercase tracking-[0.12em]">
            {parentName} Designers
          </span>
          <span className="font-body text-[10px] text-muted-foreground/50">({designers.length})</span>
          <div className="flex-1 h-px bg-border/30" />
          <button onClick={onClose} className="p-1 rounded-full hover:bg-muted/50 transition-colors" aria-label="Close">
            <X className="h-3.5 w-3.5 text-muted-foreground" />
          </button>
        </div>
        {designers.length === 0 ? (
          <div className="text-center py-6">
            <div role="status" aria-busy="true" aria-label="Loading designers"><DotCircleLoader textless size="md" /></div>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-2 md:gap-3">
            {designers.map((d) => {
              const hasIg = designersWithIgPosts.has(d.id);
              const igUrl = hasIg ? undefined : (d.instagramUrl || INSTAGRAM_LINKS[d.slug]);
              return (
                <Link
                  key={d.slug}
                  to={`/designers/${d.slug}`}
                  className="group/sub rounded-none overflow-hidden border border-border hover:border-foreground/30 hover:shadow-lg transition-all"
                >
                  <div className="aspect-[4/5] relative bg-muted/10 overflow-hidden">
                    {d.image ? (
                      <img {...cldResponsiveImg(d.image, { widths: [160, 240, 320, 480], sizes: "(max-width: 640px) 33vw, (max-width: 1024px) 25vw, 14vw" })} alt={designerImageAlt(d.name, language)} className="w-full h-full object-cover object-center transition-transform duration-500 group-hover/sub:scale-110" loading="lazy" decoding="async" fetchPriority="low" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-muted/5">
                        <span className="font-display text-xl text-muted-foreground/20">{d.name.charAt(0)}</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/sub:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                      <span className="font-body text-[9px] text-white uppercase tracking-[0.15em]">View</span>
                    </div>
                    {igUrl && (
                      <span className="absolute bottom-1.5 left-2 z-10 font-body text-[7px] text-white/50 tracking-wide drop-shadow-sm">
                        @{igUrl.replace(/\/+$/, '').split('/').pop()}
                      </span>
                    )}
                  </div>

                  <div className="px-2 py-1.5 bg-background text-center">
                    <p className="font-body text-[10px] md:text-[11px] text-foreground leading-tight line-clamp-1">{d.name}</p>
                  </div>

                </Link>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ─── Share helper ────────────────────────────────────────────────────────────
function buildShareUrl(slug: string): string {
  return `https://www.maisonaffluency.com/designers/${slug}-og.html?v=20260329&t=${Date.now()}`;
}

function handleDesignerShare(e: React.MouseEvent, item: Designer, displayName: string) {
  e.stopPropagation();
  e.preventDefault();
  const bridgeUrl = buildShareUrl(item.slug);
  const text = `${displayName} — Maison Affluency`;
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  if (isMobile) {
    window.location.href = `https://wa.me/?text=${encodeURIComponent(`${text}\n${bridgeUrl}`)}`;
  } else {
    navigator.clipboard.writeText(`${text}: ${bridgeUrl}`);
    import("sonner").then(({ toast }) => toast.success("Link copied"));
  }
  trackCTA.whatsapp(`Directory_Share_${item.name}`);
}

// ─── Parent Brand Card ───────────────────────────────────────────────────────
function ParentBrandCard({ item, isOpen, onToggle, designerCount, hasIgPosts, priority = false }: { item: Designer; isOpen: boolean; onToggle: () => void; designerCount: number; hasIgPosts?: boolean; /** Above-the-fold (first grid row) — load eagerly. */ priority?: boolean }) {
  const displayName = item.display_name || item.name;
  const cardImageUrl = item.image_url || item.hero_image_url;
  const imageAlt = usePublicImageAlt();
  const instagramLink = hasIgPosts ? undefined : (INSTAGRAM_LINKS[item.slug] || (item.links as any[])?.find((l: any) => l.type === "Instagram" || l.type === "instagram")?.url);
  const cardRef = useRef<HTMLDivElement>(null);
  const prevOpenRef = useRef(isOpen);

  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = isOpen;
    if (isOpen && !wasOpen && cardRef.current) {
      // Align card top under nav + sticky bars whenever the user opens a new parent.
      const scrollCardToTop = () => {
        const el = cardRef.current;
        if (!el) return;
        // Resolve --header-h via a probe so calc()/env() are computed by the browser.
        const probe = document.createElement("div");
        probe.style.position = "absolute";
        probe.style.visibility = "hidden";
        probe.style.height = "var(--header-h)";
        probe.style.pointerEvents = "none";
        document.body.appendChild(probe);
        const headerHeight = probe.getBoundingClientRect().height || 96;
        probe.remove();
        const stickyHeight = Array.from(
          document.querySelectorAll<HTMLElement>("[data-sticky-filter-bar]")
        )
          .filter((n) => n.offsetParent !== null)
          .reduce((sum, n) => sum + n.getBoundingClientRect().height, 0);
        const y = Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerHeight - stickyHeight - 8);
        window.scrollTo({ top: y, behavior: "smooth" });
      };
      // Wait a frame so the previously-open card can start collapsing and layout shifts settle.
      requestAnimationFrame(() => requestAnimationFrame(scrollCardToTop));
      // Re-align after the expand animation finishes.
      setTimeout(scrollCardToTop, 320);
    }
  }, [isOpen]);

  return (
    <div ref={cardRef} data-card-kind="parent" data-designer-slug={item.slug} className="col-span-1 md:col-span-2 group self-stretch rounded-none overflow-hidden border border-border hover:border-foreground/30 transition-all hover:shadow-xl bg-background cursor-pointer">
      <div className="relative overflow-hidden aspect-[4/3] md:aspect-auto md:h-[400px] group">
        {cardImageUrl ? (
          <img {...cldResponsiveImg(cardImageUrl, { widths: [480, 720, 960, 1280], sizes: "(max-width: 640px) 100vw, (max-width: 1024px) 66vw, 720px" })} alt={imageAlt.designer(item.name)} draggable={false} className="w-full h-full object-cover object-center scale-105 group-hover:scale-100 transition-transform duration-[1100ms] ease-out" loading={priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : "low"} />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-muted/10 group-hover:bg-muted/20 transition-colors">
            <span className="font-display text-3xl text-muted-foreground/20">{item.name.charAt(0)}</span>
          </div>
        )}

        {/* Smooth luxury scrim overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent pointer-events-none" />

        <Link
          to={`/designers/${item.slug}`}
          className="absolute inset-0 z-[5] cursor-pointer"
          aria-label={`View ${displayName} portrait`}
        />

        {instagramLink && (
          <a href={instagramLink} target="_blank" rel="noopener noreferrer" className="absolute top-3 right-3 z-10 font-body text-[9px] text-white/60 hover:text-white tracking-wide transition-colors drop-shadow-sm" onClick={(e) => { e.stopPropagation(); e.preventDefault(); window.open(instagramLink, '_blank', 'noopener,noreferrer'); }} aria-label={`${item.name} on Instagram`}>
            @{instagramLink.split('?')[0].replace(/\/+$/, '').split('/').pop()}
          </a>
        )}

        {/* Content Layer */}
        <div className="absolute bottom-0 left-0 w-full p-4 bg-gradient-to-t from-black/50 to-transparent z-10 pointer-events-none flex justify-between items-end">
          <p className="text-white text-xs leading-[1.1] font-body tracking-widest uppercase max-w-[90%] pr-4">{displayName}</p>

          {/* Micro-Pill Tag for Multi-Designers */}
          <button
            onClick={(e) => { e.stopPropagation(); e.preventDefault(); onToggle(); }}
            className="pointer-events-auto flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full border border-white/10 bg-black/60 backdrop-blur-sm text-white text-[10px] font-sans font-medium uppercase tracking-widest transition-all duration-300 hover:bg-white hover:text-black"
            aria-label={`Show ${designerCount} designers for ${displayName}`}
          >
            <span><FrenchText text="Designers" />{designerCount > 0 ? ` (${designerCount})` : ""}</span>
            <ChevronDown className={`w-3 h-3 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
          </button>
        </div>

      </div>
    </div>
  );
}

// ─── Single Designer Card ────────────────────────────────────────────────────
function SingleDesignerCard({ item, fallbackGalleryIndexByDesigner, hasIgPosts, priority = false }: { item: Designer; fallbackGalleryIndexByDesigner?: Record<string, number[]>; hasIgPosts?: boolean; /** Above-the-fold (first grid row) — load eagerly. */ priority?: boolean }) {
  const { displayName } = parseDesignerDisplayName(item);
  const { t } = usePublicLanguage();
  const imageAlt = usePublicImageAlt();
  const { toast } = useToast();
  const navigate = useNavigate();
  const cardImageUrl = item.image_url || item.hero_image_url;
  const firstPickMap = useContext(FirstPickImageContext);
  const firstPickImageUrl = firstPickMap[item.id] || null;
  const hoverPickImageUrl = HOVER_PICK_OVERRIDES[item.slug] || firstPickImageUrl;
  const thumbs = CARD_THUMBNAILS[item.slug] || [];
  const instagramLinks: string[] = hasIgPosts ? [] : (() => {
    const hardcoded = INSTAGRAM_LINKS[item.slug];
    if (hardcoded) return [hardcoded];
    const fromDb = (item.links as any[])?.filter((l: any) => (l.type === "Instagram" || l.type === "instagram") && l.url).map((l: any) => l.url as string) || [];
    return fromDb;
  })();
  const instagramLink = instagramLinks[0];
  const firstLetter = (displayName || item.name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").charAt(0).toUpperCase();

  const isLetterA = true; // bottom-anchored vignette applied to every designer card
  const hasHoverPick = !!hoverPickImageUrl && hoverPickImageUrl !== cardImageUrl;
  // Mobile/PWA: first tap reveals the curator pick + "Discover the Product" pill; second tap navigates.
  const [mobileRevealed, setMobileRevealed] = React.useState(false);


  return (
    <div
      id={`designer-card-${item.slug}`}
      data-card-kind="designer"
      data-designer-slug={item.slug}
      className={`group self-stretch flex flex-col rounded-none overflow-hidden border border-border hover:border-foreground/30 transition-all hover:shadow-xl bg-background cursor-pointer ${isLetterA ? 'relative' : ''}`}
    >


      <div className="relative overflow-hidden aspect-[4/5] md:aspect-auto md:h-[400px] group bg-muted/20">
        {cardImageUrl ? (
          <img {...cldResponsiveImg(cardImageUrl, { widths: [320, 480, 640, 960], sizes: "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 320px" })} alt={imageAlt.designer(item.name)} draggable={false} className="w-full h-full object-cover object-center scale-105 group-hover:scale-100 transition-transform duration-[1100ms] ease-out" loading={priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : "low"} />

        ) : (
          <div className="w-full h-full flex items-center justify-center bg-muted/10 group-hover:bg-muted/20 transition-colors">
            <span className="font-display text-3xl text-muted-foreground/20">{item.name.charAt(0)}</span>
          </div>
        )}
        {/* Hover/tap reveal — first curator pick fades in over the portrait (desktop: hover; mobile/PWA: tap) */}
        {hasHoverPick && hoverPickImageUrl && (
          <img
            {...cldResponsiveImg(hoverPickImageUrl, { widths: [320, 480, 640, 960], sizes: "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 320px" })}
            alt=""
            aria-hidden="true"
            draggable={false}
            loading="lazy"
            decoding="async"
            fetchPriority="low"
            className={`pointer-events-none absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700 ease-out md:opacity-0 md:group-hover:opacity-100 ${mobileRevealed ? 'opacity-100' : 'opacity-0'}`}
          />
        )}
        {/* Desktop hover-only "View Curators Picks" pill — signals the pick reveal; non-interactive */}
        {hasHoverPick && (
          <div className="hidden md:flex pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-500 ease-out">
            <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full border border-white/40 bg-white/10 backdrop-blur-sm text-white font-body text-[10px] uppercase tracking-[0.15em] whitespace-nowrap">
              <FrenchText text={"View Curators Picks"} />
            </span>
          </div>
        )}
        {!isLetterA && (
          <>
            {/* Subtle bottom vignette for cinematic continuity with hero */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
          </>
        )}

        <Link
          to={`/designers/${item.slug}`}
          className="absolute inset-0 z-[5] cursor-pointer"
          aria-label={`View ${displayName} portrait`}
          onClick={(e) => {
            // Mobile/PWA only: first tap reveals the pick + pill, second tap navigates.
            if (hasHoverPick && typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches && !mobileRevealed) {
              e.preventDefault();
              setMobileRevealed(true);
            }
          }}
        />
        {thumbs.length === 0 && (
          <>
            {instagramLinks.length > 0 && (
              <div className={`absolute right-3 z-10 flex flex-col items-end gap-0.5 ${isLetterA ? 'top-3' : 'bottom-3'}`}>
                {instagramLinks.map((igUrl, i) => {
                  const handle = '@' + igUrl.split('?')[0].replace(/\/+$/, '').split('/').pop();
                  return (
                    <a key={i} href={igUrl} target="_blank" rel="noopener noreferrer" className="font-body text-[9px] text-white/60 hover:text-white tracking-wide transition-colors drop-shadow-sm" onClick={(e) => { e.stopPropagation(); e.preventDefault(); window.open(igUrl, '_blank', 'noopener,noreferrer'); }} aria-label={`${item.name} on Instagram`}>
                      {handle}
                    </a>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* "Discover the Product" pill — mobile/PWA only, shown once tap reveals the pick */}
        {hasHoverPick && (
          <div className={`md:hidden pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center transition-opacity duration-300 px-3 bg-black/20 ${mobileRevealed ? 'opacity-100' : 'opacity-0'}`}>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/40 bg-white/10 backdrop-blur-sm text-white font-body text-[9px] uppercase tracking-[0.15em]">{t("Discover the Product")}</span>
          </div>
        )}

        {/* Desktop bottom name overlay — dark gradient for editorial luxury */}
        <div className="hidden md:block absolute bottom-0 left-0 w-full p-4 bg-gradient-to-t from-black/50 to-transparent z-10 pointer-events-none">
          <p className="text-white text-xs leading-[1.1] font-body tracking-widest uppercase max-w-[90%] pr-4">
            {displayName}
          </p>
        </div>

      </div>
      {/* Editorial caption block — sits below the image like a monograph plate (mobile/PWA only) */}
      <Link
        to={`/designers/${item.slug}`}
        className="block md:hidden relative p-4 pt-3 flex-1 group/link bg-gradient-to-b from-black/55 via-black/70 to-black/85 text-white"
      >
        <div className="flex items-baseline justify-between gap-3 mb-1.5 min-w-0">
          <h3 className="font-serif text-sm md:text-base lg:text-[1.05rem] leading-tight tracking-tight text-white group-hover/link:text-white/90 group-hover/link:translate-x-1 transition-all duration-500 ease-out truncate">
            {displayName}
          </h3>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span />

          <div className="h-px w-0 group-hover:w-10 transition-all duration-700 ease-out flex-shrink-0 bg-white" />
        </div>
      </Link>



    </div>
  );
}

// ─── Carousel Dots ───────────────────────────────────────────────────────────
function CarouselDots({ count, selected, onSelect }: { count: number; selected: number; onSelect: (i: number) => void }) {
  if (count <= 1) return null;
  return (
    <div className="flex justify-center gap-1.5 mt-4">
      {Array.from({ length: count }).map((_, i) => (
        <button key={i} onClick={() => onSelect(i)} className={`w-1.5 h-1.5 rounded-full transition-all duration-200 ${i === selected ? "bg-foreground scale-125" : "bg-foreground/25 hover:bg-foreground/40"}`} aria-label={`Go to page ${i + 1}`} />
      ))}
    </div>
  );

}

// ─── Mobile Alphabet Accordion ───────────────────────────────────────────────
function MobileLetterRow({
  letter,
  designers,
  defaultOpen,
  parentDesignerCountByName,
  fallbackGalleryIndexByDesigner,
  initialExpand,
  designersWithIgPosts,
  anchorId,
}: {
  letter: string;
  designers: Designer[];
  defaultOpen?: boolean;
  parentDesignerCountByName: Record<string, number>;
  fallbackGalleryIndexByDesigner: Record<string, number[]>;
  initialExpand?: string;
  designersWithIgPosts?: Set<string>;
  anchorId: string;
}) {
  const { language } = usePublicLanguage();
  const matchesExpand = !!(initialExpand && designers.some((d) => d.name === initialExpand || d.founder === initialExpand));
  const [open, setOpen] = useState<boolean>(!!defaultOpen || matchesExpand);
  const [openParent, setOpenParent] = useState<string | null>(matchesExpand ? initialExpand! : null);
  const MOBILE_INITIAL_VISIBLE = 8;
  const [showAll, setShowAll] = useState<boolean>(matchesExpand);
  const visibleDesigners = showAll ? designers : designers.slice(0, MOBILE_INITIAL_VISIBLE);
  const hasOverflow = designers.length > MOBILE_INITIAL_VISIBLE;

  useEffect(() => {
    if (defaultOpen) setOpen(true);
  }, [defaultOpen]);

  return (
    <div id={anchorId} data-alpha-letter={letter} className="border-b border-border/40 scroll-header-offset">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 py-3.5 px-1 text-left"
        aria-expanded={open}
      >
        <ChevronRight className={`h-3.5 w-3.5 text-muted-foreground transition-transform duration-200 ${open ? "rotate-90" : ""}`} />
        <span className="font-serif text-xl text-foreground flex-1">{letter}</span>
        <span className="font-body text-[11px] text-muted-foreground tracking-widest">{designers.reduce((sum, d) => sum + (d.founder === d.name && (parentDesignerCountByName[d.name] ?? 0) > 0 ? (parentDesignerCountByName[d.name] ?? 0) + 1 : 1), 0)}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="pb-5 pt-1">
              {/* Single-large-card horizontal swipe with peek */}
              <div className="overflow-x-auto snap-x snap-mandatory scrollbar-hide scroll-pl-4">
                <div className="flex gap-4 pl-4 pr-8">

                  {visibleDesigners.map((item, cardIndex) => {
                    const designerCount = parentDesignerCountByName[item.name] ?? 0;
                    const isParentBrand = item.founder === item.name && designerCount > 0;
                    // This accordion only renders once the user opens the letter, so the
                    // first visible card (+ its peek neighbour) may load eagerly.
                    const priority = cardIndex < FIRST_ROW_CARDS_MOBILE;
                    return (
                      <div key={item.slug} className={cn("flex-none snap-start", isParentBrand ? "w-[88vw] max-w-[420px]" : "w-[78%] max-w-[320px]")}>
                        {isParentBrand ? (
                          <ParentBrandCard
                            item={item}
                            isOpen={openParent === item.name}
                            onToggle={() => setOpenParent(openParent === item.name ? null : item.name)}
                            designerCount={designerCount}
                            hasIgPosts={designersWithIgPosts?.has(item.id)}
                            priority={priority}
                          />
                        ) : (
                          <SingleDesignerCard item={item} fallbackGalleryIndexByDesigner={fallbackGalleryIndexByDesigner} hasIgPosts={designersWithIgPosts?.has(item.id)} priority={priority} />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              {hasOverflow && !showAll && (
                <div className="flex justify-center pt-5">
                  <button
                    type="button"
                    onClick={() => setShowAll(true)}
                    className="relative py-2 font-body text-[11px] uppercase tracking-[0.28em] text-foreground after:absolute after:bottom-0 after:left-0 after:h-px after:w-full after:bg-foreground"
                  >
                    {language === "zh-CN" ? `查看全部 ${designers.length} 张卡片` : language === "fr" ? `Voir les ${designers.length} profils` : language === "id" ? `Lihat semua ${designers.length} kartu` : `View all ${designers.length} cards`}
                  </button>
                </div>
              )}
              <AnimatePresence>
                {openParent && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.25 }}
                    className="mt-4"
                  >
                    <ParentSubGrid parentName={openParent} onClose={() => setOpenParent(null)} autoScroll={!!matchesExpand && openParent === initialExpand} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Session-wide record of which letter sections have already mounted their
// heavy children. Once revealed, a letter stays "revealed" for the lifetime of
// the SPA session — this prevents scroll-restoration and route re-entry from
// exposing an unrendered placeholder where content used to be.
const revealedLettersGlobal = new Set<string>();

const isParentBrandCard = (item: Designer, parentDesignerCountByName: Record<string, number>) =>
  item.founder === item.name && (parentDesignerCountByName[item.name] ?? 0) > 0;

const getLetterDesignerTotal = (designers: Designer[], parentDesignerCountByName: Record<string, number>) =>
  designers.reduce((sum, item) => {
    const childCount = parentDesignerCountByName[item.name] ?? 0;
    return sum + (isParentBrandCard(item, parentDesignerCountByName) ? childCount + 1 : 1);
  }, 0);

const getDesignerCardSpan = (item: Designer, parentDesignerCountByName: Record<string, number>) =>
  isParentBrandCard(item, parentDesignerCountByName) ? 2 : 1;

/**
 * Greedy packing: parent-house cards span 2 grid columns, so a 2-span card that
 * lands with only 1 column left wraps and leaves a hole (and pushes the next
 * parent card beside it). Pull a later 1-span card forward to fill the gap.
 */
const packDesignerCards = (
  designers: Designer[],
  parentDesignerCountByName: Record<string, number>,
  cols = 4,
) => {
  const remaining = [...designers];
  const packed: Designer[] = [];
  let col = 0;

  while (remaining.length > 0) {
    const free = cols - col;
    let idx = 0;
    if (getDesignerCardSpan(remaining[0], parentDesignerCountByName) > free) {
      const fillerIdx = remaining.findIndex(
        (d) => getDesignerCardSpan(d, parentDesignerCountByName) <= free,
      );
      idx = fillerIdx === -1 ? 0 : fillerIdx;
    }
    const [next] = remaining.splice(idx, 1);
    const span = getDesignerCardSpan(next, parentDesignerCountByName);
    packed.push(next);
    col += span;
    if (col >= cols) col = 0;
  }

  return packed;
};

// ─── Letter Group Body ───────────────────────────────────────────────────────
// Extracted so it only mounts (and its images only start downloading) after
// the surrounding LetterGroup has been revealed by the intersection observer.
function LetterGroupBody({
  letter,
  designers,
  parentDesignerCountByName,
  fallbackGalleryIndexByDesigner,
  initialExpand,
  designersWithIgPosts,
  eagerFirstRow = false,
}: {
  letter: string;
  designers: Designer[];
  parentDesignerCountByName: Record<string, number>;
  fallbackGalleryIndexByDesigner: Record<string, number[]>;
  initialExpand?: string;
  designersWithIgPosts?: Set<string>;
  /** True only for the first alphabetical group — its first row loads eagerly. */
  eagerFirstRow?: boolean;
}) {
  const { language } = usePublicLanguage();
  const matchesExpand = initialExpand && designers.some((d) => d.name === initialExpand || d.founder === initialExpand);
  const [openParent, setOpenParent] = useState<string | null>(matchesExpand ? initialExpand! : null);
  // Progressive disclosure is based on actual top-level cards, not occupied
  // grid slots or the number of designers nested inside a parent-house card.
  const INITIAL_VISIBLE_CARDS = 8;
  const totalDesignerCount = getLetterDesignerTotal(designers, parentDesignerCountByName);
  const packedDesigners = useMemo(
    () => packDesignerCards(designers, parentDesignerCountByName),
    [designers, parentDesignerCountByName],
  );
  const initialVisible = packedDesigners.slice(0, INITIAL_VISIBLE_CARDS);
  const hasOverflow = packedDesigners.length > INITIAL_VISIBLE_CARDS;
  const [showAll, setShowAll] = useState<boolean>(!!matchesExpand);
  const visible = hasOverflow ? initialVisible : packedDesigners;
  const hidden = hasOverflow ? packedDesigners.slice(initialVisible.length) : [];

  const renderCard = (item: Designer, cardIndex: number) => {
    const designerCount = parentDesignerCountByName[item.name] ?? 0;
    const isParentBrand = isParentBrandCard(item, parentDesignerCountByName);
    // Eager-load only the first grid row (4 columns at the widest breakpoint).
    const priority = eagerFirstRow && cardIndex < FIRST_ROW_CARDS;
    if (isParentBrand) {
      const isOpen = openParent === item.name;
      return (
        <React.Fragment key={item.slug}>
          <ParentBrandCard item={item} isOpen={isOpen} onToggle={() => setOpenParent(isOpen ? null : item.name)} designerCount={designerCount} hasIgPosts={designersWithIgPosts?.has(item.id)} priority={priority} />
          <AnimatePresence>
            {isOpen && (
              <div className="col-span-full">
                <ParentSubGrid key={item.name} parentName={item.name} onClose={() => setOpenParent(null)} autoScroll={!!matchesExpand && item.name === initialExpand} />
              </div>
            )}
          </AnimatePresence>
        </React.Fragment>
      );
    }
    return <SingleDesignerCard key={item.slug} item={item} fallbackGalleryIndexByDesigner={fallbackGalleryIndexByDesigner} hasIgPosts={designersWithIgPosts?.has(item.id)} priority={priority} />;
  };

  const gridClass = "grid grid-cols-2 md:grid-cols-4 items-stretch gap-6 lg:gap-8";

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
      <div className={gridClass}>
        {visible.map((item, i) => renderCard(item, i))}
      </div>

      <AnimatePresence initial={false}>
        {hasOverflow && showAll && (
          <motion.div
            key="overflow"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className={`${gridClass} mt-6 lg:mt-8`}>
              {hidden.map((item, i) => renderCard(item, i + initialVisible.length))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {hasOverflow && !showAll && hidden.length > 0 && (
        <div className="flex justify-center pt-8">
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="relative py-2 font-body text-[11px] uppercase tracking-[0.28em] text-foreground after:absolute after:bottom-0 after:left-0 after:h-px after:w-full after:origin-right after:scale-x-0 after:bg-foreground after:transition-transform after:duration-300 hover:after:origin-left hover:after:scale-x-100"
          >
            {language === "zh-CN" ? `查看全部 ${totalDesignerCount} 位设计师` : language === "fr" ? `Voir les ${totalDesignerCount} designers` : language === "id" ? `Lihat semua ${totalDesignerCount} desainer` : `View all ${totalDesignerCount} designers`}
          </button>
        </div>
      )}
    </motion.div>
  );
}


// ─── Letter Group ────────────────────────────────────────────────────────────
function LetterGroup({
  letter,
  anchorId,
  designers,
  forceOpen,
  parentDesignerCountByName,
  fallbackGalleryIndexByDesigner,
  initialExpand,
  designersWithIgPosts,
  eagerFirstRow = false,
}: {
  letter: string;
  anchorId: string;
  designers: Designer[];
  forceOpen?: boolean;
  parentDesignerCountByName: Record<string, number>;
  fallbackGalleryIndexByDesigner: Record<string, number[]>;
  initialExpand?: string;
  designersWithIgPosts?: Set<string>;
  /** True only for the first alphabetical group — its first row loads eagerly. */
  eagerFirstRow?: boolean;
}) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  // Lazy-mount each letter group's heavy child cards + images. Once revealed,
  // the letter stays mounted for the rest of the session so scroll restoration,
  // route re-entry, and A–Z jumps never expose an unrendered placeholder.
  const [isRevealed, setIsRevealed] = useState<boolean>(() => {
    if (forceOpen) return true;
    if (revealedLettersGlobal.has(letter)) return true;
    if (typeof window === "undefined") return false;
    // Reveal synchronously if the URL hash already targets this letter
    // (deep-link / A–Z jump landing directly on this section).
    if (window.location.hash && window.location.hash === `#${anchorId}`) return true;
    return false;
  });
  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
  const cols = isMobile ? 2 : 5;
  const rowHeight = isMobile ? 260 : 340;
  const placeholderHeight = Math.max(rowHeight, Math.ceil(designers.length / cols) * rowHeight);

  useEffect(() => {
    if (isRevealed) {
      revealedLettersGlobal.add(letter);
      return;
    }
    const el = sentinelRef.current;
    if (!el) return;

    // Immediate bounding-rect check — covers scroll restoration, deep-link
    // navigation, and back/forward where IntersectionObserver may fire late.
    const rect = el.getBoundingClientRect();
    const vh = typeof window !== "undefined" ? window.innerHeight : 0;
    if (rect.top < vh + 1200 && rect.bottom > -1200) {
      setIsRevealed(true);
      revealedLettersGlobal.add(letter);
      return;
    }

    if (typeof IntersectionObserver === "undefined") {
      setIsRevealed(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsRevealed(true);
            revealedLettersGlobal.add(letter);
            io.disconnect();
            break;
          }
        }
      },
      { rootMargin: "1200px 0px", threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [isRevealed, letter]);

  // React to A–Z jumps: when a jump targets this letter, reveal immediately
  // so `scrollIntoView` lands on real content, not a placeholder.
  useEffect(() => {
    if (isRevealed) return;
    const onHash = () => {
      if (window.location.hash === `#${anchorId}`) {
        setIsRevealed(true);
        revealedLettersGlobal.add(letter);
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [anchorId, isRevealed, letter]);

  const matchesExpand = initialExpand && designers.some((d) => d.name === initialExpand || d.founder === initialExpand);
  const totalDesignerCount = getLetterDesignerTotal(designers, parentDesignerCountByName);
  if (matchesExpand && !isRevealed) {
    // Deep-link is expanding a parent inside this letter — reveal synchronously.
    setIsRevealed(true);
    revealedLettersGlobal.add(letter);
  }

  return (
    <div id={anchorId} data-alpha-letter={letter} className="scroll-header-offset mb-8 md:mb-10">
      <div ref={sentinelRef} />
      <h2 className="font-serif text-3xl tracking-wider uppercase text-foreground pt-8 pb-4">
        {letter}
        <span className="text-xs font-body tracking-widest text-muted-foreground ml-2 align-super">
          ({totalDesignerCount})
        </span>
      </h2>

      {isRevealed ? (
        <LetterGroupBody
          letter={letter}
          designers={designers}
          parentDesignerCountByName={parentDesignerCountByName}
          fallbackGalleryIndexByDesigner={fallbackGalleryIndexByDesigner}
          initialExpand={initialExpand}
          designersWithIgPosts={designersWithIgPosts}
          eagerFirstRow={eagerFirstRow}
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex items-center justify-center text-muted-foreground/30"
          style={{ minHeight: `${placeholderHeight}px` }}
        >
          <span className="font-body text-xs tracking-widest uppercase">{totalDesignerCount} <FrenchText text={totalDesignerCount === 1 ? "designer" : "designers"} /></span>
        </div>
      )}


    </div>
  );
}

// ─── Letter Carousel ─────────────────────────────────────────────────────────
function LetterCarousel({ letter, designers, openParent, setOpenParent, parentDesignerCountByName, fallbackGalleryIndexByDesigner, designersWithIgPosts, initialExpand, eagerFirstRow = false }: { letter: string; designers: Designer[]; openParent: string | null; setOpenParent: (name: string | null) => void; parentDesignerCountByName: Record<string, number>; fallbackGalleryIndexByDesigner: Record<string, number[]>; designersWithIgPosts?: Set<string>; initialExpand?: string; /** True only for the first alphabetical group — its first row loads eagerly. */ eagerFirstRow?: boolean }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [activePage, setActivePage] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [slotsPerPage, setSlotsPerPage] = useState(() => {
    if (typeof window === "undefined") return 4;
    if (window.innerWidth >= 1024) return 4;
    if (window.innerWidth >= 768) return 3;
    if (window.innerWidth >= 640) return 2;
    return 1;
  });
  const dragStartXRef = useRef(0);
  const dragStartScrollLeftRef = useRef(0);
  const didDragRef = useRef(false);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 1024) setSlotsPerPage(4);
      else if (window.innerWidth >= 768) setSlotsPerPage(3);
      else if (window.innerWidth >= 640) setSlotsPerPage(2);
      else setSlotsPerPage(1);
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const pages = useMemo(() => {
    const getSlotCost = (item: Designer) => {
      const designerCount = parentDesignerCountByName[item.name] ?? 0;
      const isParentBrand = item.founder === item.name && designerCount > 0;
      return isParentBrand ? 2 : 1;
    };
    const pool = [...designers];
    const builtPages: Designer[][] = [];
    while (pool.length > 0) {
      const page: Designer[] = [];
      let usedSlots = 0;
      while (usedSlots < slotsPerPage && pool.length > 0) {
        const remaining = slotsPerPage - usedSlots;
        const nextIndex = pool.findIndex((candidate) => getSlotCost(candidate) <= remaining);
        if (nextIndex === -1) break;
        const [picked] = pool.splice(nextIndex, 1);
        if (!picked) break;
        page.push(picked);
        usedSlots += getSlotCost(picked);
      }
      if (page.length > 0) builtPages.push(page);
      else break;
    }
    return builtPages;
  }, [designers, parentDesignerCountByName, slotsPerPage]);

  useEffect(() => {
    setActivePage((prev) => Math.min(prev, Math.max(0, pages.length - 1)));
  }, [pages.length]);

  const handleScroll = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const nextPage = Math.round(viewport.scrollLeft / Math.max(1, viewport.clientWidth));
    setActivePage(Math.min(Math.max(nextPage, 0), Math.max(0, pages.length - 1)));
  }, [pages.length]);

  const scrollToPage = useCallback((index: number) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    viewport.scrollTo({ left: viewport.clientWidth * index, behavior: "smooth" });
    setActivePage(index);
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target as HTMLElement;
    // Only block drag-start from interactive controls on mouse.
    // On touch, cards are links, so we must allow drag start for mobile swipe.
    if (e.pointerType === "mouse" && target.closest("a,button,input,textarea,select,[role='button']")) return;
    const viewport = viewportRef.current;
    if (!viewport) return;
    setIsDragging(true);
    didDragRef.current = false;
    dragStartXRef.current = e.clientX;
    dragStartScrollLeftRef.current = viewport.scrollLeft;
    viewport.setPointerCapture?.(e.pointerId);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const viewport = viewportRef.current;
    if (!viewport) return;
    const delta = e.clientX - dragStartXRef.current;
    if (Math.abs(delta) > 4) didDragRef.current = true;
    viewport.scrollLeft = dragStartScrollLeftRef.current - delta;
  }, [isDragging]);

  const endDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    viewportRef.current?.releasePointerCapture?.(e.pointerId);
    setIsDragging(false);
  }, [isDragging]);

  const handleClickCapture = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!didDragRef.current) return;
    if ((e.target as HTMLElement).closest("a,button,input,textarea,select,[role='button']")) {
      didDragRef.current = false;
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    didDragRef.current = false;
  }, []);

  const openParentItem = openParent ? designers.find((d) => d.name === openParent && d.founder === d.name && (parentDesignerCountByName[d.name] ?? 0) > 0) : null;
  const goPrev = useCallback(() => { if (activePage > 0) scrollToPage(activePage - 1); }, [activePage, scrollToPage]);
  const goNext = useCallback(() => { if (activePage < pages.length - 1) scrollToPage(activePage + 1); }, [activePage, pages.length, scrollToPage]);

  return (
    <div>
      <div className="relative group/carousel">
        {pages.length > 1 && activePage > 0 && (
          <button onClick={goPrev} className="hidden md:flex absolute left-2 lg:left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 items-center justify-center rounded-none bg-background/90 border border-border shadow-md hover:bg-accent transition-colors" aria-label="Previous page">
            <ChevronLeft className="h-4 w-4 text-foreground" />
          </button>
        )}
        {pages.length > 1 && activePage < pages.length - 1 && (
          <button onClick={goNext} className="hidden md:flex absolute right-2 lg:right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 items-center justify-center rounded-none bg-background/90 border border-border shadow-md hover:bg-accent transition-colors" aria-label="Next page">
            <ChevronRight className="h-4 w-4 text-foreground" />
          </button>
        )}

        <div ref={viewportRef} onScroll={handleScroll} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onPointerLeave={endDrag} onClickCapture={handleClickCapture} className={`overflow-x-auto snap-x snap-mandatory scrollbar-hide select-none touch-pan-x ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}>
          <div className="flex">
            {pages.map((page, pageIndex) => (
              <div key={`page-${pageIndex}`} className="flex-none w-full snap-start">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 items-stretch gap-6 lg:gap-8">
                  {page.map((item, cardIndex) => {
                    const designerCount = parentDesignerCountByName[item.name] ?? 0;
                    const isParentBrand = item.founder === item.name && designerCount > 0;
                    // Only the first row of the first page is above the fold.
                    const priority = eagerFirstRow && pageIndex === 0 && cardIndex < FIRST_ROW_CARDS;
                    if (isParentBrand) {
                      const isOpen = openParent === item.name;
                      return <ParentBrandCard key={item.slug} item={item} isOpen={isOpen} onToggle={() => setOpenParent(isOpen ? null : item.name)} designerCount={designerCount} hasIgPosts={designersWithIgPosts?.has(item.id)} priority={priority} />;
                    }
                    return <SingleDesignerCard key={item.slug} item={item} fallbackGalleryIndexByDesigner={fallbackGalleryIndexByDesigner} hasIgPosts={designersWithIgPosts?.has(item.id)} priority={priority} />;
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <CarouselDots count={pages.length} selected={activePage} onSelect={scrollToPage} />
      <AnimatePresence onExitComplete={() => {
        if (!openParent) {
          const el = getDesignersDirectoryAnchor(letter);
          if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }}>
        {openParentItem && openParent && <ParentSubGrid key={openParent} parentName={openParent} onClose={() => setOpenParent(null)} autoScroll={!!initialExpand && openParent === initialExpand} />}
      </AnimatePresence>
    </div>
  );
}

// ─── Subcategory tag matching helper ─────────────────────────────────────────
const SUBCATEGORY_TO_TAGS: Record<string, string[]> = {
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

// ─── Product Pick Card (shown when category filter is active) ────────────────
function pickSlugify(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

const PickCard = ({ pick, onFavorite, isFavorited, rrp, hideFavorite }: { pick: PickItem; onFavorite?: (id: string) => void; isFavorited?: boolean; rrp?: PublicRrpRow | null; hideFavorite?: boolean }) => {
  const { language, t } = usePublicLanguage();
  const navigate = useNavigate();
  const destinationCurrency = useShippingDestination().currency;
  const productSlug = pickSlugify(pick.title + (pick.subtitle ? `-${pick.subtitle}` : ""));
  return (
    <button
      type="button"
      onClick={() => {
        if (pick.is_trade_only) {
          navigate("/trade-program");
          return;
        }
        if (pick.designer_slug) {
          navigate(`/designers/${pick.designer_slug}/${productSlug}`, {
            state: { from: window.location.pathname + window.location.search },
          });
        }
      }}
      className="group flex h-full w-full flex-col justify-between overflow-visible rounded-none bg-background text-left"
    >

      <div className="relative aspect-square w-full flex-none overflow-hidden bg-[hsl(var(--product-canvas))]">
        {pick.is_trade_only ? (
          <div className="absolute top-3 left-3 z-20 pointer-events-none">
            <span className="inline-block font-body text-[10px] uppercase tracking-[0.14em] text-background bg-foreground/85 backdrop-blur-sm rounded-full px-3 py-1 shadow-sm">
              {t("Trade Only")}
            </span>
          </div>
        ) : null}

        {pick.image_url ? (
          <>
            <CldPicture
              src={pick.image_url}
              alt={pieceImageAlt({ title: pick.title, designerName: pick.designer_name, materials: pick.materials, category: pick.subcategory || pick.category }, language, t)}
              className={cn(
                "h-full w-full object-contain object-center mix-blend-multiply p-6 transition-all duration-700 group-hover:scale-[1.03]",
                pick.hover_image_url && "group-hover:opacity-0"
              )} />
            {pick.hover_image_url && (
              <CldPicture
                src={pick.hover_image_url}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-contain object-center mix-blend-multiply p-6 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
            )}
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-muted/10 group-hover:bg-muted/20 transition-colors">
            <span className="font-display text-3xl text-muted-foreground/20">{pick.title.charAt(0)}</span>
          </div>
        )}
        {/* Description overlay on hover — hidden on touch devices so the
            grid stays clean on mobile (mirrors PublicDesignerProfile).
            Mobile users see the description inside the product sheet only. */}
        <ProductCardDescriptionOverlay description={pick.description} />
        {/* Hover action icons — hidden on mobile/PWA so the curator-pick grid
            stays clean; favorites remain available on the product page photos. */}
        {!hideFavorite && (
          <div className="absolute top-2 right-2 flex flex-col gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10">
            <FavoriteFolderPicker pickId={pick.id}>
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => e.stopPropagation()}
                className={cn(
                  "p-1.5 rounded-full backdrop-blur-sm transition-colors cursor-pointer",
                  isFavorited
                    ? "bg-white text-red-500"
                    : "bg-black/40 text-white hover:bg-black/60"
                )}
                title={t(isFavorited ? "Manage folders" : "Save to favorites")}
              >
                <Heart className={cn("w-3.5 h-3.5", isFavorited && "fill-current")} />
              </span>
            </FavoriteFolderPicker>
          </div>
        )}


        {!pick.is_trade_only && (formatCuratorialEditionLine(pick) || getHouseEditionLabel({ designerName: pick.designer_name, founder: pick.designer_founder })) && (
          <p className="absolute left-3 top-3 z-10 max-w-[70%] rounded-sm bg-background/85 px-2 py-1 text-[10px] font-semibold uppercase tracking-widest text-[hsl(var(--edition-foreground))] antialiased backdrop-blur-sm">
            {formatCuratorialEditionLine(pick) || getHouseEditionLabel({ designerName: pick.designer_name, founder: pick.designer_founder })}
          </p>
        )}
      </div>
      {/* Info below the card */}
        <div className="mt-3 flex w-full flex-col gap-0.5 px-1 md:h-12 md:flex-row md:items-start md:justify-between md:gap-4">
          <div className="flex min-w-0 flex-1 flex-col text-left">
            {pick.is_trade_only ? (
              <>
                <p className="font-body text-[10px] text-primary uppercase tracking-[0.12em]">
                  {t("Reserved for the Trade")}
                </p>
                <p className="font-display text-sm tracking-wide leading-tight">
                  {pick.title}
                </p>
                <p className="font-body text-[11px] text-muted-foreground">
                  {t("Brand details available to verified trade members.")}
                </p>
              </>
            ) : (() => {
              const sub = pick.subtitle?.trim() || "";
              const isForPattern = / for /i.test(sub);
              const isYear = /^\d{4}$/.test(sub);
              const isReEdition = /re-?edition$/i.test(sub);
              const brandLine = isForPattern ? sub : cleanBrandLine(pick.designer_name);
              const composed = (!isYear && !isForPattern && !isReEdition)
                ? composeTitle(pick.title, sub)
                : { title: pick.title, remainingSubtitle: undefined as string | undefined };
              const showSubtitleBelow = !!composed.remainingSubtitle && !isYear && !isForPattern && !isReEdition;
              return (
                <>
                  <p className="block w-full break-words font-body text-[10px] font-semibold uppercase tracking-wider text-foreground antialiased md:truncate md:whitespace-nowrap">
                    {brandLine}
                  </p>
                  <p className="mt-0.5 font-body text-xs font-medium leading-snug text-muted-foreground antialiased md:line-clamp-1">
                    {composed.title}{isYear ? ` (${sub})` : ''}
                  </p>
                  {showSubtitleBelow && (
                    <p className="font-body text-[11px] text-muted-foreground">{composed.remainingSubtitle}</p>
                  )}
                </>
              );
            })()}
          </div>
          <p className="shrink-0 whitespace-nowrap text-left font-body text-xs font-semibold text-foreground antialiased md:text-right">
            {translatePublicPrice(language, formatPublicRrpForDestination(rrp, destinationCurrency)) || t("Price upon Request")}
          </p>
      </div>

    </button>
  );
};

// ─── Main Directory Component ────────────────────────────────────────────────
interface DesignersDirectoryProps {
  initialLetter?: string;
  initialExpand?: string;
  showHeader?: boolean;
  showTradeCTA?: boolean;
  showAlphabetBar?: boolean;
  /** Desktop typographic runway row (title + inline A–Z) above the filter row. */
  showRunway?: boolean;
  /**
   * "designers" → filters narrow the alphabetical designer cards (no product grid).
   * "products"  → filters switch the view to a product grid (PickCard).
   * Defaults to "designers" so the standalone /designers page never shows products.
   */
  mode?: "designers" | "products";
}

const DesignersDirectory: React.FC<DesignersDirectoryProps> = ({
  initialLetter,
  initialExpand,
  showHeader = true,
  showTradeCTA = true,
  showAlphabetBar = true,
  showRunway = false,
  mode = "designers",
}) => {
  const location = useLocation();
  const { language, t } = usePublicLanguage();
  const pathParts = englishPublicPath(location.pathname).split("/");
  const routeCategory = pathParts[1] === "products-category" ? categoryFromSlug(pathParts[2]) : null;
  const routeSubcategory = routeCategory && pathParts[2] && pathParts[3]
    ? subcategoryFromSlugs(pathParts[2], pathParts[3])?.subcategory || null : null;
  const sectionRef = useRef<HTMLDivElement>(null);
  const filterScrollYRef = useRef(0);
  const isInView = useInView(sectionRef, { once: true, margin: "-100px" });

  const { data: allDesigners = [], isLoading, isError: designersFailed, refetch: retryDesigners } = useAllDesigners();
  const { data: curatorPicksData = [] } = useDesignerCategories();
  const { data: fallbackGalleryIndexByDesigner = {} } = useDesignerHotspotFallbacks();
  const { data: firstPickImageByDesigner = {} } = useDesignerFirstPickImage();
  const { data: designersWithIgPosts = new Set<string>() } = useQuery({
    queryKey: queryKeys.designersWithIgPosts(),
    queryFn: async () => {
      const { data } = await supabase
        .from("designer_instagram_posts")
        .select("designer_id")
        .eq("hidden", false);
      if (!data) return new Set<string>();
      return new Set(data.map((r: any) => r.designer_id as string));
    },
    staleTime: 1000 * 60 * 10,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [forcedLetters, setForcedLetters] = useState<Set<string>>(new Set());
  const letterBarRef = useRef<HTMLDivElement>(null);

  // Category/subcategory filter state — initialize from URL params if present
  const [selectedCategory, setSelectedCategoryRaw] = useState<string | null>(() => {
    return routeCategory || new URLSearchParams(location.search).get("category") || null;
  });
  const [selectedSubcategory, setSelectedSubcategoryRaw] = useState<string | null>(() => {
    return routeSubcategory || new URLSearchParams(location.search).get("subcategory") || null;
  });
  const [filterOpen, setFilterOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // ─── Mobile/PWA detection ───
  const isMobile = useIsMobile();
  const [isStandalone, setIsStandalone] = useState(() => isPwaStandaloneDisplay());
  useEffect(() => {
    const update = () => setIsStandalone(isPwaStandaloneDisplay());
    const media = window.matchMedia?.("(display-mode: standalone)");
    media?.addEventListener("change", update);
    window.addEventListener("pwa-mode-changed", update);
    update();
    return () => {
      media?.removeEventListener("change", update);
      window.removeEventListener("pwa-mode-changed", update);
    };
  }, []);
  const hideCuratorPickFavorite = isMobile || isStandalone;

  // ─── Public favorites (localStorage-backed) with auth gate ───
  const { user, loading: authLoading } = useAuth();
  const { requireAuth, gateOpen, gateAction, closeGate } = useAuthGate();
  const [favIds, setFavIds] = useState<Set<string>>(() => {
    try {
      if (typeof window === "undefined") return new Set();
      const raw = localStorage.getItem("public_favorites");
      return new Set(raw ? JSON.parse(raw) : []);
    } catch { return new Set(); }
  });

  const toggleFavorite = useCallback((id: string) => {
    requireAuth(() => {
      setFavIds(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        localStorage.setItem("public_favorites", JSON.stringify([...next]));
        window.dispatchEvent(new Event("public_favorites_changed"));
        return next;
      });
    }, "save pieces to your favorites");
  }, [requireAuth]);

  // Keep favIds in sync with localStorage when other components (e.g. the
  // folder picker popover) mutate the favorites set.
  useEffect(() => {
    const sync = () => {
      try {
        const raw = localStorage.getItem("public_favorites");
        setFavIds(new Set(raw ? JSON.parse(raw) : []));
      } catch { /* noop */ }
    };
    window.addEventListener("public_favorites_changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("public_favorites_changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  // URL-driven facets read early so they can narrow `filteredPicks` too.
  const [searchParams] = useSearchParams();
  const facetCountry = searchParams.get("country");
  const facetFinish = searchParams.get("finish");
  const activeFilterCount = (selectedCategory || selectedSubcategory ? 1 : 0) + (facetCountry ? 1 : 0) + (facetFinish ? 1 : 0);

  const { data: fullPicks = [], isLoading: fullPicksLoading, isFetching: fullPicksFetching, isError: picksFailed, refetch: retryPicks } = useFullCuratorPicks(mode === "products" && !!(selectedCategory || selectedSubcategory || facetCountry || facetFinish));
  const picksLoading = fullPicksLoading || (fullPicksFetching && fullPicks.length === 0);

  const { data: finishMap } = useDesignerFinishFamilies();
  // Derive each designer's places of origin from the countries where their
  // curator picks are actually handcrafted — not from designers.country (which
  // stores studio HQ / nationality and is misleading for a "Place of Origin"
  // facet).
  const designerCountriesById = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const p of curatorPicksData as Array<{ designer_id: string; origin?: string | null }>) {
      const countries = originToCountries(p.origin);
      if (!countries.length) continue;
      let set = m.get(p.designer_id);
      if (!set) { set = new Set(); m.set(p.designer_id, set); }
      countries.forEach((c) => set!.add(c));
    }
    return m;
  }, [curatorPicksData]);

  // In "products" mode, when a filter is active we switch to a product grid view.
  // In "designers" mode (default, used on /designers), filteredPicks is always
  // null — the alphabetical designer cards remain and are narrowed via filteredItems.
  const rawFilteredPicks = useMemo<PickItem[] | null>(() => {
    if (mode !== "products") return null;
    if (!selectedCategory && !selectedSubcategory && !facetCountry && !facetFinish) return null;
    let base = fullPicks;
    if (selectedCategory || selectedSubcategory) {
      base = base.filter((p) => pickMatchesCategoryFilter(p, selectedCategory, selectedSubcategory));
    }
    if (facetCountry) {
      base = base.filter((p) => originToCountries(p.origin).includes(facetCountry));
    }
    if (facetFinish && finishMap) {
      base = base.filter((p) => finishMap.byPick.get(p.id)?.has(facetFinish));
    }
    return base;
  }, [selectedCategory, selectedSubcategory, fullPicks, facetCountry, facetFinish, finishMap, mode]);

  const pickTones = useImageTones(rawFilteredPicks?.map((p) => p.image_url) ?? []);
  const filteredPicks = useMemo<PickItem[] | null>(
    () => rawFilteredPicks && curateGrid(rawFilteredPicks, (p) => p.designer_id, (p) => pickTones[p.image_url]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rawFilteredPicks, pickTones, Object.keys(pickTones).length],
  );

  // (Product pages handle detail view — no lightbox needed here)

  const broadcastFilter = useCallback((cat: string | null, sub: string | null) => {
    window.dispatchEvent(new CustomEvent('syncCategoryFilter', { detail: { category: cat, subcategory: sub, source: 'designers' } }));
  }, []);

  const syncUrlParams = useCallback((cat: string | null, sub: string | null) => {
    // In "designers" mode, never rewrite the URL — keep the user on /designers
    // so the Designers nav item stays highlighted.
    if (mode === "designers") return;
    // If a category is selected, push the slug URL. Otherwise return to homepage.
    const target = localizedPublicHref(cat ? categoryUrl(cat, sub) : "/", language);
    const current = window.location.pathname + window.location.search;
    if (current !== target) {
      window.history.pushState({}, "", target);
    }
  }, [mode, language]);

  const setSelectedCategory = useCallback((cat: string | null, skipBroadcast?: boolean) => {
    setSelectedCategoryRaw(cat);
    setSelectedSubcategoryRaw(null);
    if (!skipBroadcast) broadcastFilter(cat, null);
    syncUrlParams(cat, null);
  }, [broadcastFilter, syncUrlParams]);

  const setSelectedSubcategory = useCallback((sub: string | null) => {
    setSelectedSubcategoryRaw(sub);
    broadcastFilter(selectedCategory, sub);
    syncUrlParams(selectedCategory, sub);
  }, [selectedCategory, broadcastFilter, syncUrlParams]);

  // React to URL param changes (initial mount)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const cat = params.get("category");
    const sub = params.get("subcategory");
    if (cat || sub) {
      setSelectedCategoryRaw(cat || null);
      setSelectedSubcategoryRaw(sub || null);
      setSidebarOpen(false);
      broadcastFilter(cat || null, sub || null);
    }
  }, [location.search, broadcastFilter]);

  // Publicly visible RRPs for the current product grid.
  const { data: publicRrpMap } = usePublicRrpMap(filteredPicks?.map((p) => p.id) ?? []);

  // Listen for external filter sync
  useEffect(() => {
    // Hydrate on mount from URL/global pending filter.
    const pending = readPendingCategoryFilter();
    if (pending && (pending.category || pending.subcategory)) {
      setSelectedCategoryRaw(pending.category);
      setSelectedSubcategoryRaw(pending.subcategory);
      setSidebarOpen(false);
    }

    const handleSync = (e: CustomEvent) => {
      const { category, subcategory, source } = e.detail || {};
      if (source === 'designers') return;
      setSelectedCategoryRaw(category || null);
      setSelectedSubcategoryRaw(subcategory || null);
    };
    const handleDesignerCategory = (e: CustomEvent) => {
      const { category, subcategory } = e.detail || {};
      setSelectedCategoryRaw(category || null);
      setSelectedSubcategoryRaw(subcategory || null);
      requestAnimationFrame(() => setSidebarOpen(false));
      broadcastFilter(category || null, subcategory || null);
    };
    window.addEventListener('syncCategoryFilter', handleSync as EventListener);
    window.addEventListener('setDesignerCategory', handleDesignerCategory as EventListener);
    return () => {
      window.removeEventListener('syncCategoryFilter', handleSync as EventListener);
      window.removeEventListener('setDesignerCategory', handleDesignerCategory as EventListener);
    };
  }, [broadcastFilter]);

  // Build designer→category mapping from curator picks
  const designerIdsByCategory = useMemo(() => {
    const map: Record<string, Set<string | null>> = {};
    const subMap: Record<string, Set<string | null>> = {};
    const pickSubCounts: Record<string, number> = {};

    for (const pick of curatorPicksData) {
      const did = pick.designer_id;
      const cat = pick.category;
      if (cat) {
        if (!map[cat]) map[cat] = new Set();
        map[cat].add(did);
      }
      // Match subcategory by tags, category, or subcategory field
      const tags = (pick.tags as string[]) || [];
      const pickSub = (pick.subcategory as string) || "";
      for (const [subName, matchTags] of Object.entries(SUBCATEGORY_TO_TAGS)) {
        const matches = tags.some(t => matchTags.some(mt => t.toLowerCase() === mt.toLowerCase())) ||
          matchTags.some(mt => cat?.toLowerCase() === mt.toLowerCase()) ||
          pickSub.toLowerCase() === subName.toLowerCase() ||
          matchTags.some(mt => pickSub.toLowerCase() === mt.toLowerCase());
        if (matches) {
          if (!subMap[subName]) subMap[subName] = new Set();
          subMap[subName].add(did);
          pickSubCounts[subName] = (pickSubCounts[subName] || 0) + 1;
        }
      }
    }
    return { byCategory: map, bySubcategory: subMap, pickSubCounts };
  }, [curatorPicksData]);

  // Subcategory item counts: pieces in products mode, designers in designers mode
  const itemCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (mode === "products") {
      for (const [sub, n] of Object.entries(designerIdsByCategory.pickSubCounts)) {
        counts[sub] = n;
      }
    } else {
      for (const [sub, ids] of Object.entries(designerIdsByCategory.bySubcategory)) {
        counts[sub] = ids.size;
      }
    }
    return counts;
  }, [designerIdsByCategory, mode]);

  const categories = useMemo(() => {
    const ordered = CATEGORY_ORDER.filter(cat => SUBCATEGORY_MAP[cat]);
    const extra = Object.keys(SUBCATEGORY_MAP).filter(cat => !CATEGORY_ORDER.includes(cat));
    return [...ordered, ...extra];
  }, []);

  // Jump to letter
  useEffect(() => {
    const letter = initialLetter?.toUpperCase();
    if (letter && LETTERS.includes(letter)) {
      setForcedLetters(new Set([letter]));
      requestAnimationFrame(() => {
        scrollToSection(getDesignersDirectoryAnchorId(letter));
      });
    }
  }, [initialLetter]);

  const items = useMemo(
    () => allDesigners.filter((d) => d.is_published).sort((a, b) => sortNameKey(a.display_name || a.name).localeCompare(sortNameKey(b.display_name || b.name))),
    [allDesigners]
  );

  const parentNames = useMemo(() => new Set(items.map((d) => d.name)), [items]);

  // Apply text search
  const searchFiltered = useMemo(() => {
    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return items.filter((d) => {
      const name = d.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const specialty = (d.specialty || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const founder = (d.founder || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const displayName = (d.display_name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return name.includes(q) || displayName.includes(q) || specialty.includes(q) || founder.includes(q);
    });
  }, [items, searchQuery]);

  // Include child designers in the A-Z list so they're findable by their own
  // initial. They still appear nested under their parent atelier's expandable
  // card; the child card here shows the atelier as its parentLabel for context.
  const topLevelItems = useMemo(() => searchFiltered, [searchFiltered]);

  // Facet filters read earlier (see filteredPicks) — reused here for `filteredItems`.


  // Apply category/subcategory filter
  const filteredItems = useMemo(() => {
    let base = topLevelItems;

    if (selectedCategory || selectedSubcategory) {
      let matchingIds: Set<string | null> | null = null;
      if (selectedSubcategory) {
        matchingIds = designerIdsByCategory.bySubcategory[selectedSubcategory] || new Set();
      } else if (selectedCategory) {
        matchingIds = designerIdsByCategory.byCategory[selectedCategory] || new Set();
      }
      if (matchingIds) base = base.filter((d) => matchingIds!.has(d.id));
    }

    if (facetCountry) base = base.filter((d) => designerCountriesById.get(d.id)?.has(facetCountry));
    if (facetFinish && finishMap) {
      base = base.filter((d) => finishMap.byDesigner.get(d.id)?.has(facetFinish));
    }

    return base;
  }, [topLevelItems, selectedCategory, selectedSubcategory, designerIdsByCategory, facetCountry, facetFinish, finishMap, designerCountriesById]);

  const alphaGroups = useMemo(() => {
    const groups: Record<string, Designer[]> = {};
    filteredItems.forEach((d) => {
      const { displayName } = parseDesignerDisplayName(d);
      const name = displayName || d.name;
      const letter = lastNameInitial(name);
      if (!groups[letter]) groups[letter] = [];
      groups[letter].push(d);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredItems]);

  const activeLetters = useMemo(() => new Set(alphaGroups.map(([l]) => l)), [alphaGroups]);

  // Restore scroll to the originating designer card after closing a Gallery
  // lightbox launched from an On View thumbnail on the standalone directory.
  useEffect(() => {
    if (!englishPublicPath(location.pathname).startsWith('/designers')) return;
    const id = sessionStorage.getItem('pendingDesignerScrollId');
    if (!id) return;

    const letter = sessionStorage.getItem('pendingDesignerScrollLetter');
    if (letter && LETTERS.includes(letter)) {
      setForcedLetters((prev) => new Set(prev).add(letter));
    }

    let attempts = 0;
    let cancelled = false;
    const tryScroll = () => {
      if (cancelled) return;
      attempts++;
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        sessionStorage.removeItem('pendingDesignerScrollId');
        sessionStorage.removeItem('pendingDesignerScrollLetter');
        return;
      }
      if (attempts < 40) setTimeout(tryScroll, 150);
    };

    const timer = setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(tryScroll)), 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [alphaGroups.length, location.pathname]);

  const parentDesignerCountByName = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of items) {
      const founder = d.founder;
      if (!founder || founder === d.name) continue;
      counts[founder] = (counts[founder] || 0) + 1;
    }
    return counts;
  }, [items]);

  const jumpToLetter = useCallback((letter: string) => {
    if (!activeLetters.has(letter)) return;
    setForcedLetters((prev) => (prev.has(letter) ? prev : new Set(prev).add(letter)));
    jumpToDesignerLetter(letter);
  }, [activeLetters]);





  useEffect(() => {
    if (searchQuery.trim()) {
      setForcedLetters(new Set(alphaGroups.map(([l]) => l)));
    }
  }, [searchQuery, alphaGroups]);

  const totalCount = filteredItems.length;

  if (designersFailed || (mode === "products" && picksFailed)) {
    return <CatalogueReadFailure onRetry={() => { void retryDesigners(); void retryPicks(); }} />;
  }

  return (
    <FirstPickImageContext.Provider value={firstPickImageByDesigner}>
    <>
    <div ref={sectionRef} data-testid="designers-directory" className={`relative max-w-7xl mx-auto px-6 lg:px-12 bg-background scroll-header-offset ${showHeader ? 'py-12 md:py-20 lg:py-24' : showRunway ? 'pt-0 pb-12 md:pt-0 md:pb-16 lg:pb-20' : 'pt-2 pb-12 md:pt-4 md:pb-20 lg:pb-24'}`}>



      <div className="mx-auto">

        {/* Section Header — default OR category-specific hero when a filter is active */}
        {showHeader && (() => {
          const filterActive = !!(selectedCategory || selectedSubcategory);
          const hero = filterActive ? getCategoryHero(selectedCategory, selectedSubcategory) : null;
          return (
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.8 }}
              className="mb-2 md:mb-16 text-left"
            >
              <div className="flex flex-col md:flex-row gap-6 md:gap-8 items-center">
                <div className="hidden md:block w-[320px] flex-shrink-0 aspect-[4/3] bg-muted/20 rounded-lg overflow-hidden">
                  <CldPicture
                    src={hero ? hero.image : "https://res.cloudinary.com/dif1oamtj/image/upload/w_640,q_auto,f_auto,c_fill/v1774537853/02travel-look-samuel-tmagArticle_ocja5c.jpg"}
                    alt={t(hero ? hero.title : "Designers & Makers")}
                    className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 w-full">
                  <div className="flex items-start justify-between gap-3 mb-1.5 md:mb-2">
                    <h2 className="text-xl md:text-3xl lg:text-4xl font-serif text-foreground leading-tight">
                      {t(hero ? hero.title : "Designers & Makers")}
                    </h2>
                    <div className="md:hidden flex-shrink-0 mt-1 -mr-1">
                      <ShareMenu
                        url={withOgCacheBust("https://www.maisonaffluency.com/designers-og.html")}
                        message={`${hero ? hero.title : "Designers & Makers On View"} — Maison Affluency: ${withOgCacheBust("https://www.maisonaffluency.com/designers-og.html")}`}
                      />
                    </div>
                  </div>
                  <p className="text-[12px] md:text-base text-muted-foreground font-body max-w-3xl leading-snug md:leading-relaxed mb-1 md:mb-4 text-justify">
                    {hero
                      ? t(hero.summary)
                      : t("Discover the visionary designers whose exceptional work currently defines Maison Affluency Singapore. Each brings their unique perspective and masterful craftsmanship to create pieces that transcend ordinary furniture.")}
                  </p>
                  <div className="hidden md:inline-flex">
                    <ShareMenu
                      url={withOgCacheBust("https://www.maisonaffluency.com/designers-og.html")}
                      message={`${hero ? hero.title : "Designers & Makers On View"} — Maison Affluency: ${withOgCacheBust("https://www.maisonaffluency.com/designers-og.html")}`}
                    />
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })()}

        <div className="relative">
          {/* Mobile: Search above, Filter below */}
          <div data-sticky-filter-bar className="relative bg-background flex flex-col items-start gap-2 pt-3 pb-2 mb-2 md:hidden">
            {mode !== "products" && (
              <div className="w-[70%] max-w-[16rem]">
                <AlphabetDesignerPicker
                  brands={items.map((d) => d.display_name || d.name)}
                  value={
                    searchQuery &&
                    items.some((d) => (d.display_name || d.name) === searchQuery)
                      ? searchQuery
                      : "all"
                  }
                  onChange={(v) => setSearchQuery(v === "all" ? "" : v)}
                  allLabel={t("Search a Designer")}
                  selectClassName="px-4 h-8 text-[12px] bg-background border border-[hsl(var(--gold))] shadow-sm rounded-full focus:border-primary/60 focus:shadow-md font-body"
                />
              </div>
            )}
            <div>
              <Sheet open={filterOpen} onOpenChange={(open) => {
                  setFilterOpen(open);
                  if (!open && selectedCategory) broadcastFilter(selectedCategory, selectedSubcategory);
                }}>
                  <SheetTrigger asChild>
                    <button className="group flex items-center gap-1.5 text-foreground/70 hover:text-foreground transition-colors duration-200 relative" aria-label={t("Filter")}>
                      <span className="text-[11px] font-body uppercase tracking-[0.22em] font-medium">{t("Filter")}</span>
                      <ChevronDown className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-y-0.5" />
                      {selectedCategory && (
                        <span className="absolute -top-1 -right-2 h-1.5 w-1.5 bg-primary rounded-full" aria-hidden="true" />
                      )}
                    </button>
                  </SheetTrigger>
                  <SheetContent side="bottom" className="rounded-t-2xl max-h-[85vh] p-0 flex flex-col">
                    <SheetHeader className="px-5 pt-4 pb-3 border-b border-border/40 flex-shrink-0">
                      <div className="mx-auto w-10 h-1 bg-border rounded-full mb-3" />
                      <div className="flex items-center justify-between gap-3 pr-10">
                        <SheetTitle className="min-w-0 font-serif text-base text-foreground flex items-center gap-2 text-left">
                          <SlidersHorizontal className="h-4 w-4 shrink-0" /> {t("Filter")}
                        </SheetTitle>
                        {selectedCategory && (
                          <button onClick={() => setSelectedCategory(null)} className="shrink-0 px-3 py-1 rounded-full border border-[hsl(var(--gold))] bg-white text-xs font-body font-medium text-foreground shadow-sm hover:shadow-md transition-all duration-200">{t("Clear")}</button>
                        )}
                      </div>
                    </SheetHeader>
                    <div className="flex-1 overflow-y-auto px-5 py-4 pb-[env(safe-area-inset-bottom)]">
                      <div className="space-y-1">
                        {categories.map((category) => (
                          <div key={category}>
                            <label className="flex items-center gap-3 py-2 px-2 rounded hover:bg-muted/50 cursor-pointer transition-colors">
                              <Checkbox
                                checked={selectedCategory === category}
                                onCheckedChange={() => {
                                  if (selectedCategory === category) setSelectedCategory(null, true);
                                  else setSelectedCategory(category, true);
                                }}
                              />
                              <span className="text-sm text-foreground font-body">{t(category)}</span>
                            </label>
                            {selectedCategory === category && SUBCATEGORY_MAP[category]?.length > 0 && (
                              <div className="ml-8 mt-1 mb-2 space-y-1 border-l border-border/40 pl-3">
                                <button
                                  onClick={() => setSelectedSubcategory(null)}
                                  className={`block text-[11px] tracking-[0.15em] font-body transition-all duration-300 py-1.5 ${!selectedSubcategory ? 'text-primary' : 'text-foreground/60 hover:text-primary'}`}
                                >
                                  {language === "zh-CN" ? `全部${t(category)}` : language === "fr" ? `${t("All")} — ${t(category)}` : language === "id" ? `${t("All")} ${t(category)}` : `All ${category}`}
                                </button>
                                {SUBCATEGORY_MAP[category].map(sub => (
                                  <button
                                    key={sub}
                                    onClick={() => { setSelectedSubcategory(selectedSubcategory === sub ? null : sub); setFilterOpen(false); }}
                                    className={`block text-[11px] tracking-[0.15em] font-body transition-all duration-300 py-1.5 ${selectedSubcategory === sub ? 'text-[hsl(var(--accent))] font-semibold' : 'text-foreground/60 hover:text-primary'}`}
                                  >
                                    {t(sub)}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="px-5 py-3 border-t border-border/40 flex-shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                      <button
                        onClick={() => setFilterOpen(false)}
                        className="w-full h-11 rounded-full bg-foreground text-background font-body text-xs uppercase tracking-[0.15em] hover:opacity-90 transition-opacity"
                      >
                        {t("Apply")}
                      </button>
                    </div>
                  </SheetContent>
                </Sheet>
              </div>
          {/* Results count stays inside the mobile utility bar. */}
          {(searchQuery || activeFilterCount > 0) && (
            mode === "products" && picksLoading ? (
              <div className="flex items-center gap-2 w-64" aria-label={t("Loading pieces count")}>
                <div className="h-3 w-56 rounded bg-muted animate-pulse" />
              </div>
            ) : (
              <p className="text-left text-[10px] text-muted-foreground font-body tracking-wider">
                {filteredPicks
                  ? language === "zh-CN" ? `${filteredPicks.length} 件单品` : language === "fr" ? `${filteredPicks.length} ${t("pieces found")}` : language === "id" ? `${filteredPicks.length} karya ditemukan` : `${filteredPicks.length} piece${filteredPicks.length !== 1 ? 's' : ''} found`
                  : language === "zh-CN" ? `${totalCount} 位设计师` : language === "fr" ? `${totalCount} ${t("designers found")}` : language === "id" ? `${totalCount} desainer ditemukan` : `${totalCount} designer${totalCount !== 1 ? 's' : ''} found`}
                {selectedCategory && !selectedSubcategory && <span> · {t(selectedCategory)}</span>}
                {selectedSubcategory && <span> · {t(selectedSubcategory)}</span>}
              </p>
            )
          )}
          </div>

          {/* Desktop: typographic runway — bridges the hero and the card grid.
              Left track carries the section identity, right track carries the
              A–Z index inline so no floating letter bar is needed. */}
          {showRunway && !(selectedCategory || selectedSubcategory) && (
            <div className="hidden md:block bg-background pt-3 lg:pt-4 pb-4 lg:pb-5">
              <div className="grid grid-cols-12 gap-8 items-end">
                <div className="col-span-4">
                  <h2 className="font-serif text-3xl lg:text-[2.6rem] leading-[1.05] text-foreground">
                    {t("The Designers")}
                  </h2>
                  <p className="mt-2 text-[10px] lg:text-[11px] font-body uppercase tracking-[0.32em] text-muted-foreground">
                    {t("Maison Affluency Index")}
                  </p>
                </div>
                {/* When the A–Z bar below is enabled it owns the index —
                    don't render a second, duplicate letter row here. */}
                <div className="col-span-8">
                  {!showAlphabetBar && (
                    <div ref={letterBarRef} className="flex items-center justify-between">
                      {LETTERS.map((letter) => {
                        const isActive = activeLetters.has(letter);
                        return (
                          <button
                            key={letter}
                            data-azbar-letter={letter}
                            onClick={() => isActive && jumpToLetter(letter)}
                            className={`font-body text-[11px] lg:text-xs uppercase tracking-[0.18em] leading-none transition-colors duration-200 ${
                              isActive
                                ? "text-foreground font-semibold hover:text-primary cursor-pointer"
                                : "text-muted-foreground/50 cursor-default"
                            }`}
                          >
                            {letter}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {!showAlphabetBar && <div className="h-px bg-border/50 mt-4" />}
                </div>

              </div>
            </div>
          )}

          {/* Desktop: in-flow A-Z jump bar — hidden when a category/subcategory filter is active */}
          {showAlphabetBar && !(selectedCategory || selectedSubcategory) && (
            <div className="hidden md:block mb-6 bg-background">
              <div className="h-px bg-border/60 mb-5" />
              <div
                ref={letterBarRef}
                className="flex items-center justify-between h-11"
              >
                {LETTERS.map((letter) => {
                  const isActive = activeLetters.has(letter);
                  return (
                    <button
                      key={letter}
                      data-azbar-letter={letter}
                      onClick={() => jumpToLetter(letter)}
                      disabled={!isActive}
                      aria-disabled={!isActive}
                      className={`font-serif text-[13px] leading-none transition-all duration-200 ${isActive ? "text-foreground hover:text-primary cursor-pointer" : "text-foreground/15 cursor-default"}`}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
              <div className="h-px bg-border/60 mt-5" />
            </div>
          )}

          {/* Desktop: Filter + Search row */}
          <div data-sticky-filter-bar className="hidden md:flex relative bg-background pt-4 pb-2 items-center gap-6 mb-2">
            <button
              onPointerDown={() => {
                filterScrollYRef.current = window.scrollY;
              }}
              onClick={() => {
                const y = filterScrollYRef.current || window.scrollY;
                setSidebarOpen(!sidebarOpen);
                window.setTimeout(() => window.scrollTo({ top: y, left: 0, behavior: "instant" as ScrollBehavior }), 0);
                window.setTimeout(() => window.scrollTo({ top: y, left: 0, behavior: "instant" as ScrollBehavior }), 120);
              }}
              className="group flex items-center gap-1.5 text-foreground/70 hover:text-foreground transition-colors duration-200 relative"
              aria-label={t("Filter")}
            >
              <span className="text-[11px] font-body uppercase tracking-[0.22em] font-medium">{t("Filter")}</span>
              <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${sidebarOpen ? "rotate-180" : "group-hover:translate-y-0.5"}`} />
              {activeFilterCount > 0 && (
                <span className="absolute -top-1 -right-2 h-1.5 w-1.5 bg-primary rounded-full" aria-hidden="true" />
              )}
            </button>

            {/* Real-time designer filter */}
            <div className="relative flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-0 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("Filter by designer…")}
                aria-label={t("Filter by designer")}
                className="w-full bg-transparent border-0 border-b border-border/60 focus:border-foreground/60 focus:outline-hidden pl-6 pr-6 py-2 font-body text-sm placeholder:text-muted-foreground/70 transition-colors duration-200 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-0 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={t("Clear designer filter")}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {(searchQuery || activeFilterCount > 0) && (
              <p className="ml-auto text-[10px] text-muted-foreground font-body whitespace-nowrap">
                {filteredPicks ? language === "zh-CN" ? `${filteredPicks.length} 件单品` : `${filteredPicks.length} ${t("pieces")}` : language === "zh-CN" ? `${totalCount} 位设计师` : `${totalCount} ${t("designers")}`}
              </p>
            )}
          </div>




          {/* Desktop: Sidebar + Directory layout */}
          <div className="hidden md:flex gap-6" data-directory-layout="desktop">
            <CategorySidebar
              activeCategory={selectedCategory}
              activeSubcategory={selectedSubcategory}
              onSelect={(cat, sub) => {
                if (mode === "products" && !cat && !sub) {
                  const target = categoryUrl(selectedCategory, selectedSubcategory);
                  window.history.pushState({}, "", target);
                  broadcastFilter(selectedCategory, selectedSubcategory);
                  return;
                }
                setSelectedCategoryRaw(cat);
                setSelectedSubcategoryRaw(sub);
                broadcastFilter(cat, sub);
                syncUrlParams(cat, sub);
              }}
              itemCounts={itemCounts}
              sectionLabel="all Designers"
              onOpenChange={setSidebarOpen}
              isOpen={sidebarOpen}
            >
              <DesignerFacetsSidebar
                designers={topLevelItems}
                productPicks={mode === "products" ? fullPicks : (curatorPicksData as any)}
                activeCategory={selectedCategory}
                activeSubcategory={selectedSubcategory}
                designerCountriesById={designerCountriesById}
                mode={mode}
              />

            </CategorySidebar>
            <div className="flex-1 min-w-0">
              {isLoading && (
                <div role="status" aria-busy="true" aria-label="Loading designers" className="flex items-center justify-center py-32">
                  <DotCircleLoader textless size="md" />
                </div>
              )}
              {!isLoading && mode === "products" && picksLoading ? (
                <div className="flex items-center justify-center py-32" aria-busy="true" aria-label={t("Loading pieces")}>
                  <DotCircleLoader textless size="md" />
                </div>
              ) : !isLoading && filteredPicks ? (
                filteredPicks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-32 text-center">
                    <p className="font-body text-sm text-muted-foreground">{t("No pieces match this filter.")}</p>
                  </div>
                ) : (
                  <div className={`grid gap-6 md:gap-8 lg:gap-8 grid-cols-2 ${sidebarOpen ? 'md:grid-cols-3 lg:grid-cols-4' : 'md:grid-cols-3'}`}>
                    {filteredPicks.map((pick) => (
                      <PickCard key={pick.id} pick={pick} onFavorite={toggleFavorite} isFavorited={favIds.has(pick.id)} rrp={publicRrpMap?.[pick.id]} hideFavorite={hideCuratorPickFavorite} />
                    ))}
                  </div>
                )
              ) : (
                <>
                  {!isLoading && filteredItems.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-32 text-center">
                      <p className="font-body text-sm text-muted-foreground">
                        {t(searchQuery ? "No designers match your search." : "Content coming soon — we're curating this collection.")}
                      </p>
                    </div>
                  )}
                  {!isLoading && alphaGroups.length > 0 && (
                    <div>
                      {alphaGroups.map(([letter, designers], groupIndex) => (
                        <LetterGroup
                          key={letter}
                          letter={letter}
                          eagerFirstRow={groupIndex === 0}
                          anchorId={getDesignersDirectoryAnchorId(letter, "desktop")}
                          designers={designers}
                          forceOpen={forcedLetters.has(letter)}
                          parentDesignerCountByName={parentDesignerCountByName}
                          fallbackGalleryIndexByDesigner={fallbackGalleryIndexByDesigner}
                          initialExpand={initialExpand}
                          designersWithIgPosts={designersWithIgPosts}
                        />
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Mobile: Directory */}
          <div className="md:hidden" data-directory-layout="mobile">
            {/* Mobile A-Z jump bar removed per design — letter section headers (A, B, C…) remain in the list below. */}
            {isLoading && (
              <div className="flex items-center justify-center py-32">
                <DotCircleLoader textless size="md" />
              </div>
            )}
              {!isLoading && mode === "products" && picksLoading ? (
                <div className="flex items-center justify-center py-32" aria-busy="true" aria-label={t("Loading pieces")}>
                  <DotCircleLoader textless size="md" />
                </div>
              ) : !isLoading && filteredPicks ? (
              filteredPicks.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-32 text-center">
                  <p className="font-body text-sm text-muted-foreground">{t("No pieces match this filter.")}</p>
                </div>
              ) : (
                  <div data-category-results className="grid gap-6 md:gap-8 lg:gap-8 grid-cols-2 scroll-header-offset">
                  {filteredPicks.map((pick) => (
                    <PickCard key={pick.id} pick={pick} onFavorite={toggleFavorite} isFavorited={favIds.has(pick.id)} rrp={publicRrpMap?.[pick.id]} hideFavorite={hideCuratorPickFavorite} />
                  ))}
                </div>
              )
            ) : (
              <>
                {!isLoading && filteredItems.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-32 text-center">
                    <p className="font-body text-sm text-muted-foreground">{t(searchQuery ? "No designers match your search." : "Content coming soon.")}</p>
                  </div>
                )}
                {!isLoading && alphaGroups.length > 0 && (
                  <div className="border-t border-border/40">
                    {alphaGroups.map(([letter, designers], idx) => (
                      <MobileLetterRow
                        key={letter}
                        letter={letter}
                        anchorId={getDesignersDirectoryAnchorId(letter, "mobile")}
                        designers={designers}
                        defaultOpen={idx === 0 || forcedLetters.has(letter) || !!searchQuery.trim()}
                        parentDesignerCountByName={parentDesignerCountByName}
                        fallbackGalleryIndexByDesigner={fallbackGalleryIndexByDesigner}
                        initialExpand={initialExpand}
                        designersWithIgPosts={designersWithIgPosts}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {showTradeCTA && (
          <div className="mt-16 text-center">
            <Link to="/trade" className="inline-flex items-center gap-2 px-8 py-3 bg-foreground text-background font-body text-xs uppercase tracking-[0.15em] rounded-md hover:opacity-90 transition-opacity">
              {t("Join Our Trade Program")}
            </Link>
          </div>
        )}
        {shouldShowCatalogueFootnote(Boolean(user), authLoading) && (
          <p data-catalogue-footnote className="mt-16 mb-2 text-center font-serif text-[11px] leading-relaxed text-muted-foreground/50">
            {t("A curated edit. Further collections through our concierge.")}
          </p>
        )}
      </div>
    </div>
      <AuthGateDialog open={gateOpen} onClose={closeGate} action={gateAction} />
    </>
    </FirstPickImageContext.Provider>
  );
};

export default DesignersDirectory;
