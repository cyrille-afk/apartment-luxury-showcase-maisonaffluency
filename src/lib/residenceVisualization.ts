import { z } from "zod";
import { viewingRoomSelection, type ViewingRoomChoice, type ViewingRoomSlot } from "./viewingRoom";
import { proposalSelectedFinishes } from "./viewingRoomProposalData";

export const residenceShellSchema = z.object({ label: z.string().trim().min(1).max(120), url: z.string().url().max(2048).refine(value => value.startsWith("https://")) });
export const residenceShellsSchema = z.array(residenceShellSchema);
export type ResidenceShell = z.infer<typeof residenceShellSchema>;
export const visualizationChoiceSchema = z.object({ slot_id: z.string().uuid(), product_id: z.string().uuid(), quantity: z.number().int().min(1).max(99).optional(), finish_key: z.string().max(20).optional(), size_key: z.string().max(300).optional(), colourway_id: z.string().max(80).optional(), axis_colours: z.partialRecord(z.enum(["seat", "backrest", "frame"]), z.string().max(80)).optional() });
export type VisualizationChoice = z.infer<typeof visualizationChoiceSchema>;
const httpsUrl = z.string().url().max(2048).refine(value => value.startsWith("https://"));
const mediaUrl = z.string().max(2048).refine(value => value.startsWith("https://") || value.startsWith("/__l5e/"));
const base64Image = z.string().regex(/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/).max(1_000_000);
export const activeRoomPieceSchema = z.object({
  slot_id: z.string().min(1).max(120).optional(),
  product_id: z.string().min(1).max(120).optional(),
  product_name: z.string().trim().min(1).max(200),
  brand_name: z.string().trim().max(200).optional(),
  category: z.string().trim().max(120).nullable().optional(),
  subcategory: z.string().trim().max(120).nullable().optional(),
  quantity: z.number().int().min(1).max(99).default(1),
  studio_image_url: mediaUrl.nullable().optional(),
  reference_image_data: base64Image.optional(),
  dimensions: z.string().trim().max(200).nullable().optional(),
  selected_finishes: z.array(z.object({ axis: z.string().trim().min(1).max(80), name: z.string().trim().min(1).max(200), image_url: httpsUrl.nullable().optional() })).max(12).optional(),
}).refine(piece => Boolean(piece.reference_image_data || piece.studio_image_url), "Each piece needs a photo URL or prepared image.");
export type ActiveRoomPiecePayload = z.infer<typeof activeRoomPieceSchema>;
export function formatCardDimensions(piece: Pick<ViewingRoomChoice, "dimensions" | "width_mm" | "depth_mm" | "height_mm">): string | null {
  const recorded = piece.dimensions?.trim();
  if (recorded) return recorded;
  const parts: string[] = [];
  const cm = (mm: number | null) => mm != null && Number.isFinite(mm) && mm > 0 ? Math.round(mm / 10) : null;
  const w = cm(piece.width_mm), d = cm(piece.depth_mm), h = cm(piece.height_mm);
  if (w != null) parts.push(`W ${w}`);
  if (d != null) parts.push(`D ${d}`);
  if (h != null) parts.push(`H ${h}`);
  return parts.length ? `${parts.join(" × ")} cm` : null;
}
export function extractStageCardPiece(slot: ViewingRoomSlot, piece: ViewingRoomChoice) {
  const mapped = proposalSelectedFinishes(piece).map(finish => ({
    axis: finish.label,
    name: finish.name,
    image_url: finish.image_url?.startsWith("https://") ? finish.image_url : null,
  }));
  const finishLabel = !mapped.length && piece.finish_key ? piece.finish_options.find(option => option.key === piece.finish_key)?.label : undefined;
  return {
    slot_id: slot.id,
    product_id: piece.id,
    product_name: piece.product_name,
    brand_name: piece.brand_name ?? "",
    category: piece.category,
    subcategory: piece.subcategory,
    quantity: piece.quantity ?? slot.quantity ?? 1,
    image_url: piece.image_url,
    studio_image_url: piece.image_url,
    dimensions: formatCardDimensions(piece),
    selected_finishes: finishLabel ? [{ axis: "Finish", name: finishLabel, image_url: null }] : mapped,
  };
}
export function activePiecesSignature(pieces: Pick<ActiveRoomPiecePayload, "slot_id" | "product_id" | "product_name" | "quantity" | "dimensions" | "selected_finishes">[]) {
  return JSON.stringify(pieces.map(piece => ({
    slot_id: piece.slot_id ?? null,
    quantity: piece.quantity,
    product_id: piece.product_id ?? null,
    product_name: piece.product_name,
    dimensions: piece.dimensions ?? null,
    selected_finishes: (piece.selected_finishes ?? []).map(({ axis, name }) => ({ axis, name })).sort((a, b) => a.axis.localeCompare(b.axis)),
  })));
}
export function visualizationChoices(slots: ViewingRoomSlot[], choices: Record<string, ViewingRoomChoice>): VisualizationChoice[] {
  return slots.map(slot => { const piece = choices[slot.id] ?? slot; return { slot_id: slot.id, product_id: piece.id, quantity: piece.quantity ?? slot.quantity ?? 1, ...(piece.finish_key ? { finish_key: piece.finish_key } : {}), ...(piece.size_key ? { size_key: piece.size_key } : {}), ...(piece.colourway_id ? { colourway_id: piece.colourway_id } : {}), ...(piece.axis_colours ? { axis_colours: piece.axis_colours } : {}) }; });
}
export function approvedVisualizationPieces(slots: ViewingRoomSlot[], choices: VisualizationChoice[]) {
  if (!slots.length || choices.length !== slots.length || new Set(choices.map(choice => choice.slot_id)).size !== slots.length) throw new Error("Choose every collection piece once.");
  return slots.map(slot => {
    const choice = choices.find(row => row.slot_id === slot.id);
    if (!choice) throw new Error("Missing collection piece.");
    return viewingRoomSelection(slot, choice.product_id, choice.finish_key, choice.size_key, choice.colourway_id, choice.axis_colours, choice.quantity ?? slot.quantity ?? 1);
  });
}
export function visualizationPlacements(items: ViewingRoomChoice[]) {
  return items.map(item => ({ product_id: item.id, product_name: item.product_name, brand_name: item.brand_name ?? "", quantity: item.quantity ?? 1, category: item.category, subcategory: item.subcategory, image_url: item.image_url, dimensions: item.dimensions, selected_finishes: proposalSelectedFinishes({ ...item, finish_options: [] }).map(finish => ({ axis: finish.label, name: finish.name, image_url: finish.image_url })) }));
}
export function visualizationSignature(items: ViewingRoomChoice[]) {
  return JSON.stringify(visualizationPlacements(items).map(({ image_url: _image, ...item }) => ({ ...item, selected_finishes: item.selected_finishes.map(({ image_url: _swatch, ...finish }) => finish).sort((a,b) => a.axis.localeCompare(b.axis)) })));
}