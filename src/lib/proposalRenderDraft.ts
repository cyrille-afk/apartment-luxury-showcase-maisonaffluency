import { DEFAULT_EYE_LEVEL_FLOORING, EYE_LEVEL_FLOORING_OPTIONS, resolveFlooringMaterial, resolveSightlineCues, sanitizeSightlineCues, validEyeLevelCamera, type EyeLevelCamera, type EyeLevelFlooringMaterial, type EyeLevelSightlineCues } from "../../supabase/functions/_shared/eyeLevelCamera";
import { validEyeLevelTarget, type EyeLevelTarget } from "../../supabase/functions/_shared/eyeLevelPlacement";
import type { ShellCheckCode, ShellCheckResult, ShellInspectionReport } from "../../supabase/functions/_shared/eyeLevelShellChecks";
import { sanitizeRecentShells, type RecentEyeLevelShell } from "./recentEyeLevelShells";
import { validRoomZone, type RoomZone } from "./roomZone";
export { validEyeLevelTarget, requireEyeLevelTargets } from "../../supabase/functions/_shared/eyeLevelPlacement";
export type { EyeLevelTarget } from "../../supabase/functions/_shared/eyeLevelPlacement";
export { cameraHeading, cameraSideNormals, DEFAULT_EYE_LEVEL_FLOORING, defaultSightlineCues, EYE_LEVEL_FLOORING_OPTIONS, eyeLevelCameraKey, planPoint, resolveFlooringMaterial, resolveSightlineCues, reverseEyeLevelCamera, reverseSightlineCues, sameShellKey, sanitizeSightlineCues, validEyeLevelCamera } from "../../supabase/functions/_shared/eyeLevelCamera";
export type { CameraHeading, EyeLevelCamera, EyeLevelFlooringMaterial, EyeLevelSightlineCues, PlanPoint } from "../../supabase/functions/_shared/eyeLevelCamera";

export function formatPinProductLabel(name: string): string {
  return name.replace(/\bGUM(?=\s+armchair\b)/gi, "OUM");
}

/**
 * Return the active empty eye-level shell usable for proposal staging and saving.
 * Camera, sightline, or flooring edits after shell approval do not invalidate an
 * already-approved, uploaded, or sandbox-captured room shell.
 */
