import SEOHead from "@/components/seo/SEOHead";
import { applicationSourceCode, getApplicationOrigin, getVisitEntry } from "@/lib/visitAttribution";
import { STATIC_PAGE_HEADS } from "@/lib/pageHead";
import { useFrenchTemplate } from "@/components/FrenchText";
import { useFrenchCopy } from "@/components/FrenchText";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { prefillCountryForPhone } from "@/lib/phoneCountry";
import { useState, useEffect, useRef, useCallback } from "react";
import { captureOutreachClick } from "@/lib/outreachLink";
import { motion } from "framer-motion";
import { LoaderCircle, Quote, Sparkles, Upload } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "@/lib/router-compat";
import { Helmet } from "react-helmet-async";
import { z } from "zod";
import { cn } from "@/lib/utils";
import { cloudinaryUrl } from "@/lib/cloudinary";
import { supabase } from "@/integrations/supabase/client";
import { clearDarkIosChrome, setImageIosChrome } from "@/lib/iosChrome";

import { optimizeImageUrl } from "@/lib/cloudinary-optimize";
import tradeClientAdvisorImgAsset from "@/assets/trade-client-advisor.jpg.asset.json";
import projectFoldersImgAsset from "@/assets/benefit-project-folders.jpg.asset.json";
const studioBeforeImgFallback = "https://res.cloudinary.com/dif1oamtj/image/upload/v1773976063/Screen_Shot_2026-03-20_at_11.05.23_AM_fo0aaz.png";
const studioAfterImgFallback = "https://res.cloudinary.com/dif1oamtj/image/upload/v1773975478/Screen_Shot_2026-03-20_at_10.57.13_AM_yiqv4q.png";
import { loadHeroOverrides, getHeroCacheEntry } from "@/components/trade/SectionHero";
import Navigation from "@/components/Navigation";
import Turnstile from "@/components/Turnstile";

import ShippingTermsExplainer from "@/components/trade/ShippingTermsExplainer";
import { MoodboardControls, MoodboardResults, useMoodboardSourcing } from "@/components/trade/OneClickMoodboard";
import { getTradeProgramShareUrl, TRADE_PROGRAM_SHARE_IMAGE } from "@/lib/tradeShareUrl";

const tradeClientAdvisorImg = tradeClientAdvisorImgAsset.url;
const projectFoldersImg = projectFoldersImgAsset.url;
// Guarded share URL: falls back to the static OG bridge unless the clean route is
// verified to serve Trade Program tags to crawlers (see src/lib/tradeShareUrl.ts).
const TRADE_PROGRAM_SHARE_URL = getTradeProgramShareUrl();
const TRADE_PROGRAM_HERO_IMAGE = cloudinaryUrl("dining-room_ey0bu5", { width: 800, quality: "auto:good" });
const TRADE_PROGRAM_CTA_IMAGE = cloudinaryUrl("v1773968016/ImgWeb_S25_PDW_Newsletter001_Article_03_1120x600_image002_Factory-_C2_A9GregSevaz_0_m5hi1i", { width: 1200, crop: "limit", quality: "auto:good" });

const tradeApplicationSchema = z.object({
  email: z.string().trim().email().max(254),
  companyName: z.string().trim().min(1).max(200),
  phoneNumber: z.string().trim().min(7).max(30).regex(/^\+?[0-9 ()-]+$/),
  websiteUrl: z.string().trim().min(3).max(300),
});

const PORTFOLIO_REQUIRED_MESSAGE = "PLEASE PROVIDE EITHER YOUR WEBSITE OR INSTAGRAM HANDLE TO EXPEDITE REVIEW.";

// Browser country inference moved to src/lib/inferCountry.ts and is now consumed
// directly by TradeRegistrationForm and QuoteRequestDialog as their default value.



const benefits = [
  {
    title: "Dedicated Client Advisor",
    description:
      "Maison Affluency nurture one-on-one relationships with its clients offering personalised and tailored advice on each project. From access to confidential sourcing, design collaborations and curation of artworks, our curating team offers a solid partnership.",
    image: cloudinaryUrl("v1773752378/Screen_Shot_2026-03-17_at_8.58.35_PM_mu5zwl", { width: 1400, quality: "auto:good", crop: "fill", gravity: "north" }),
  },
  {
    title: "Custom Requests",
    description:
      "Collaborating with an established network of manufacturers and specialist workshops, Maison Affluency Trade Program provides you with endless customisation possibilities and bespoke solutions specifically tailored to your creative needs.",
    image: cloudinaryUrl("v1774176831/Screen_Shot_2026-03-22_at_6.53.33_PM_ynpv0c", { width: 1400, quality: "auto:good", crop: "fill" }),
    objectPosition: "top",
  },
  {
    title: "Project Folders",
    description:
      "Maison Affluency Trade Program gives you access to smart professional tools — save your favourite items and easily organise them in project folders, with sharable links to colleagues and clients.",
    image: projectFoldersImg,
  },
  {
    title: "Trade Pricing & Bespoke Quotations",
    description:
      "View pricing instantly when you sign in with your trade account and save time with our bespoke quotations, a comprehensive multi-product document listing all prices at a glance.",
    image: cloudinaryUrl("v1773730098/Screen_Shot_2026-03-17_at_2.47.21_PM_lg1da3", { width: 1400, height: 1050, quality: "auto:good", crop: "fill", gravity: "north" }),
  },
  {
    title: "Samples & Swatches",
    description:
      "Every material speaks to authenticity and craftsmanship. Access the most comprehensive material library featuring a vast, curated selection of items or request the ones you truly desire.",
    image: cloudinaryUrl("v1773472978/combination-interior-material-samples-placed-dark-black-marble-table-including-wooden-ceramic-floor-tiles-luxury-marble-stones_1033579-186119_kmp53v", { width: 1400, quality: "auto:good", crop: "fill" }),
  },
  {
    title: "Consolidated Insured Shipping",
    description:
      "Let us help you navigate the many pitfalls of the freight world by recommending the most appropriate partners with full insurance coverage. Maximising time whilst minimising frictions.",
    image: cloudinaryUrl("v1773473193/quality-control_dvxvmb", { width: 1400, quality: "auto:good", crop: "fill" }),
  },
];

