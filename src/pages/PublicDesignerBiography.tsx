import { useEffect } from "react";
import { useParams, Link, Navigate, useNavigate, useLocation } from "@/lib/router-compat";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, X } from "lucide-react";
import { designerBrowsePath } from "@/lib/tradeBrowsing";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import EditorialBiographyColumns from "@/components/EditorialBiographyColumns";
import HeritageSlider from "@/components/HeritageSlider";
import { useHeritageSlides } from "@/hooks/useHeritageSlides";
import { useDesigner } from "@/hooks/useDesigner";
import { useAuth } from "@/hooks/useAuth";
import { DotCircleLoader, PageLoader } from "@/components/ui/dot-circle-loader";
import NotFound from "@/pages/NotFound";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { useDesignerContentTranslation } from "@/hooks/useDesignerContentTranslation";

function displayName(name: string): string {
  if (name.includes(" - ")) {
    const [brand] = name.split(" - ");
    return brand.trim();
  }
  return name;
}

export default function PublicDesignerBiography() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const { language, t } = usePublicLanguage();
  const navigate = useNavigate();
  const insideTrade = useLocation().pathname.startsWith("/trade/");
  const profileHref = designerBrowsePath(slug || "", insideTrade);
  const isTradeUser = !!user;
  const { data: designer, isLoading } = useDesigner(slug, { includeTradeOnly: isTradeUser });
  const { data: heritageSlides = [] } = useHeritageSlides(designer?.id);
  const { content: localizedContent, isLoading: translationLoading } = useDesignerContentTranslation(designer);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (isLoading) {
    return (
      <PageLoader />
    );
  }

  if (!designer) return <NotFound />;

  const name = displayName(designer.name);
  const biography = localizedContent.biography;
  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{language === "zh-CN" ? `${name} — 完整设计师档案 | Maison Affluency` : `${name} — Portrait | Maison Affluency`}</title>
        <meta data-public-localized="true"
          name="description"
          content={language === "zh-CN" ? `${name} 的完整档案：发展历程、工艺与工作室的设计理念。` : `The full portrait of ${name}: history, craftsmanship and the studio's design philosophy.`}
        />
        <meta data-public-localized="true" property="og:title" content={language === "zh-CN" ? `${name} — 完整设计师档案 | Maison Affluency` : `${name} — Portrait | Maison Affluency`} />
        <meta data-public-localized="true" property="og:description" content={language === "zh-CN" ? `${name} 的完整档案：发展历程、工艺与工作室的设计理念。` : `The full portrait of ${name}: history, craftsmanship and the studio's design philosophy.`} />
        <meta data-public-localized="true" name="twitter:title" content={language === "zh-CN" ? `${name} — 完整设计师档案 | Maison Affluency` : `${name} — Portrait | Maison Affluency`} />
        <meta data-public-localized="true" name="twitter:description" content={language === "zh-CN" ? `${name} 的完整档案：发展历程、工艺与工作室的设计理念。` : `The full portrait of ${name}: history, craftsmanship and the studio's design philosophy.`} />
      </Helmet>

      {!insideTrade && <Navigation />}

      {/* Permanent understated sticky close control */}
      <button
        type="button"
        onClick={() => navigate(profileHref)}
        className="fixed top-[calc(var(--mobile-nav-height,6rem)+20px)] right-4 md:top-[calc(var(--header-h)+24px)] md:right-6 z-50 inline-flex items-center gap-2 font-body text-[10px] md:text-[11px] uppercase tracking-[0.3em] text-foreground/55 hover:text-foreground transition-colors duration-300"
        aria-label={t("Close portrait")}
      >
        <X className="h-3 w-3 md:h-3.5 md:w-3.5" strokeWidth={1.25} />
        <span className="hidden md:inline">{t("Close")}</span>
      </button>

      <main className="pt-[var(--mobile-nav-height,6rem)] md:pt-[var(--header-h)] mb-16 md:mb-24">
        {/* Editorial masthead */}
        <header className="mx-auto w-full max-w-6xl px-6 pt-5 pb-2 md:pt-6 md:pb-3">
          <Link
            to={profileHref}
            className="group inline-flex items-center gap-3 font-body text-[10px] md:text-[11px] uppercase tracking-[0.22em] text-foreground/60 hover:text-foreground transition-colors duration-300"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-x-1" strokeWidth={1.25} />
            <span>{language === "zh-CN" ? `返回 ${name}` : <>{language === "fr" ? "Retour à" : language === "id" ? "Kembali ke" : "Back to"} {name}</>}</span>
          </Link>

          <h1 className="mt-3 font-display text-4xl md:text-6xl leading-[1.05] tracking-[-0.01em] text-foreground">
            {name}
          </h1>
          <p className="mt-1 font-body text-[10px] md:text-[11px] uppercase tracking-[0.32em] text-foreground/60">
            {t("The Full Portrait")}
          </p>
        </header>


        {translationLoading ? (
          <div className="flex min-h-40 items-center justify-center bg-cream"><DotCircleLoader size="md" /></div>
        ) : biography ? (
          <EditorialBiographyColumns
            containerClassName="mx-auto w-full max-w-6xl px-6 pt-2 md:pt-3"
            biography={biography}
            biographyImages={designer.biography_images || []}
            designerName={designer.name}
            collectionCtaHref={`${profileHref}?section=picks`}
            collectionCtaLabel={t("Discover the Collection")}
            closePortraitLabel={t("Close Portrait")}
            onClosePortrait={() => navigate(profileHref)}
            footer={
              <div className="h-auto">
                {designer.hero_photo_credit && (
                  <p className="mb-4 font-body text-[10px] uppercase tracking-[0.15em] text-foreground/40">
                    {t("Photo:")} {designer.hero_photo_credit}
                  </p>
                )}
              </div>
            }
          />
        ) : (
          <div className="bg-cream">
            <div className="mx-auto max-w-[1400px] px-6 md:px-[6vw] py-16">
              <p className="max-w-[600px] font-body text-[15px] leading-[1.85] text-foreground/70">
                {language === "zh-CN" ? `${name} 的完整档案正在撰写中。` : <>{language === "id" ? <>Profil lengkap {name} sedang ditulis.</> : language === "fr" ? <>Le portrait complet de {name} est en cours de rédaction.</> : <>The full portrait for {name} is being written.</>}</>}
              </p>
            </div>
          </div>
        )}

        {heritageSlides.length > 0 && (
          <section className="mx-auto w-full max-w-6xl px-6 pt-0 pb-10 md:pb-14">
            <HeritageSlider slides={heritageSlides} />
          </section>
        )}

      </main>

      {/* Trade program CTA */}
      {!insideTrade && <section className="bg-background py-16 md:py-24 border-t border-border">
        <div className="mx-auto max-w-6xl px-6 text-center">
          <p className="font-display text-xl md:text-2xl text-foreground/80">
            {t("Interested in pieces from this collection?")}
          </p>
          <Link
            to="/trade-program"
            className="mt-6 inline-block font-body text-xs md:text-sm uppercase tracking-wider text-foreground hover:text-accent transition-colors duration-300"
          >
            {t("Join Our Trade Program →")}
          </Link>

        </div>
      </section>}

      {!insideTrade && <Footer />}
    </div>
  );
}
