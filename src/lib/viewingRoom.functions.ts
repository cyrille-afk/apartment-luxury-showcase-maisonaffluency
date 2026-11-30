import { createServerFn } from "@tanstack/react-start";
import { getCookie, setCookie, getRequestUrl, getRequestHeader, setResponseHeader } from "@tanstack/react-start/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database, Json } from "@/integrations/supabase/types";
import { viewingRoomSchema, viewingRoomItemSchema, viewingRoomSlotSchema, viewingRoomChoiceSchema } from "./viewingRoom";
import { viewingRoomPath, viewingRoomGatePath, viewingRoomCookieName, isShortViewingRoomCode } from "./viewingRoomLink";
import { activePiecesSignature, activeRoomPieceSchema, approvedVisualizationPieces, residenceShellsSchema, visualizationChoiceSchema, visualizationPlacements, visualizationSignature } from "./residenceVisualization";
import { residenceRoomSchema, roomSelectionKey, residenceKeyplanUrl } from "./residenceRooms";
import { buildSurgicalRoomDiffHeader } from "./residenceRoomDiff";
import { validEyeLevelTarget } from "./proposalRenderDraft";
import { eyeLevelExactQuantityPrompt, eyeLevelFunctionalRole, eyeLevelSilhouetteCallout } from "../../supabase/functions/_shared/eyeLevelPrompt";
import { returnedHotspots } from "./residenceRenderHotspots";
import { mergeDetectedRoomHotspots, type RoomHotspotDetectionPiece, type RoomHotspotTarget } from "../../supabase/functions/_shared/roomHotspots";

