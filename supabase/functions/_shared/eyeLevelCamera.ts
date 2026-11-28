export type PlanPoint = { x: number; y: number };
export type EyeLevelCamera = { position: PlanPoint; target: PlanPoint };
export type EyeLevelSightlineCues = { left: string; ahead: string; right: string };
export type CameraHeading = "left" | "right" | "up" | "down";
export const EYE_LEVEL_HEIGHT_M = 1.5;
export const EYE_LEVEL_LENS_MM = 30;

export function cameraHeading(camera: EyeLevelCamera): CameraHeading {
  const dx = camera.target.x - camera.position.x;
  const dy = camera.target.y - camera.position.y;
  return Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
}

export function defaultSightlineCues(camera: EyeLevelCamera): EyeLevelSightlineCues {
  switch (cameraHeading(camera)) {
    case "left":
      return {
        left: "Curved floor-to-ceiling terrace glass windows",
        ahead: "Open dining zone & solid far plaster wall",
        right: "Open-plan Italian kitchen island and cabinetry",
      };
    case "right":
      return {
        left: "Open-plan Italian kitchen island and cabinetry",
        ahead: "Curved corner terrace glazing & outer lounge perimeter",
        right: "Curved floor-to-ceiling terrace glass windows",
      };
    case "up":
      return {
        left: "Open dining zone & solid interior plaster wall",
        ahead: "Open-plan Italian kitchen island, cabinetry & interior walls",
        right: "Solid interior partition wall",
      };
    case "down":
      return {
        left: "Curved corner terrace glazing & lounge perimeter",
        ahead: "Floor-to-ceiling terrace glass windows",
        right: "Open dining zone & solid interior plaster wall",
      };
  }
}

export function sanitizeSightlineCues(value: unknown): EyeLevelSightlineCues | undefined {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Record<string, unknown>;
  const clean = (field: unknown) => typeof field === "string" ? field.trim().slice(0, 240) : "";
  const cues = { left: clean(v["left"]), ahead: clean(v["ahead"]), right: clean(v["right"]) };
  return cues.left || cues.ahead || cues.right ? cues : undefined;
}

export function validEyeLevelCamera(value: unknown): value is EyeLevelCamera {
  if (!value || typeof value !== "object") return false;
  const camera = value as Record<string, unknown>;
  const point = (p: unknown): p is PlanPoint => {
    if (!p || typeof p !== "object") return false;
    const v = p as Record<string, unknown>;
    return [v["x"], v["y"]].every(n => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 100);
  };
  return point(camera["position"]) && point(camera["target"]) &&
    Math.hypot(camera["position"].x - camera["target"].x, camera["position"].y - camera["target"].y) >= 2;
}

export function planPoint(clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }): PlanPoint {
  return { x: Math.max(0, Math.min(100, (clientX - rect.left) / rect.width * 100)), y: Math.max(0, Math.min(100, (clientY - rect.top) / rect.height * 100)) };
}

export function eyeLevelCameraKey(source: string, camera: EyeLevelCamera): string {
  const stableSource = source.split(/[?#]/)[0] ?? source;
  return JSON.stringify([stableSource, camera.position.x, camera.position.y, camera.target.x, camera.target.y, EYE_LEVEL_HEIGHT_M, EYE_LEVEL_LENS_MM]);
}

export function normalizeShellKey(key: string | null): string | null {
  if (!key) return null;
  return key.replace(/\["(https?:\/\/[^"?#]+)[?#][^"]*"/, '["$1"');
}

export function sameShellKey(a: string | null, b: string | null): boolean {
  return Boolean(a && b && normalizeShellKey(a) === normalizeShellKey(b));
}

