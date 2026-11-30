export type RoomHotspotDetectionPiece = {
  slot_id?: string | null;
  id?: string | null;
  product_id?: string | null;
  product_name: string;
  brand_name?: string | null;
  category?: string | null;
  subcategory?: string | null;
  target?: { x: number; y: number; instruction?: string } | null;
};

export type DetectedRoomHotspot = { id: string; x: number; y: number };
export type RoomHotspotTarget = { x: number; y: number; instruction: string };

export const roomHotspotDetectionSchema = {
  type: "object",
  properties: {
    pieces: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          x: { type: "number" },
          y: { type: "number" },
        },
        required: ["id", "x", "y"],
        additionalProperties: false,
      },
    },
  },
  required: ["pieces"],
  additionalProperties: false,
} as const;

export function roomHotspotId(piece: RoomHotspotDetectionPiece, index: number): string {
  return piece.slot_id || piece.id || piece.product_id || `piece-${index + 1}`;
}

export function roomHotspotDetectionPrompt(pieces: RoomHotspotDetectionPiece[]): string {
  const namedPieces = pieces.map((piece, index) => {
    const id = roomHotspotId(piece, index);
    const taxonomy = [piece.category, piece.subcategory].filter(Boolean).join(" / ") || "Furniture";
    const previous = piece.target && Number.isFinite(piece.target.x) && Number.isFinite(piece.target.y)
      ? ` Previous approximate pin (${piece.target.x.toFixed(1)}%, ${piece.target.y.toFixed(1)}%) is ONLY an instance-disambiguation hint, never the answer.`
      : "";
    return `- ID ${id}: ${piece.product_name}${piece.brand_name ? ` by ${piece.brand_name}` : ""}; ${taxonomy}.${previous}`;
  }).join("\n");
  return `Inspect the attached FURNISHED ROOM IMAGE directly. Locate the exact visible center of every requested active furniture piece.
${namedPieces}

COORDINATE RULES:
- x is the percentage from the image's left edge to the piece's visible bounding-box center; y is the percentage from the image's top edge to that same center.
- Use the actual rendered image dimensions: left=0, right=100, top=0, bottom=100. Return values from 1 to 99 only.
- Center the pin on the visible object itself, never on empty floor, its shadow, its base/floor contact point, a wall, ceiling, or nearby furniture.
- For a pendant/chandelier, center on the visible fixture body, not its ceiling canopy or cable. For a rug, center on the visible rug surface. For a console/table/chair, use the center of the whole visible silhouette.
- Repeated products are separate instances. Return the exact supplied ID for each instance; use product type, position, and previous hints only to distinguish duplicates.
- Do not copy previous approximate coordinates unless the visible center independently confirms them.
- Return one entry for every requested piece you can locate confidently. Omit any requested piece that is absent or cannot be located confidently; never invent coordinates.
- Return JSON only, with no commentary.`;
}

export function normalizeDetectedRoomHotspots(value: unknown, pieces: RoomHotspotDetectionPiece[]): DetectedRoomHotspot[] {
  const requested = new Set(pieces.map((piece, index) => roomHotspotId(piece, index)));
  const seen = new Set<string>();
  const entries = Array.isArray(value) ? value : [];
  const normalized: DetectedRoomHotspot[] = [];
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    const candidate = entry as Record<string, unknown>;
    const id = typeof candidate.id === "string" ? candidate.id : "";
    const x = typeof candidate.x === "number" ? candidate.x : Number.NaN;
    const y = typeof candidate.y === "number" ? candidate.y : Number.NaN;
    if (!requested.has(id) || seen.has(id) || !Number.isFinite(x) || !Number.isFinite(y) || x < 1 || x > 99 || y < 1 || y > 99) continue;
    seen.add(id);
    normalized.push({ id, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
  }
  return normalized;
}

export function parseDetectedRoomHotspots(rawText: string, pieces: RoomHotspotDetectionPiece[]): DetectedRoomHotspot[] {
  const trimmed = rawText.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
  const parsed = JSON.parse(trimmed) as { pieces?: unknown };
  return normalizeDetectedRoomHotspots(parsed.pieces, pieces);
}

export function mergeDetectedRoomHotspots(
  previous: Record<string, RoomHotspotTarget> | null | undefined,
  detected: DetectedRoomHotspot[],
): Record<string, RoomHotspotTarget> {
  const merged: Record<string, RoomHotspotTarget> = { ...(previous ?? {}) };
  for (const hotspot of detected) {
    merged[hotspot.id] = {
      x: hotspot.x,
      y: hotspot.y,
      instruction: merged[hotspot.id]?.instruction ?? "",
    };
  }
  return merged;
}