const token = z.string().min(8).max(128).regex(/^[a-zA-Z0-9_-]+(?:-[a-zA-Z0-9_-]+)*$/);
const locator = z.string().min(1).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"];
  if (!key || !url) throw new Error("Viewing room is temporarily unavailable.");
  return createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers); if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization"); headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  } } });
}
async function clientAttemptKey(): Promise<string> {
  const ip = getRequestHeader("cf-connecting-ip") ?? getRequestHeader("x-real-ip") ?? "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`viewing-room:${ip}`));
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
}
async function findActiveDeveloperProject(slug: string): Promise<{ id: string; developer_name: string } | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("developer_projects")
    .select("id, developer_name, access_expires_at")
    .is("access_revoked_at", null);
  if (error) throw new Error("Viewing room is temporarily unavailable.");
  const now = Date.now();
  const match = (data ?? []).find(row =>
    viewingRoomPath(row.developer_name) === `/viewing-room/${slug}` &&
    (!row.access_expires_at || Date.parse(row.access_expires_at) > now),
  );
  return match ? { id: match.id, developer_name: match.developer_name } : null;
}
async function resolveCredential(value: string, allowEnded = false): Promise<string | null> {
  if (!isShortViewingRoomCode(value)) return value.length >= 20 ? value : null;
  const attemptKey = await clientAttemptKey();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const result = await supabaseAdmin.rpc("resolve_viewing_room_short_code", { _code: value.toUpperCase(), _attempt_key: attemptKey, _allow_ended: allowEnded });
  if (result.error) throw new Error("Viewing room is temporarily unavailable.");
  return result.data ?? null;
}
async function establishRoomSession(credential: string, expectedLocator?: string): Promise<{ path: string } | null> {
  const { data: room, error } = await publicClient().rpc("get_developer_viewing_room", { _token: credential });
  if (error) throw new Error("Viewing room is temporarily unavailable.");
  if (!room) return null;
  const parsed = viewingRoomSchema.parse(room);
  const path = viewingRoomPath(parsed.name);
  const slug = path.split("/").pop() ?? "";
  if (expectedLocator && expectedLocator !== slug) return null;
  setCookie(viewingRoomCookieName(slug), credential, { httpOnly: true, secure: getRequestUrl().protocol === "https:", sameSite: "strict", path: "/", maxAge: 604800 });
  return { path };
}
export const redeemViewingRoomAccess = createServerFn({ method: "POST" }).inputValidator(z.object({ token, locator: locator.optional() })).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "private, no-store");
  const credential = await resolveCredential(data.token);
  if (!credential) return null;
  return establishRoomSession(credential, data.locator);
});
const emailCodeRequestResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("rate_limited") }),
  z.object({ status: z.literal("cooldown") }),
  z.object({ status: z.literal("issued"), id: z.string().uuid(), email: z.string().email(), code: z.string().regex(/^\d{6}$/), developer_name: z.string(), developer_logo_url: z.string().nullable() }),
]);
export const requestViewingRoomEmailCode = createServerFn({ method: "POST" }).inputValidator(z.object({ locator, email: z.string().trim().email().max(255) })).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "private, no-store");
  const project = await findActiveDeveloperProject(data.locator);
  if (!project) return { ok: true as const };
  const attemptKey = await clientAttemptKey();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: raw, error } = await supabaseAdmin.rpc("request_viewing_room_email_code", {
    _developer_project_id: project.id,
    _email: data.email,
    _attempt_key: attemptKey,
  });
  if (error) throw new Error("We couldn’t generate an access code right now. Please try again.");
  if (!raw) return { ok: true as const };
  const parsed = emailCodeRequestResultSchema.parse(raw);
  if (parsed.status === "rate_limited") return { ok: false as const, reason: "rate_limited" as const };
  if (parsed.status === "cooldown") return { ok: false as const, reason: "cooldown" as const };
  const origin = getRequestUrl().origin.startsWith("https://") ? getRequestUrl().origin : "https://www.maisonaffluency.com";
  const { error: sendError } = await supabaseAdmin.functions.invoke("send-transactional-email", {
    body: {
      templateName: "viewing-room-access-code",
      recipientEmail: parsed.email,
      idempotencyKey: `viewing-room-code-${parsed.id}`,
      templateData: {
        developerName: parsed.developer_name,
        developerLogoUrl: parsed.developer_logo_url,
        code: parsed.code,
        link: `${origin}${viewingRoomGatePath(parsed.developer_name)}`,
      },
    },
  });
  if (sendError) throw new Error("Your access code couldn’t be emailed right now. Please try again.");
  return { ok: true as const };
});
export const verifyViewingRoomEmailCode = createServerFn({ method: "POST" }).inputValidator(z.object({ locator, email: z.string().trim().email().max(255), code: z.string().trim().regex(/^\d{6}$/) })).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "private, no-store");
  const project = await findActiveDeveloperProject(data.locator);
  if (!project) return null;
  const attemptKey = await clientAttemptKey();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: credential, error } = await supabaseAdmin.rpc("verify_viewing_room_email_code", {
    _developer_project_id: project.id,
    _email: data.email,
    _code: data.code,
    _attempt_key: attemptKey,
  });
  if (error) throw new Error("Viewing room is temporarily unavailable.");
  if (!credential) return null;
  return establishRoomSession(credential, data.locator);
});
export const clearViewingRoomAccess = createServerFn({ method: "POST" }).inputValidator(z.object({ locator })).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "private, no-store");
  setCookie(viewingRoomCookieName(data.locator), "", { httpOnly: true, secure: getRequestUrl().protocol === "https:", sameSite: "strict", path: "/", maxAge: 0, expires: new Date(0) });
  return { cleared: true };
});
async function verifiedRoom(slug: string) {
  const credential = getCookie(viewingRoomCookieName(slug));
  if (!credential) return null;
  const { data, error } = await publicClient().rpc("get_developer_viewing_room", { _token: credential });
  if (error) throw new Error("Viewing room is temporarily unavailable.");
  const room = data ? viewingRoomSchema.parse(data) : null;
  return room && viewingRoomPath(room.name) === `/viewing-room/${slug}` ? { room, credential } : null;
}
export const getViewingRoom = createServerFn({ method: "POST" }).inputValidator(z.object({ token: locator })).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "private, no-store");
  return (await verifiedRoom(data.token))?.room ?? null;
});
export const checkViewingRoomAccess = createServerFn({ method: "POST" }).inputValidator(z.object({ token })).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "private, no-store");
  const credential = await resolveCredential(data.token, true);
  if (!credential) return null;
  const { data: status, error } = await publicClient().rpc("get_viewing_room_access_status", { _token: credential });
  if (error) throw new Error("Viewing room is temporarily unavailable.");
  return status === "expired" || status === "revoked" ? status : null;
});
export const getViewingRoomChoices = createServerFn({ method: "POST" }).inputValidator(z.object({ token: locator, packageId: z.string().uuid() })).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "private, no-store");
  const access = await verifiedRoom(data.token);
  if (!access) return null;
  const result = await publicClient().rpc("get_viewing_room_personalization", { _token: access.credential, _package_id: data.packageId });
  if (result.error) throw new Error("Collection choices couldn’t load.");
  return result.data ? z.object({ items: z.array(viewingRoomSlotSchema), allow_alternatives: z.boolean().default(true) }).parse(result.data) : null;
});
export const getViewingRoomSubcategoryAlternatives = createServerFn({ method: "POST" }).inputValidator(z.object({ token: locator, packageId: z.string().uuid(), slotId: z.string().uuid() })).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "private, no-store");
  const access = await verifiedRoom(data.token);
  if (!access) return null;
  const result = await publicClient().rpc("get_viewing_room_subcategory_alternatives", { _token: access.credential, _package_id: data.packageId, _slot_id: data.slotId });
  if (result.error) throw new Error("Subcategory alternatives couldn’t load.");
  return result.data ? z.array(viewingRoomChoiceSchema).parse(result.data) : [];
});
export const getViewingRoomProductDetails = createServerFn({ method: "POST" }).inputValidator(z.object({ token: locator, packageId: z.string().uuid(), slotId: z.string().uuid(), productId: z.string().uuid().optional(), productName: z.string().trim().min(1).max(200).optional() })).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "private, no-store");
  const access = await verifiedRoom(data.token);
  if (!access) return null;
  const result = await publicClient().rpc("get_viewing_room_product_details", {
    _token: access.credential,
    _package_id: data.packageId,
    _slot_id: data.slotId,
    ...(data.productId ? { _product_id: data.productId } : {}),
    ...(data.productName ? { _product_name: data.productName } : {}),
  });
  if (result.error) throw new Error("Piece details couldn’t load.");
  return result.data ? viewingRoomChoiceSchema.parse(result.data) : null;
});
export const lockViewingRoomProposal = createServerFn({ method: "POST" }).inputValidator(z.object({ token: locator, packageId: z.string().uuid(), requestKey: z.string().uuid(), choices: z.array(visualizationChoiceSchema).max(50), visualizationId: z.string().uuid().optional() })).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "private, no-store");
  const access = await verifiedRoom(data.token);
  if (!access) throw new Error("Please enter your private access code again.");
  const result = await publicClient().rpc("lock_viewing_room_proposal", { _token: access.credential, _package_id: data.packageId, _request_key: data.requestKey, _choices: data.choices });
  if (result.error) throw new Error("Your proposal couldn’t be locked. Please try again.");
  const final = z.object({
    package: z.string(),
    currency: z.string(),
    total: z.number(),
    items: z.array(viewingRoomChoiceSchema),
    status: z.literal("requested"),
    proposal_id: z.string().uuid().optional(),
    share_token: z.string().optional(),
    axonometric_render_url: z.string().nullable().optional(),
    walkthrough_url: z.string().nullable().optional(),
  }).parse(result.data);
  if (data.visualizationId && final.proposal_id) {
    final.axonometric_render_url = await attachPrivateVisualization(access.credential, data.packageId, data.visualizationId, final.proposal_id, final.items);
  }
  return final;
});
export const getViewingRoomPackage = createServerFn({ method: "POST" }).inputValidator(z.object({ token: locator, packageId: z.string().uuid() })).handler(async ({ data }) => {
  setResponseHeader("Cache-Control", "private, no-store");
  const access = await verifiedRoom(data.token);
  if (!access) return null;
  const { data: result, error } = await publicClient().rpc("get_viewing_room_package", { _token: access.credential, _package_id: data.packageId });
  if (error) throw new Error("This package is temporarily unavailable.");
  return result ? z.object({ items: z.array(viewingRoomItemSchema).max(50) }).parse(result) : null;
});

