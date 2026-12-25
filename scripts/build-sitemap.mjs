#!/usr/bin/env node
/**
 * Post-build sitemap generator: emit dist/sitemap.xml containing every
 * public indexable route — all prerendered shells plus additional public
 * pages (studios, trade products, etc.).
 *
 * This guarantees that the sitemap is always in sync with what was actually
 * prerendered, because it runs immediately after prerender-routes.mjs and
 * derives routes from the same source-of-truth queries.
 *
 * The sitemap points to canonical URLs on https://maisonaffluency.com.
 */
import { writeFile, mkdir, readFile } from "node:fs/promises";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { designerImageAlt, pieceGalleryImageAlt, pieceImageAlt } from "./image-alt.mjs";
import { accountSitemapRoutes, legalSitemapRoutes, categorySitemapRoutes, chineseSitemapRoutes, indonesianSitemapRoutes, readSitemapPages } from "./sitemap-data.mjs";

const ROOT = process.cwd();

// Load .env manually (Node doesn't do this automatically; Vite does for client bundle only)
try {
  const envText = await readFile(path.join(ROOT, ".env"), "utf8");
  for (const line of envText.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
} catch {
  // .env not present in some environments — fall back to process.env
}
// TanStack Start serves static files from dist/client; fall back to dist for older layouts.
const DIST = fs.existsSync(path.join(ROOT, "dist", "client")) ? path.join(ROOT, "dist", "client") : path.join(ROOT, "dist");
// Single global production origin. Every <loc> in the tree is built from this
// exact prefix — never a relative path, never a staging/preview host, always non-www.
const BASE_URL = "https://maisonaffluency.com";

// ----- Domain lock ----------------------------------------------------------
// A sitemap may only ever be generated for the production domain. If the build
// is running for a staging/preview/development target (any *.lovable.app
// branch, a Netlify/Vercel preview, or a local dev build), emit an EMPTY
// urlset so a preview deployment can never feed Google a tree of URLs that
// will 404 once the sandbox rotates.
const DEPLOY_TARGET = (
  process.env.SITEMAP_SITE_URL ||
  process.env.PUBLIC_SITE_URL ||
  process.env.DEPLOY_PRIME_URL ||
  process.env.DEPLOY_URL ||
  process.env.URL ||
  process.env.VERCEL_URL ||
  ""
).toLowerCase();

const IS_NON_PRODUCTION_TARGET =
  DEPLOY_TARGET !== "" &&
  !/(^|\/\/|\.)maisonaffluency\.com(\/|$)/.test(DEPLOY_TARGET);
// Guardrail: the live catalogue is ~1,000 URLs. Anything far below that means a
// failed/partial query, not a genuinely shrunken catalogue.
const MIN_DYNAMIC_ROUTES = Number(process.env.SITEMAP_MIN_ROUTES ?? 300);

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY;

// ----- Static routes (must match prerender-routes.mjs exactly) -------------

const STATIC_ROUTES = [
  { loc: "/", changefreq: "weekly", priority: "1.0" },
  { loc: "/designers", changefreq: "weekly", priority: "0.9" },
  // /collectibles is trade-gated during soft launch — omit from sitemap.
  { loc: "/gallery", changefreq: "monthly", priority: "0.8" },
  { loc: "/journal", changefreq: "weekly", priority: "0.9" },
  { loc: "/contact", changefreq: "monthly", priority: "0.7" },
  { loc: "/trade-program", changefreq: "monthly", priority: "0.8" },
  ...legalSitemapRoutes,
  ...accountSitemapRoutes,
  { loc: "/trade/spec-sheet", changefreq: "weekly", priority: "0.8" },
  { loc: "/new-in", changefreq: "weekly", priority: "0.9" },
  { loc: "/apartment-tour", changefreq: "monthly", priority: "0.8" },
  { loc: "/studios", changefreq: "weekly", priority: "0.8" },
  ...categorySitemapRoutes(),
];

// ----- XML helpers ----------------------------------------------------------

const escapeXml = (s) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

// Hard guard: a route must be a clean, absolute-from-root canonical path with
// no host, no protocol, no query and no trailing slash. Anything else would
// emit a URL that bounces through a redirect (or points off-domain).
function assertCanonicalPath(loc) {
  if (typeof loc !== "string" || !loc.startsWith("/")) {
    throw new Error(`[sitemap] non-canonical route (must start with "/"): ${loc}`);
  }
  if (/^\/\//.test(loc) || /https?:/i.test(loc) || /lovable\.app/i.test(loc)) {
    throw new Error(`[sitemap] route must not carry a host or protocol: ${loc}`);
  }
  if (loc.length > 1 && loc.endsWith("/")) {
    throw new Error(`[sitemap] route must not end with a trailing slash: ${loc}`);
  }
  return loc;
}

// Google image sitemap extension. Google reads <image:loc>; <image:title>
// carries the same curatorial description the page uses as alt text.
const IMAGE_NS = "http://www.google.com/schemas/sitemap-image/1.1";
const MAX_IMAGES_PER_URL = 1000;

/** Distinct absolute https photos for one page, each with its description. */
function pageImages(urls, titleFor) {
  const seen = new Set();
  const images = [];
  for (const url of urls) {
    if (typeof url !== "string" || !/^https:\/\//i.test(url) || /\.(mp4|webm|mov)(\?|$)/i.test(url) || seen.has(url)) continue;
    seen.add(url);
    images.push({ loc: url, title: titleFor(images.length) });
    if (images.length >= MAX_IMAGES_PER_URL) break;
  }
  return images;
}

function imageEntries(images) {
  return (images || []).map((image) => `
    <image:image>
      <image:loc>${escapeXml(image.loc)}</image:loc>
      <image:title>${escapeXml(image.title)}</image:title>
    </image:image>`).join("");
}

function urlEntry(loc, lastmod, changefreq, priority, images) {
  const path = assertCanonicalPath(loc);
  return `  <url>
    <loc>${BASE_URL}${escapeXml(path)}</loc>${
      lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ""
    }
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>${imageEntries(images)}
  </url>`;
}

// ----- Dynamic route loaders ------------------------------------------------

async function loadDynamicRoutes() {
  const routes = [];
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error(
      "Supabase env vars missing — refusing to emit a sitemap without live records."
    );
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false },
  });

  // Designers (same filter as prerender-routes.mjs)
  try {
    const data = await readSitemapPages((from, to) => supabase
      .from("designers")
      .select("slug, updated_at, name, hero_image_url, wide_hero_image_url, image_url")
      .eq("is_published", true)
      .eq("trade_only", false)
      .not("slug", "is", null).order("slug").range(from, to));
    for (const d of data ?? []) {
      if (!d.slug) continue;
      routes.push({
        loc: `/designers/${d.slug}`,
        lastmod: (d.updated_at ?? "").split("T")[0],
        changefreq: "monthly",
        priority: "0.7",
        images: pageImages([d.hero_image_url, d.wide_hero_image_url, d.image_url], () => designerImageAlt(d.name)),
      });
    }
    console.log(`[sitemap] designers: ${data?.length ?? 0}`);
  } catch (err) {
    throw new Error(`[sitemap] designers query failed: ${err?.message ?? err}`);
  }

  // Journal articles (same filter as prerender-routes.mjs)
  try {
    const data = await readSitemapPages((from, to) => supabase
      .from("journal_articles")
      .select("slug, updated_at")
      .eq("is_published", true)
      .not("published_at", "is", null)
      .not("slug", "is", null).order("slug").range(from, to));
    for (const a of data ?? []) {
      if (!a.slug) continue;
      routes.push({
        loc: `/journal/${a.slug}`,
        lastmod: (a.updated_at ?? "").split("T")[0],
        changefreq: "monthly",
        priority: "0.7",
      });
    }
    console.log(`[sitemap] journal: ${data?.length ?? 0}`);
  } catch (err) {
    throw new Error(`[sitemap] journal query failed: ${err?.message ?? err}`);
  }

  // Studios (public directory pages, not prerendered but indexable)
  try {
    const data = await readSitemapPages((from, to) => supabase
      .from("featured_studios_public")
      .select("slug, updated_at")
      .eq("is_published", true)
      .not("slug", "is", null).order("slug").range(from, to));
    for (const s of data ?? []) {
      if (!s.slug) continue;
      routes.push({
        loc: `/studios/${s.slug}`,
        lastmod: (s.updated_at ?? "").split("T")[0],
        changefreq: "monthly",
        priority: "0.7",
      });
    }
    console.log(`[sitemap] studios: ${data?.length ?? 0}`);
  } catch (err) {
    throw new Error(`[sitemap] studios query failed: ${err?.message ?? err}`);
  }

  // Trade products (public "Price upon Request" pages)
  // Read from a sitemap-only projection. The source trade_products table is
  // intentionally protected by RLS, so public builds must not query it directly.
  try {
    const products = [];
    // Small pages + id-only ordering: sorting the view by updated_at is heavy
    // enough to hit the server statement timeout on larger catalogues.
    const pageSize = 250;
    for (let from = 0; ; from += pageSize) {
      let data = null;
      let lastError = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const res = await supabase
          .from("sitemap_products")
          .select("id, updated_at")
          .order("id", { ascending: true })
          .range(from, from + pageSize - 1);
        if (!res.error) {
          data = res.data;
          lastError = null;
          break;
        }
        lastError = res.error;
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      }
      if (lastError) throw lastError;
      products.push(...(data ?? []));
      if (!data || data.length < pageSize) break;
    }

    for (const p of products) {
      if (!p.id) continue;
      routes.push({
        loc: `/product/${p.id}`,
        lastmod: (p.updated_at ?? "").split("T")[0],
        changefreq: "weekly",
        priority: "0.6",
      });
    }
    console.log(`[sitemap] products: ${products.length}`);
  } catch (err) {
    throw new Error(`[sitemap] products query failed: ${err?.message ?? err}`);
  }

  // Canonical slug-based product pages use only the public pick projection and
  // published maker credits, never protected pricing or profile data.
  const { data: credits, error: creditsError } = await supabase.rpc("public_catalog_designer_credits");
  if (creditsError) throw creditsError;
  const makers = new Map((credits || []).map((maker) => [maker.id, maker.slug]));
  const makerNames = new Map((credits || []).map((maker) => [maker.id, maker.display_name || maker.name]));
  const picks = await readSitemapPages((from, to) => supabase
    .from("designer_curator_picks_public").select("id, slug, designer_id, title, materials, category, subcategory, image_url, hover_image_url, gallery_images")
    .not("slug", "is", null).order("id").range(from, to));
  for (const pick of picks) {
    const makerSlug = makers.get(pick.designer_id);
    if (!pick.slug || !makerSlug) continue;
    const alt = pieceImageAlt({ title: pick.title, designerName: makerNames.get(pick.designer_id), materials: pick.materials, category: pick.subcategory || pick.category });
    const gallery = Array.isArray(pick.gallery_images) ? pick.gallery_images.filter(Boolean) : [];
    routes.push({
      loc: `/designers/${makerSlug}/${pick.slug}`, changefreq: "weekly", priority: "0.6",
      images: pageImages(gallery.length ? gallery : [pick.image_url, pick.hover_image_url], (index) => pieceGalleryImageAlt(alt, index)),
    });
  }
  // Biography addresses are public only for the same published profiles.
  routes.push(...routes.filter((row) => /^\/designers\/[^/]+$/.test(row.loc))
    .map(({ images: _images, ...row }) => ({ ...row, loc: `${row.loc}/biography` })));
  return routes;
}

