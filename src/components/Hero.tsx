import { useEffect, useRef, useState, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import panoramicLiving from "@/assets/homepage-window-living-room.jpg.asset.json";
import bedroomPortrait from "@/assets/homepage-bedroom-portrait.jpg.asset.json";
import bedsideLampPortrait from "@/assets/homepage-bedside-lamp-portrait.jpg.asset.json";
import deskChandelierPortrait from "@/assets/homepage-desk-chandelier-portrait.jpg.asset.json";
import bookshelfArtworkPortrait from "@/assets/homepage-bookshelf-artwork-portrait.jpg.asset.json";
import armchairMirrorPortrait from "@/assets/homepage-armchair-mirror-portrait.jpg.asset.json";
import shelvingDetailPortrait from "@/assets/homepage-shelving-detail-portrait.jpg.asset.json";
import { useNavigate } from "@/lib/router-compat";
import { scrollToSection } from "@/lib/scrollToSection";
import { trackEvent } from "@/lib/analytics";
import { setDarkIosChrome, clearDarkIosChrome } from "@/lib/iosChrome";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
// Fullscreen room viewer — tiny, but only its markup ships in the hero chunk;
// the full-resolution photo is fetched when the visitor opens it.

const HERO_BASE = "https://res.cloudinary.com/dif1oamtj/image/upload";
const HERO_ID = "v1781920000/AffluencySG_194-22.jpg_macpwj";
// Safari/WebKit JPEG recovery. Portrait crop for phones, landscape for
// desktop — a portrait crop stretched across a wide viewport zooms the hero.
const HERO_SAFARI_FALLBACK = `${HERO_BASE}/c_scale,w_960,q_auto:good,f_jpg/${HERO_ID}`;
const HERO_SAFARI_FALLBACK_DESKTOP = `${HERO_BASE}/c_scale,w_1440,q_auto:good,f_jpg/${HERO_ID}`;

// Warm the /designers route chunk (and its lazy hero) before the user taps the
// CTA — the biggest chunk of perceived latency was code-splitting on click.
let designersPrefetched = false;
const prefetchDesigners = () => {
  if (designersPrefetched) return;
  designersPrefetched = true;
  void import("@/pages/PublicDesigners").catch(() => {});
  void import("@/components/DesignersHoverHero").catch(() => {});
};

const revealBelowFold = () => {
  window.dispatchEvent(new CustomEvent("ma:reveal-below-fold"));
};


const scrollToMeetDesigners = () => {
  revealBelowFold();
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const el = document.getElementById("meet-designers-headline");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        scrollToSection("meet-designers");
      }
    });
  });
};

type HeroSlide = { headline: [string, string]; subheadline: string; cta: string; href: string; images: { url: string; alt: string }[] };

// Slides 1–2 are single landscape photos; slides 3–4 use a 70/30 editorial
// split and slide 5 stays 50/50. Second panels are hidden below 768px.
const heroSlides: HeroSlide[] = [
  { headline: ["Modern Masters.", "Iconic Design."], subheadline: "", cta: "Discover Our Gallery", href: "/gallery", images: [] },
  { headline: ["Sculptural Living.", "Timeless Form."], subheadline: "Curved silhouettes, rare stones, and artisan textiles.", cta: "Browse Curated Alternatives", href: "/search?room=living-room&view=grid", images: [{ url: panoramicLiving.url, alt: "Panoramic window living room with curved seating and sculptural stone tables" }] },
  { headline: ["Intimate Sanctuaries.", "Collectible Craft."], subheadline: "Bespoke lighting, hand-painted murals, and private commissions.", cta: "Shop By Rooms", href: "", images: [
    { url: bedroomPortrait.url, alt: "Bedroom with a hand-painted mural and sculptural pendant" },
    { url: bedsideLampPortrait.url, alt: "Bedside lamp and sculptural cabinet against a hand-painted mural" },
  ] },
  { headline: ["Tactile Mastery.", "Artisan Detail."], subheadline: "", cta: "Masters and Contemporary Talents", href: "/designers", images: [
    { url: deskChandelierPortrait.url, alt: "Desk and curved sofa beneath a sculptural chandelier beside a floral mural" },
    { url: bookshelfArtworkPortrait.url, alt: "Bookshelf with design books beneath a textured gold artwork" },
  ] },
  { headline: ["Sculptural Seating.", "Everyday Icons."], subheadline: "", cta: "Search by Category", href: "/products-category/seating/armchairs", images: [
    { url: armchairMirrorPortrait.url, alt: "Sculptural armchair beside an antique mirror and green ceramic vase" },
    { url: shelvingDetailPortrait.url, alt: "Wooden shelving with books and an amber glass vessel" },
  ] },
];

