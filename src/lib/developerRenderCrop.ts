export const CROP_ASPECTS = [
  { key: "original", label: "Original" },
  { key: "16:9", label: "16:9" },
  { key: "4:3", label: "4:3" },
  { key: "3:2", label: "3:2" },
] as const;

export type CropAspectKey = (typeof CROP_ASPECTS)[number]["key"];
export type CropSize = { width: number; height: number };
export type CropOffset = { x: number; y: number };
export type CropCenter = { x: number; y: number };
export type CropSourceRect = { x: number; y: number; width: number; height: number };

export const MIN_CROP_ZOOM = 1;
export const MAX_CROP_ZOOM = 4;

function assertPositive(size: CropSize): void {
  if (size.width <= 0 || size.height <= 0) throw new Error("Crop dimensions must be positive.");
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.min(1, Math.max(0, value));
}

export function clampCropZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return MIN_CROP_ZOOM;
  return Math.round(Math.min(MAX_CROP_ZOOM, Math.max(MIN_CROP_ZOOM, zoom)) * 100) / 100;
}

/** Smallest scale that fills the crop frame without exposing empty pixels. */
export function cropCoverScale(image: CropSize, frame: CropSize): number {
  assertPositive(image);
  assertPositive(frame);
  return Math.max(frame.width / image.width, frame.height / image.height);
}

/** Keep the displayed image within its valid pan range, centring any fitted axis. */
export function clampCropOffset(offset: CropOffset, image: CropSize, frame: CropSize, scale: number): CropOffset {
  assertPositive(image);
  assertPositive(frame);
  if (scale <= 0) throw new Error("Crop scale must be positive.");
  const displayed = { width: image.width * scale, height: image.height * scale };
  const clampAxis = (value: number, displayedSize: number, frameSize: number) => {
    if (displayedSize <= frameSize) return (frameSize - displayedSize) / 2;
    return Math.min(0, Math.max(frameSize - displayedSize, value));
  };
  return {
    x: clampAxis(offset.x, displayed.width, frame.width),
    y: clampAxis(offset.y, displayed.height, frame.height),
  };
}

export function centerCropOffset(image: CropSize, frame: CropSize, scale: number): CropOffset {
  return clampCropOffset({
    x: (frame.width - image.width * scale) / 2,
    y: (frame.height - image.height * scale) / 2,
  }, image, frame, scale);
}

/** Convert the visible frame back to source-image pixels for lossless canvas cropping. */
export function cropSourceRect(offset: CropOffset, image: CropSize, frame: CropSize, scale: number): CropSourceRect {
  assertPositive(image);
  assertPositive(frame);
  if (scale <= 0) throw new Error("Crop scale must be positive.");
  const width = Math.min(image.width, frame.width / scale);
  const height = Math.min(image.height, frame.height / scale);
  return {
    x: Math.min(image.width - width, Math.max(0, -offset.x / scale)),
    y: Math.min(image.height - height, Math.max(0, -offset.y / scale)),
    width,
    height,
  };
}

/** Capture the crop's focal centre in normalized [0, 1] image coordinates for preset reuse. */
export function cropPresetCenter(offset: CropOffset, image: CropSize, frame: CropSize, scale: number): CropCenter {
  const source = cropSourceRect(offset, image, frame, scale);
  return {
    x: clampUnit((source.x + source.width / 2) / image.width),
    y: clampUnit((source.y + source.height / 2) / image.height),
  };
}

/** Restore a preset's normalized focal centre onto any frame size or render resolution. */
export function cropOffsetForCenter(center: CropCenter, image: CropSize, frame: CropSize, scale: number): CropOffset {
  assertPositive(image);
  assertPositive(frame);
  if (scale <= 0) throw new Error("Crop scale must be positive.");
  return clampCropOffset(
    {
      x: frame.width / 2 - clampUnit(center.x) * image.width * scale,
      y: frame.height / 2 - clampUnit(center.y) * image.height * scale,
    },
    image,
    frame,
    scale,
  );
}

/** Preserve source resolution where practical while bounding browser memory and upload size. */
export function cropOutputSize(source: CropSize, maxEdge = 4096): CropSize {
  assertPositive(source);
  if (maxEdge <= 0) throw new Error("Maximum crop size must be positive.");
  const ratio = Math.min(1, maxEdge / Math.max(source.width, source.height));
  return {
    width: Math.max(1, Math.round(source.width * ratio)),
    height: Math.max(1, Math.round(source.height * ratio)),
  };
}
