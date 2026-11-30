export type PlanPoint = { x: number; y: number };
export type EyeLevelCamera = { position: PlanPoint; target: PlanPoint };
export type EyeLevelSightlineCues = { left: string; ahead: string; right: string };
export type CameraHeading = "left" | "right" | "up" | "down";
export const EYE_LEVEL_HEIGHT_M = 1.5;
export const EYE_LEVEL_LENS_MM = 30;
export const EYE_LEVEL_FLOORING_OPTIONS = {
  cream_marble_travertine: "Large-Format Cream Marble / Travertine Slabs",
  warm_oak_plank: "Warm Oak Plank",
  herringbone_parquet: "Herringbone Parquet",
} as const;
export type EyeLevelFlooringMaterial = keyof typeof EYE_LEVEL_FLOORING_OPTIONS;
export const DEFAULT_EYE_LEVEL_FLOORING: EyeLevelFlooringMaterial = "cream_marble_travertine";

export function resolveFlooringMaterial(value: unknown): EyeLevelFlooringMaterial {
  return typeof value === "string" && Object.hasOwn(EYE_LEVEL_FLOORING_OPTIONS, value)
    ? (value as EyeLevelFlooringMaterial)
    : DEFAULT_EYE_LEVEL_FLOORING;
}

export function cameraHeading(camera: EyeLevelCamera): CameraHeading {
  const dx = camera.target.x - camera.position.x;
  const dy = camera.target.y - camera.position.y;
  return Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
}

// Screen-space forward is (dx, dy), with +x right and +y down. These are the
// viewer's left/right normals, not the plan's or a mathematical y-up frame's.
export function cameraSideNormals(camera: EyeLevelCamera): { left: PlanPoint; right: PlanPoint } {
  const dx = camera.target.x - camera.position.x;
  const dy = camera.target.y - camera.position.y;
  return {
    left: { x: dy, y: -dx },
    right: { x: -dy, y: dx },
  };
}

function lookingUpRight(camera: EyeLevelCamera): boolean {
  const { left, right } = cameraSideNormals(camera);
  return left.x < 0 && left.y < 0 && right.x > 0 && right.y > 0;
}

function cardinalSightlineCues(camera: EyeLevelCamera): EyeLevelSightlineCues {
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

export function defaultSightlineCues(camera: EyeLevelCamera): EyeLevelSightlineCues {
  if (lookingUpRight(camera)) {
    return {
      left: "Open-plan Italian kitchen island and cabinetry",
      ahead: "Open living and dining zone & solid far plaster wall",
      right: "Curved floor-to-ceiling terrace glass windows",
    };
  }
  return cardinalSightlineCues(camera);
}

export function resolveSightlineCues(camera: EyeLevelCamera, value: unknown): EyeLevelSightlineCues {
  const cues = sanitizeSightlineCues(value);
  if (!cues) return defaultSightlineCues(camera);
  // Upgrade only the exact old automatic up/right template on an up-right
  // arrow. User-edited architectural descriptions always remain untouched.
  const legacy = cardinalSightlineCues(camera);
  if (lookingUpRight(camera) && cues.left === legacy.left && cues.ahead === legacy.ahead && cues.right === legacy.right) {
    return defaultSightlineCues(camera);
  }
  return cues;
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

/** Rotate the view in place by exactly 180°, keeping the target inside the plan. */
export function reverseEyeLevelCamera(camera: EyeLevelCamera): EyeLevelCamera {
  if (!validEyeLevelCamera(camera)) throw new Error("Place a valid camera and sightline first.");
  const dx = camera.target.x - camera.position.x;
  const dy = camera.target.y - camera.position.y;
  const length = Math.hypot(dx, dy);
  const x = -dx / length;
  const y = -dy / length;
  const bounds: number[] = [];
  if (x > 0) bounds.push((100 - camera.position.x) / x);
  if (x < 0) bounds.push(-camera.position.x / x);
  if (y > 0) bounds.push((100 - camera.position.y) / y);
  if (y < 0) bounds.push(-camera.position.y / y);
  const boundaryDistance = Math.min(...bounds);
  const distance = Math.min(length, boundaryDistance);
  if (!Number.isFinite(distance) || distance < 2) throw new Error("Move the camera away from the crop edge before reversing its view.");
  const target = {
    x: Math.max(0, Math.min(100, camera.position.x + x * distance)),
    y: Math.max(0, Math.min(100, camera.position.y + y * distance)),
  };
  return { position: { ...camera.position }, target };
}

export function reverseSightlineCues(camera: EyeLevelCamera, value: unknown): EyeLevelSightlineCues {
  const original = resolveSightlineCues(camera, value);
  const reversed = reverseEyeLevelCamera(camera);
  return {
    left: original.right,
    ahead: defaultSightlineCues(reversed).ahead,
    right: original.left,
  };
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

