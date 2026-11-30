import type { ViewingRoomChoice, ViewingRoomSlot } from "./viewingRoom";
import { validEyeLevelTarget } from "../../supabase/functions/_shared/eyeLevelPlacement";
import { eyeLevelFunctionalRole } from "../../supabase/functions/_shared/eyeLevelPrompt";

export type ResidenceRoomPin = {
  id: string;
  x: number;
  y: number;
  productName: string;
  brandName?: string;
  dimensions?: string | null;
  savedPin?: boolean;
};

type PinRole = ReturnType<typeof eyeLevelFunctionalRole> | "side_table" | "rug";

function classifyPinRole(piece: Pick<ViewingRoomChoice, "product_name" | "category" | "subcategory">): PinRole {
  const text = `${piece.category ?? ""} ${piece.subcategory ?? ""} ${piece.product_name}`.toLowerCase();
  if (/\b(?:rugs?|carpets?|kilims?|runners?)\b/.test(text)) return "rug";
  if (/\b(?:side[\s_-]*tables?|end[\s_-]*tables?|occasional[\s_-]*tables?|mono\s+sts|moco\s+sts)\b/.test(text)) return "side_table";
  return eyeLevelFunctionalRole(piece);
}

const DEFAULT_ROLE_ANCHORS: Record<PinRole, Array<{ x: number; y: number }>> = {
  pendant: [{ x: 50, y: 34 }, { x: 40, y: 30 }, { x: 60, y: 30 }],
  dining_table: [{ x: 50, y: 56 }, { x: 46, y: 58 }],
  dining_chair: [{ x: 42, y: 58 }, { x: 58, y: 58 }, { x: 46, y: 61 }],
  console: [{ x: 14, y: 66 }, { x: 20, y: 64 }],
  coffee_table: [{ x: 46, y: 74 }, { x: 50, y: 76 }],
  lounge_chair: [{ x: 70, y: 68 }, { x: 76, y: 75 }, { x: 32, y: 68 }],
  sofa: [{ x: 48, y: 72 }, { x: 56, y: 70 }],
  side_table: [{ x: 80, y: 78 }, { x: 64, y: 78 }],
  floor_lamp: [{ x: 84, y: 58 }, { x: 24, y: 56 }],
  rug: [{ x: 44, y: 86 }, { x: 56, y: 86 }],
  other: [{ x: 30, y: 70 }, { x: 62, y: 70 }, { x: 36, y: 52 }, { x: 66, y: 52 }],
};

function clampCoord(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(value * 10) / 10));
}

function avoidOverlap(candidate: { x: number; y: number }, placed: Array<{ x: number; y: number }>): { x: number; y: number } {
  const minDist = 7.5;
  const clear = (pt: { x: number; y: number }) => placed.every(other => Math.hypot(other.x - pt.x, other.y - pt.y) >= minDist);
  if (clear(candidate)) return candidate;
  for (let ring = 1; ring <= 4; ring++) {
    const radius = ring * 6;
    for (let step = 0; step < 8; step++) {
      const angle = (step * Math.PI) / 4;
      const pt = {
        x: clampCoord(candidate.x + Math.cos(angle) * radius, 8, 92),
        y: clampCoord(candidate.y + Math.sin(angle) * radius, 12, 90),
      };
      if (clear(pt)) return pt;
    }
  }
  return candidate;
}

/** Resolve saved furniture centers; staged renders never receive invented role-based coordinates. */
export function resolveRoomHotspotPins(
  slots: ViewingRoomSlot[],
  selectedPieces: Record<string, ViewingRoomChoice>,
  placementTargets?: Record<string, unknown> | null,
  options: { allowEstimated?: boolean } = {},
): ResidenceRoomPin[] {
  const placed: Array<{ x: number; y: number }> = [];
  const roleCounts: Partial<Record<PinRole, number>> = {};
  const preliminary = slots.map(slot => {
    const piece = selectedPieces[slot.id] ?? slot;
    const saved = placementTargets?.[slot.id];
    if (validEyeLevelTarget(saved)) {
      const pt = { x: saved.x, y: saved.y };
      placed.push(pt);
      return {
        id: slot.id,
        x: pt.x,
        y: pt.y,
        productName: piece.product_name,
        ...(piece.brand_name ? { brandName: piece.brand_name } : {}),
        dimensions: piece.dimensions,
        savedPin: true,
        pending: false as const,
        piece,
      };
    }
    return {
      id: slot.id,
      x: 50,
      y: 60,
      productName: piece.product_name,
      ...(piece.brand_name ? { brandName: piece.brand_name } : {}),
      dimensions: piece.dimensions,
      savedPin: false,
      pending: true as const,
      piece,
    };
  });
  return preliminary.flatMap(({ pending, piece, ...pin }) => {
    if (!pending) return [pin];
    if (options.allowEstimated === false) return [];
    const role = classifyPinRole(piece);
    const idx = roleCounts[role] ?? 0;
    roleCounts[role] = idx + 1;
    const anchors = DEFAULT_ROLE_ANCHORS[role];
    const anchor = anchors[idx % anchors.length] ?? { x: 50, y: 60 };
    const pt = avoidOverlap(anchor, placed);
    placed.push(pt);
    return [{ ...pin, x: pt.x, y: pt.y }];
  });
}