import { z } from "zod";
import { cameraGuideGeometry } from "./eyeLevelCameraGuide";

const point = z.object({ x: z.number().finite().min(0).max(100), y: z.number().finite().min(0).max(100) });
export const cameraSchematicSchema = z.object({
  cropBox: z.object({ x: z.number().finite().min(0).max(100), y: z.number().finite().min(0).max(100), width: z.number().finite().positive().max(100), height: z.number().finite().positive().max(100) }).refine(box => box.x + box.width <= 100.001 && box.y + box.height <= 100.001),
  cameraPos: point,
  targetPos: point,
  floorplanUrl: z.string().url().startsWith("https://").max(4096),
});
export type CameraSchematicData = z.infer<typeof cameraSchematicSchema>;

// Coordinates are percentages of the uncropped source, exactly as stored by Studio.
export function residenceCameraGeometry(data: CameraSchematicData, width: number, height: number) {
  const box = data.cropBox;
  const local = (p: { x: number; y: number }) => ({ x: (p.x - box.x) * 100 / box.width, y: (p.y - box.y) * 100 / box.height });
  const crop = { x: width * box.x / 100, y: height * box.y / 100, width: width * box.width / 100, height: height * box.height / 100 };
  return { crop, guide: cameraGuideGeometry({ position: local(data.cameraPos), target: local(data.targetPos) }, crop.width, crop.height) };
}

export function parseCameraSchematic(value: unknown): CameraSchematicData | null {
  const parsed = cameraSchematicSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

// Signed URLs for the same asset are still the same floor plan.
export function residenceSchematicMode(data: unknown, schematicUrl?: string | null, floorplanUrls: (string | null | undefined)[] = []): "live" | "image" | null {
  if (parseCameraSchematic(data)) return "live";
  if (!schematicUrl) return null;
  const identity = (url: string) => url.split(/[?#]/)[0];
  return floorplanUrls.some(url => url && identity(url) === identity(schematicUrl)) ? null : "image";
}