const stats: { value: string; label: string }[] = [
  { value: "300+", label: "Ateliers & Partners" },
  { value: "15+", label: "Countries Served" },
  { value: "100%", label: "Insured Shipping" },
  { value: "Priority", label: "Tier Allocation" },
];

const testimonials = [
  {
    quote: "Working with Cyrille and Elsa on our recently completed 20,000 sq ft penthouse was a seamless experience. Maison Affluency did so without question. Their personalised approach helped to ensure that our design vision and curation was implemented meticulously. They are the partners you want on your most ambitious projects, and we look forward to many more collaborations ahead.",
    name: "Amelia W. and Antonio E.",
    title: "Co-founders, Wecraft Group",
    location: "Singapore",
  },
  {
    quote: "Access to exclusive collections and consolidated shipping has been invaluable. Maison Affluency truly understands the needs of design professionals working across borders.",
    name: "James T.",
    title: "Creative Director",
    location: "Hong Kong",
  },
  {
    quote: "Their material library is exceptional. Being able to request samples directly and receive a comprehensive quote within days has transformed how we specify for clients.",
    name: "Mei W.",
    title: "Interior Architect",
    location: "Kuala Lumpur",
  },
];

/* ─── Mobile Benefits Carousel ─── */
const MobileBenefitsCarousel = ({ benefits }: { benefits: { title: string; description: string; image: string; objectPosition?: string }[] }) => {
  const { t } = usePublicLanguage();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const scrollLeft = el.scrollLeft;
    const cardWidth = el.offsetWidth * 0.85;
    setActiveIndex(Math.round(scrollLeft / cardWidth));
  }, []);

  return (
    <div className="md:hidden mt-6 pb-10">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory scrollbar-hide px-5"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {benefits.map((benefit, index) => (
          <div
            key={index}
            className="snap-center shrink-0 w-[85%] rounded-sm overflow-hidden border border-border bg-background"
          >
            <div className="aspect-[4/3] overflow-hidden">
              <img
                src={benefit.image}
                alt={t(benefit.title)}
                className={`w-full h-full object-cover ${benefit.objectPosition ? `object-${benefit.objectPosition}` : 'object-bottom'}`}
                loading="lazy"
              />
            </div>
            <div className="p-4">
              <p className="font-body text-[9px] tracking-[0.25em] uppercase text-accent mb-2">{t("Trade Program Benefits")}</p>
              <h3 className="font-display text-sm text-foreground mb-1.5">{t(benefit.title)}</h3>
              <p className="font-body text-xs leading-relaxed text-muted-foreground text-justify">{t(benefit.description)}</p>
            </div>
          </div>
        ))}
      </div>
      {/* Dots */}
      <div className="flex justify-center gap-2 mt-6">
        {benefits.map((_, i) => (
          <span key={i} className={`w-1.5 h-1.5 rounded-full transition-colors ${i === activeIndex ? "bg-accent" : "bg-border"}`} />
        ))}
      </div>
    </div>
  );
};

/* ─── Mobile Testimonials (truncated) ─── */
const MobileTestimonials = ({ testimonials }: { testimonials: { quote: string; name: string; title: string; location: string }[] }) => {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { language, t: translate } = usePublicLanguage();
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? testimonials : testimonials.slice(0, 1);

  return (
    <>
      {/* Desktop: full grid */}
      <div className="hidden md:grid grid-cols-3 gap-8">
        {testimonials.map((t, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.6, delay: i * 0.15 }}
            className="relative bg-background border border-border rounded-sm p-8 flex flex-col"
          >
            <Quote className="w-5 h-5 text-accent/50 mb-4 shrink-0" />
            <p className="font-body text-sm leading-relaxed text-muted-foreground flex-1 text-justify">"{translate(t.quote)}"</p>
            <div className="mt-6 pt-4 border-t border-border">
              <p className="font-display text-sm text-foreground">{t.name}</p>
              <p className="font-body text-xs text-muted-foreground mt-0.5">{translate(t.title)} · {translate(t.location)}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Mobile: truncated */}
      <div className="md:hidden space-y-4">
        {visible.map((t, i) => (
          <div key={i} className="bg-background border border-border rounded-sm p-6 flex flex-col">
            <Quote className="w-5 h-5 text-accent/50 mb-4 shrink-0" />
            <p className="font-body text-sm leading-relaxed text-muted-foreground flex-1">"{translate(t.quote)}"</p>
            <div className="mt-4 pt-3 border-t border-border">
              <p className="font-display text-sm text-foreground">{t.name}</p>
              <p className="font-body text-xs text-muted-foreground mt-0.5">{translate(t.title)} · {translate(t.location)}</p>
            </div>
          </div>
        ))}
        {!showAll && testimonials.length > 1 && (
          <button
            onClick={() => setShowAll(true)}
            className="w-full py-3 font-body text-xs tracking-[0.15em] uppercase text-accent border border-accent/30 rounded-sm hover:bg-accent/5 transition-colors"
          >
            {language === "zh-CN" ? `查看更多 ${testimonials.length - 1} 条评价` : frenchTemplate("Show __MA_VALUE_0__ more reviews", [testimonials.length - 1])}
          </button>
        )}
        {showAll && testimonials.length > 1 && (
          <button
            onClick={() => setShowAll(false)}
            className="w-full py-3 font-body text-xs tracking-[0.15em] uppercase text-muted-foreground border border-border rounded-sm hover:bg-muted/30 transition-colors"
          >
            {translate("Show less")}
          </button>
        )}
      </div>
    </>
  );
};

/* ─── Hero Join Form ─── */
const ISO_REGIONS = "AD AE AF AG AI AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FR GA GB GD GE GH GI GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KM KN KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NZ OM PA PE PG PH PK PL PR PS PT PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TW TZ UA UG US UY UZ VA VC VE VN VU WS YE ZA ZM ZW".split(" ");
const APPLICATION_COUNTRIES: string[] = (() => {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  return ISO_REGIONS.map((c) => names.of(c) || c).sort((a, b) => a.localeCompare(b));
})();

interface HeroJoinFormProps {
  ghost?: boolean;
  submitted: boolean;
  joinLoading: boolean;
  joinError: string | null;
  joinCredentialFile: File | null;
  setJoinCredentialFile: (f: File | null) => void;
  handleApplicationSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
  turnstileToken: string;
  setTurnstileToken: (t: string) => void;
}

