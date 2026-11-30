export const EYE_LEVEL_ASPECTS = ["1:1", "2:3", "3:2", "3:4", "4:3", "4:5", "5:4", "9:16", "16:9", "21:9"] as const;

export const PRIVATE_ROOM_IMAGE_CONFIG = { aspect_ratio: "16:9", image_size: "1K" } as const;
export const PRIVATE_ROOM_SHELL_MAX_PX = 1024;
export const PRIVATE_ROOM_PRODUCT_MAX_PX = 512;

export function fitImageWithin(width: number, height: number, maxDimension: number): { width: number; height: number } {
  if (![width, height, maxDimension].every(n => Number.isFinite(n) && n > 0)) throw new Error("Invalid image resize dimensions.");
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Fit the complete source in a supported canvas; never crop or stretch room pixels. */
export function eyeLevelFrame(width: number, height: number, requestedAspect?: typeof EYE_LEVEL_ASPECTS[number]) {
  if (![width, height].every(n => Number.isInteger(n) && n > 0)) throw new Error("Invalid room image dimensions.");
  if (requestedAspect && !EYE_LEVEL_ASPECTS.includes(requestedAspect)) throw new Error("Unsupported room output aspect ratio.");
  const ratio = width / height;
  const aspect = requestedAspect ?? EYE_LEVEL_ASPECTS.reduce((best, next) => {
    const value = (label: string) => { const [w, h] = label.split(":").map(Number); return (w ?? 1) / (h ?? 1); };
    return Math.abs(Math.log(value(next) / ratio)) < Math.abs(Math.log(value(best) / ratio)) ? next : best;
  });
  const [w = 1, h = 1] = aspect.split(":").map(Number);
  const unit = Math.ceil(Math.max(width / w, height / h));
  const canvasWidth = unit * w, canvasHeight = unit * h;
  return { width, height, canvasWidth, canvasHeight, x: Math.floor((canvasWidth - width) / 2), y: Math.floor((canvasHeight - height) / 2), aspect };
}

export function eyeLevelOutputBounds(frame: ReturnType<typeof eyeLevelFrame>, width: number, height: number) {
  if (Math.abs((width / height) / (frame.canvasWidth / frame.canvasHeight) - 1) > 0.015) {
    throw new Error("The generated view changed the room framing and was not applied. Your shell and furniture are unchanged.");
  }
  return { x: Math.round(frame.x * width / frame.canvasWidth), y: Math.round(frame.y * height / frame.canvasHeight), width: Math.round(frame.width * width / frame.canvasWidth), height: Math.round(frame.height * height / frame.canvasHeight) };
}

/** A room-only ceiling/header strip cannot legitimately change during furniture staging. */
export function requireStableRoomFrame(source: ArrayLike<number>, output: ArrayLike<number>, maxDeviation = 0.08) {
  if (!source.length || source.length !== output.length) throw new Error("Room framing could not be verified.");
  let deviation = 0;
  for (let i = 0; i < source.length; i++) deviation += Math.abs((source[i] ?? 0) - (output[i] ?? 0)) / 255;
  const mean = deviation / source.length;
  if (mean > maxDeviation) throw new Error(`The AI changed the room framing (header drift ${(mean * 100).toFixed(1)}%), so this render was not applied. Your original room and furniture remain unchanged.`);
}

const CEILING_FIXTURE_RE = /\b(?:suspension|pendant|chandelier|ceiling\s*(?:lamp|light|fixture))\b/i;

/** Ceiling fixtures (pendants/suspensions/chandeliers) hang directly inside the top 20% strip. */
export function stableRoomFrameTolerance(
  pieces: Array<{ product_name?: string | null; category?: string | null; subcategory?: string | null }> | null | undefined,
  privateRoom = false,
): number {
  const hasCeilingFixture = Array.isArray(pieces) && pieces.some(p =>
    CEILING_FIXTURE_RE.test(`${p?.product_name ?? ""} ${p?.category ?? ""} ${p?.subcategory ?? ""}`),
  );
  if (hasCeilingFixture) return 0.24;
  return privateRoom ? 0.14 : 0.08;
}