// ----- Main -----------------------------------------------------------------

async function main() {
  await mkdir(DIST, { recursive: true });

  if (IS_NON_PRODUCTION_TARGET) {
    const emptyXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
</urlset>`;
    await writeFile(path.join(DIST, "sitemap.xml"), emptyXml, "utf8");
    console.log(
      `[sitemap] non-production target (${DEPLOY_TARGET}) — wrote an empty sitemap; only ${BASE_URL} may publish a URL tree.`
    );
    return;
  }

  const englishDynamic = await loadDynamicRoutes();
  const dynamic = [...englishDynamic, ...chineseSitemapRoutes([...STATIC_ROUTES, ...englishDynamic]), ...indonesianSitemapRoutes([...STATIC_ROUTES, ...englishDynamic])];

  // No <lastmod> for static routes: the build date is not a page-specific
  // content timestamp and would mislead crawlers on every deploy.
  const staticEntries = STATIC_ROUTES.map((r) =>
    urlEntry(r.loc, null, r.changefreq, r.priority)
  );

  // Never ship a sitemap that silently collapsed: a near-empty tree would drop
  // thousands of live URLs out of Google's index in one deploy.
  if (dynamic.length < MIN_DYNAMIC_ROUTES) {
    throw new Error(
      `only ${dynamic.length} dynamic routes resolved (minimum ${MIN_DYNAMIC_ROUTES}) — aborting instead of publishing a truncated sitemap.`
    );
  }

  const seen = new Set(STATIC_ROUTES.map((r) => r.loc));
  const dynamicEntries = dynamic
    .filter((r) => {
      if (!r.loc || seen.has(r.loc)) return false;
      seen.add(r.loc);
      return true;
    })
    // Only a real, record-specific updated_at may become <lastmod>.
    .map((r) => urlEntry(r.loc, r.lastmod || null, r.changefreq, r.priority, r.images));

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="${IMAGE_NS}">
${[...staticEntries, ...dynamicEntries].join("\n")}
</urlset>`;

  const outPath = path.join(DIST, "sitemap.xml");
  await writeFile(outPath, xml, "utf8");

  const total = staticEntries.length + dynamicEntries.length;
  console.log(`[sitemap] wrote ${total} URLs to ${outPath}`);
}

main().catch((err) => {
  console.error("[sitemap] fatal:", err?.stack || err?.message || err);
  process.exit(1);
});