async function credentialHash(credential: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(credential));
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2,"0")).join("");
}
async function canBypassVisualizationAllowance(): Promise<boolean> {
  const authorization = getRequestHeader("authorization");
  const accessToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const authenticated = await supabaseAdmin.auth.getUser(accessToken);
  if (authenticated.error || !authenticated.data.user) return false;
  const roles = await Promise.all((["admin", "super_admin"] as const).map(role =>
    supabaseAdmin.rpc("has_role", { _user_id: authenticated.data.user.id, _role: role }),
  ));
  return roles.some(result => !result.error && result.data === true);
}
async function freshRoomImage(url: string) {
  const match = url.match(/\/storage\/v1\/object\/(?:sign|public|authenticated)\/trade-private\/([^?]+)/);
  if (!match?.[1]) return url;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const result = await supabaseAdmin.storage.from("trade-private").createSignedUrl(decodeURIComponent(match[1]),3600);
  if (result.error || !result.data?.signedUrl) throw new Error("This room image couldn’t load. Please retry.");
  const signed = new URL(result.data.signedUrl);
  const original = new URL(url);
  return `${original.origin}${signed.pathname}${signed.search}`;
}
async function saveDetectedHotspots(
  client: SupabaseClient<Database>,
  roomId: string | undefined,
  previous: unknown,
  rawDetected: unknown,
  pieces: RoomHotspotDetectionPiece[],
): Promise<Record<string, RoomHotspotTarget>> {
  const detected = returnedHotspots(rawDetected, pieces);
  const previousTargets = previous && typeof previous === "object" && !Array.isArray(previous)
    ? previous as Record<string, RoomHotspotTarget>
    : {};
  const hotspots = mergeDetectedRoomHotspots(previousTargets, detected);
  if (roomId && detected.length) {
    const saved = await client.from("residence_room_renders").update({ hotspots, updated_at: new Date().toISOString() }).eq("id", roomId);
    if (saved.error) throw new Error("The updated furniture centers couldn’t be saved. Please retry.");
  }
  return hotspots;
}
async function attachPrivateVisualization(credential: string, packageId: string, visualizationId: string, proposalId: string, items: z.infer<typeof viewingRoomChoiceSchema>[]) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const result = await supabaseAdmin.from("viewing_room_visualizations").select("image_url,selection_signature").eq("id",visualizationId).eq("package_id",packageId).eq("credential_hash",await credentialHash(credential)).eq("status","completed").single();
  if (result.error || !result.data.image_url || result.data.selection_signature !== visualizationSignature(items)) throw new Error("Your collection changed. Generate a new visualization before attaching it.");
  const saved = await supabaseAdmin.from("viewing_room_proposal_requests").update({ axonometric_render_url: result.data.image_url, visualiser_published_at: new Date().toISOString() }).eq("id",proposalId).eq("package_id",packageId).select("axonometric_render_url").single();
  if (saved.error || saved.data.axonometric_render_url !== result.data.image_url) throw new Error("The visualization couldn’t be attached. Please retry.");
  return result.data.image_url;
}
export const getResidenceVisualizationShells = createServerFn({ method: "POST" }).inputValidator(z.object({ token: locator, packageId: z.string().uuid() })).handler(async ({ data }) => {
  setResponseHeader("Cache-Control","private, no-store");
  const access = await verifiedRoom(data.token);
  const layout = access?.room.layouts.find(row => row.packages.some(pkg => pkg.id === data.packageId));
  if (!access || !layout) throw new Error("Please enter your private access code again.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const result = await supabaseAdmin.from("residence_layouts").select("eye_level_shell_urls").eq("id",layout.id).single();
  if (result.error) throw new Error("Residence views couldn’t load.");
  return residenceShellsSchema.parse(result.data.eye_level_shell_urls);
});
export const getResidenceRoomRenders = createServerFn({ method: "POST" }).inputValidator(z.object({ token: locator,packageId: z.string().uuid() })).handler(async ({ data }) => {
  setResponseHeader("Cache-Control","private, no-store");
  const access = await verifiedRoom(data.token);
  const layout = access?.room.layouts.find(row => row.packages.some(pkg => pkg.id === data.packageId));
  if (!access || !layout) throw new Error("Please enter your private access code again.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [result, assignments, plan] = await Promise.all([
    supabaseAdmin.from("residence_room_renders").select("id,room_name,room_type,shell_url,camera_schematic_url,camera_schematic_data,render_url,slot_ids,selection_signature,placement_targets,hotspots,gallery_views").eq("residence_layout_id",layout.id).eq("furniture_package_id",data.packageId).order("created_at"),
    supabaseAdmin.from("residence_room_shells").select("id,room_name,room_type,shell_url,camera_schematic_url,camera_schematic_data").eq("residence_layout_id",layout.id),
    supabaseAdmin.from("residence_layouts").select("rendered_floorplan_url,floorplan_url").eq("id",layout.id).single(),
  ]);
  if (result.error || assignments.error || plan.error) throw new Error("Room views couldn’t load.");
  const floorplanUrl = residenceKeyplanUrl(plan.data);
  const rooms = new Map(result.data.map(room => [room.room_name, room]));
  for (const assignment of assignments.data) {
    const saved = rooms.get(assignment.room_name);
    rooms.set(assignment.room_name, saved ? { ...saved, shell_url: assignment.shell_url, camera_schematic_url: assignment.camera_schematic_url, camera_schematic_data: assignment.camera_schematic_data } : { ...assignment, render_url: null, slot_ids: [], selection_signature: "", placement_targets: null, hotspots: null, gallery_views: [] });
  }
  return Promise.all(z.array(residenceRoomSchema).parse([...rooms.values()]).map(async room => ({ ...room,
    rendered_floorplan_url: floorplanUrl ? await freshRoomImage(floorplanUrl) : null,
    floorplan_url: plan.data.floorplan_url ? await freshRoomImage(plan.data.floorplan_url) : null,
    camera_schematic_data: room.camera_schematic_data ? { ...room.camera_schematic_data, floorplanUrl: await freshRoomImage(room.camera_schematic_data.floorplanUrl) } : null,
    camera_schematic_url: room.camera_schematic_url ? await freshRoomImage(room.camera_schematic_url) : null,
    shell_url: await freshRoomImage(room.shell_url), render_url: room.render_url ? await freshRoomImage(room.render_url) : null,
    gallery_views: await Promise.all((room.gallery_views ?? []).map(async view => ({ ...view,url: await freshRoomImage(view.url) }))),
  })));
});
export const generateResidenceVisualization = createServerFn({ method: "POST" }).inputValidator(z.object({ token: locator, packageId: z.string().uuid(), shellUrl: z.string().url().max(4096), choices: z.array(visualizationChoiceSchema).max(50).default([]), roomRenderId: z.string().uuid().optional(), referenceImages: z.record(z.string().uuid(), z.string().regex(/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/).max(2_500_000)).optional(), activePieces: z.array(activeRoomPieceSchema).min(1).max(50).optional() })).handler(async ({ data }) => {
  setResponseHeader("Cache-Control","private, no-store");
  const access = await verifiedRoom(data.token);
  const layout = access?.room.layouts.find(row => row.packages.some(pkg => pkg.id === data.packageId));
  if (!access || !layout) throw new Error("Please enter your private access code again.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [roomResult, shellRows] = data.roomRenderId
    ? await Promise.all([
        supabaseAdmin.from("residence_room_renders").select("*").eq("id",data.roomRenderId).eq("residence_layout_id",layout.id).eq("furniture_package_id",data.packageId).maybeSingle(),
        supabaseAdmin.from("residence_room_shells").select("id,room_name,room_type,shell_url").eq("residence_layout_id",layout.id),
      ])
    : [null, null];
  const room = roomResult?.data ?? null;
  const assignedShell = room
    ? shellRows?.data?.find(row => row.room_name === room.room_name) ?? null
    : shellRows?.data?.find(row => row.id === data.roomRenderId) ?? null;
  const resolvedShellUrl = assignedShell?.shell_url ?? room?.shell_url ?? null;
  const resolvedRoomType = room?.room_type ?? assignedShell?.room_type ?? null;
  if (data.roomRenderId) {
    if (roomResult?.error || shellRows?.error || !resolvedShellUrl) throw new Error("Choose a saved room from this package.");
  } else {
    const shells = await supabaseAdmin.from("residence_layouts").select("eye_level_shell_urls").eq("id",layout.id).single();
    if (shells.error || !residenceShellsSchema.parse(shells.data.eye_level_shell_urls).some(shell => shell.url === data.shellUrl)) throw new Error("Choose a saved view of this residence.");
  }
  let useBrowserRefs = false;
  let placements: Json[];
  let signature: string;
  let requirePlacementPins = false;
  if (data.activePieces?.length) {
    useBrowserRefs = true;
    const slotUuids = data.activePieces.map(piece => piece.slot_id).filter((id): id is string => Boolean(id && z.string().uuid().safeParse(id).success));
    const boardProductBySlot = new Map<string, string>();
    if (slotUuids.length) {
      const boardRows = await supabaseAdmin.from("client_board_items").select("id, product_id").in("id", slotUuids);
      for (const row of boardRows.data ?? []) {
        if (row.id && row.product_id) boardProductBySlot.set(row.id, row.product_id);
      }
    }
    const targets = (room?.placement_targets ?? {}) as Record<string, unknown>;
    placements = data.activePieces.map(piece => {
      const resolvedProductId = (piece.slot_id && (!piece.product_id || piece.product_id === piece.slot_id) ? boardProductBySlot.get(piece.slot_id) : undefined) ?? piece.product_id ?? piece.slot_id;
      const target = piece.slot_id ? targets[piece.slot_id] : undefined;
      return {
        ...(piece.slot_id ? { slot_id: piece.slot_id } : {}),
        ...(resolvedProductId ? { id: resolvedProductId, product_id: resolvedProductId } : {}),
        product_name: piece.product_name,
        brand_name: piece.brand_name ?? "",
        category: piece.category ?? null,
        subcategory: piece.subcategory ?? null,
        quantity: piece.quantity,
        image_url: piece.studio_image_url?.startsWith("https://") ? piece.studio_image_url : (piece.reference_image_data ?? null),
        ...(piece.reference_image_data ? { reference_image_data: piece.reference_image_data } : {}),
        dimensions: piece.dimensions ?? null,
        selected_finishes: (piece.selected_finishes ?? []).map(finish => ({ axis: finish.axis, name: finish.name, image_url: finish.image_url ?? null })),
        ...(validEyeLevelTarget(target) ? { target } : {}),
      };
    });
    signature = activePiecesSignature(data.activePieces);
  } else {
    const result = await publicClient().rpc("get_viewing_room_personalization", { _token: access.credential, _package_id: data.packageId });
    if (result.error || !result.data) throw new Error("Collection choices couldn’t load.");
    const approved = z.object({ items: z.array(viewingRoomSlotSchema), allow_alternatives: z.boolean().default(true) }).parse(result.data);
    const allPieces = approvedVisualizationPieces(approved.items.map(slot => ({ ...slot, is_swappable: slot.is_swappable && approved.allow_alternatives })), data.choices);
    const activeSlots = room ? approved.items.filter(s => room.slot_ids.includes(s.id)) : approved.items;
    const pieces = room ? allPieces.filter((_,i) => room.slot_ids.includes(approved.items[i]?.id ?? "")) : allPieces;
    if (!pieces.length || (room && pieces.length !== room.slot_ids.length)) throw new Error("The saved room assignments changed. Please contact your residence team.");
    if (pieces.some(piece => !piece.image_url)) throw new Error("Every collection piece needs a reference photo.");
    const boardProductBySlot = new Map<string, string>();
    if (activeSlots.length) {
      const boardRows = await supabaseAdmin.from("client_board_items").select("id, product_id").in("id", activeSlots.map(s => s.id));
      for (const row of boardRows.data ?? []) {
        if (row.id && row.product_id) boardProductBySlot.set(row.id, row.product_id);
      }
    }
    useBrowserRefs = Boolean(room || data.referenceImages);
    requirePlacementPins = Boolean(room);
    placements = visualizationPlacements(pieces).map((piece,i) => {
      const slot = activeSlots[i];
      const resolvedProductId = slot && piece.product_id === slot.id ? (boardProductBySlot.get(slot.id) ?? piece.product_id) : piece.product_id;
      const referenceImageData = slot ? data.referenceImages?.[slot.id] : undefined;
      if (useBrowserRefs && !referenceImageData) throw new Error(`${piece.product_name}: the product photo could not be prepared. Nothing was generated.`);
      const enriched = { ...piece, ...(slot?.id ? { slot_id: slot.id } : {}), id: resolvedProductId, product_id: resolvedProductId, ...(referenceImageData ? { reference_image_data: referenceImageData } : {}) };
      if (!room) return enriched;
      const targets = room.placement_targets as Record<string,unknown>;
      const target = targets[slot?.id ?? ""];
      if (!validEyeLevelTarget(target)) throw new Error("This room needs approved placement pins before updating.");
      return { ...enriched, target };
    });
    signature = room ? roomSelectionKey(data.choices,room.slot_ids) : visualizationSignature(pieces);
  }
  const bypassAllowance = await canBypassVisualizationAllowance();
  const queued = await supabaseAdmin.rpc("queue_viewing_room_visualization", {
    _package_id: data.packageId,
    _credential_hash: await credentialHash(access.credential),
    _selection_signature: signature,
    _payload: {
      mode: "eye_level_proposal",
      ...(useBrowserRefs ? { browserReferenceImages: true } : {}),
      imageUrl: await freshRoomImage(resolvedShellUrl ?? data.shellUrl),
      referenceImageUrl: null,
      qualityTier: "standard",
      placements,
      ...(resolvedRoomType ? { roomType: resolvedRoomType, requirePlacementPins } : {}),
    },
    _bypass_allowance: bypassAllowance,
  });
  if (queued.error || !queued.data) throw new Error("A visualization is already running or your hourly allowance is reached. Please try later.");
  let completed = false;
  try {
    const generation = await supabaseAdmin.functions.invoke("axonometric-generate", { body: { viewingRoomRenderId: queued.data } });
    if (generation.error || generation.data?.error || !generation.data?.storedUrl) {
      const detail = await extractEdgeFunctionError(generation);
      throw new Error(detail);
    }
    // Recheck parent access after the potentially long generation.
    if (!(await verifiedRoom(data.token))) throw new Error("Access ended");
    const hotspots = await saveDetectedHotspots(supabaseAdmin, room?.id, room?.hotspots ?? room?.placement_targets, generation.data.hotspots, placements as unknown as RoomHotspotDetectionPiece[]);
    const saved = await supabaseAdmin.from("viewing_room_visualizations").update({ status: "completed", image_url: generation.data.storedUrl, allowance_consumed_at: new Date().toISOString() }).eq("id",queued.data).select("image_url").single();
    if (saved.error || !saved.data.image_url) throw new Error(saved.error?.message || "Could not save visualization result.");
    completed = true;
    return { id: queued.data, url: saved.data.image_url, hotspots };
  } catch (err) {
    const reason = err instanceof Error && err.message.trim() ? err.message.trim() : null;
    throw new Error(reason ? `Your residence visualization couldn’t be generated (${reason}). Your collection is unchanged; please retry.` : "Your residence visualization couldn’t be generated. Your collection is unchanged; please retry.");
  } finally {
    if (!completed) await supabaseAdmin.from("viewing_room_visualizations").update({ status: "failed" }).eq("id",queued.data).in("status",["pending","running"]);
  }
});

const preservedPieceSummarySchema = z.object({
  slot_id: z.string().uuid().optional(),
  product_name: z.string().trim().min(1).max(200),
  brand_name: z.string().trim().max(200).optional(),
  dimensions: z.string().trim().max(200).nullable().optional(),
  category: z.string().trim().max(120).nullable().optional(),
  subcategory: z.string().trim().max(120).nullable().optional(),
  quantity: z.number().int().min(1).max(99).default(1),
});

function pieceZoneLocationHint(piece: { product_name: string; category?: string | null; subcategory?: string | null }, coords: { x: number; y: number }): string {
  const coordText = `(${coords.x.toFixed(1)}%, ${coords.y.toFixed(1)}%) of IMAGE 1`;
  const role = eyeLevelFunctionalRole(piece);
  if (role === "dining_table") return `the dining table in the dining area near ${coordText}`;
  if (role === "dining_chair") return `the dining chairs arranged around the dining table near ${coordText}`;
  if (role === "pendant") return `the suspended chandelier/pendant fixture hanging above the dining table near ${coordText}`;
  if (role === "coffee_table") return `the center coffee table in the living lounge near ${coordText}`;
  if (role === "console") return `the console/sideboard along the wall near ${coordText}`;
  if (role === "lounge_chair") return `the lounge armchair near ${coordText}`;
  if (/\b(?:rug|carpet)\b/i.test(`${piece.category ?? ""} ${piece.subcategory ?? ""} ${piece.product_name}`)) return `the floor rug beneath the seating group near ${coordText}`;
  return `the piece located at ${coordText}`;
}

export const rerenderResidencePiece = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    token: locator,
    packageId: z.string().uuid(),
    roomRenderId: z.string().uuid().optional(),
    currentRenderUrl: z.string().url().max(4096).refine(value => value.startsWith("https://")),
    targetPiece: activeRoomPieceSchema,
    pin: z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }),
    otherPieces: z.array(preservedPieceSummarySchema).max(50).default([]),
  }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const access = await verifiedRoom(data.token);
    const layout = access?.room.layouts.find(row => row.packages.some(pkg => pkg.id === data.packageId));
    if (!access || !layout) throw new Error("Please enter your private access code again.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const normalizedUrl = data.currentRenderUrl.split("?")[0] ?? data.currentRenderUrl;
    const [vizRows, roomRow] = await Promise.all([
      supabaseAdmin.from("viewing_room_visualizations").select("image_url").eq("package_id", data.packageId).eq("status", "completed").order("created_at", { ascending: false }).limit(25),
      data.roomRenderId
        ? supabaseAdmin.from("residence_room_renders").select("id, render_url, placement_targets, hotspots").eq("id", data.roomRenderId).eq("residence_layout_id", layout.id).eq("furniture_package_id", data.packageId).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);
    if (vizRows.error || roomRow.error) throw new Error("Couldn’t verify the current room view.");
    const allowedUrls = [
      ...(vizRows.data ?? []).map(row => row.image_url).filter((u): u is string => Boolean(u)),
      ...(roomRow.data?.render_url ? [roomRow.data.render_url] : []),
    ];
    const verifiedRenderUrl = allowedUrls.find(url => url === data.currentRenderUrl || (url.split("?")[0] ?? url) === normalizedUrl);
    if (!verifiedRenderUrl) throw new Error("Generate or open a current room visualization before re-rendering a piece.");
    let resolvedProductId = data.targetPiece.product_id ?? data.targetPiece.slot_id;
    if (data.targetPiece.slot_id && (!data.targetPiece.product_id || data.targetPiece.product_id === data.targetPiece.slot_id) && z.string().uuid().safeParse(data.targetPiece.slot_id).success) {
      const boardRow = await supabaseAdmin.from("client_board_items").select("product_id").eq("id", data.targetPiece.slot_id).maybeSingle();
      if (boardRow.data?.product_id) resolvedProductId = boardRow.data.product_id;
    }
    const savedTarget = data.targetPiece.slot_id
      ? (roomRow.data?.hotspots as Record<string, unknown> | null)?.[data.targetPiece.slot_id]
        ?? (roomRow.data?.placement_targets as Record<string, unknown> | null)?.[data.targetPiece.slot_id]
      : undefined;
    const coords = validEyeLevelTarget(savedTarget) ? { x: savedTarget.x, y: savedTarget.y } : data.pin;
    const finishes = (data.targetPiece.selected_finishes ?? []).map(finish => ({ axis: finish.axis, name: finish.name, image_url: finish.image_url ?? null }));
    const finishText = finishes.map(f => `${f.axis}: ${f.name}`).join("; ");
    const callout = eyeLevelSilhouetteCallout({
      product_name: data.targetPiece.product_name,
      brand_name: data.targetPiece.brand_name ?? "",
      category: data.targetPiece.category ?? null,
      subcategory: data.targetPiece.subcategory ?? null,
      dimensions: data.targetPiece.dimensions ?? null,
      selected_finishes: finishes,
    });
    const targetPlacement = {
      ...(data.targetPiece.slot_id ? { slot_id: data.targetPiece.slot_id } : {}),
      ...(resolvedProductId ? { id: resolvedProductId, product_id: resolvedProductId } : {}),
      product_name: data.targetPiece.product_name,
      brand_name: data.targetPiece.brand_name ?? "",
      category: data.targetPiece.category ?? null,
      subcategory: data.targetPiece.subcategory ?? null,
      quantity: data.targetPiece.quantity,
      image_url: data.targetPiece.studio_image_url?.startsWith("https://") ? data.targetPiece.studio_image_url : (data.targetPiece.reference_image_data ?? ""),
      ...(data.targetPiece.reference_image_data ? { reference_image_data: data.targetPiece.reference_image_data } : {}),
      dimensions: data.targetPiece.dimensions ?? null,
      selected_finishes: finishes,
    };
    const otherPlacements = data.otherPieces
      .filter(p => p.product_name.trim().toLowerCase() !== data.targetPiece.product_name.trim().toLowerCase())
      .map(p => ({
        ...(p.slot_id ? { slot_id: p.slot_id } : {}),
        product_name: p.product_name,
        brand_name: p.brand_name ?? "",
        category: p.category ?? null,
        subcategory: p.subcategory ?? null,
        quantity: p.quantity,
        image_url: "preserved-in-image-1",
        dimensions: p.dimensions ?? null,
      }));
    const unchangedNames = otherPlacements.map(p => p.product_name);
    const locationHint = pieceZoneLocationHint(data.targetPiece, coords);
    const diffHeader = `${buildSurgicalRoomDiffHeader({
      modifiedNames: [data.targetPiece.product_name],
      unchangedNames,
      hasFinishSwatches: finishes.some(f => Boolean(f.image_url?.startsWith("https://"))),
    })} ${eyeLevelExactQuantityPrompt([targetPlacement, ...otherPlacements])}`;
    const swapPrompt = `${diffHeader} Replace ONLY ${locationHint} with an EXACT catalog replica of "${data.targetPiece.product_name}"${data.targetPiece.brand_name ? ` by ${data.targetPiece.brand_name}` : ""} shown in IMAGE 2. ${callout}${data.targetPiece.dimensions ? ` Exact dimensions: ${data.targetPiece.dimensions}.` : ""}${finishText ? ` Selected finishes: ${finishText}.` : ""} Completely erase the incorrect or generic piece currently at that location and its shadow, then render the exact catalog replica from IMAGE 2 in natural perspective and matching floor reflections while keeping every other furniture piece, chair, wall, window, kitchen, ceiling and floor pixel in IMAGE 1 100% untouched.`;
    const bypassAllowance = await canBypassVisualizationAllowance();
    const queued = await supabaseAdmin.rpc("queue_viewing_room_visualization", {
      _package_id: data.packageId,
      _credential_hash: await credentialHash(access.credential),
      _selection_signature: `rerender:${data.targetPiece.slot_id ?? resolvedProductId ?? data.targetPiece.product_name}:${Date.now()}`,
      _payload: {
        mode: "product_swap",
        singleItemReferenceReplacement: true,
        surgicalDiffEdit: true,
        fullFrameFurnitureEdit: true,
        browserReferenceImages: true,
        imageUrl: await freshRoomImage(verifiedRenderUrl),
        qualityTier: "standard",
        placements: [targetPlacement, ...otherPlacements],
        unchangedPieceNames: unchangedNames,
        swaps: [{
          prompt: swapPrompt,
          imageUrl: targetPlacement.reference_image_data || targetPlacement.image_url,
          productId: resolvedProductId ?? null,
          productName: data.targetPiece.product_name,
        }],
      },
      _bypass_allowance: bypassAllowance,
    });
    if (queued.error || !queued.data) throw new Error("A visualization is already running or your hourly allowance is reached. Please try later.");
    let completed = false;
    try {
      const generation = await supabaseAdmin.functions.invoke("axonometric-generate", { body: { viewingRoomRenderId: queued.data } });
      if (generation.error || generation.data?.error || !generation.data?.storedUrl) {
        const detail = await extractEdgeFunctionError(generation);
        throw new Error(detail);
      }
      if (!(await verifiedRoom(data.token))) throw new Error("Access ended");
      const hotspots = await saveDetectedHotspots(supabaseAdmin, roomRow.data?.id, roomRow.data?.hotspots ?? roomRow.data?.placement_targets, generation.data.hotspots, [targetPlacement, ...otherPlacements]);
      const saved = await supabaseAdmin.from("viewing_room_visualizations").update({ status: "completed", image_url: generation.data.storedUrl, allowance_consumed_at: new Date().toISOString() }).eq("id", queued.data).select("image_url").single();
      if (saved.error || !saved.data.image_url) throw new Error(saved.error?.message || "Could not save updated piece render.");
      completed = true;
      return { id: queued.data, url: saved.data.image_url, hotspots };
    } catch (err) {
      const reason = err instanceof Error && err.message.trim() ? err.message.trim() : null;
      throw new Error(reason ? `Couldn’t re-render ${data.targetPiece.product_name} (${reason}). Your room view is unchanged.` : `Couldn’t re-render ${data.targetPiece.product_name}. Your room view is unchanged.`);
    } finally {
      if (!completed) await supabaseAdmin.from("viewing_room_visualizations").update({ status: "failed" }).eq("id", queued.data).in("status", ["pending", "running"]);
    }
  });

