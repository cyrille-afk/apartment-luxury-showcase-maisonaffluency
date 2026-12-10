import taxonomy from "../src/data/productTaxonomy.json" with { type: "json" };

// Sign-in is an indexable public landing; registration redirects to the
// application page, and password recovery must never be indexed.
export const accountSitemapRoutes = [{ loc: "/trade/login", changefreq: "monthly", priority: "0.5" }];

// French and Chinese legal translations share these English addresses;
// Indonesian counterparts are derived by indonesianSitemapRoutes below.
// Omit lastmod: no authoritative content-revision timestamp is maintained here.
export const legalSitemapRoutes = ["/terms", "/privacy"]
  .map((loc) => ({ loc, changefreq: "yearly", priority: "0.3" }));

export const sitemapSlug = (label) => label.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

export function categorySitemapRoutes() {
  return taxonomy.categories.flatMap((category) => {
    const loc = `/products-category/${sitemapSlug(category)}`;
    return [loc, ...(taxonomy.subcategories[category] || []).map((sub) => `${loc}/${sitemapSlug(sub)}`)]
      .map((loc) => ({ loc, changefreq: "weekly", priority: "0.7" }));
  });
}

export function chineseSitemapRoutes(routes) {
  return routes.filter(({ loc }) => loc === "/" || loc === "/designers" || loc === "/new-in" || loc === "/gallery"
    || /^\/designers\/[^/]+(?:\/[^/]+)?$/.test(loc)
    || /^\/products\/[^/]+$/.test(loc)
    || /^\/products-category\/[^/]+(?:\/[^/]+)?$/.test(loc))
    .map(({ loc, changefreq, priority }) => ({ loc: loc === "/" ? "/zh" : `/zh${loc}`, changefreq, priority }));
}

const isCataloguePage = (loc) => loc === "/" || loc === "/designers" || loc === "/new-in" || loc === "/gallery"
  || /^\/designers\/[^/]+(?:\/[^/]+)?$/.test(loc)
  || /^\/products\/[^/]+$/.test(loc)
  || /^\/products-category\/[^/]+(?:\/[^/]+)?$/.test(loc);

/** Indonesian addresses: the Chinese catalogue set plus translated editorial, legal and Trade Program pages. */
export function indonesianSitemapRoutes(routes) {
  return routes.filter(({ loc }) => isCataloguePage(loc)
    || ["/journal", "/terms", "/privacy", "/trade-program", "/contact"].includes(loc)
    || /^\/journal\/[^/]+$/.test(loc))
    .map(({ loc, changefreq, priority }) => ({ loc: loc === "/" ? "/id" : `/id${loc}`, changefreq, priority }));
}

/** A query failure must abort generation, never silently drop a content family. */
export async function readSitemapPages(queryPage, pageSize = 250) {
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await queryPage(from, from + pageSize - 1);
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Sitemap query returned no confirmed rows");
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}