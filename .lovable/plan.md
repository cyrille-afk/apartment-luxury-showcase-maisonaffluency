# Technical SEO, metadata alignment and local signals

## Scope

Apply the uploaded brief without changing the visual design, catalogue records, data schema, prices, sign-in rules or product visibility. Hall Haus and oOumm remain Trade Only, as confirmed: their biographies must not appear in anonymous HTML or public search metadata.

Use `https://maisonaffluency.com` for the SEO URLs requested in the brief. This is a deliberate change from the current configured `https://www.maisonaffluency.com` origin, not merely a trailing-slash correction.

## Confirmed implementation details

- The root already wraps the app in `HelmetProvider`. Routes also generate initial HTML metadata through TanStack `head()`, with shared `buildPageHead` helpers and client-side Helmet mirrors.
- The designer metadata query explicitly excludes Trade Only profiles. When its result is missing or the request fails, the designer route returns no leaf metadata, allowing the root title to remain. This exclusion must not be removed to solve the fallback issue.
- `buildPageHead` currently truncates titles to 60 characters. That would shorten the exact titles requested in the brief.
- The shared site URL and sitemap generator currently use the www domain.
- The initial document contains both a FurnitureStore record and the outdated “Based in Singapore's District 9” text. Extend and align those sources rather than adding competing business records.

## 1. One metadata contract for initial HTML and navigation

Extend the existing shared metadata builders and add a reusable `SEOHead` client wrapper where the existing page mirrors need it. Keep TanStack route heads responsible for the initial HTML; a client-only component must not be the sole source of crawler metadata. Retain the existing root provider rather than adding a second provider or replacing the app's metadata system.

Use the same title, description, canonical URL and indexing state in both paths. Audit route metadata coverage, preserving specialised product, article and translated-page metadata rather than replacing it with generic text. Private pages and error pages retain their noindex rules.

Preserve these English strings exactly, without a 60-character title clamp:

**Homepage**

Title: Maison Affluency | Luxury Furniture & Collectible Design Singapore

Description: Discover curated masterworks, iconic re-editions, and contemporary collectible furniture in Singapore for global architectural and interior design projects.

**Trade Program**

Title: Affluency Trade Program | Luxury Interior Design & Procurement Singapore

Description: Join the Maison Affluency Trade Program for exclusive access to 300+ collectible furniture designers, 3D/AR spatial tools, and dedicated project procurement.

**Designer profiles**

Title: `${designer.name} — Collectible Furniture & Lighting | Maison Affluency`

For publicly accessible designers, derive the description directly from the saved biography or available summary. Remove markup and standalone media URLs, collapse whitespace, and truncate cleanly to at most 155 characters without splitting words. Preserve maker spelling and casing. A short saved biography remains short instead of being replaced by invented marketing copy; when neither biography nor summary exists, use only a clearly identified, designer-specific safe fallback.

For authorised Trade Only profile views, use the authorised record to correct the title and description. Anonymous responses must not fetch or expose restricted biography content. Keep restricted profiles out of public indexing and the sitemap.

**Category pages**

Title: `Luxury ${categoryName} | Collectible Design — Maison Affluency`

Resolve the category's actual display name rather than printing the raw slug. Preserve category filters and existing Chinese/Indonesian addresses and metadata behaviour.

## 2. Loading, failed lookups and recovery

Separate successful data, pending reads, genuinely missing records, restricted access and failed/time-out reads. Do not report a failed read as a missing designer or empty catalogue.

- While pending, use visual skeletons with `aria-busy="true"`, no visible “Loading...” text and an accessible nonvisual label. Preserve the current layout and loading-logo conventions.
- Supply a slug-derived, page-specific title when confirmed public data is not yet available, rather than inheriting the generic homepage title. Replace it with the exact stored display name when the permitted record arrives. Slug formatting must not imply that a page exists or is public.
- A failed or timed-out designer/catalogue lookup must produce `noindex` in initial response metadata when the failure is known there, and in the client metadata if it occurs after navigation.
- Genuine missing pages keep not-found behaviour and noindex. Restricted records remain nonindexable without exposing their contents.
- Keep an accessible retry control and clear error explanation for people. Do not hide useful recovery controls merely to remove text from search snippets; prevent indexing of the error state instead.
- Clear temporary error-state noindex only after a successful retry confirms that the page is publicly indexable. Preserve noindex for private and restricted pages.