const surgicalDiffItemSchema = z.object({
  targetPiece: activeRoomPieceSchema,
  previousProductName: z.string().trim().min(1).max(200),
  changeKind: z.enum(["swap", "quantity", "finish"]),
  pin: z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) }),
});

export const updateResidenceRoomSurgicalDiff = createServerFn({ method: "POST" })
  .inputValidator(z.object({
    token: locator,
    packageId: z.string().uuid(),
    roomRenderId: z.string().uuid().optional(),
    currentRenderUrl: z.string().url().max(4096).refine(value => value.startsWith("https://")),
    changes: z.array(surgicalDiffItemSchema).min(1).max(5),
    unchangedPieces: z.array(preservedPieceSummarySchema).max(50).default([]),
  }))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const access = await verifiedRoom(data.token);
    const layout = access?.room.layouts.find(row => row.packages.some(pkg => pkg.id === data.packageId));
    if (!access || !layout) throw new Error("Please enter your private access code again.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const normalizedUrl = data.currentRenderUrl.split("?")[0] ?? data.currentRenderUrl;
    const [vizRows, roomRow] = await Promise.all([
      supabaseAdmin.from("viewing_room_visualizations").select("image_url").eq("package_id", data.packageId).eq("status", "completed").order("created_at", { ascending: false }).limit(25),
      data.roomRenderId
        ? supabaseAdmin.from("residence_room_renders").select("id, render_url, gallery_views, placement_targets, hotspots").eq("id", data.roomRenderId).eq("residence_layout_id", layout.id).eq("furniture_package_id", data.packageId).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);
    if (vizRows.error || roomRow.error) throw new Error("Couldn’t verify the current room view.");
    const galleryUrls = Array.isArray(roomRow.data?.gallery_views)
      ? (roomRow.data.gallery_views as Array<{ url?: string }>).map(v => v?.url).filter((u): u is string => Boolean(u))
      : [];
    const allowedUrls = [
      ...(vizRows.data ?? []).map(row => row.image_url).filter((u): u is string => Boolean(u)),
      ...(roomRow.data?.render_url ? [roomRow.data.render_url] : []),
      ...galleryUrls,
    ];
    const verifiedRenderUrl = allowedUrls.find(url => url === data.currentRenderUrl || (url.split("?")[0] ?? url) === normalizedUrl);
    if (!verifiedRenderUrl) throw new Error("Open a verified room render before applying item updates.");

    const slotUuids = data.changes
      .map(c => c.targetPiece.slot_id)
      .filter((id): id is string => Boolean(id && z.string().uuid().safeParse(id).success));
    const boardProductBySlot = new Map<string, string>();
    if (slotUuids.length) {
      const boardRows = await supabaseAdmin.from("client_board_items").select("id, product_id").in("id", slotUuids);
      for (const row of boardRows.data ?? []) {
        if (row.id && row.product_id) boardProductBySlot.set(row.id, row.product_id);
      }
    }

    const modifiedNames = data.changes.map(c => c.targetPiece.product_name);
    const modifiedLower = new Set(modifiedNames.map(n => n.trim().toLowerCase()));
    const unchangedPlacements = data.unchangedPieces
      .filter(p => !modifiedLower.has(p.product_name.trim().toLowerCase()))
      .map(p => ({
        ...(p.slot_id ? { slot_id: p.slot_id } : {}),
        product_name: p.product_name,
        brand_name: p.brand_name ?? "",
        category: p.category ?? null,
        subcategory: p.subcategory ?? null,
        quantity: p.quantity,
        image_url: "preserved-in-image-1",
        dimensions: p.dimensions ?? null,
      }));
    const unchangedNames = unchangedPlacements.map(p => p.product_name);
    const hasFinishSwatches = data.changes.some(c =>
      (c.targetPiece.selected_finishes ?? []).some(f => Boolean(f.image_url?.startsWith("https://"))),
    );
    const diffHeader = `${buildSurgicalRoomDiffHeader({ modifiedNames, unchangedNames, hasFinishSwatches })} ${eyeLevelExactQuantityPrompt([...data.changes.map(change => change.targetPiece), ...data.unchangedPieces])}`;

    const targetPlacements: Json[] = [];
    const swaps: Array<{ prompt: string; imageUrl: string; productId: string | null; productName: string; changeKind: "swap" | "quantity" | "finish" }> = [];
    for (const change of data.changes) {
      const piece = change.targetPiece;
      const resolvedProductId = (piece.slot_id && (!piece.product_id || piece.product_id === piece.slot_id) ? boardProductBySlot.get(piece.slot_id) : undefined) ?? piece.product_id ?? piece.slot_id ?? null;
      const savedTarget = piece.slot_id
        ? (roomRow.data?.hotspots as Record<string, unknown> | null)?.[piece.slot_id]
          ?? (roomRow.data?.placement_targets as Record<string, unknown> | null)?.[piece.slot_id]
        : undefined;
      const coords = validEyeLevelTarget(savedTarget) ? { x: savedTarget.x, y: savedTarget.y } : change.pin;
      const finishes = (piece.selected_finishes ?? []).map(finish => ({ axis: finish.axis, name: finish.name, image_url: finish.image_url ?? null }));
      const finishText = finishes.map(f => `${f.axis}: ${f.name}`).join("; ");
      const callout = eyeLevelSilhouetteCallout({
        product_name: piece.product_name,
        brand_name: piece.brand_name ?? "",
        category: piece.category ?? null,
        subcategory: piece.subcategory ?? null,
        dimensions: piece.dimensions ?? null,
        selected_finishes: finishes,
      });
      const locationHint = pieceZoneLocationHint(piece, coords);
      const itemPrompt = change.changeKind === "quantity"
        ? `${diffHeader} Change ONLY the quantity of "${piece.product_name}" (${locationHint}) to EXACTLY ${piece.quantity}. Add or remove only identical instances of that named piece to reach the exact count; preserve its design, finishes, grouping, and all other furniture and architecture 100% identically.`
        : change.changeKind === "finish"
        ? `${diffHeader} Update ONLY the finish/upholstery of "${piece.product_name}" (${locationHint}) to ${finishText || "the selected finish"} matching its attached studio reference photo and finish swatch. Keep "${piece.product_name}" in the exact same position, silhouette, and scale, and keep every other furniture piece, wall, window, kitchen, ceiling and floor pixel in IMAGE 1 100% identical.`
        : `${diffHeader} Replace ONLY "${change.previousProductName}" (${locationHint}) with an EXACT catalog replica of "${piece.product_name}"${piece.brand_name ? ` by ${piece.brand_name}` : ""} shown in its attached studio reference photo. ${callout}${piece.dimensions ? ` Exact dimensions: ${piece.dimensions}.` : ""}${finishText ? ` Selected finishes: ${finishText}.` : ""} Completely erase "${change.previousProductName}" and its shadow, then render "${piece.product_name}" in the exact same spot, natural perspective, and lighting while keeping every other furniture piece, wall, window, kitchen, ceiling and floor pixel in IMAGE 1 100% identical.`;
      const studioSource = piece.reference_image_data || (piece.studio_image_url?.startsWith("https://") ? piece.studio_image_url : "");
      targetPlacements.push({
        ...(piece.slot_id ? { slot_id: piece.slot_id } : {}),
        ...(resolvedProductId ? { id: resolvedProductId, product_id: resolvedProductId } : {}),
        product_name: piece.product_name,
        brand_name: piece.brand_name ?? "",
        category: piece.category ?? null,
        subcategory: piece.subcategory ?? null,
        quantity: piece.quantity,
        image_url: piece.studio_image_url?.startsWith("https://") ? piece.studio_image_url : (piece.reference_image_data ?? ""),
        ...(piece.reference_image_data ? { reference_image_data: piece.reference_image_data } : {}),
        dimensions: piece.dimensions ?? null,
        selected_finishes: finishes,
      });
      swaps.push({
        prompt: itemPrompt,
        imageUrl: studioSource,
        productId: resolvedProductId,
        productName: piece.product_name,
        changeKind: change.changeKind,
      });
    }

    const bypassAllowance = await canBypassVisualizationAllowance();
    const queued = await supabaseAdmin.rpc("queue_viewing_room_visualization", {
      _package_id: data.packageId,
      _credential_hash: await credentialHash(access.credential),
      _selection_signature: `diff:${data.changes.map(c => `${c.changeKind}:${c.targetPiece.slot_id ?? c.targetPiece.product_name}`).join(",")}:${Date.now()}`,
      _payload: {
        mode: "product_swap",
        singleItemReferenceReplacement: data.changes.length === 1,
        surgicalDiffEdit: true,
        fullFrameFurnitureEdit: true,
        browserReferenceImages: true,
        imageUrl: await freshRoomImage(verifiedRenderUrl),
        qualityTier: "standard",
        placements: [...targetPlacements, ...unchangedPlacements],
        unchangedPieceNames: unchangedNames,
        swaps,
      },
      _bypass_allowance: bypassAllowance,
    });
    if (queued.error || !queued.data) throw new Error("A visualization is already running or your hourly allowance is reached. Please try later.");
    let completed = false;
    try {
      const generation = await supabaseAdmin.functions.invoke("axonometric-generate", { body: { viewingRoomRenderId: queued.data } });
      if (generation.error || generation.data?.error || !generation.data?.storedUrl) {
        const detail = await extractEdgeFunctionError(generation);
        throw new Error(detail);
      }
      if (!(await verifiedRoom(data.token))) throw new Error("Access ended");
      const hotspots = await saveDetectedHotspots(supabaseAdmin, roomRow.data?.id, roomRow.data?.hotspots ?? roomRow.data?.placement_targets, generation.data.hotspots, [...targetPlacements, ...unchangedPlacements] as unknown as RoomHotspotDetectionPiece[]);
      const saved = await supabaseAdmin.from("viewing_room_visualizations").update({ status: "completed", image_url: generation.data.storedUrl, allowance_consumed_at: new Date().toISOString() }).eq("id", queued.data).select("image_url").single();
      if (saved.error || !saved.data.image_url) throw new Error(saved.error?.message || "Could not save updated room view.");
      completed = true;
      return { id: queued.data, url: saved.data.image_url, hotspots };
    } catch (err) {
      const reason = err instanceof Error && err.message.trim() ? err.message.trim() : null;
      throw new Error(reason ? `Couldn’t update the room view (${reason}). Your verified room view is unchanged.` : "Couldn’t update the room view. Your verified room view is unchanged.");
    } finally {
      if (!completed) await supabaseAdmin.from("viewing_room_visualizations").update({ status: "failed" }).eq("id", queued.data).in("status", ["pending", "running"]);
    }
  });

async function extractEdgeFunctionError(generation: { data?: { error?: unknown; storedUrl?: unknown } | null; error?: unknown }): Promise<string> {
  if (typeof generation.data?.error === "string" && generation.data.error.trim()) return generation.data.error.trim();
  const err = generation.error as { message?: string; context?: Response } | null | undefined;
  if (err?.context && typeof err.context.clone === "function") {
    try {
      const text = await err.context.clone().text();
      if (text) {
        try {
          const parsed = JSON.parse(text) as { error?: unknown; message?: unknown };
          const parsedMsg = typeof parsed?.error === "string" ? parsed.error : typeof parsed?.message === "string" ? parsed.message : null;
          if (parsedMsg?.trim()) return parsedMsg.trim();
        } catch { /* non-JSON body */ }
        const snippet = text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 240);
        if (snippet) return `HTTP ${err.context.status}: ${snippet}`;
      }
      if (err.context.status) return `Edge function returned HTTP ${err.context.status}`;
    } catch { /* fall through */ }
  }
  if (typeof err?.message === "string" && err.message.trim()) return err.message.trim();
  if (!generation.data?.storedUrl) return "No generated image URL was returned";
  return "Visualization request failed";
}