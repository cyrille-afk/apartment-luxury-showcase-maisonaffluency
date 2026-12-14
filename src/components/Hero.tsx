import { useEffect, useState } from "react";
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

const heroPrimaryCtaClass =
  "group inline-flex min-h-12 items-center justify-between gap-6 px-2 py-4 text-left text-white text-[13px] font-body font-bold tracking-[0.25em] uppercase [text-shadow:0_1px_8px_rgba(0,0,0,0.75)] transition-opacity duration-300 hover:opacity-70 focus:outline-hidden focus-visible:ring-1 focus-visible:ring-white/70 hero-fade-in-delayed-4";

const Hero = () => {
  const navigate = useNavigate();
  const { language, t } = usePublicLanguage();
  const isChinese = language === "zh-CN";
  const [showImageFallback, setShowImageFallback] = useState(false);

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
      className="ma-home-hero relative flex w-full flex-col justify-between h-[100svh] min-h-[100svh] overflow-hidden md:h-[100vh] md:overflow-hidden"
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

      {/* Legibility scrim: bottom-45% fade on mobile/PWA, subtler 35% fade on desktop */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-black/60 via-black/15 to-transparent md:h-[35%] md:from-black/40 md:via-transparent md:to-transparent"
        aria-hidden="true"
      />


      {/* Text overlay — desktop sits in a viewport-adaptive upper-middle lane;
          mobile/PWA uses a bottom-aligned editorial link stack over the wallpaper. */}
      <div className="ma-home-hero-copy relative z-10 flex flex-1 flex-col items-start justify-start px-6 h-full min-h-0 pt-[calc(env(safe-area-inset-top)+14rem)] pb-0 md:h-full md:min-h-0 md:justify-start md:px-32 md:pb-20 md:pt-[clamp(calc(var(--header-h)+40px),28vh,320px)] lg:px-48">

        <div className="w-full max-w-xl md:max-w-4xl md:text-left">
          <h1 className="text-3xl leading-tight text-white md:text-4xl font-serif lg:text-5xl">
            {isChinese ? <>当代大师。<br />经典设计。</> : <>{t("Modern Masters.")}<br />{t("Iconic Design.")}</>}
          </h1>

          <div className="mt-6 flex w-full max-w-3xl flex-col items-start md:mt-10">
            <p className="relative inline-block text-left font-serif text-sm font-medium leading-relaxed text-white [text-shadow:0_1px_10px_rgba(0,0,0,0.55)] hero-fade-in-delayed-3 before:absolute before:-inset-x-3 before:-inset-y-2 before:-z-10 before:rounded-sm before:bg-black/35 before:content-[''] before:backdrop-blur-[1px] before:[mask-image:radial-gradient(ellipse_at_center,black_60%,transparent_100%)] md:text-xl lg:text-2xl">
              {isChinese ? <>甄选大师杰作、经典复刻与当代设计，<br />为全球建筑项目呈现非凡之作。</> : <>{t("A curated collection of masterworks")}<br />{t("reeditions and contemporary design")}<br />{t("for global architectural projects.")}</>}
            </p>

            <button
              type="button"
              onPointerEnter={prefetchDesigners}
              onTouchStart={prefetchDesigners}
              onClick={() => {
                trackEvent("click_meet_designers", { event_category: "CTA", event_label: "HeroCTA" });
                navigate("/designers");
              }}
              className="ma-home-hero-primary hero-collection-action group flex items-center gap-4 border px-7 py-3 font-body text-xs font-medium uppercase tracking-[0.2em] backdrop-blur-md transition-all duration-300 ease-out mt-16 md:mt-[7.5rem]"
            >
              <span>{t("Explore the Collection")}</span>
              <span aria-hidden="true" className="inline-block transition-transform duration-500 ease-out group-hover:translate-x-1.5">→</span>
            </button>
          </div>
        </div>

      </div>

      <p className="hero-editorial-signature pointer-events-none absolute bottom-8 right-8 z-10 m-0 font-body text-[10px] font-light uppercase tracking-[0.22em] md:bottom-10 md:right-10">
        CURATED BY MAISON AFFLUENCY
      </p>
    </section>
  );
};

export default Hero;
