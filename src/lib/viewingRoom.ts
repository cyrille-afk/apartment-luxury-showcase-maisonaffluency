import { z } from "zod";
import { layoutSpatialItems, spatialLayoutBounds } from "./spatialLayoutEngine";
import type { PlacedObject } from "@/components/trade/visualiser/SceneObject";

const url = z.string().refine(value => value.startsWith("https://") || value.startsWith("/__l5e/"), "Invalid media URL").nullable();
const material = z.object({ id: z.string(), name: z.string(), category: z.string(), brand_name: z.string(), image_url: url, material_type: z.string().nullable(), color_family: z.string().nullable() });
export const viewingRoomItemSchema = z.object({ id: z.string().uuid(), product_name: z.string(), brand_name: z.string().nullable().optional(), category: z.string().nullable(), subcategory: z.string().nullable(), image_url: url, dimensions: z.string().nullable(), width_mm: z.number().nullable(), depth_mm: z.number().nullable(), height_mm: z.number().nullable(), glb_url: url, material_roles: z.record(z.string(), z.enum(["fabric", "backrest", "base", "top", "ignore"])).optional(), lead_time: z.string().nullable(), materials: z.record(z.string(), material) });
export const viewingRoomPackageSchema = z.object({ id: z.string().uuid(), tier_name: z.string(), package_price: z.number().nonnegative(), currency: z.enum(["EUR", "USD", "SGD", "GBP", "CHF"]), description: z.string(), lead_time_weeks: z.number().nullable() });
export const viewingRoomSchema = z.object({ name: z.string(), logo: url, hero: url, project_name: z.string(), layouts: z.array(z.object({ id: z.string().uuid(), name: z.string(), floorplan_url: url, specs_label: z.string().nullable(), room_environment_glb: url, packages: z.array(viewingRoomPackageSchema) })) });
export type ViewingRoom = z.infer<typeof viewingRoomSchema>;
export type ViewingRoomItem = z.infer<typeof viewingRoomItemSchema>;
export const viewingRoomFinishSchema = z.object({ key: z.string(), label: z.string(), retail_price: z.number().nonnegative(), materials: z.record(z.string(), material), image_url: url, lead_time: z.string().nullable(), size_key: z.string().optional(), dimensions: z.string().optional(), colourways: z.array(material).default([]), axes: z.array(z.object({ role: z.enum(["seat", "backrest", "frame"]), label: z.string(), value: z.string().nullable(), colours: z.array(material).default([]) })).default([]) });
export type ViewingRoomAxisRole = "seat" | "backrest" | "frame";
export const AXIS_MATERIAL_KEY: Record<ViewingRoomAxisRole, string> = { seat: "upholstery", backrest: "backrest", frame: "base" };
export const viewingRoomChoiceSchema = viewingRoomItemSchema.extend({ quantity: z.number().int().min(1).max(99).optional(), retail_price: z.number().nullable(), retail_price_from: z.boolean().default(false), finish_options: z.array(viewingRoomFinishSchema).default([]), finish_key: z.string().optional(), size_key: z.string().optional(), colourway_id: z.string().optional(), axis_colours: z.partialRecord(z.enum(["seat", "backrest", "frame"]), z.string()).optional(), size_options: z.array(z.object({ key: z.string(), label: z.string() })).default([]) });
export const viewingRoomSlotSchema = viewingRoomChoiceSchema.extend({ alternatives: z.array(viewingRoomChoiceSchema), is_swappable: z.boolean().default(true), allow_finish_customization: z.boolean().default(true) });
export type ViewingRoomChoice = z.infer<typeof viewingRoomChoiceSchema>;
export type ViewingRoomSlot = z.infer<typeof viewingRoomSlotSchema>;
export function viewingRoomTotal(base: number, slots: ViewingRoomSlot[], choices: Record<string, ViewingRoomChoice>): number {
  return slots.reduce((sum, slot) => {
    const choice = choices[slot.id];
    if (!choice) return sum;
    const approved = choice.id === slot.id ? slot : slot.is_swappable ? slot.alternatives.find(row => row.id === choice.id) : null;
    if (!approved || approved.retail_price == null || slot.retail_price == null) throw new Error("Unapproved or unpriced choice");
    const quantity = choice.quantity ?? slot.quantity ?? 1;
    const selected = viewingRoomSelection(slot, choice.id, choice.finish_key, choice.size_key, choice.colourway_id, choice.axis_colours, quantity);
    return sum + Number(selected.retail_price) * quantity - slot.retail_price * (slot.quantity ?? 1);
  }, base);
}