Apply the rule to the designer and public product/catalogue paths that share these loading and recovery assumptions, including the app recovery boundary where relevant.

## 3. Canonical URLs and domain consistency

Before changing SEO origins, inspect the live www/non-www redirects and available primary-domain settings. If the non-www host redirects back to www, align the primary-domain setting through the supported platform controls where possible; otherwise identify that external dependency explicitly. Do not claim metadata alone consolidates the hosts.

- Set the requested SEO origin to `https://maisonaffluency.com`.
- Normalise paths, removing query strings, fragments and trailing slashes except the root `/`.
- Emit one canonical per eligible leaf page and the same value for `og:url`. Remove conflicting canonical output from the global/client mirror when moving ownership to leaf heads; never add a root canonical that duplicates child links.
- Preserve existing private shared-link and not-found canonical exclusions rather than advertising confidential or nonexistent pages.
- Update the existing sitemap generator and robots.txt Sitemap line; do not introduce another sitemap mechanism.
- Align SEO-related structured-data URLs, language alternates, breadcrumbs and public share metadata with the selected origin, leaving signed invitation links and unrelated service endpoints untouched.
- Preserve real per-page revision dates in sitemap lastmod; do not substitute build time. Keep restricted and noindex pages excluded.

## 4. District 10 and local structured data

Search all application copy for District 9 and its translated equivalents. Correct references that describe Maison Affluency's Singapore location to District 10, including initial/no-JavaScript content, homepage copy, footer copy where present and related viewing/concierge wording. Do not create a new footer section or alter its layout when no such line exists.

Use the requested English location sentence wherever the old location sentence appears:

“Based in Singapore's District 10 (1 Grange Garden)”

Keep translations aligned without translating admin screens or changing legal names on financial documents.

Provide a consistent, connected FurnitureStore / ArtGallery JSON-LD entity on `/` and `/gallery`, with:

- Name: Maison Affluency
- Website: https://maisonaffluency.com
- Street address: 1 Grange Garden
- District: District 10, represented with valid Schema.org properties
- Locality: Singapore
- Country: SG
- Telephone: +65 9139 3850

Reuse a stable business `@id`; align or scope the existing document-level business record to avoid contradictory duplicates. Add no invented hours, ratings or coordinates. Preserve unrelated existing structured-data entities.

## 5. Verification and release

Add focused regression tests for exact requested titles, safe 155-character biography truncation, URL normalisation, indexing-state transitions and restricted-profile metadata isolation. Run relevant existing metadata and designer-preview checks, keeping the designer OG verification script aligned with any helper changes.

Check both initial HTML and browser navigation for:

- Homepage, Trade Program, gallery and representative category/subcategory pages.
- A public designer with a rich biography and one with a short biography.
- Hall Haus and oOumm signed out and as an authorised Trade user.
- Pending, timeout, failed lookup, not-found and successful retry states.
- Chinese and Indonesian pages and language alternates.

Verify one correct title, description and canonical where applicable; no generic-title overwrite after hydration; no restricted biographies in anonymous HTML; correct noindex decisions; and unchanged visible design. Validate the generated sitemap origin, exclusions and lastmod sources, robots.txt and local JSON-LD.

Do not run the full model-downloading build merely to test SEO. Use the platform's current build/typecheck result and focused tests; report any checks that remain unavailable.

After approval, implement and verify the changes. Publishing applies the updated page metadata and content to the live website; search-engine recrawling and snippet updates occur separately and cannot be guaranteed immediately.

## Technical touchpoints

Existing route heads and metadata mirrors; `src/lib/pageHead.ts`, `designerSeo.ts`, `designerSeo.functions.ts`, `categoryHead.ts`, `seoText.ts`; `src/config/site.ts`; designer/catalogue loading and recovery components; `GlobalCanonical`; `src/app/documentMarkup.ts`; `scripts/build-sitemap.mjs`; `public/robots.txt`; and SEO-related localisation helpers.

No database migration or visibility-setting update is included.
