// Maps a catalogue piece onto Weekly Trade Dispatch fields, mirroring what its product page shows.
import { formatEditionLabel } from "./editionLabel";
import { picturedFinishesForImage } from "./picturedFinishes";
import { DISPATCH_SWATCH_SLOTS, dispatchLimit, plainText, type TradeDispatchContent } from "./tradeDispatchEmail";

export type DispatchPickSource = {
  title: string;
  image_url: string | null;
  gallery_images: unknown;
  dimensions: string | null;
  materials: string | null;
  lead_time: string | null;
  edition: string | null;
  edition_number: string | null;
  edition_signing: string | null;
  description: string | null;
  size_variants: unknown;
};

export type DispatchNotesSource = { form: string | null; texture: string | null } | null;

export type DispatchSwatchSource = {
  name: string;
  image_url: string | null;
  category: string | null;
  /** 1-based positions in the piece's gallery, as the product page maps them. */
  image_indices: number[] | null;
};

export type DispatchProductFields = Pick<
  TradeDispatchContent,
  | "heroImage" | "heroCaption" | "curatorialNote" | "detailImage" | "detailImage2" | "detailImage3"
  | "materials" | "dimensions" | "leadTime" | "edition"
  | `swatchName${(typeof DISPATCH_SWATCH_SLOTS)[number]}` | `swatchImage${(typeof DISPATCH_SWATCH_SLOTS)[number]}`
>;

const https = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.startsWith("https://")) : [];

const sentence = (value: string | null | undefined): string => {
  const text = plainText(value, 400);
  return text && !/[.!?…]$/.test(text) ? `${text}.` : text;
};

function finishKey(swatches: DispatchSwatchSource[], galleryIndex: number): string {
  return picturedFinishesForImage(swatches, galleryIndex).map((s) => s.name).sort().join("|");
}

/** Recorded sizes only: the dimensions field, otherwise the piece's distinct size options. */
function recordedDimensions(pick: DispatchPickSource): string {
  const written = plainText(pick.dimensions, dispatchLimit("dimensions"));
  if (written) return written;
  const labels: string[] = [];
  if (Array.isArray(pick.size_variants)) {
    for (const variant of pick.size_variants) {
      const label = variant && typeof variant === "object" ? (variant as Record<string, unknown>)["label"] : null;
      const text = typeof label === "string" ? label.replace(/\s+/g, " ").trim() : "";
      if (text && !labels.includes(text)) labels.push(text);
    }
  }
  if (labels.length === 0) return "";
  const first = labels[0] ?? "";
  const text = labels.length <= 3 ? labels.join(" / ") : `${first} (+${labels.length - 1} sizes)`;
  return text.length <= dispatchLimit("dimensions") ? text : first.slice(0, dispatchLimit("dimensions"));
}

export function dispatchProductFields(
  pick: DispatchPickSource,
  notes: DispatchNotesSource,
  swatchRows: DispatchSwatchSource[],
  designer: string,
): DispatchProductFields {
  const title = pick.title.trim();
  const hero = pick.image_url ?? "";
  const gallery = https(pick.gallery_images);
  const swatches = swatchRows.filter((s) => s.name.trim() && s.image_url?.startsWith("https://"));
  const heroIndex = hero ? gallery.indexOf(hero) : -1;

  // Caption names the finish only when the product page maps one (or two) to this exact photograph.
  const pictured = heroIndex >= 0 ? picturedFinishesForImage(swatches, heroIndex).map((s) => s.name.trim()) : [];
  const plainCaption = `${title} · ${designer}`;
  const finishCaption = pictured.length > 0 && pictured.length <= 2 ? `${title} in ${pictured.join(" and ")} · ${designer}` : "";
  const heroCaption = (finishCaption && finishCaption.length <= dispatchLimit("heroCaption") ? finishCaption : plainCaption)
    .slice(0, dispatchLimit("heroCaption"));

  // The note is about the piece: its recorded Form and Texture, never the maker's biography.
  const curated = [sentence(notes?.form), sentence(notes?.texture)].filter(Boolean).join(" ");
  const curatorialNote = (curated || plainText(pick.description, 520)).slice(0, dispatchLimit("curatorialNote"));

  // Up to three further views: one per finish not already in the hero first, then gallery order. Brand marks are not views.
  const heroKey = heroIndex >= 0 ? finishKey(swatches, heroIndex) : "";
  const candidates = gallery
    .map((url, index) => ({ url, key: finishKey(swatches, index) }))
    .filter((c, i, all) => c.url !== hero && !/logo/i.test(c.url) && all.findIndex((o) => o.url === c.url) === i);
  const chosen: string[] = [];
  const seen = new Set<string>([heroKey]);
  for (const candidate of candidates) {
    if (chosen.length < 3 && !seen.has(candidate.key)) {
      seen.add(candidate.key);
      chosen.push(candidate.url);
    }
  }
  for (const candidate of candidates) {
    if (chosen.length < 3 && !chosen.includes(candidate.url)) chosen.push(candidate.url);
  }

  const fields: DispatchProductFields = {
    heroImage: hero,
    heroCaption,
    curatorialNote,
    detailImage: chosen[0] ?? "",
    detailImage2: chosen[1] ?? "",
    detailImage3: chosen[2] ?? "",
    materials: plainText(pick.materials, dispatchLimit("materials")),
    dimensions: recordedDimensions(pick),
    leadTime: plainText(pick.lead_time, dispatchLimit("leadTime")),
    edition: plainText(formatEditionLabel(pick), dispatchLimit("edition")),
    swatchName1: "", swatchImage1: "", swatchName2: "", swatchImage2: "", swatchName3: "", swatchImage3: "",
    swatchName4: "", swatchImage4: "", swatchName5: "", swatchImage5: "",
  };
  DISPATCH_SWATCH_SLOTS.forEach((slot, i) => {
    const swatch = swatches[i];
    if (!swatch?.image_url) return;
    fields[`swatchName${slot}`] = swatch.name.replace(/\s+/g, " ").trim().slice(0, dispatchLimit(`swatchName${slot}`));
    fields[`swatchImage${slot}`] = swatch.image_url;
  });
  return fields;
}