export function viewingRoomSelection(slot: ViewingRoomSlot, productId: string, finishKey?: string, sizeKey?: string, colourwayId?: string, axisColours?: Partial<Record<ViewingRoomAxisRole, string>>, quantity?: number): ViewingRoomChoice {
  const product = productId === slot.id ? slot : slot.is_swappable ? slot.alternatives.find(row => row.id === productId) : null;
  if (!product) throw new Error("Unapproved choice");
  const selectedQuantity = quantity ?? slot.quantity ?? product.quantity ?? 1;
  if (!Number.isInteger(selectedQuantity) || selectedQuantity < 1 || selectedQuantity > 99) throw new Error("Unapproved quantity");
  const finish = finishKey && slot.allow_finish_customization ? product.finish_options.find(row => row.key === finishKey) : null;
  if (finishKey && !finish) throw new Error("Unapproved finish");
  if ((finish && finish.size_key !== sizeKey) || (sizeKey && !finish)) throw new Error("Unapproved size");
  if (!finish) { if (colourwayId || (axisColours && Object.keys(axisColours).length)) throw new Error("Unapproved colourway"); return { ...product, quantity: selectedQuantity }; }
  const colourway = colourwayId ? finish.colourways.find(row => row.id === colourwayId) : undefined;
  if (colourwayId && !colourway) throw new Error("Unapproved colourway");
  const { colourways: _colourways, ...rest } = finish;
  const materials = !colourway
    ? finish.materials
    : !/fabric|leather|upholster/i.test(colourway.category) && !finish.materials["upholstery"] && (finish.materials["top"] || finish.materials["base"])
      ? { ...finish.materials, ...(finish.materials["top"] ? { top: colourway } : {}), ...(finish.materials["base"] ? { base: colourway } : {}) }
      : { ...finish.materials, upholstery: colourway };
  const selected: ViewingRoomChoice = { ...product, ...rest, id: product.id, finish_key: finish.key, retail_price_from: false, materials, quantity: selectedQuantity };
  if (colourway) selected.colourway_id = colourway.id; else delete selected.colourway_id;
  const picked: Partial<Record<ViewingRoomAxisRole, string>> = {};
  for (const [role, id] of Object.entries(axisColours ?? {}) as [ViewingRoomAxisRole, string][]) {
    const colour = (finish.axes ?? []).find(axis => axis.role === role)?.colours.find(row => row.id === id);
    if (!colour) throw new Error("Unapproved colourway");
    selected.materials = { ...selected.materials, [AXIS_MATERIAL_KEY[role]]: colour };
    picked[role] = id;
  }
  if (Object.keys(picked).length) selected.axis_colours = picked; else delete selected.axis_colours;
  return selected;
}

export function viewingRoomSizeSelection(slot: ViewingRoomSlot, draft: ViewingRoomChoice, sizeKey: string): ViewingRoomChoice {
  const product = draft.id === slot.id ? slot : slot.alternatives.find(row => row.id === draft.id);
  if (!product?.size_options?.some(size => size.key === sizeKey)) throw new Error("Unapproved size");
  const previous = product.finish_options.find(finish => finish.key === draft.finish_key);
  const available = product.finish_options.filter(finish => finish.size_key === sizeKey);
  const finish = available.find(option => option.label === previous?.label) ?? available[0];
  if (!finish) throw new Error("Unapproved size");
  const colourway = draft.colourway_id && finish.colourways.some(row => row.id === draft.colourway_id) ? draft.colourway_id : undefined;
  return viewingRoomSelection(slot, draft.id, finish.key, sizeKey, colourway, keptAxisColours(finish, draft.axis_colours), draft.quantity);
}

/** Only named visual materials and measured placement enter the client renderer. */
export function viewingRoomComposition(items: ViewingRoomItem[]) {
  const placements = layoutSpatialItems(items);
  const bounds = spatialLayoutBounds(placements);
  const objects: PlacedObject[] = placements.map(({ item, x, z, rotationY, isAnchor }) => ({
    id: item.id, instanceId: item.id, product_name: item.product_name, brand_name: "", image_url: item.image_url, dimensions: item.dimensions,
    width_mm: item.width_mm, depth_mm: item.depth_mm, height_mm: item.height_mm, glb_url: item.glb_url, position: [x, 0, z], rotation: [0, rotationY, 0], scale: 1, isAnchor,
    baseMaterial: item.materials.base, topMaterial: item.materials.top, upholsteryMaterial: item.materials.upholstery,
    partMaterials: { frame: item.materials.base ?? null },
  }));
  return { objects, width: Math.max(7.2, bounds.width + 2), depth: Math.max(6, bounds.depth + 2) };
}

