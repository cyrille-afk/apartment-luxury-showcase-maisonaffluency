// Weekly Trade Dispatch email. Pure and import-free: the Admin preview and the
// server sender both render from this file, so what is previewed is what is sent.

export const DISPATCH_SITE = "https://www.maisonaffluency.com";
/** Gmail clips long messages; stay well under its limit. */
export const DISPATCH_MAX_BYTES = 65 * 1024;

export interface TradeDispatchContent {
  subject: string;
  issueLabel: string;
  productTitle: string;
  designerName: string;
  heroImage: string;
  heroCaption: string;
  curatorialNote: string;
  detailImage: string;
  detailImage2: string;
  detailImage3: string;
  swatchName1: string;
  swatchImage1: string;
  swatchName2: string;
  swatchImage2: string;
  swatchName3: string;
  swatchImage3: string;
  swatchName4: string;
  swatchImage4: string;
  swatchName5: string;
  swatchImage5: string;
  materials: string;
  dimensions: string;
  leadTime: string;
  edition: string;
  productUrl: string;
  designerUrl: string;
  designerPortrait: string;
  designerBio: string;
}

export interface TradeDispatchLinks {
  unsubscribeUrl: string;
  preferencesUrl: string;
}

const LIMITS: Record<keyof TradeDispatchContent, number> = {
  subject: 150,
  issueLabel: 90,
  productTitle: 140,
  designerName: 120,
  heroImage: 600,
  heroCaption: 160,
  curatorialNote: 900,
  detailImage: 600,
  detailImage2: 600,
  detailImage3: 600,
  swatchName1: 80,
  swatchImage1: 600,
  swatchName2: 80,
  swatchImage2: 600,
  swatchName3: 80,
  swatchImage3: 600,
  swatchName4: 80,
  swatchImage4: 600,
  swatchName5: 80,
  swatchImage5: 600,
  materials: 400,
  dimensions: 300,
  leadTime: 120,
  edition: 160,
  productUrl: 500,
  designerUrl: 500,
  designerPortrait: 600,
  designerBio: 420,
};

export const DISPATCH_FIELDS = Object.keys(LIMITS) as (keyof TradeDispatchContent)[];
export const dispatchLimit = (field: keyof TradeDispatchContent): number => LIMITS[field];

export function emptyDispatch(): TradeDispatchContent {
  const out = {} as TradeDispatchContent;
  for (const field of DISPATCH_FIELDS) out[field] = "";
  return out;
}

/** The product page shows at most this many finish samples in the email. */
export const DISPATCH_SWATCH_SLOTS = [1, 2, 3, 4, 5] as const;
export type DispatchSwatchSlot = (typeof DISPATCH_SWATCH_SLOTS)[number];
const GALLERY_FIELDS = ["detailImage", "detailImage2", "detailImage3"] as const;
const IMAGE_FIELDS: (keyof TradeDispatchContent)[] = [
  "heroImage", ...GALLERY_FIELDS, "designerPortrait",
  ...DISPATCH_SWATCH_SLOTS.map((slot) => `swatchImage${slot}` as const),
];
const LINK_FIELDS: (keyof TradeDispatchContent)[] = ["productUrl", "designerUrl"];
const MULTILINE: (keyof TradeDispatchContent)[] = ["curatorialNote", "designerBio"];
const REQUIRED: [keyof TradeDispatchContent, string][] = [
  ["subject", "Subject line"],
  ["productTitle", "Piece title"],
  ["designerName", "Designer name"],
  ["heroImage", "Hero image"],
  ["curatorialNote", "Curatorial note"],
  ["productUrl", "Product link"],
];

