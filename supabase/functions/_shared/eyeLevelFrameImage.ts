import { Image } from "https://deno.land/x/imagescript@1.2.17/mod.ts";
import { EYE_LEVEL_ASPECTS, PRIVATE_ROOM_PRODUCT_MAX_PX, eyeLevelFrame, eyeLevelOutputBounds, fitImageWithin, requireStableRoomFrame } from "./eyeLevelFraming.ts";
import { safeFetch } from "./safeFetch.ts";
import { Buffer } from "node:buffer";

const MAX_REMOTE_IMAGE_BYTES = 25 * 1024 * 1024;

async function fetchImageBytes(url: string, label: string, fetcher: typeof fetch = (input, init) => safeFetch(String(input), init)): Promise<{ bytes: Uint8Array; contentType: string | null }> {
  if (url.startsWith("data:image/")) {
    const match = url.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i);
    if (!match?.[1] || !match[2]) throw new Error(`${label} is not a valid base64 image.`);
    return { bytes: new Uint8Array(Buffer.from(match[2], "base64")), contentType: match[1].toLowerCase() };
  }
  const response = await fetcher(url, { redirect: "manual" });
  if (!response.ok) throw new Error(`${label} could not be fetched (HTTP ${response.status}).`);
  const contentType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? null;
  if (contentType && !contentType.startsWith("image/")) throw new Error(`${label} returned ${contentType} instead of an image.`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_REMOTE_IMAGE_BYTES) throw new Error(`${label} image is empty or exceeds the size limit.`);
  return { bytes, contentType };
}
async function decode(url: string, label = "The room image") {
  const { bytes } = await fetchImageBytes(url, label);
  return Image.decode(bytes);
}
async function encodeDataUrl(image: Image, jpegQuality?: number) {
  if (jpegQuality) {
    const bytes = await image.encodeJPEG(jpegQuality);
    return `data:image/jpeg;base64,${Buffer.from(bytes).toString("base64")}`;
  }
  const bytes = await image.encode();
  return `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`;
}
function sampleCeilingStrip(image: Image): number[] {
  const bytes: number[] = [];
  // Compare the unobstructed upper 20% at a fixed grid, excluding alpha.
  for (let y = 0; y < 20; y++) for (let x = 0; x < 100; x++) {
    const offset = (Math.min(image.height - 1, Math.floor(y * image.height / 100)) * image.width + Math.min(image.width - 1, Math.floor(x * image.width / 100))) * 4;
    for (let c = 0; c < 3; c++) bytes.push(image.bitmap[offset + c] ?? 0);
  }
  return bytes;
}
export async function prepareEyeLevelFrame(
  url: string,
  requestedAspect?: typeof EYE_LEVEL_ASPECTS[number],
  options?: { maxDimension?: number; jpegQuality?: number },
) {
  const source = await decode(url, "Empty room shell");
  if (source.width * source.height > 24000000) throw new Error("Use a room image below 24 megapixels.");
  if (options?.maxDimension && Math.max(source.width, source.height) > options.maxDimension) {
    const resized = fitImageWithin(source.width, source.height, options.maxDimension);
    source.resize(resized.width, resized.height);
  }
  const sourceStrip = sampleCeilingStrip(source);
  const frame = eyeLevelFrame(source.width, source.height, requestedAspect);
  const canvas = new Image(frame.canvasWidth, frame.canvasHeight).fill(0x808080ff);
  canvas.composite(source, frame.x, frame.y);
  return { frame, imageUrl: await encodeDataUrl(canvas, options?.jpegQuality), sourceStrip };
}
export async function eyeLevelImageAspect(url: string) {
  const source = await decode(url);
  if (source.width * source.height > 24000000) throw new Error("Use a room image below 24 megapixels.");
  return eyeLevelFrame(source.width, source.height).aspect;
}
export async function restoreEyeLevelFrame(
  url: string,
  frame: ReturnType<typeof eyeLevelFrame>,
  sourceUrl?: string,
  preparedSourceStrip?: number[],
  options?: { retainGeneratedResolution?: boolean; jpegQuality?: number; maxHeaderDeviation?: number },
) {
  const output = await decode(url, "Generated room render");
  const bounds = eyeLevelOutputBounds(frame, output.width, output.height);
  // Remove only our temporary matte, never any part of the original room.
  output.crop(bounds.x, bounds.y, bounds.width, bounds.height);
  if (!options?.retainGeneratedResolution || output.width < frame.width || output.height < frame.height) output.resize(frame.width, frame.height);
  if (sourceUrl) {
    const strip = preparedSourceStrip ?? sampleCeilingStrip(await decode(sourceUrl, "Empty room shell"));
    requireStableRoomFrame(strip, sampleCeilingStrip(output), options?.maxHeaderDeviation ?? 0.08);
  }
  return encodeDataUrl(output, options?.jpegQuality);
}
export async function preparePrivateProductThumbnail(
  value: string,
  label: string,
  fetcher: typeof fetch = (input, init) => safeFetch(String(input), init),
  maxDimension = PRIVATE_ROOM_PRODUCT_MAX_PX,
  jpegQuality = 80,
): Promise<string> {
  // Reuse already-compact browser-prepared 512px JPEG data URIs without extra WASM decode overhead.
  if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=\s]+$/i.test(value) && value.length <= 220_000) {
    return value;
  }
  const { bytes } = await fetchImageBytes(value, label, fetcher);
  const image = await Image.decode(bytes);
  if (Math.max(image.width, image.height) > maxDimension) {
    const size = fitImageWithin(image.width, image.height, maxDimension);
    image.resize(size.width, size.height);
  }
  const backdrop = new Image(image.width, image.height).fill(0xffffffff);
  backdrop.composite(image, 0, 0);
  return encodeDataUrl(backdrop, jpegQuality);
}