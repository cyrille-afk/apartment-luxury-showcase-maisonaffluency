import type { ViewingRoomChoice, ViewingRoomSlot } from "./viewingRoom";

export type RoomSlotSnapshot = {
  slot_id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  finish_key: string | null;
  size_key: string | null;
  colourway_id: string | null;
  axis_colours: Record<string, string>;
};

export type RoomSelectionDiffItem = {
  slot_id: string;
  changeKind: "swap" | "quantity" | "finish";
  previousProductName: string;
  currentProductName: string;
};

function normalizedAxes(axes: Partial<Record<string, string>> | undefined): Record<string, string> {
  if (!axes) return {};
  return Object.fromEntries(
    Object.entries(axes)
      .filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].length > 0)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}

function sameAxes(a: Record<string, string>, b: Record<string, string>): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every(key => a[key] === b[key]);
}

export function snapshotRoomChoices(
  slots: ViewingRoomSlot[],
  selectedPieces: Record<string, ViewingRoomChoice> = {},
): Record<string, RoomSlotSnapshot> {
  const snapshot: Record<string, RoomSlotSnapshot> = {};
  for (const slot of slots) {
    const piece = selectedPieces[slot.id] ?? slot;
    snapshot[slot.id] = {
      slot_id: slot.id,
      product_id: piece.id,
      product_name: piece.product_name,
      quantity: piece.quantity ?? slot.quantity ?? 1,
      finish_key: piece.finish_key ?? null,
      size_key: piece.size_key ?? null,
      colourway_id: piece.colourway_id ?? null,
      axis_colours: normalizedAxes(piece.axis_colours),
    };
  }
  return snapshot;
}

export function diffRoomSelections(
  baseline: Record<string, RoomSlotSnapshot>,
  current: Record<string, RoomSlotSnapshot>,
): { changed: RoomSelectionDiffItem[]; unchangedNames: string[] } {
  const changed: RoomSelectionDiffItem[] = [];
  const unchangedNames: string[] = [];
  for (const curr of Object.values(current)) {
    const prev = baseline[curr.slot_id];
    if (!prev || prev.product_id !== curr.product_id) {
      changed.push({
        slot_id: curr.slot_id,
        changeKind: "swap",
        previousProductName: prev?.product_name ?? curr.product_name,
        currentProductName: curr.product_name,
      });
    } else if (prev.quantity !== curr.quantity) {
      changed.push({
        slot_id: curr.slot_id,
        changeKind: "quantity",
        previousProductName: prev.product_name,
        currentProductName: curr.product_name,
      });
    } else if (
      prev.finish_key !== curr.finish_key ||
      prev.size_key !== curr.size_key ||
      prev.colourway_id !== curr.colourway_id ||
      !sameAxes(prev.axis_colours, curr.axis_colours)
    ) {
      changed.push({
        slot_id: curr.slot_id,
        changeKind: "finish",
        previousProductName: prev.product_name,
        currentProductName: curr.product_name,
      });
    } else {
      unchangedNames.push(curr.product_name);
    }
  }
  return { changed, unchangedNames };
}

export function buildSurgicalRoomDiffHeader(args: {
  modifiedNames: string[];
  unchangedNames: string[];
  hasFinishSwatches?: boolean;
}): string {
  const modifiedList = args.modifiedNames.filter(Boolean).join(", ");
  const unchangedList = args.unchangedNames.filter(Boolean);
  const preserveList = unchangedList.length
    ? `Keep the entire room, windows, ${unchangedList.join(", ")}, and all unchanged pieces 100% identical.`
    : "Keep the entire room, windows, and all unchanged pieces 100% identical.";
  const refNoun = args.hasFinishSwatches
    ? "its attached studio reference photo and selected finish swatch"
    : "its attached studio reference photo";
  return `${preserveList} Do NOT add any extra sofas, armchairs, chairs, tables, or decor. NEVER build, extend, or invent any new walls, drywall partitions, nib walls, or columns; keep 100% of the existing architecture, window spans, and open floor plan of the base room shell completely unchanged. Modify ONLY ${modifiedList} using ${refNoun}.`;
}