export function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Strip markup from stored catalogue copy and cut it at a sentence where possible. */
export function plainText(source: string | null | undefined, max: number): string {
  const text = String(source ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;|&lsquo;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (stop > max * 0.5) return cut.slice(0, stop + 1);
  const space = cut.lastIndexOf(" ");
  return `${cut.slice(0, space > 0 ? space : max).replace(/[,;:\s]+$/, "")}…`;
}

function cloudinaryOriginal(url: string): { prefix: string; source: string } | null {
  const marker = "/image/upload/";
  const at = url.indexOf(marker);
  if (!url.includes("res.cloudinary.com") || at < 0) return null;
  const prefix = url.slice(0, at + marker.length);
  let source = url.slice(at + marker.length);
  const first = source.split("/")[0] ?? "";
  // Catalogue profile images may already carry a square/face crop. Email needs the original pixels.
  if (!/^v\d+$/.test(first) && /(?:^|,)(?:c|w|h|q|f|g|b|ar|dpr)_/.test(first)) {
    source = source.slice(first.length + 1);
  }
  return { prefix, source };
}

/** A shallow landscape canvas keeps the entire product visible and the title near the first screen. */
export function emailHeroImage(url: string): string {
  const original = cloudinaryOriginal(url);
  if (!original) return url;
  return `${original.prefix}c_pad,w_1200,h_720,b_rgb:D6CDC8,q_auto,f_jpg/${original.source}`;
}

/** Preserve the whole portrait on a fixed vertical canvas; matching HTML dimensions prevent iPhone mail reflow crops. */
export function emailPortraitImage(url: string, width: number): string {
  const original = cloudinaryOriginal(url);
  if (!original) return url;
  const height = Math.round(width * (488 / 360));
  return `${original.prefix}c_pad,w_${width},h_${height},b_auto,q_auto,f_jpg/${original.source}`;
}

/** Gallery strip tile: the whole photograph on an equal square, padded with its own tone rather than cropped. */
export function emailGalleryImage(url: string): string {
  const original = cloudinaryOriginal(url);
  if (!original) return url;
  return `${original.prefix}c_pad,w_340,h_340,b_auto,q_auto,f_jpg/${original.source}`;
}

/** Finish sample thumbnail, double density for a 56px square. */
export function emailSwatchImage(url: string): string {
  const original = cloudinaryOriginal(url);
  if (!original) return url;
  return `${original.prefix}c_fill,w_112,h_112,q_auto,f_jpg/${original.source}`;
}

const TRACKING = "utm_source=trade-dispatch&utm_medium=email&utm_campaign=weekly-dispatch";

export function dispatchProductUrl(designerSlug: string, productSlug: string): string {
  return `${DISPATCH_SITE}/trade/products/${encodeURIComponent(designerSlug)}/${encodeURIComponent(productSlug)}?${TRACKING}`;
}

export function dispatchDesignerUrl(designerSlug: string): string {
  return `${DISPATCH_SITE}/trade/gallery/${encodeURIComponent(designerSlug)}?${TRACKING}`;
}

export function dispatchLinks(token: string): TradeDispatchLinks {
  const base = `${DISPATCH_SITE}/dispatch-preferences?token=${encodeURIComponent(token)}`;
  return { unsubscribeUrl: `${base}&action=unsubscribe`, preferencesUrl: base };
}

/** Clean every field and list what still blocks sending. */
export function normalizeDispatch(input: unknown): { content: TradeDispatchContent; errors: string[] } {
  const errors: string[] = [];
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const content = emptyDispatch();
  for (const field of DISPATCH_FIELDS) {
    const raw = typeof source[field] === "string" ? (source[field] as string) : "";
    // eslint-disable-next-line no-control-regex
    let value = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
    value = MULTILINE.includes(field)
      ? value.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim()
      : value.replace(/\s+/g, " ").trim();
    if (value.length > LIMITS[field]) errors.push(`${field} is longer than ${LIMITS[field]} characters`);
    content[field] = value;
  }
  for (const [field, label] of REQUIRED) {
    if (!content[field]) errors.push(`${label} is required`);
  }
  for (const field of IMAGE_FIELDS) {
    if (content[field] && !/^https:\/\/[^\s"'<>]+$/.test(content[field])) {
      errors.push(`${field} must be a secure https image address`);
    }
  }
  for (const field of LINK_FIELDS) {
    if (content[field] && !(content[field].startsWith(`${DISPATCH_SITE}/`) && /^[^\s"'<>]+$/.test(content[field]))) {
      errors.push(`${field} must be a page on ${DISPATCH_SITE}`);
    }
  }
  return { content, errors };
}

const SERIF = "Georgia,'Times New Roman',Times,serif";
const SANS = "Helvetica,Arial,sans-serif";
const INK = "#1A1A1A";
const BODY = "#333333";
const MUTED = "#8A857D";
const RULE = "#E5E2DC";
const WHATSAPP = "https://wa.me/6591393850";

function paragraphs(text: string, style: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="${style}">${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

const LABEL = `font-family:${SANS};font-size:10px;letter-spacing:1.8px;text-transform:uppercase;color:${MUTED};line-height:1.4;`;

/** Hero plus up to three further photographs; nothing repeats. */
export function dispatchImagePlan(
  c: Pick<TradeDispatchContent, "heroImage" | "detailImage" | "detailImage2" | "detailImage3">,
): { hero: string; gallery: string[] } {
  const gallery: string[] = [];
  for (const field of GALLERY_FIELDS) {
    const url = c[field];
    if (url && url !== c.heroImage && !gallery.includes(url)) gallery.push(url);
  }
  return { hero: c.heroImage, gallery };
}

/** A finish sample needs both its photograph and its name. */
export function dispatchSwatches(c: TradeDispatchContent): { name: string; image: string }[] {
  const out: { name: string; image: string }[] = [];
  for (const slot of DISPATCH_SWATCH_SLOTS) {
    const name = c[`swatchName${slot}`];
    const image = c[`swatchImage${slot}`];
    if (name && image) out.push({ name, image });
  }
  return out;
}

function galleryStrip(c: TradeDispatchContent, gallery: string[]): string {
  if (gallery.length === 0) return "";
  const cells = [0, 1, 2].map((i) => {
    const url = gallery[i];
    const cell = url
      ? `<a href="${esc(c.productUrl)}" style="text-decoration:none;"><img src="${esc(emailGalleryImage(url))}" width="166" alt="${esc(`${c.productTitle}, view ${i + 2}`)}" style="display:block;width:100%;height:auto;border:0;"></a>`
      : "&nbsp;";
    return `<td valign="top" style="font-size:0;line-height:0;">${cell}</td>`;
  });
  const gap = `<td width="10" style="width:10px;font-size:0;line-height:0;">&nbsp;</td>`;
  return `<tr><td class="px" style="padding:6px 40px 10px 40px;">
<table role="presentation" class="gallery" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;table-layout:fixed;"><tr>${cells.join(gap)}</tr></table></td></tr>`;
}

function specification(c: TradeDispatchContent): string {
  const meta = ([["Edition", c.edition], ["Lead time", c.leadTime], ["Dimensions", c.dimensions]] as const).filter(([, value]) => value);
  const swatches = dispatchSwatches(c);
  if (meta.length === 0 && swatches.length === 0 && !c.materials) return "";

  const bar = meta.length
    ? `<table role="presentation" class="meta" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;table-layout:fixed;border-top:1px solid ${RULE};border-bottom:1px solid ${RULE};"><tr>${meta
        .map(([label, value], i) => `<td valign="top" style="padding:14px 10px 14px ${i ? "14px" : "0"};${i ? `border-left:1px solid ${RULE};` : ""}font-family:${SANS};">
<div style="${LABEL}">${label}</div>
<div style="font-size:13.5px;line-height:1.5;color:${BODY};padding-top:4px;overflow-wrap:break-word;">${esc(value).replace(/ \/ /g, "<br>")}</div></td>`)
        .join("")}</tr></table>`
    : "";

  let finishes = "";
  if (swatches.length) {
    const cells = DISPATCH_SWATCH_SLOTS.map((_, i) => {
      const swatch = swatches[i];
      return `<td align="center" valign="top" style="padding:10px 3px 0 3px;font-family:${SANS};">${swatch
        ? `<img src="${esc(emailSwatchImage(swatch.image))}" width="56" height="56" alt="${esc(swatch.name)}" style="display:block;margin:0 auto;width:56px;height:56px;box-sizing:border-box;border:1px solid ${RULE};">
<div class="swatch-name" style="font-size:9.5px;line-height:1.35;color:${MUTED};padding-top:6px;text-align:center;overflow-wrap:break-word;">${esc(swatch.name)}</div>`
        : "&nbsp;"}</td>`;
    }).join("");
    finishes = `<div style="${LABEL}padding-top:18px;">Material finishes</div>
<table role="presentation" class="swatches" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;table-layout:fixed;"><tr>${cells}</tr></table>`;
  } else if (c.materials) {
    finishes = `<div style="${LABEL}padding-top:18px;">Materials</div>
<div style="font-family:${SANS};font-size:13.5px;line-height:1.55;color:${BODY};padding-top:4px;">${esc(c.materials)}</div>`;
  }

  return `<tr><td class="px" style="padding:12px 40px 8px 40px;">${bar}${finishes}</td></tr>`;
}

export function renderTradeDispatch(c: TradeDispatchContent, links: TradeDispatchLinks): string {
  const quote = `${WHATSAPP}?text=${encodeURIComponent(`Hello, I would like finish samples or a concierge quote for ${c.productTitle} by ${c.designerName}.`)}`;
  const noteStyle = `margin:0 0 14px 0;font-family:${SANS};font-size:14.5px;line-height:1.65;color:${BODY};`;
  const images = dispatchImagePlan(c);
  const craft = galleryStrip(c, images.gallery) + specification(c);

  const exploreUrl = c.designerUrl || c.productUrl;
  const spotlight = c.designerBio || c.designerPortrait
    ? `<tr><td class="px" style="padding:30px 40px 30px 40px;border-top:1px solid ${RULE};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
${c.designerPortrait ? `<td class="designer-media" width="168" valign="top" style="width:168px;padding:0 24px 0 0;"><img class="designer-portrait" src="${esc(emailPortraitImage(c.designerPortrait, 360))}" width="144" height="195" alt="${esc(c.designerName)}" style="display:block;width:144px;max-width:100%;height:auto;border:0;"></td>` : ""}
<td class="designer-copy" valign="top" style="font-family:${SANS};">
<div style="font-size:10px;letter-spacing:1.8px;text-transform:uppercase;color:${MUTED};padding-bottom:8px;">The designer</div>
${c.designerBio ? `<div style="font-size:14px;line-height:1.65;color:${BODY};">${esc(c.designerBio)}</div>` : ""}
<div style="padding-top:12px;"><a href="${esc(exploreUrl)}" style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:${INK};text-decoration:none;border-bottom:1px solid ${INK};">Explore all works by ${esc(c.designerName)} &rarr;</a></div>
</td></tr></table></td></tr>`
    : "";

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(c.subject)}</title>
<style>
body{margin:0;padding:0;}
img{-ms-interpolation-mode:bicubic;}
@media only screen and (max-width:480px){
.container{width:100%!important;}
.outer{padding:0!important;}
.px{padding-left:22px!important;padding-right:22px!important;}
.swatch-name{font-size:8.5px!important;}
.designer-media,.designer-copy{display:block!important;width:100%!important;padding:0!important;}
.designer-media{padding-bottom:20px!important;}
 .title{font-size:22px!important;}
.hero-image{height:220px!important;}
.designer-portrait{width:144px!important;height:auto!important;}
.cta{width:100%!important;}
}
</style></head>
<body style="margin:0;padding:0;background-color:#FAF9F6;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(plainText(c.curatorialNote, 110))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FAF9F6" style="background-color:#FAF9F6;"><tr><td class="outer" align="center" style="padding:28px 12px;">
<table role="presentation" class="container" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="width:600px;max-width:100%;background-color:#FFFFFF;">
<tr><td align="center" style="padding:30px 24px 22px 24px;border-bottom:1px solid ${RULE};">
<div style="font-family:${SERIF};font-size:22px;letter-spacing:5px;color:${INK};">MAISON AFFLUENCY</div>
<div style="font-family:${SANS};font-size:10px;letter-spacing:2.4px;color:${MUTED};padding-top:8px;">TRADE DISPATCH &middot; SINGAPORE | PARIS</div>
</td></tr>
${c.issueLabel ? `<tr><td align="center" style="padding:16px 24px 16px 24px;font-family:${SANS};font-size:10px;letter-spacing:2.2px;text-transform:uppercase;color:${MUTED};">${esc(c.issueLabel)}</td></tr>` : ""}
<tr><td><a href="${esc(c.productUrl)}" style="text-decoration:none;"><img class="hero-image" src="${esc(emailHeroImage(images.hero))}" width="600" height="360" alt="${esc(`${c.productTitle} by ${c.designerName}`)}" style="display:block;width:100%;max-width:600px;height:360px;object-fit:contain;background-color:#D6CDC8;border:0;"></a></td></tr>
${c.heroCaption ? `<tr><td class="px" style="padding:9px 40px 0 40px;font-family:${SANS};font-size:11px;line-height:1.5;color:${MUTED};font-style:italic;">${esc(c.heroCaption)}</td></tr>` : ""}
<tr><td class="px" style="padding:30px 40px 12px 40px;">
<div class="title" style="font-family:${SERIF};font-size:24px;line-height:1.3;color:${INK};overflow-wrap:break-word;word-break:normal;">${esc(c.productTitle)}</div>
<div style="font-family:${SANS};font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${MUTED};padding:8px 0 20px 0;">${esc(c.designerName)}</div>
${paragraphs(c.curatorialNote, noteStyle)}
</td></tr>
${craft}
<tr><td class="px" align="center" style="padding:26px 40px 34px 40px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="cta"><tr><td align="center" bgcolor="#3B3332" style="background-color:#3B3332;"><a href="${esc(c.productUrl)}" style="display:block;padding:15px 26px;font-family:${SANS};font-size:11.5px;letter-spacing:1.8px;color:#FFFFFF;text-decoration:none;">VIEW TEARSHEET &amp; TRADE PRICING &rarr;</a></td></tr></table>
<div style="padding-top:16px;font-family:${SANS};font-size:13px;line-height:1.6;"><a href="${esc(quote)}" style="color:${INK};text-decoration:underline;">Request Finish Samples or Concierge Quote</a><span style="color:${MUTED};"> &middot; or simply reply to this email</span></div>
</td></tr>
${spotlight}
<tr><td class="px" align="center" bgcolor="#FAF9F6" style="background-color:#FAF9F6;padding:26px 40px 30px 40px;border-top:1px solid ${RULE};font-family:${SANS};font-size:11.5px;line-height:1.8;color:${MUTED};">
<div>Singapore <a href="tel:+6591393850" style="color:${MUTED};text-decoration:none;">+65 9139 3850</a> &nbsp;/&nbsp; Paris <a href="tel:+33616237480" style="color:${MUTED};text-decoration:none;">+33 6 16 23 74 80</a></div>
<div style="padding-top:6px;">You receive this dispatch as a member of the Maison Affluency Trade Program.</div>
<div style="padding-top:6px;"><a href="${esc(links.unsubscribeUrl)}" style="color:${BODY};text-decoration:underline;">Unsubscribe</a> &nbsp;&middot;&nbsp; <a href="${esc(links.preferencesUrl)}" style="color:${BODY};text-decoration:underline;">Manage Trade Preferences</a></div>
</td></tr>
</table></td></tr></table></body></html>`;
}

export function renderTradeDispatchText(c: TradeDispatchContent, links: TradeDispatchLinks): string {
  const specs = [
    c.edition && `Edition: ${c.edition}`,
    c.leadTime && `Lead time: ${c.leadTime}`,
    c.dimensions && `Dimensions: ${c.dimensions}`,
    dispatchSwatches(c).length
      ? `Finishes: ${dispatchSwatches(c).map((s) => s.name).join(", ")}`
      : c.materials && `Materials: ${c.materials}`,
  ].filter(Boolean);
  return [
    "MAISON AFFLUENCY · TRADE DISPATCH",
    c.issueLabel,
    `${c.productTitle} — ${c.designerName}`,
    c.curatorialNote,
    specs.join("\n"),
    `View tearsheet & trade pricing: ${c.productUrl}`,
    `Finish samples or a concierge quote: ${WHATSAPP}`,
    c.designerBio,
    c.designerUrl && `Explore all works by ${c.designerName}: ${c.designerUrl}`,
    "Singapore +65 9139 3850 / Paris +33 6 16 23 74 80",
    `Unsubscribe: ${links.unsubscribeUrl}\nManage Trade Preferences: ${links.preferencesUrl}`,
  ].filter(Boolean).join("\n\n");
}

export function dispatchBytes(html: string): number {
  return new TextEncoder().encode(html).length;
}
