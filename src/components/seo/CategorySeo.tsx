import { Helmet } from "react-helmet-async";
import { categoryHeadData } from "@/lib/categoryHead";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { useLocation } from "@/lib/router-compat";

interface Props {
  category: string;
  subcategory: string | null;
  categorySlug: string;
  subcategorySlug?: string | null;
}

/**
 * SEO + OG metadata for /products-category/:category[/:subcategory] routes.
 * Mounted inside CategoryRoute so it overrides the Index page's <Helmet>
 * (react-helmet-async resolves to the most recently mounted matching tag).
 */
export default function CategorySeo({ category, subcategory, categorySlug, subcategorySlug }: Props) {
  const { language, t } = usePublicLanguage();
  const path = subcategorySlug
    ? `/products-category/${categorySlug}/${subcategorySlug}`
    : `/products-category/${categorySlug}`;
  const location = useLocation();
  const canonical = `https://www.maisonaffluency.com${location.pathname}`;
  const englishHead = categoryHeadData(category, subcategory, path);
  const label = subcategory || category;
  const title = language === "zh-CN" || language === "id" ? `${t(label)} — Maison Affluency` : englishHead.title;
  const description = language === "zh-CN"
    ? subcategory
      ? `探索 Maison Affluency ${t(category)}系列中的精选${t(subcategory)}，汇集设计师与工坊的收藏级作品。`
      : `探索 Maison Affluency 精选${t(category)}，汇集国际知名设计师与工坊的收藏级作品。`
    : language === "id"
      ? subcategory
        ? `Jelajahi ${t(subcategory)} pilihan dari koleksi ${t(category)} Maison Affluency, karya desainer dan atelier terkemuka.`
        : `Temukan ${t(category)} koleksi dari desainer dan atelier ternama dunia di Maison Affluency.`
      : englishHead.description;

  const collectionLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    description,
    inLanguage: language,
    url: canonical,
    isPartOf: { "@type": "WebSite", name: "Maison Affluency", url: "https://www.maisonaffluency.com" },
  };

  const crumbsLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: t("Home"), item: "https://www.maisonaffluency.com" },
      { "@type": "ListItem", position: 2, name: t(category), item: `https://www.maisonaffluency.com/products-category/${categorySlug}` },
      ...(subcategory && subcategorySlug
        ? [{ "@type": "ListItem", position: 3, name: t(subcategory), item: canonical }]
        : []),
    ],
  };

  return (
    <Helmet>
      <title>{title}</title>
      <meta data-public-localized="true" name="description" content={description} />
      <meta data-public-localized="true" property="og:title" content={title} />
      <meta data-public-localized="true" property="og:description" content={description} />
      <meta data-public-localized="true" name="twitter:title" content={title} />
      <meta data-public-localized="true" name="twitter:description" content={description} />
      <script type="application/ld+json">{JSON.stringify(collectionLd)}</script>
      <script type="application/ld+json">{JSON.stringify(crumbsLd)}</script>
    </Helmet>
  );
}
