// Curatorial image descriptions shared by the pages (alt text, ImageObject
// captions) and the sitemap generator, so every surface describes a photo
// with the same words.
const SUFFIX = "Maison Affluency Singapore";
const collapse = (value) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

function clamp(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  const at = cut.lastIndexOf(" ");
  return (at > 20 ? cut.slice(0, at) : text.slice(0, max)).replace(/[\s,;:—–-]+$/, "");
}

const fold = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** `${piece} by ${designer} — ${materials} ${category}, Maison Affluency Singapore`, omitting whatever is not recorded. */
export function pieceImageAlt({ title, designerName, materials, category } = {}) {
  const name = collapse(title);
  const maker = collapse(designerName);
  if (!name) return maker ? `${maker}, ${SUFFIX}` : SUFFIX;
  const foldedName = fold(name);
  let head = name;
  if (maker && !foldedName.includes(fold(maker))) head = /\sby\s/i.test(name) ? `${name}, ${maker}` : `${name} by ${maker}`;
  const material = clamp(collapse(materials).replace(/[.;,]+$/, ""), 90);
  const kind = collapse(category);
  const kindSingular = fold(kind).replace(/s$/, "");
  const showKind = kind && !(kindSingular && foldedName.includes(kindSingular));
  const detail = [material, showKind ? kind : ""].filter(Boolean).join(" ");
  return detail ? `${head} — ${detail}, ${SUFFIX}` : `${head}, ${SUFFIX}`;
}

/** Description of one photo in a piece's gallery: the first is the lead, later ones are numbered views. */
export function pieceGalleryImageAlt(alt, index) {
  return index > 0 ? `${alt} — view ${index + 1}` : alt;
}

/** `${designer} — Collectible Furniture & Lighting Designer at Maison Affluency`. */
export function designerImageAlt(designerName) {
  const maker = collapse(designerName);
  return maker ? `${maker} — Collectible Furniture & Lighting Designer at Maison Affluency` : "Maison Affluency";
}