export function activeEyeLevelShell(
  shellUrl: string | null | undefined,
  shellSource: "generated" | "upload" | "sandbox",
  shellApproved: boolean,
): string | null {
  if (!shellUrl) return null;
  return shellSource !== "generated" || shellApproved ? shellUrl : null;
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
  /** Pending generated shell still awaiting review in the modal; never promoted to shellUrl on restore. */
  pendingShellCandidate?: ProposalShellCandidateDraft | null;
  /** Durable URLs of recently generated shells so discarded or older previews remain selectable. */
  recentShells?: RecentEyeLevelShell[];
  roomZone?: RoomZone | null;
  sightlineCues?: EyeLevelSightlineCues | null;
  flooringMaterial?: EyeLevelFlooringMaterial;
};
export type ProposalShellCandidateDraft = {
  url: string;
  shellKey: string;
  attempt: number;
  check: ShellCheckResult | null;
  retryFeedback: string | null;
  sightlineCues?: EyeLevelSightlineCues | null;
  direction?: "original" | "reverse";
  camera?: EyeLevelCamera | null;
};
const SHELL_CHECK_CODES = new Set<ShellCheckCode>(["wrong_room", "wrong_camera", "wrong_sightline", "invented_openings", "invented_columns", "straightened_curve", "kitchen_mismatch", "furniture_in_shell", "inspection_failed"]);
const REPORT_BOOL_KEYS: (keyof ShellInspectionReport)[] = ["architectureMatchesCrop", "cameraDirectionMatches", "leftSideMatches", "aheadMatches", "rightSideMatches", "onlyDrawnOpenings", "noInventedColumns", "curvedGlazingMatches", "fixedKitchenMatchesPlan", "emptyOfMovableFurniture"];
export function restoreProposalRenderDraft(raw: unknown, sourceKey: string): ProposalRenderDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (value["sourceKey"] !== sourceKey) return null;
  const durable = (v: unknown) => typeof v === "string" && /^(https?:\/\/|\/)/.test(v) ? v : null;
  const camera = validEyeLevelCamera(value["camera"]) ? value["camera"] : null;
  const sightlineCues = camera && value["sightlineCues"] ? resolveSightlineCues(camera, value["sightlineCues"]) : undefined;
  const pendingShellCandidate = restoredShellCandidate(value["pendingShellCandidate"]);
  const recentShells = sanitizeRecentShells(value["recentShells"]);
  const flooringMaterial = typeof value["flooringMaterial"] === "string" && Object.hasOwn(EYE_LEVEL_FLOORING_OPTIONS, value["flooringMaterial"])
    ? resolveFlooringMaterial(value["flooringMaterial"])
    : undefined;
  return {
    sourceKey, view: value["view"] === "eye-level" ? "eye-level" : "axonometric",
    camera,
    ...restoredShell(value),
    ...(pendingShellCandidate ? { pendingShellCandidate } : {}),
    ...(recentShells.length > 0 ? { recentShells } : {}),
    roomZone: validRoomZone(value["roomZone"]) ? value["roomZone"] : null,
    ...(sightlineCues ? { sightlineCues } : {}),
    ...(flooringMaterial ? { flooringMaterial } : {}),
    products: Array.isArray(value["products"]) ? value["products"].filter((p): p is ProposalProduct => Boolean(p && typeof p === "object" && typeof p.id === "string" && typeof p.product_name === "string" && typeof p.brand_name === "string" && durable(p.image_url))).slice(0, 10).map(p => { const { target, ...rest } = p; return validEyeLevelTarget(target) ? { ...rest, target } : rest; }) : [],
    axonometricResult: durable(value["axonometricResult"]), eyeLevelResult: durable(value["eyeLevelResult"]),
  };
}
// Generated shells restore only with an explicit approval marker; older unchecked AI shells are dropped so they can never resurface.
function restoredShell(value: Record<string, unknown>): Pick<ProposalRenderDraft, "shellUrl" | "shellKey" | "shellSource" | "shellApproved"> {
  const url = typeof value["shellUrl"] === "string" && /^(https?:\/\/|\/)/.test(value["shellUrl"]) ? value["shellUrl"] : null;
  const key = typeof value["shellKey"] === "string" ? value["shellKey"] : null;
  const source = value["shellSource"] === "upload" || value["shellSource"] === "sandbox" ? value["shellSource"] : "generated";
  const hasEyeLevelResult = typeof value["eyeLevelResult"] === "string" && /^(https?:\/\/|\/)/.test(value["eyeLevelResult"]);
  if (source !== "generated") return { shellUrl: url, shellKey: key, shellSource: source };
  if (value["shellApproved"] !== true && !hasEyeLevelResult) return { shellUrl: null, shellKey: null, shellSource: "generated" };
  return { shellUrl: url, shellKey: key, shellSource: "generated", shellApproved: true };
}
function restoredShellCandidate(raw: unknown): ProposalShellCandidateDraft | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as Record<string, unknown>;
  const url = typeof v["url"] === "string" && /^(https?:\/\/|\/)/.test(v["url"]) ? v["url"] : null;
  const shellKey = typeof v["shellKey"] === "string" && v["shellKey"].length > 0 ? v["shellKey"] : null;
  const attempt = typeof v["attempt"] === "number" && Number.isInteger(v["attempt"]) && v["attempt"] > 0 ? v["attempt"] : 1;
  if (!url || !shellKey) return null;
  let check: ShellCheckResult | null = null;
  if (v["check"] && typeof v["check"] === "object") {
    const c = v["check"] as Record<string, unknown>;
    if (typeof c["passed"] === "boolean" && Array.isArray(c["violations"])) {
      const violations = c["violations"].filter((item): item is ShellCheckResult["violations"][number] => Boolean(item && typeof item === "object" && typeof (item as Record<string, unknown>)["code"] === "string" && SHELL_CHECK_CODES.has((item as Record<string, unknown>)["code"] as ShellCheckCode) && typeof (item as Record<string, unknown>)["message"] === "string"));
      let report: ShellInspectionReport | null = null;
      if (c["report"] && typeof c["report"] === "object") {
        const r = c["report"] as Record<string, unknown>;
        if (REPORT_BOOL_KEYS.every(k => typeof r[k] === "boolean") && typeof r["observedLayout"] === "string" && typeof r["summary"] === "string") {
          report = r as unknown as ShellInspectionReport;
        }
      }
      check = { passed: c["passed"], violations, report };
    }
  }
  const retryFeedback = typeof v["retryFeedback"] === "string" ? v["retryFeedback"] : null;
  const sightlineCues = sanitizeSightlineCues(v["sightlineCues"]);
  const direction = v["direction"] === "reverse" ? "reverse" : v["direction"] === "original" ? "original" : undefined;
  const candidateCamera = validEyeLevelCamera(v["camera"]) ? v["camera"] : null;
  if (direction === "reverse" && !candidateCamera) return null;
  return { url, shellKey, attempt, check, retryFeedback, ...(sightlineCues ? { sightlineCues } : {}), ...(direction ? { direction } : {}), ...(candidateCamera ? { camera: candidateCamera } : {}) };
}