const Hero = () => {
  const navigate = useNavigate();
  const { language, t } = usePublicLanguage();
  const isChinese = language === "zh-CN";
  const [showImageFallback, setShowImageFallback] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  // Keep the outgoing CTA interactive until its crossfade finishes. Otherwise
  // the incoming CTA invisibly inherits clicks aimed at the still-visible one.
  const [interactiveSlide, setInteractiveSlide] = useState(0);
  const [playing, setPlaying] = useState(false);
  const touchStart = useRef<{ id: number; x: number; y: number } | null>(null);
  const suppressClickUntil = useRef(0);

  useEffect(() => {
    if (interactiveSlide === activeSlide) return;
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 700;
    const timer = window.setTimeout(() => setInteractiveSlide(activeSlide), duration);
    return () => window.clearTimeout(timer);
  }, [activeSlide, interactiveSlide]);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!motion.matches);
    const stopForReducedMotion = () => { if (motion.matches) setPlaying(false); };
    motion.addEventListener("change", stopForReducedMotion);
    return () => motion.removeEventListener("change", stopForReducedMotion);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setActiveSlide((index) => (index + 1) % heroSlides.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [playing]);

  const selectSlide = (index: number) => {
    setPlaying(false);
    setActiveSlide((index + heroSlides.length) % heroSlides.length);
  };

  const handleTouchStart = (event: TouchEvent<HTMLElement>) => {
    if (!window.matchMedia("(max-width: 767px)").matches || event.touches.length !== 1) {
      touchStart.current = null;
      return;
    }
    const touch = event.touches[0];
    if (touch) touchStart.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: TouchEvent<HTMLElement>) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const touch = Array.from(event.changedTouches).find((item) => item.identifier === start.id);
    if (!touch) return;
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.25) return;

    suppressClickUntil.current = Date.now() + 400;
    selectSlide(activeSlide + (deltaX < 0 ? 1 : -1));
  };

  useEffect(() => {
    // The hero is a full-bleed dark image: paint the iOS chrome black while
    // it is mounted, and restore the light chrome for every other route.
    setDarkIosChrome();
    return () => clearDarkIosChrome();
  }, []);

  useEffect(() => {
    // NOTE: no proactive UA-based fallback. Every Chromium UA also contains
    // "AppleWebKit", so the old check made *all* browsers download a second
    // high-priority JPEG hero (~150 KB) on top of the preloaded AVIF/WebP —
    // a duplicate LCP candidate that pushed mobile LCP past 7 s. The
    // error/naturalWidth verification below still recovers real WebKit
    // decode failures, and only then pays for the JPEG.

    const copy = document.getElementById("static-hero-copy");
    if (copy) copy.style.display = "none";
    const pic = document.getElementById("static-hero");
    if (pic) pic.style.setProperty("display", "block", "important");
    document.getElementById("static-designers-hero")?.style.setProperty("display", "none", "important");
    document.getElementById("static-designers-hero-overlay")?.style.setProperty("display", "none", "important");

    // Some iOS Safari/PWA versions select the AVIF <source> but occasionally
    // fail to decode or repaint it from cache. A failed selected <source> does
    // not reliably fall through to the WebP <source>, leaving only the grey
    // picture background. Recover with a JPEG rendered inside this hero.
    const staticImage = pic?.querySelector("img");
    const recoverImage = () => setShowImageFallback(true);
    const verifyImage = () => {
      if (!staticImage || (staticImage.complete && staticImage.naturalWidth === 0)) {
        recoverImage();
      }
    };
    staticImage?.addEventListener("error", recoverImage);
    if (staticImage?.complete) verifyImage();
    const verificationTimer = window.setTimeout(verifyImage, 1800);

    return () => {
      window.clearTimeout(verificationTimer);
      staticImage?.removeEventListener("error", recoverImage);
    };
  }, []);

  return (
    <section
      aria-label="Editorial highlights"
      aria-roledescription="carousel"
      className="ma-home-hero relative flex w-full touch-pan-y flex-col justify-between h-[100svh] min-h-[100svh] overflow-hidden md:h-[100vh] md:overflow-hidden"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => { touchStart.current = null; }}
      onClickCapture={(event) => {
        if (Date.now() >= suppressClickUntil.current) return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {/* Hero image is rendered by the static <picture id="static-hero"> in
          index.html (fixed, z-index:0, painted from the preloaded bytes
          before React boots). We intentionally do NOT re-render the image
          here — a second <picture> creates a duplicate LCP candidate and
          extra decode work that pushes LCP later on throttled CPUs. */}
      {showImageFallback && (
        <picture>
          <source media="(min-width: 768px)" srcSet={HERO_SAFARI_FALLBACK_DESKTOP} />
          <img
            src={HERO_SAFARI_FALLBACK}
            alt={t("Luxury living room with Asian-inspired murals and designer furniture")}
            className="absolute inset-0 h-full w-full object-cover object-[50%_0%] md:object-[50%_35%] md:top-0 md:h-full"
            loading="eager"
            decoding="async"
            fetchPriority="high"
          />
        </picture>
      )}

      {heroSlides.map((slide, index) => slide.images.length > 0 && (
        <div key={slide.cta} data-testid={`hero-image-${index + 1}`} aria-hidden="true"
          className={`absolute inset-0 grid h-full w-full grid-cols-1 gap-0 transition-opacity duration-700 ease-in-out motion-reduce:transition-none ${slide.images.length > 1 ? (index === 2 || index === 3 ? "md:grid-cols-[7fr_3fr] md:gap-[1.5px] md:bg-black/20" : "md:grid-cols-2 md:gap-[2px] md:bg-black/20") : ""} ${activeSlide === index ? "opacity-100" : "opacity-0"}`}>
          {slide.images.map((image, panel) => (
            <img key={image.url} src={image.url} alt={t(image.alt)}
              fetchPriority="low" decoding="async" loading={panel > 0 ? "lazy" : undefined}
              className={`h-full min-h-0 w-full object-cover object-center ${panel > 0 ? "hidden md:block" : ""}`} />
          ))}
        </div>
      ))}

      {/* Text overlay — desktop sits in a viewport-adaptive upper-middle lane;
          mobile/PWA uses a bottom-aligned editorial link stack over the wallpaper. */}
      <div className="ma-home-hero-copy relative z-10 flex flex-1 flex-col items-start justify-start px-6 h-full min-h-0 pt-[calc(env(safe-area-inset-top)+14rem)] pb-0 md:h-full md:min-h-0 md:justify-start md:px-32 md:pb-20 md:pt-[clamp(calc(var(--header-h)+40px),28vh,320px)] lg:px-48">

        <div className="grid w-full max-w-xl md:max-w-4xl md:text-left">
          {heroSlides.map((slide, index) => (
            <div key={slide.cta} data-testid={`hero-copy-${index + 1}`}
              aria-hidden={interactiveSlide !== index} inert={interactiveSlide !== index}
              className={`col-start-1 row-start-1 min-w-0 transition-opacity duration-700 ease-in-out motion-reduce:transition-none ${activeSlide === index ? "opacity-100" : "opacity-0"} ${interactiveSlide === index ? "" : "pointer-events-none"}`}>
              {slide.headline.some(Boolean) ? <h1 className="hero-editorial-text text-3xl leading-tight text-white md:text-4xl font-serif lg:text-5xl">
                {index === 0 && isChinese ? <>当代大师。<br />经典设计。</> : <>{t(slide.headline[0] ?? "")}<br />{t(slide.headline[1] ?? "")}</>}
              </h1> : <div aria-hidden="true" className="h-[2.5em] text-3xl md:text-4xl lg:text-5xl" />}
              <div className="mt-6 flex w-full max-w-3xl flex-col items-start md:mt-10">
                <div className="min-h-[4.875em] text-sm md:text-xl lg:text-2xl">
                {(index === 0 || slide.subheadline) && (
                <p className="hero-editorial-text relative inline-block max-w-xl text-left font-serif text-sm font-medium leading-relaxed text-white md:text-xl lg:text-2xl">
                  {index === 0 ? (isChinese ? <>甄选大师杰作、经典复刻与当代设计，<br />为全球建筑项目呈现非凡之作。</> : <>{t("A curated collection of masterworks")}<br />{t("reeditions and contemporary design")}<br />{t("for global architectural projects.")}</>) : t(slide.subheadline)}
                </p>
                )}
                </div>
                <button type="button"
                  onPointerEnter={index === 3 ? prefetchDesigners : undefined}
                  onTouchStart={index === 3 ? prefetchDesigners : undefined}
                  onClick={() => {
                    if (index === 2) {
                      window.dispatchEvent(new Event("open-by-rooms"));
                      return;
                    }
                    if (index === 0) trackEvent("click_meet_designers", { event_category: "CTA", event_label: "HeroCTA" });
                    navigate(slide.href);
                  }}
                  className="ma-home-hero-primary hero-collection-action group flex max-w-full items-center gap-3 border px-5 py-2.5 font-body text-[10px] font-medium uppercase tracking-[0.18em] backdrop-blur-md transition-all duration-300 ease-out mt-26 md:gap-4 md:px-7 md:py-3 md:text-xs md:tracking-[0.2em] md:mt-[7.5rem]">
                  <span className="min-w-0 text-left">{t(slide.cta)}</span>
                  <span aria-hidden="true" className="inline-block shrink-0 transition-transform duration-500 ease-out group-hover:translate-x-1.5">→</span>
                </button>
              </div>
            </div>
          ))}
        </div>

      </div>

      <div role="group" aria-label="Hero slideshow" className="hero-editorial-pagination absolute bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-6 z-10 flex items-center gap-0 text-white md:bottom-8 md:left-10 md:gap-3.5">
        <button type="button" aria-label="Previous slide" onClick={() => selectSlide(activeSlide - 1)} className="inline-flex size-6 md:size-9 items-center justify-center hover:opacity-70 focus-visible:outline focus-visible:outline-white"><ChevronLeft className="size-4 text-white" strokeWidth={2.25} /></button>
        {heroSlides.map((slide, index) => (
          <button key={slide.cta} type="button" aria-label={`Go to slide ${index + 1}`} aria-pressed={activeSlide === index}
            onClick={() => selectSlide(index)} className="group inline-flex size-5 md:size-8 items-center justify-center focus-visible:outline focus-visible:outline-white">
            <span className={`size-2 rounded-full transition-[transform,background-color] duration-700 ${activeSlide === index ? "scale-110 bg-white" : "bg-white/55 group-hover:bg-white/90"}`} />
          </button>
        ))}
        <button type="button" aria-label="Next slide" onClick={() => selectSlide(activeSlide + 1)} className="inline-flex size-6 md:size-9 items-center justify-center hover:opacity-70 focus-visible:outline focus-visible:outline-white"><ChevronRight className="size-4 text-white" strokeWidth={2.25} /></button>
      </div>
      <p className="hero-editorial-text hero-editorial-signature pointer-events-none absolute bottom-16 right-6 z-10 m-0 font-body text-[10px] font-light uppercase tracking-[0.22em] md:bottom-8 md:right-10">
        CURATED BY MAISON AFFLUENCY
      </p>
    </section>
  );
};

export default Hero;