export type ViewingRoomCameraPreset = "living" | "terrace" | "overview";
export function viewingRoomCamera(view: ViewingRoomCameraPreset, width: number, depth: number, aspect = 1.8): { position: [number, number, number]; target: [number, number, number] } {
  // Retreat outside the open front; fit horizontal bounds and the nearest floor edge.
  const tangent = Math.tan(48 * Math.PI / 360);
  const retreat = depth / 2 + Math.max(1.65 / tangent, width / (2 * tangent * Math.max(.35, aspect)));
  const x = view === "living" ? width * .12 : view === "terrace" ? -width * .18 : 0;
  return { position: [x, 1.35, retreat * (view === "overview" ? 1.12 : 1)], target: [0, 1.35, 0] };
}

export function viewingRoomLeadTime(weeks: number | null, items?: ViewingRoomItem[]): string {
  if (weeks != null && weeks > 0) return `${weeks} weeks`;
  const times = items?.map(item => item.lead_time?.match(/\d+/g)?.map(Number) ?? []);
  if (!times?.length || times.some(time => !time.length)) return "To be confirmed";
  return `${Math.max(...times.flat())} weeks`;
}
/** Finishes the 3D viewer should paint. An unconfigured piece borrows the materials of the finish option priced as presented, so it never opens bare. */
export function viewingRoomViewerMaterials(choice: ViewingRoomChoice): ViewingRoomChoice["materials"] {
  if (choice.finish_key || choice.materials.upholstery || choice.materials.base || choice.materials.top) return choice.materials;
  const sizeKey = choice.size_key ?? choice.size_options[0]?.key;
  const match = choice.finish_options.find(option => option.size_key === sizeKey && option.retail_price === choice.retail_price && Object.keys(option.materials).length > 0);
  const first = match?.colourways[0];
  return match ? { ...match.materials, ...(first && !match.materials["upholstery"] && /fabric|leather|upholster/i.test(first.category) ? { upholstery: first } : {}) } : choice.materials;
}

/** Keep per-axis colour picks that are still approved on the newly chosen finish. */
export function keptAxisColours(finish: ViewingRoomChoice["finish_options"][number] | undefined, picks: Partial<Record<ViewingRoomAxisRole, string>> | undefined) {
  const kept: Partial<Record<ViewingRoomAxisRole, string>> = {};
  for (const [role, id] of Object.entries(picks ?? {}) as [ViewingRoomAxisRole, string][]) if (finish?.axes?.some(axis => axis.role === role && axis.colours.some(row => row.id === id))) kept[role] = id;
  return kept;
}

type ViewingRoomMaterial = ViewingRoomItem["materials"][string];
/** Cropped swatch previews for a Stage 3 card: selected finishes once customized, otherwise active + available finish-option swatches (or same-piece package defaults when no finish options exist). */
export function viewingRoomCardSwatches(piece: ViewingRoomChoice, fallbackItem?: ViewingRoomItem, limit = 5): ViewingRoomMaterial[] {
  const seen = new Map<string, ViewingRoomMaterial>();
  const add = (material: ViewingRoomMaterial | undefined) => {
    if (!material?.image_url || seen.has(material.id) || seen.size >= limit) return;
    seen.set(material.id, material);
  };
  for (const [axis, material] of Object.entries(viewingRoomViewerMaterials(piece))) {
    if (!axis.startsWith("default-")) add(material);
  }
  if (piece.finish_key) return [...seen.values()];
  for (const option of piece.finish_options) Object.values(option.materials ?? {}).forEach(add);
  for (const option of piece.finish_options) {
    (option.colourways ?? []).forEach(add);
    (option.axes ?? []).forEach(axis => (axis.colours ?? []).forEach(add));
  }
  if (piece.finish_options.length === 0) {
    Object.values(piece.materials).forEach(add);
    if (fallbackItem && fallbackItem.id === piece.id) Object.values(fallbackItem.materials).forEach(add);
  }
  return [...seen.values()];
}