const HeroJoinForm = ({
  ghost = false,
  submitted,
  joinLoading,
  joinError,
  joinCredentialFile,
  setJoinCredentialFile,
  handleApplicationSubmit,
  turnstileToken,
  setTurnstileToken,
}: HeroJoinFormProps) => {
  const { language, t } = usePublicLanguage();
  const countryNames = new Intl.DisplayNames([language], { type: "region" });
  const englishNames = new Intl.DisplayNames(["en"], { type: "region" });
  const countryLabel = (name: string) => {
    const iso = ISO_REGIONS.find((code) => englishNames.of(code) === name);
    return iso ? countryNames.of(iso) || name : name;
  };
  const credentialFileRef = useRef<HTMLInputElement>(null);
  const [prefillParams] = useSearchParams();
  const prefillEmail = (prefillParams.get("email") || "").slice(0, 254);
  const prefillName = (prefillParams.get("name") || "").slice(0, 120);
  const prefillFirm = (prefillParams.get("firm") || prefillParams.get("company") || "").slice(0, 200);
  const prefillPhone = (prefillParams.get("phone") || "").slice(0, 30);
  const prefillWebsite = (prefillParams.get("website") || "").slice(0, 300);
  const [isLoading, setIsLoading] = useState(false);
  const [portfolioError, setPortfolioError] = useState<string | null>(null);
  const submitApplication = async (e: React.FormEvent<HTMLFormElement>) => {
    const website = String(new FormData(e.currentTarget).get("website") ?? "").trim();
    if (!website) {
      e.preventDefault();
      setPortfolioError(PORTFOLIO_REQUIRED_MESSAGE);
      return;
    }
    if (website.length < 3) {
      e.preventDefault();
      setPortfolioError("PLEASE ENTER A VALID WEBSITE OR INSTAGRAM HANDLE.");
      return;
    }
    setPortfolioError(null);
    if (!e.currentTarget.checkValidity() || !turnstileToken) {
      await handleApplicationSubmit(e);
      return;
    }

    setIsLoading(true);
    try {
      await handleApplicationSubmit(e);
    } finally {
      setIsLoading(false);
    }
  };
  const labelCls = cn(
    "mb-1.5 block text-left font-body text-[10px] uppercase tracking-[0.22em]",
    ghost ? "text-white/85" : "text-muted-foreground"
  );
  const inputCls = cn(
    "h-10 md:h-12 w-full border border-border bg-transparent px-4 font-body text-[10px] uppercase tracking-widest text-foreground outline-hidden transition-colors duration-300 placeholder:text-[10px] placeholder:uppercase placeholder:tracking-widest placeholder:text-muted-foreground/60 focus:border-foreground",
    ghost
      ? "border-background/60 bg-background/90 backdrop-blur-sm focus:border-background"
      : ""
  );

  return submitted ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut", delay: 0.15 }}
          className={cn(
            "flex flex-col items-center justify-center py-2 text-center md:items-start md:text-left",
            ghost && "drop-shadow-[0_1px_3px_hsl(var(--foreground)/0.45)]"
          )}
        >
          <svg
            className={cn("mb-3 h-6 w-6", ghost ? "text-background" : "text-accent")}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4.5 12.5l5 5L19.5 6" />
          </svg>
          <p className={cn("font-display text-lg sm:text-2xl", ghost ? "text-background" : "text-foreground")}>
            {t("Thank You for Your Interest.")}
          </p>
          <p className={cn("mt-1.5 max-w-xs font-body text-[11px] leading-relaxed sm:text-xs md:max-w-sm", ghost ? "text-background/90" : "text-muted-foreground")}>
            {t("An invitation link has been sent to your work email. Our team will review your credentials shortly.")}
          </p>
        </motion.div>
  ) : (
    <form onSubmit={submitApplication} className={cn("mx-auto flex w-full max-w-lg flex-col gap-3 md:mx-0", ghost && "max-w-md")}>
      <div>
        <label htmlFor={ghost ? "mobile-email" : "email"} className={labelCls}>{t("Work Email")}</label>
        <input id={ghost ? "mobile-email" : "email"} type="email" name="email" defaultValue={prefillEmail} required maxLength={254} autoComplete="email" placeholder={t("Your work email")} className={inputCls} />
      </div>
      <div>
        <label htmlFor={ghost ? "mobile-fullName" : "fullName"} className={labelCls}>{t("Full Name")}</label>
        <input id={ghost ? "mobile-fullName" : "fullName"} name="fullName" defaultValue={prefillName} required minLength={2} maxLength={120} autoComplete="name" placeholder={t("Your full name")} className={inputCls} />
      </div>
      <div>
        <label htmlFor={ghost ? "mobile-company" : "company"} className={labelCls}>{t("Company / Firm Name")}</label>
        <input id={ghost ? "mobile-company" : "company"} name="company" defaultValue={prefillFirm} required maxLength={200} autoComplete="organization" placeholder={t("Studio name")} className={inputCls} />
      </div>
      <div>
        <label htmlFor={ghost ? "mobile-country" : "country"} className={labelCls}>{t("Country")}</label>
        <select id={ghost ? "mobile-country" : "country"} name="country" required defaultValue="" autoComplete="country-name" className={cn(inputCls, "text-xs uppercase")}>
          <option value="" disabled>{t("Select your country")}</option>
          {APPLICATION_COUNTRIES.map((c) => <option key={c} value={c}>{countryLabel(c)}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={ghost ? "mobile-phone" : "phone"} className={labelCls}>{t("Phone Number")}</label>
        <input id={ghost ? "mobile-phone" : "phone"} type="tel" name="phone" defaultValue={prefillPhone} required minLength={7} maxLength={30} autoComplete="tel" placeholder={t("E.G., +1 212 555 0199")} className={inputCls} onBlur={(e) => { const sel = e.currentTarget.form?.elements.namedItem("country") as HTMLSelectElement | null; const guess = prefillCountryForPhone(e.currentTarget.value); if (sel && !sel.value && guess && APPLICATION_COUNTRIES.includes(guess)) sel.value = guess; }} />
      </div>
      <div>
        <label htmlFor={ghost ? "mobile-website" : "website"} className={labelCls}>{t("Website or Instagram Handle")}</label>
        <input id={ghost ? "mobile-website" : "website"} name="website" defaultValue={prefillWebsite} minLength={3} maxLength={300} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-required="true" aria-invalid={Boolean(portfolioError)} aria-describedby={portfolioError ? (ghost ? "mobile-website-error" : "website-error") : undefined} onChange={() => portfolioError && setPortfolioError(null)} placeholder={t("e.g., yourwebsite.com or @instagramhandle")} className={inputCls} />
        {portfolioError && <p id={ghost ? "mobile-website-error" : "website-error"} role="alert" className="mt-1.5 text-left font-body text-[10px] uppercase tracking-wide text-destructive">{t(portfolioError)}</p>}
      </div>
      <div>
        <label htmlFor={ghost ? "mobile-regNumber" : "regNumber"} className={labelCls}>{t("Business Registration / Tax ID")}</label>
        <input id={ghost ? "mobile-regNumber" : "regNumber"} name="regNumber" required minLength={3} maxLength={120} placeholder={t("e.g. UEN, VAT, EIN")} className={inputCls} />
      </div>
      <div>
        <span className={labelCls}>{t("Professional Certification or Portfolio File Upload (Optional)")}</span>
        <input
          ref={credentialFileRef}
          type="file"
          accept="application/pdf,image/png,image/jpeg"
          className="hidden"
          onChange={(e) => setJoinCredentialFile(e.target.files?.[0] ?? null)}
        />
        <button
          type="button"
          onClick={() => credentialFileRef.current?.click()}
          className={cn(
            "flex h-10 md:h-12 w-full items-center justify-between border border-dashed bg-transparent px-4 font-body text-[10px] uppercase tracking-widest transition-colors duration-300",
            ghost
              ? "border-background/60 text-background backdrop-blur-sm hover:border-background"
              : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
          )}
        >
          <span className="truncate">{joinCredentialFile ? joinCredentialFile.name : t("Upload certification or portfolio file")}</span>
          <Upload className="ml-3 h-3.5 w-3.5 shrink-0" />
        </button>
      </div>
      <div className="my-4 flex w-full justify-start p-0">
        <Turnstile
          language={language}
          theme={ghost ? "dark" : "light"}
          className="m-0 h-[65px] w-[300px] shrink-0 p-0"
          onVerify={setTurnstileToken}
          onExpire={() => setTurnstileToken("")}
        />
      </div>
      <button
        type="submit"
        disabled={isLoading || joinLoading || !turnstileToken}
        aria-label={isLoading ? t("Submitting application") : undefined}
        aria-busy={isLoading}
        className="flex h-10 md:h-12 w-full items-center justify-center bg-chip-affinity font-body text-[10px] font-semibold uppercase tracking-widest text-chip-affinity-foreground transition-colors hover:bg-foreground disabled:cursor-not-allowed disabled:bg-chip-affinity disabled:text-chip-affinity-foreground disabled:opacity-100"
      >
        {isLoading || joinLoading ? (
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          t("Submit Application")
        )}
      </button>
      {joinError && <p className={cn("text-center font-body text-[11px] md:text-left", ghost ? "text-background" : "text-destructive")}>{t(joinError)}</p>}
      <p className={cn("mt-4 pt-1 text-center font-body text-[11px] tracking-wide md:text-left md:text-xs", ghost ? "text-background/95" : "text-muted-foreground")}>
        {t("Already registered?")} <Link to="/trade/login" className={cn("underline underline-offset-2 transition-colors", ghost ? "text-background hover:text-background/80" : "text-foreground hover:text-foreground/80")}>{t("Sign in")}</Link>
      </p>
    </form>
  );
};

const TradeLanding = () => {
  const frenchCopy = useFrenchCopy();
  const { language, t } = usePublicLanguage();
  useEffect(() => { captureOutreachClick(); }, []);
  useEffect(() => {
    setImageIosChrome(TRADE_PROGRAM_HERO_IMAGE);
    return () => clearDarkIosChrome();
  }, []);

  // Featured Issue (AD) free-download removed from the trade area.

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const regionParam = (searchParams.get("region") || "").toLowerCase();
  const [isUKVariant, setIsUKVariant] = useState<boolean>(
    regionParam === "uk" || regionParam === "gb",
  );
  const [applicationSubmitted, setApplicationSubmitted] = useState(false);
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinCredentialFile, setJoinCredentialFile] = useState<File | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const moodboard = useMoodboardSourcing();


  // Clicking "Trade Program" in the navbar forces a clean, unsubmitted
  // application view — even when already on this page after a submission.
  const location = useLocation();
  useEffect(() => {
    const resetSignal = (location.state as { resetApplication?: number } | null)?.resetApplication;
    if (!resetSignal) return;
    localStorage.removeItem("tradeProgramApplication");
    setApplicationSubmitted(false);
    setJoinLoading(false);
    setJoinError(null);
    setJoinCredentialFile(null);
    setTurnstileToken("");
  }, [location.state]);

  const handleApplicationSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const email = ((formData.get("email") as string) || "").trim();
    const companyName = ((formData.get("company") as string) || "").trim();
    const phoneNumber = ((formData.get("phone") as string) || "").trim();
    const websiteUrl = ((formData.get("website") as string) || "").trim();
    const businessRegNumber = ((formData.get("regNumber") as string) || "").trim();
    const contactName = ((formData.get("fullName") as string) || "").replace(/\s+/g, " ").trim().slice(0, 120);
    const country = ((formData.get("country") as string) || "").trim();
    const validation = tradeApplicationSchema.safeParse({ email, companyName, phoneNumber, websiteUrl });
    if (!validation.success || businessRegNumber.length < 3 || contactName.length < 2 || !country) {
      setJoinError("Please complete all required fields with valid details.");
      return;
    }
    if (!turnstileToken) {
      setJoinError("Please complete the security check.");
      return;
    }
    setJoinLoading(true);
    setJoinError(null);
    let document: { name: string; contentType: string; data: string } | undefined;
    if (joinCredentialFile) {
      if (joinCredentialFile.size > 15 * 1024 * 1024) {
        setJoinLoading(false);
        setJoinError("The document is too large (max 15 MB).");
        return;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ""));
        reader.onerror = reject;
        reader.readAsDataURL(joinCredentialFile);
      });
      document = {
        name: joinCredentialFile.name,
        contentType: joinCredentialFile.type || "application/octet-stream",
        data: dataUrl.split(",")[1] || "",
      };
    }
    // A previously started application can only be continued with the token
    // issued to this browser at first submission.
    const tokenKey = `ma_trade_signup_token_${email.trim().toLowerCase()}`;
    const continuationToken = (() => { try { return localStorage.getItem(tokenKey) || undefined; } catch { return undefined; } })();
    const visitEntry = getVisitEntry();
    const searchOrigin = getApplicationOrigin();
    const { data: signupData, error } = await supabase.functions.invoke("trade-program-signup", {
      body: { email, completeApplication: true, source: (searchParams.get("source") || "").slice(0, 80) || applicationSourceCode(searchOrigin?.entry ?? null, searchOrigin?.returning) || undefined, intent: (searchParams.get("intent") || "").slice(0, 80) || undefined, contactName, country, companyName, phoneNumber, websiteUrl, businessRegNumber, document, "cf-turnstile-response": turnstileToken, ...(continuationToken ? { continuationToken } : {}) },
    });
    setJoinLoading(false);
    setTurnstileToken("");
    if (error) {
      setJoinError("We couldn't submit your application. Please try again.");
      return;
    }
    const issued = (signupData as { continuationToken?: string } | null)?.continuationToken;
    if (issued) { try { localStorage.setItem(tokenKey, issued); } catch { /* noop */ } }
    // Counts a newly received application once, with where this visit began.
    if (!(signupData as { alreadyReceived?: boolean } | null)?.alreadyReceived) {
      window.__lovableEvents?.track?.("project.trade_application_submitted", {
        entry_channel: visitEntry?.channel ?? "direct",
        entry_page_type: visitEntry?.pageType ?? "other",
        returning_search_visit: searchOrigin?.returning === true,
      });
    }
    setApplicationSubmitted(true);
  };


  // Overridable 3D Studio images from HeroManager
  const [studioBeforeImg, setStudioBeforeImg] = useState(studioBeforeImgFallback);
  const [studioAfterImg, setStudioAfterImg] = useState(studioAfterImgFallback);

  useEffect(() => {
    loadHeroOverrides().then(() => {
      const before = getHeroCacheEntry("landing-3d-before");
      const after = getHeroCacheEntry("landing-3d-after");
      if (before) setStudioBeforeImg(before.image_url);
      if (after) setStudioAfterImg(after.image_url);
    });
  }, []);

  // ?intent=apply (and legacy #apply/#register) deep links scroll to the application form.
  useEffect(() => {
    const hash = window.location.hash;
    if (hash === "#register" || hash === "#apply" || searchParams.get("intent") === "apply") {
      // The application form sits directly beneath the welcome heading at the top
      // of the hero; scrolling #email into the center hid "Welcome to Our Trade
      // Program" under the mobile header. Keep the top of the hero in view.
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [searchParams]);




  return (
    <>
      <SEOHead title={language === "en" ? STATIC_PAGE_HEADS.tradeProgram.title : frenchCopy("Trade Program — Maison Affluency")} description={language === "en" ? STATIC_PAGE_HEADS.tradeProgram.description : frenchCopy("Join Maison Affluency's Trade Program for architects and interior designers — exclusive pricing, dedicated advisors, custom sourcing, and insured shipping.")} />
      <Helmet>
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebPage",
          "name": "Trade Program — Maison Affluency",
          "url": "https://maisonaffluency.com/trade-program",
          "description": "Exclusive trade program for architects and interior designers offering trade pricing, dedicated client advisors, custom requests, material libraries, and consolidated insured shipping.",
          "publisher": { "@type": "Organization", "name": "Maison Affluency" },
          "mainEntity": {
            "@type": "Service",
            "name": "Maison Affluency Trade Program",
            "provider": {
              "@type": "Organization",
              "name": "Maison Affluency",
              "url": "https://maisonaffluency.com"
            },
            "description": "B2B programme for interior designers, architects, and luxury hospitality professionals. Includes trade pricing, bespoke quotations, dedicated client advisors, custom sourcing, samples & swatches, and consolidated insured shipping.",
            "areaServed": { "@type": "Place", "name": "Asia-Pacific" },
            "audience": {
              "@type": "BusinessAudience",
              "audienceType": "Interior Designers, Architects, Decorators"
            },
            "offers": {
              "@type": "Offer",
              "description": "No minimum purchase required. Commission-based trade discounts.",
              "priceCurrency": "SGD"
            }
          }
        })}</script>
      </Helmet>

      <div className="min-h-[100dvh] w-screen overflow-x-hidden scroll-smooth bg-background pb-[env(safe-area-inset-bottom)]">
        <div className="relative z-10 flex w-full min-h-[100dvh] flex-col justify-between overflow-x-hidden bg-transparent">

        {/* Full official site header (fixed) */}
        <Navigation />
        {/* Spacer reserving the fixed header's footprint */}
        <div aria-hidden className="h-[var(--mobile-nav-height)] md:h-[var(--header-h)]" />

        {/* ─── Split-screen Hero ─── */}
        <div className="relative flex min-h-[calc(100svh-6rem)] w-full flex-col md:grid md:grid-cols-12 md:min-h-[calc(100vh-var(--header-h)-136px)]">
          {/* Debug 12-column overlay (desktop only) — add ?debug-grid to the URL to show */}
          {typeof window !== "undefined" && new URLSearchParams(window.location.search).has("debug-grid") && (
            <div aria-hidden className="pointer-events-none absolute inset-0 z-[80] hidden md:grid md:grid-cols-12">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="relative border-x border-red-500/50 bg-red-500/10">
                  <span className="absolute top-1 left-1 text-[10px] font-mono text-red-600">{i + 1}</span>
                </div>
              ))}
            </div>
          )}
          {/* Left Side: title (mobile) / title + form (desktop) */}
          <div className="relative z-20 flex h-auto w-full items-center justify-center bg-background px-6 pb-10 pt-4 md:col-start-3 md:col-span-4 md:justify-start md:px-0 md:py-8">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1 }}
              className="relative w-[85%] max-w-xl text-justify md:w-full md:pr-8 md:text-left lg:pr-12"
            >
              <h1 className="text-center font-display text-xl leading-[1.15] text-foreground tracking-wide md:text-left md:text-3xl md:whitespace-normal lg:text-4xl">
                <span className="hidden md:block md:whitespace-nowrap">{t("Welcome to")}</span>
                <span className="hidden md:block md:whitespace-nowrap">{language === "id" ? <><span className="text-accent">{t("Trade Program")}</span> Kami</> : <>{t("Our")} <span className="text-accent">{t("Trade Program")}</span></>}</span>
                <span className="block whitespace-nowrap md:hidden">{t("Welcome to Our")}</span>
                <span className="mt-0.5 block whitespace-nowrap text-accent md:hidden">{t("Trade Program")}{language === "id" ? " Kami" : ""}</span>
              </h1>
              <div className="relative z-30 mx-auto mt-4 w-full bg-background py-3 md:mx-0 md:bg-transparent md:p-0">
                <HeroJoinForm
                  ghost={false}
                  submitted={applicationSubmitted}
                  joinLoading={joinLoading}
                  joinError={joinError}
                  joinCredentialFile={joinCredentialFile}
                  setJoinCredentialFile={setJoinCredentialFile}
                  handleApplicationSubmit={handleApplicationSubmit}
                  turnstileToken={turnstileToken}
                  setTurnstileToken={setTurnstileToken}
                />
              </div>
            </motion.div>
          </div>

          {/* Right Side: hero photograph (inline on mobile and desktop) */}
          <div className="relative h-[60dvh] min-h-[430px] max-h-[620px] w-full bg-background md:aspect-auto md:col-start-7 md:col-span-5 md:h-full md:min-h-0 md:max-h-none">
            <img
              src={TRADE_PROGRAM_HERO_IMAGE}
              alt={frenchCopy("Maison Affluency Trade Program")}
              className="pointer-events-none absolute inset-0 h-full w-full touch-none object-cover object-center md:object-contain md:object-center md:-translate-x-[80px]"
              data-pin-nopin="true"
            />

          </div>
        </div>


        {/* ─── Provenance Trust Strip ─── */}
        <div className="hidden w-full bg-background border-b border-border md:block">
          <p className="max-w-5xl mx-auto px-6 py-2.5 text-center font-body text-[11px] md:text-xs text-muted-foreground uppercase tracking-[0.18em]">
            {isUKVariant
              ? t("Shipping to the UK from European ateliers — France, Italy & beyond")
              : t("Shipping worldwide from European & global ateliers — France, Italy, Australia & beyond")}
          </p>
        </div>

        {/* ─── Stats Bar ─── */}
        <div className="w-full border-y border-border bg-background py-2 md:py-0">
          <div className="mx-auto grid max-w-5xl grid-cols-2 gap-0 px-4 md:grid-cols-4 md:px-0 md:divide-x md:divide-border">
            {stats.map((stat, i) => (
              <motion.div
                key={t(stat.label)}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className="flex min-h-[48px] flex-col items-center justify-center px-1 py-1.5 md:min-h-0 md:px-2 md:py-5"
              >
                <span className="font-display text-base text-foreground tracking-wide md:text-3xl">
                  {t(stat.value)}
                </span>
                <span className="mt-0.5 text-center font-body text-[8px] uppercase tracking-[0.08em] text-foreground md:mt-1 md:text-xs md:tracking-[0.15em] md:text-muted-foreground">
                  {t(stat.label)}
                </span>
              </motion.div>
            ))}
          </div>
        </div>
        <p className="w-full text-center text-[10px] text-neutral-400 font-light uppercase tracking-[0.2em] mt-6 mb-12 block">
          {t("Digital selection expanding weekly. Full physical archive available on demand.")}
        </p>

        {/* Featured Issue download banner removed — AD issue no longer offered as free download in the trade area. */}

        {/* Full Trade Program content */}
        <div className="bg-background">


        {/* ─── Intro text block ─── */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.8 }}
          className="mx-auto px-6 py-10 md:py-16 flex flex-col items-center"
        >
          <h2 className="w-[70rem] max-w-full font-display text-xl md:text-2xl lg:text-3xl text-foreground mb-6 text-center md:whitespace-nowrap">
            {t("Discover Your Exclusive Trade Benefits and Bespoke Services")}
          </h2>
          <p className="w-[70rem] max-w-full font-body text-sm md:text-base leading-relaxed text-muted-foreground text-justify">
            {t("Channeling the essence of high-end European craftsmanship and design, Maison Affluency is proud to work with leading design professionals, including architects, interior designers, and real estate developers across the Middle East and Asia Pacific regions.")}
          </p>
          <p className="w-[70rem] max-w-full font-body text-sm md:text-base leading-relaxed text-muted-foreground text-justify mt-4">
            {t("Tailored for a community of professionals who value time, quality, and commitment, Maison Affluency Trade Program unlocks a suite of exclusive benefits, specifically conceived to meet design professionals' needs and bring your creative visions to life. Whether it is creating a one-off bespoke piece or supporting you on larger-scale projects, Maison Affluency dedicated Trade Team provides customised support to deliver seamless luxury residential projects, from first contact to post-sale assistance.")}
          </p>
        </motion.div>

        {/* ─── What You Unlock — Felix sourcing preview (controls left · output right) ─── */}
        <div className="w-full bg-moodboard-cream border-y border-border">
          <div className="max-w-[1500px] mx-auto px-6 py-14 md:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 items-start">
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.8 }}
                className="min-w-0"
              >
                <p className="font-body text-xs tracking-[0.25em] uppercase text-accent mb-4">
                  {t("What You Unlock")}
                </p>
                <h2 className="font-display text-2xl md:text-3xl lg:text-4xl text-foreground mb-5 leading-tight">
                  {t("Elevate your studio workflow.")}
                </h2>
                <p className="font-body text-sm md:text-base leading-relaxed text-muted-foreground text-justify">
                  {t("Joining the Maison Affluency Trade Program gives you exclusive pricing, dedicated logistical support, and immediate access to Felix.")}
                </p>
                <p className="font-body text-sm leading-relaxed text-muted-foreground text-justify mt-4">
                  {t("Felix is our proprietary AI curation copilot built natively into your trade dashboard. Upload a mood board, and Felix will instantly cross-reference our global inventory to source matching masterworks, calculate trade margins, and generate bespoke PDF client presentations in seconds.")}
                </p>
                <p className="font-body text-sm leading-relaxed text-muted-foreground text-justify mt-3">
                  {t("Tailor your studio experience: Felix can be renamed to whatever suits your firm's culture.")}
                </p>
                <MoodboardControls mb={moodboard} embedded />
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: "-50px" }}
                transition={{ duration: 0.8, delay: 0.15 }}
                className="min-w-0 lg:col-span-2 rounded-[4px] border border-border/60 bg-card p-4 md:p-6"
              >
                <div className="flex items-center gap-3 mb-4">
                  <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-accent/10 text-accent">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <p className="font-body text-[10px] uppercase tracking-[0.18em] text-[hsl(var(--gold))]">
                    {t("Felix · AI Curatorial Guide")}
                  </p>
                </div>
                <h3 className="font-display text-xl md:text-2xl italic text-foreground mb-5">
                  {t("Meet Felix: Your Digital Studio Assistant")}
                </h3>
                <MoodboardResults mb={moodboard} embedded />
              </motion.div>
            </div>
          </div>
        </div>

        {/* ─── Mobile: Accordion | Desktop: 50/50 split ─── */}

        {/* Mobile accordion */}
        <MobileBenefitsCarousel benefits={benefits} />

        {/* Desktop: alternating 50/50 split — same container rhythm as navbar + Felix section */}
        <div className="hidden md:block max-w-[1500px] mx-auto px-6 py-8">
          {benefits.map((benefit, index) => {
            const isEven = index % 2 === 0;
            return (
              <div
                key={index}
                className={`flex ${isEven ? "flex-row" : "flex-row-reverse"} gap-8 lg:gap-12 mb-12 last:mb-0 rounded-sm overflow-hidden`}
              >
                <div className="flex-1 min-w-0 aspect-[4/3] overflow-hidden relative">
                  <img
                    src={benefit.image}
                    alt={t(benefit.title)}
                    className={`w-full h-full object-cover ${benefit.objectPosition ? `object-${benefit.objectPosition}` : 'object-bottom'}`}
                    loading="lazy"
                    decoding="async"
                    data-pin-nopin="true"
                  />
                </div>
                <motion.div
                  initial={{ opacity: 0, x: isEven ? 40 : -40 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: "-50px" }}
                  transition={{ duration: 0.8 }}
                  className="flex-1 min-w-0 flex flex-col justify-center items-start text-left py-12"
                >
                  <p className="font-body text-xs tracking-[0.25em] uppercase text-accent mb-8">{t("Trade Program Benefits")}</p>
                  <h2 className="font-display text-xl lg:text-2xl text-foreground mb-4">
                    {t(benefit.title)}
                  </h2>
                  <p className="font-body text-base leading-relaxed text-muted-foreground text-justify">
                    {t(benefit.description)}
                  </p>
                </motion.div>
              </div>
            );
          })}
        </div>

        {/* ─── Designers & Ateliers Banner ─── */}
        <div className="w-full bg-muted/30 border-y border-border">
          <div className="max-w-6xl mx-auto px-6 md:px-12 py-14 md:py-20">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7 }}
              className="text-center mb-8 md:mb-10"
            >
              <p className="font-body text-xs tracking-[0.25em] uppercase text-accent mb-4">{t("Our Curated Network")}</p>
              <h2 className="font-display text-2xl md:text-3xl text-foreground mb-3">
                {t("Designers & Ateliers Library")}
              </h2>
              <p className="font-body text-sm text-muted-foreground max-w-lg mx-auto">
                {t("Browse our curated directory of exceptional designers and specialist workshops from around the world.")}
              </p>
            </motion.div>

            <Link to="/trade/designers" className="block group">
              <div className="relative rounded-sm overflow-hidden aspect-[21/9] md:aspect-[3/1]">
                <img
                  src={cloudinaryUrl("v1773838925/1_6Jp3vJWe7VFlFHZ9WhSJng_u6ai93", { width: 1600, height: 600, quality: "auto:good", crop: "fill", gravity: "auto" })}
                  alt={t("Designers & Ateliers Library")}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-foreground/50 via-foreground/15 to-transparent" />
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                  <div className="flex items-center gap-4 md:gap-8 mb-4">
                    <div>
                      <p className="font-display text-3xl md:text-5xl text-background drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)]">32</p>
                      <p className="font-body text-[10px] md:text-xs tracking-[0.2em] uppercase text-background/80">{t("Ateliers")}</p>
                    </div>
                    <div className="w-px h-10 md:h-14 bg-background/30" />
                    <div>
                      <p className="font-display text-3xl md:text-5xl text-background drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)]">274</p>
                      <p className="font-body text-[10px] md:text-xs tracking-[0.2em] uppercase text-background/80">{t("Designers")}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-2 bg-background/15 backdrop-blur-sm border border-background/30 text-background px-5 py-2.5 font-body text-xs uppercase tracking-wider rounded-full shadow-[0_4px_20px_rgba(0,0,0,0.15)]">
                    {t("Explore the Library")}
                  </span>
                </div>
              </div>
            </Link>
          </div>
        </div>

        {/* ─── 3D Studio Showcase ─── */}
        <div className="w-full relative overflow-hidden">
          {/* Full-bleed background image */}
          <div className="absolute inset-0">
            <img
              src={optimizeImageUrl(studioAfterImg, "f_auto,q_auto,w_1600,c_limit")}
              alt=""
              className="w-full h-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-foreground/20" />
          </div>
          <div className="relative max-w-6xl mx-auto px-6 md:px-12 py-16 md:py-24">
            <div className="border border-accent/30 rounded-sm bg-foreground/20 backdrop-blur-md px-6 md:px-12 py-12 md:py-16">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7 }}
              className="text-center mb-12 md:mb-16"
            >
              <p className="font-body text-sm md:text-base tracking-[0.3em] uppercase text-[hsl(var(--gold))] mb-6 font-bold drop-shadow-[0_0_12px_hsl(var(--gold)/0.5)]">{t("Exclusive Tool")}</p>
              <h2 className="font-display text-2xl md:text-4xl lg:text-5xl text-background mb-5">
                {t("From Floor Plan to Furnished")}
              </h2>
              <p className="font-body text-sm md:text-base leading-relaxed text-background/70 max-w-2xl mx-auto">
                {t("Upload your architectural drawings and watch them transform into fully furnished 3D visualisations, featuring products from our curated portfolio. A first-of-its-kind tool for design professionals.")}
              </p>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 items-center">
              <motion.div
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, delay: 0.1 }}
                className="relative"
              >
                <p className="font-body text-[10px] tracking-[0.2em] uppercase text-background mb-3">{t("Your Drawing")}</p>
                <div className="aspect-[4/3] rounded-sm overflow-hidden border border-background/10">
                  <img
                    src={optimizeImageUrl(studioBeforeImg, "f_auto,q_auto,w_900,c_limit")}
                    alt={frenchCopy("Architectural floor plan sketch")}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, x: 30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, delay: 0.3 }}
                className="relative"
              >
                <p className="font-body text-[10px] tracking-[0.2em] uppercase text-background mb-3">{t("3D Studio Result")}</p>
                <div className="aspect-[4/3] rounded-sm overflow-hidden border border-background/10">
                  <img
                    src={optimizeImageUrl(studioAfterImg, "f_auto,q_auto,w_900,c_limit")}
                    alt={frenchCopy("3D furnished room visualization")}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.5 }}
              className="text-center mt-10 md:mt-14"
            >
              <div className="flex flex-wrap justify-center gap-8 md:gap-14 font-body text-xs tracking-wider uppercase text-background">
                <span>{t("AI-Powered Rendering")}</span>
                <span>{t("Up to 10 Products")}</span>
                <span>{t("Before / After Comparison")}</span>
              </div>
            </motion.div>
            </div>
          </div>
        </div>

        {/* ─── Testimonials ─── */}
        <div className="w-full bg-muted/30 border-y border-border">
          <div className="max-w-6xl mx-auto px-6 md:px-12 py-14 md:py-20">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7 }}
              className="text-center mb-10 md:mb-14"
            >
              <h2 className="font-display text-2xl md:text-3xl text-foreground mb-3">
                {t("Trusted by Design Professionals")}
              </h2>
              <p className="font-body text-sm text-muted-foreground mx-auto">
                {t("Hear from architects and interior designers who rely on our trade program for their projects.")}
              </p>
            </motion.div>

            <MobileTestimonials
              testimonials={
                isUKVariant
                  ? [
                      {
                        quote:
                          "Sourcing French and Italian ateliers from London used to mean weeks of phone calls and conflicting freight quotes. Maison Affluency consolidates everything — pricing, lead times, customs, delivery — into one clear quotation. It has genuinely changed how we specify on our UK projects.",
                        name: "Studio Principal",
                        title: "Interior Architecture Practice",
                        location: "London, United Kingdom",
                      },
                      ...testimonials,
                    ]
                  : testimonials
              }
            />
          </div>
        </div>

        {/* ─── How It Works ─── */}
        <div className="w-full bg-background">
        <div className="max-w-4xl mx-auto px-6 md:px-12 py-14 md:py-20">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="text-center mb-10 md:mb-14"
          >
            <h2 className="font-display text-2xl md:text-3xl text-foreground mb-3">
              {t("How It Works")}
            </h2>
            <p className="font-body text-sm text-muted-foreground max-w-lg mx-auto">
              {t("Getting started takes less than five minutes.")}
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
            {[
              { step: "01", title: "Apply Online", desc: "Complete a short application with your company credentials and professional background." },
              { step: "02", title: "Get Approved", desc: "Get verified instantly — our automated system reviews global design credentials in real time and activates your trade account." },
              { step: "03", title: "Start Sourcing", desc: "Access trade pricing, request bespoke quotations, and work directly with your dedicated advisor." },
            ].map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.15 }}
                className="text-center"
              >
                <span className="font-display text-3xl md:text-4xl text-accent/40 tracking-wider">
                  {item.step}
                </span>
                <h3 className="font-display text-base md:text-lg text-foreground mt-3 mb-2">
                  {t(item.title)}
                </h3>
                <p className="font-body text-sm leading-relaxed text-muted-foreground">
                  {t(item.desc)}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
        </div>

        {/* ─── Shipping Terms Explainer (DDP vs DAP, destination-aware) ─── */}
        <ShippingTermsExplainer />

        {/* ─── Final CTA ─── */}
        <div className="w-full relative overflow-hidden">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url('${TRADE_PROGRAM_CTA_IMAGE}')` }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/40 to-black/60" />
          <motion.div
            initial={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="relative z-10 max-w-3xl mx-auto px-8 pt-16 pb-[max(4rem,env(safe-area-inset-bottom)+3rem)] md:py-24 text-center"
          >
            <h2 className="font-display text-2xl md:text-3xl text-white mb-5">
              {t("Ready to Get Started?")}
            </h2>
            <p className="font-body text-sm md:text-base text-white mb-10 max-w-xl mx-auto leading-relaxed font-medium">
              {t("Join a community of architects and interior designers who trust Maison Affluency for their most ambitious projects.")}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
              <button
                onClick={() => { window.scrollTo({ top: 0, behavior: "smooth" }); window.setTimeout(() => (document.getElementById("email") ?? document.getElementById("mobile-email"))?.focus({ preventScroll: true }), 500); }}
                className="inline-flex items-center px-8 py-3 bg-[hsl(var(--gold))] hover:bg-[hsl(var(--gold)/0.9)] text-white border border-[hsl(var(--gold))] font-body text-xs uppercase tracking-[0.2em] rounded-none transition-all duration-300 font-bold min-w-[160px] justify-center"
              >
                {t("Apply Now")}
              </button>
              <p className="font-body text-sm text-white font-medium">
                {t("Already a member?")}{" "}
                <Link to="/trade/login" className="text-white underline underline-offset-4 hover:text-white/90 transition-colors font-bold">
                  {t("Sign in")}
                </Link>
              </p>
            </div>
          </motion.div>
        </div>
        </div>
        </div>
      </div>
    </>
  );
};

export default TradeLanding;
