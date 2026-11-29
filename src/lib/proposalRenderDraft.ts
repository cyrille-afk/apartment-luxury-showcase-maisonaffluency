import { resolveSightlineCues, validEyeLevelCamera, type EyeLevelCamera, type EyeLevelSightlineCues } from "../../supabase/functions/_shared/eyeLevelCamera";
import { validEyeLevelTarget, type EyeLevelTarget } from "../../supabase/functions/_shared/eyeLevelPlacement";
import { validRoomZone, type RoomZone } from "./roomZone";
export { validEyeLevelTarget, requireEyeLevelTargets } from "../../supabase/functions/_shared/eyeLevelPlacement";
export type { EyeLevelTarget } from "../../supabase/functions/_shared/eyeLevelPlacement";
export { cameraHeading, cameraSideNormals, defaultSightlineCues, eyeLevelCameraKey, planPoint, resolveSightlineCues, sameShellKey, sanitizeSightlineCues, validEyeLevelCamera } from "../../supabase/functions/_shared/eyeLevelCamera";
export type { CameraHeading, EyeLevelCamera, EyeLevelSightlineCues, PlanPoint } from "../../supabase/functions/_shared/eyeLevelCamera";

export function formatPinProductLabel(name: string): string {
  return name.replace(/\bGUM(?=\s+armchair\b)/gi, "OUM");
}

export function formatPinDimensions(dimensions?: string | null): string {
  if (!dimensions) return "Dimensions unconfirmed";
  const cleaned = dimensions
    .replace(/\(\s*\d+(?:[.,]\d+)?\s*(?:kg|kgs|lb|lbs)\s*\)/gi, "")
    .replace(/(?:\s*[—–\-/,·|]\s*|\s+)\d+(?:[.,]\d+)?\s*(?:kg|kgs|lb|lbs)\b/gi, "")
    .replace(/^[\s—–\-/,·|]+|[\s—–\-/,·|]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return cleaned || "Dimensions unconfirmed";
}

export type ProposalProduct = {
  id: string; product_id?: string; product_name: string; brand_name: string; image_url: string;
  dimensions?: string; materials?: string; isExternal?: boolean; rotation?: number; room_section?: string;
  material_override?: string; selected_finishes?: { axis: string; name: string; image_url?: string | null }[];
  pdf_url?: string; pdf_urls?: { label: string; url: string; filename?: string }[];
  target?: EyeLevelTarget;
  category_role?: string; width_m?: number; depth_m?: number; height_m?: number;
};
export type ProposalRenderDraft = {
  sourceKey: string; view: "axonometric" | "eye-level"; camera: EyeLevelCamera | null;
  shellUrl: string | null; shellKey: string | null; products: ProposalProduct[];
  axonometricResult: string | null; eyeLevelResult: string | null;
  shellSource?: "generated" | "upload" | "sandbox";
  /** True only when a generated shell passed the automatic room-match check and was approved, or was loaded from a saved package room. */
  shellApproved?: boolean;
  roomZone?: RoomZone | null;
  sightlineCues?: EyeLevelSightlineCues | null;
};
export function restoreProposalRenderDraft(raw: unknown, sourceKey: string): ProposalRenderDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (value["sourceKey"] !== sourceKey) return null;
  const durable = (v: unknown) => typeof v === "string" && /^(https?:\/\/|\/)/.test(v) ? v : null;
  const camera = validEyeLevelCamera(value["camera"]) ? value["camera"] : null;
  const sightlineCues = camera && value["sightlineCues"] ? resolveSightlineCues(camera, value["sightlineCues"]) : undefined;
  return {
    sourceKey, view: value["view"] === "eye-level" ? "eye-level" : "axonometric",
    camera,
    ...restoredShell(value),
    roomZone: validRoomZone(value["roomZone"]) ? value["roomZone"] : null,
    ...(sightlineCues ? { sightlineCues } : {}),
    products: Array.isArray(value["products"]) ? value["products"].filter((p): p is ProposalProduct => Boolean(p && typeof p === "object" && typeof p.id === "string" && typeof p.product_name === "string" && typeof p.brand_name === "string" && durable(p.image_url))).slice(0, 10).map(p => { const { target, ...rest } = p; return validEyeLevelTarget(target) ? { ...rest, target } : rest; }) : [],
    axonometricResult: durable(value["axonometricResult"]), eyeLevelResult: durable(value["eyeLevelResult"]),
  };
}
// Generated shells restore only with an explicit approval marker; older unchecked AI shells are dropped so they can never resurface.
function restoredShell(value: Record<string, unknown>): Pick<ProposalRenderDraft, "shellUrl" | "shellKey" | "shellSource" | "shellApproved"> {
  const url = typeof value["shellUrl"] === "string" && /^(https?:\/\/|\/)/.test(value["shellUrl"]) ? value["shellUrl"] : null;
  const key = typeof value["shellKey"] === "string" ? value["shellKey"] : null;
  const source = value["shellSource"] === "upload" || value["shellSource"] === "sandbox" ? value["shellSource"] : "generated";
  if (source !== "generated") return { shellUrl: url, shellKey: key, shellSource: source };
  if (value["shellApproved"] !== true) return { shellUrl: null, shellKey: null, shellSource: "generated" };
  return { shellUrl: url, shellKey: key, shellSource: "generated", shellApproved: true };
}
