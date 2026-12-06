import { categoryFromSlug, subcategoryFromSlugs } from "./categorySlugs";
import { buildPageHead } from "./pageHead";
import { seoDescription, seoTitle } from "./seoText";
import { getCategoryHero } from "@/constants/categoryHeroes";
import { toOgImage } from "./ogImage";
import { translatePublicText, type PublicLanguage } from "./publicLanguage";

export function categoryHeadData(category: string, subcategory: string | null, path: string) {
  const label = subcategory || category;
  return {
    title: seoTitle(label),
    description: seoDescription(null, subcategory
      ? `Explore curated ${subcategory.toLowerCase()} from designers and ateliers in Maison Affluency's collectible ${category.toLowerCase()} collection.`
      : `Discover collectible ${category.toLowerCase()} from world-renowned designers and ateliers at Maison Affluency.`),
    path,
    image: toOgImage(getCategoryHero(category, subcategory).image),
  };
}

export function buildCategoryHead(categorySlug: string, subcategorySlug?: string, language: PublicLanguage = "en") {
  const category = categoryFromSlug(categorySlug);
  const sub = subcategorySlug ? subcategoryFromSlugs(categorySlug, subcategorySlug) : null;
  if (!category || (subcategorySlug && !sub)) {
    return { meta: [{ title: "Collection not found — Maison Affluency" }, { name: "robots", content: "noindex, nofollow" }] };
  }
  const path = `/products-category/${categorySlug}${subcategorySlug ? `/${subcategorySlug}` : ""}`;
  const data = categoryHeadData(category, sub?.subcategory || null, path);
  if (language === "en") return buildPageHead(data);
  const t = (text: string) => translatePublicText(language, text);
  const head = buildPageHead({ ...data, path: `/zh${path}`,
    title: `${t(sub?.subcategory || category)} — Maison Affluency`,
    description: sub
      ? `探索 Maison Affluency ${t(category)}系列中的精选${t(sub.subcategory)}，汇集设计师与工坊的收藏级作品。`
      : `探索 Maison Affluency 精选${t(category)}，汇集国际知名设计师与工坊的收藏级作品。`,
  });
  return { ...head, meta: [...head.meta, { property: "og:locale", content: "zh_CN" }, { httpEquiv: "Content-Language", content: "zh-CN" }] };
}