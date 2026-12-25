// Curatorial image descriptions shared by the pages (alt text, ImageObject
// captions) and the sitemap generator, so every surface describes a photo
// with the same words.
const COPY = {
  en: { suffix: "Maison Affluency Singapore", by: "by", view: "view", designer: "Collectible Furniture & Lighting Designer at Maison Affluency" },
  "zh-CN": { suffix: "Maison Affluency 新加坡", by: "设计", view: "视图", designer: "Maison Affluency 收藏级家具与灯具设计师" },
  fr: { suffix: "Maison Affluency Singapour", by: "par", view: "vue", designer: "Designer de mobilier et de luminaires de collection chez Maison Affluency" },
  id: { suffix: "Maison Affluency Singapura", by: "oleh", view: "tampilan", designer: "Desainer Furnitur & Lampu Koleksi di Maison Affluency" },
};
const identity = (value) => value;
const collapse = (value) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

function localizedMetadata(value, translate) {
  const source = collapse(value);
  if (!source) return "";
  const translated = collapse(translate(source));
  return translated || source;
}

function clamp(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  const at = cut.lastIndexOf(" ");
  return (at > 20 ? cut.slice(0, at) : text.slice(0, max)).replace(/[\s,;:—–-]+$/, "");
}

const fold = (value) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Localized curatorial phrasing; reviewed metadata translations are optional and the recorded text remains the fallback. */
export function pieceImageAlt({ title, designerName, materials, category } = {}, language = "en", translate = identity) {
  const copy = COPY[language] || COPY.en;
  const name = collapse(title);
  const maker = collapse(designerName);
  if (!name) return maker ? `${maker}${language === "zh-CN" ? "，" : ", "}${copy.suffix}` : copy.suffix;
  const foldedName = fold(name);
  let head = name;
  if (maker && !foldedName.includes(fold(maker))) {
    if (/\sby\s/i.test(name)) head = `${name}${language === "zh-CN" ? "，" : ", "}${maker}`;
    else head = language === "zh-CN" ? `${name}，${maker} ${copy.by}` : `${name} ${copy.by} ${maker}`;
  }
  const material = clamp(localizedMetadata(materials, translate).replace(/[.;,]+$/, ""), 90);
  const sourceKind = collapse(category);
  const kind = localizedMetadata(category, translate);
  const kindSingular = fold(sourceKind).replace(/s$/, "");
  const showKind = kind && !(kindSingular && foldedName.includes(kindSingular));
  const detail = [material, showKind ? kind : ""].filter(Boolean).join(language === "zh-CN" ? "" : " ");
  const comma = language === "zh-CN" ? "，" : ", ";
  return detail ? `${head} — ${detail}${comma}${copy.suffix}` : `${head}${comma}${copy.suffix}`;
}

/** Description of one photo in a piece's gallery: the first is the lead, later ones are numbered views. */
export function pieceGalleryImageAlt(alt, index, language = "en") {
  const copy = COPY[language] || COPY.en;
  return index > 0 ? `${alt} — ${copy.view} ${index + 1}` : alt;
}

/** `${designer} — Collectible Furniture & Lighting Designer at Maison Affluency`. */
export function designerImageAlt(designerName, language = "en") {
  const copy = COPY[language] || COPY.en;
  const maker = collapse(designerName);
  return maker ? `${maker} — ${copy.designer}` : "Maison Affluency";
}
