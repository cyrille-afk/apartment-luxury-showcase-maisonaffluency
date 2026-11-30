import { requireRoomFurnitureReferences, type RoomFurnitureReference } from "./roomFurnitureEditing.ts";
import { eyeLevelSilhouetteCallout } from "./eyeLevelPrompt.ts";
import { Buffer } from "node:buffer";

export type FurnitureImageInput = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
const MAX_PHOTO_BYTES = 25 * 1024 * 1024;

/** Remove delivery-size transforms, not material edits, version paths or signed access tokens. */
export function fullResolutionStudioUrl(value: string): string {
  if (value.startsWith("data:")) return value;
  const url = new URL(value);
  if (url.hostname === "res.cloudinary.com") {
    const marker = "/image/upload/";
    const at = url.pathname.indexOf(marker);
    if (at >= 0) {
      const segments = url.pathname.slice(at + marker.length).split("/");
      while (segments[0] && /^(?:(?:w|h|c|q|f|dpr|ar|e|a|b|g|x|y|r|l|u|o|fl)_[^/]+)(?:,(?:w|h|c|q|f|dpr|ar|e|a|b|g|x|y|r|l|u|o|fl)_[^/]+)*$/.test(segments[0])) {
        const transform = segments.shift();
        const kept = transform?.split(",").filter(token => !/^(?:w|h|c|q|f|dpr|ar)_/.test(token)) ?? [];
        if (kept.length) { segments.unshift(kept.join(",")); break; }
      }
      url.pathname = url.pathname.slice(0, at + marker.length) + segments.join("/");
    }
  } else if (url.hostname.endsWith(".supabase.co") && url.pathname.includes("/storage/v1/render/image/")) {
    url.pathname = url.pathname.replace("/storage/v1/render/image/", "/storage/v1/object/");
    for (const key of ["width", "height", "quality", "resize"]) url.searchParams.delete(key);
  }
  return url.href;
}

/** Embed original bytes; a broken reference must stop the request before inference. */
export async function fetchStudioPhoto(value: string, label: string, fetcher: typeof fetch = fetch, originalSize = true): Promise<string> {
  if (/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/.test(value)) {
    if (value.length > MAX_PHOTO_BYTES * 4 / 3 + 256) throw new Error(`${label} photo is too large.`);
    return value;
  }
  let url: URL;
  try { url = new URL(originalSize ? fullResolutionStudioUrl(value) : value); } catch { throw new Error(`${label} needs a valid studio photo.`); }
  if (url.protocol !== "https:" || url.username || url.password || url.port || /^(?:localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|\[)/i.test(url.hostname)) {
    throw new Error(`${label} needs a public HTTPS studio photo.`);
  }
  const response = await fetcher(url.href, { redirect: "manual" });
  if (!response.ok) throw new Error(`${label} studio photo could not be loaded. Your room is unchanged.`);
  const type = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (!type || !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(type)) throw new Error(`${label} reference is not a supported product image.`);
  if (Number(response.headers.get("content-length")) > MAX_PHOTO_BYTES) throw new Error(`${label} photo is too large.`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_PHOTO_BYTES) throw new Error(`${label} photo is empty or too large.`);
  return `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
}

/** Shell is IMAGE 1; primary studio photos are always IMAGE 2 onward, before any swatches/layout. */
export async function studioFurnitureInputs(pieces: RoomFurnitureReference[], fetcher: typeof fetch = fetch, preserveAppearance = false): Promise<FurnitureImageInput[]> {
  requireRoomFurnitureReferences(pieces);
  const cache = new Map<string, Promise<string>>();
  const photo = (url: string, label: string, originalSize = true) => {
    const key = originalSize ? fullResolutionStudioUrl(url) : url;
    let pending = cache.get(key);
    if (!pending) { pending = fetchStudioPhoto(key, label, fetcher, originalSize); cache.set(key, pending); }
    return pending;
  };
  const primary: FurnitureImageInput[][] = await Promise.all(pieces.map(async (piece, index) => [
    { type: "text", text: `REFERENCE IMAGE ${index + 2} (IMAGE ${index + 2}): PRODUCT ${index + 1} — ${piece.product_name} by ${piece.brand_name || "recorded maker"}. Original studio photograph: exact visual replica, not a style suggestion. ${eyeLevelSilhouetteCallout(piece)} Match silhouette, proportions, base, legs, joinery and materials; no generic substitute or redesign.` },
    { type: "image_url", image_url: { url: piece.reference_image_data ? await fetchStudioPhoto(piece.reference_image_data, piece.product_name) : await photo(piece.image_url, piece.product_name) } },
  ]));
  const supplements: FurnitureImageInput[] = [];
  for (const [index, piece] of pieces.entries()) {
    for (const finish of piece.selected_finishes ?? []) {
      if (!finish.image_url) continue; // Unpictured finishes stay explicitly unpictured, never invented.
      supplements.push({ type: "text", text: `PRODUCT ${index + 1} (${piece.product_name}), selected ${finish.axis}: ${finish.name}. ${preserveAppearance ? "Identity reference ONLY: retain the existing finish in IMAGE 1 unless this exact axis is explicitly requested to change. Moving or removing a piece never authorizes a finish change." : "Apply this swatch ONLY to this product's named axis; preserve its studio-photo geometry and all other materials."}` });
      supplements.push({ type: "image_url", image_url: { url: await photo(finish.image_url, `${piece.product_name} ${finish.axis}`, false) } });
    }
    for (const extra of piece.secondary_image_urls ?? []) {
      supplements.push({ type: "text", text: `Additional studio angle for PRODUCT ${index + 1} (${piece.product_name}); same design as IMAGE ${index + 2}, confirming sculptural silhouette, footprint and joinery.` });
      supplements.push({ type: "image_url", image_url: { url: await photo(extra, piece.product_name) } });
    }
  }
  return [...primary.flat(), ...supplements];
}

/** Private-room fallback: prepare each product thumbnail independently, skipping broken items instead of aborting. */
export async function safePrivateRoomFurnitureInputs<T extends RoomFurnitureReference>(
  pieces: T[],
  prepareThumbnail: (source: string, label: string) => Promise<string>,
): Promise<{ resolvedPieces: T[]; inputs: FurnitureImageInput[]; skipped: { product_name: string; reason: string }[] }> {
  if (!Array.isArray(pieces) || !pieces.length) throw new Error("Provide at least one active room piece to visualize.");
  const resolvedPieces: T[] = [];
  const inputs: FurnitureImageInput[] = [];
  const skipped: { product_name: string; reason: string }[] = [];
  for (const piece of pieces) {
    const label = piece?.product_name?.trim() || "Product";
    const candidates = [piece.reference_image_data, piece.image_url].filter((src): src is string => typeof src === "string" && src.trim().length > 0);
    let prepared: string | null = null;
    let lastReason = "missing image URL";
    for (const candidate of candidates) {
      try {
        prepared = await prepareThumbnail(candidate.trim(), label);
        break;
      } catch (err) {
        lastReason = err instanceof Error ? err.message : "image could not be loaded";
      }
    }
    if (!prepared) {
      console.warn(`[axo-gen] skipping broken private-room thumbnail for ${label}: ${lastReason}`);
      skipped.push({ product_name: label, reason: lastReason });
      continue;
    }
    const index = resolvedPieces.length;
    resolvedPieces.push({ ...piece, reference_image_data: prepared });
    inputs.push(
      { type: "text", text: `REFERENCE IMAGE ${index + 2} (IMAGE ${index + 2}): PRODUCT ${index + 1} — ${piece.product_name} by ${piece.brand_name || "recorded maker"}. Original studio photograph: exact visual replica, not a style suggestion. ${eyeLevelSilhouetteCallout(piece)} Match silhouette, proportions, base, legs, joinery and materials; no generic substitute or redesign.` },
      { type: "image_url", image_url: { url: prepared } },
    );
  }
  if (!resolvedPieces.length) {
    const detail = skipped.slice(0, 3).map(item => `${item.product_name} (${item.reason})`).join("; ");
    throw new Error(`None of the active room product thumbnails could be loaded${detail ? `: ${detail}` : ""}.`);
  }
  return { resolvedPieces, inputs, skipped };
}

/** Active render is always first; every placed instance keeps its original visual references. */
export async function proposalRefinementInputs(baseImage: string, pieces: RoomFurnitureReference[], fetcher: typeof fetch = fetch): Promise<FurnitureImageInput[]> {
  if (!baseImage) throw new Error("The active proposal image is required. Your room is unchanged.");
  return [
    { type: "image_url", image_url: { url: baseImage } },
    ...await studioFurnitureInputs(pieces, fetcher, true),
  ];
}
/** Explicit image-to-image conditioning: names each reference number and forbids generic substitutes. */
export function multimodalConditioningClause(pieces: RoomFurnitureReference[], baseLabel: string): string {
  const last = pieces.length + 1;
  const map = pieces.map((p, i) => `Reference Image ${i + 2} = ${p.product_name}`).join("; ");
  const named: string[] = [];
  if (pieces.some(p => /\b[OG]UM\b/i.test(p.product_name) && /arm\s*chair|lounge|chair/i.test(`${p.product_name} ${p.category_role ?? ""}`))) named.push("the exact low-slung wrap-around curved shell of the armchair shown in its photo");
  if (pieces.some(p => /\brift\s+cts\b/i.test(p.product_name))) named.push("Rift CTS's thick rough-hewn carved grey travertine stone slab top with recessed walnut/oak block legs (NOT a round wooden bowl)");
  const venceIndex = pieces.findIndex(p => /\bvence\b/i.test(p.product_name));
  if (venceIndex >= 0) named.push(`the exact sculptural twin interlocking organic travertine stone slabs and grooved cylindrical stone pedestals of ${pieces[venceIndex]!.product_name} in Reference Image ${venceIndex + 2} (NEVER a generic rectangular wooden dining table)`);
  if (pieces.some(p => /\b(?:mono|moco)\s+sts\b/i.test(p.product_name))) named.push("the exact monolithic sculpted stone pedestal silhouette of Mono/Moco STS shown in its attached studio photo (NOT flat cross-legs)");
  return `MULTIMODAL REFERENCE MAP: Reference Image 1 = ${baseLabel}; ${map}.
You MUST reproduce the exact sculptural silhouettes, bases, legs, and materials shown in Reference Images 2–${last} (including dining tables, dining chairs, and chandeliers/suspensions). Do NOT substitute generic wooden armchairs or plain rectangular dining tables${named.length ? `—replicate ${named.join("; ")}` : ""}. Every active piece must match its own attached studio reference photograph; text names only identify which photo to copy.`;
}
