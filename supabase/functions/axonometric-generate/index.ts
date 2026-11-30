import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { logAiUsage } from "../_shared/aiUsage.ts";
import { requireAiRenderAdmin } from "../_shared/aiRenderAccess.ts";
import { withCache } from "../_shared/aiCache.ts";
import { eyeLevelColumnInstruction, eyeLevelCurvedGlazingInstruction, eyeLevelEndWallInstruction, eyeLevelFlooringInstruction, eyeLevelFlooringPhrase, eyeLevelReverseShellPrompt, eyeLevelShellPrompt, eyeLevelSilhouetteCallout, eyeLevelStagingPrompt, eyeLevelExactQuantityPrompt, SIDE_TABLE_SEATING_PAIRING_RULE, STORAGE_EXISTING_SOLID_WALL_RULE, ZERO_NEW_WALLS_ARCHITECTURAL_IMMUTABILITY_RULE } from "../_shared/eyeLevelPrompt.ts";
import { EYE_LEVEL_FLOORING_OPTIONS, resolveFlooringMaterial, resolveSightlineCues, validEyeLevelCamera } from "../_shared/eyeLevelCamera.ts";
import { requireEyeLevelTargets } from "../_shared/eyeLevelPlacement.ts";
import { ROOM_TYPES, type RoomType } from "../_shared/roomZone.ts";
import { eyeLevelImageAspect, prepareEyeLevelFrame, preparePrivateProductThumbnail, restoreEyeLevelFrame } from "../_shared/eyeLevelFrameImage.ts";
import { PRIVATE_ROOM_IMAGE_CONFIG, PRIVATE_ROOM_PRODUCT_MAX_PX, PRIVATE_ROOM_SHELL_MAX_PX, stableRoomFrameTolerance } from "../_shared/eyeLevelFraming.ts";
import { Buffer } from "node:buffer";
import { generateChatCompletion, generateResponse } from "npm:@lovable.dev/ai-gateway@0.1.15";
import { fullFrameFurnitureLock, proposalRefinementLock, requireRoomFurnitureReferences, roomFurnitureReferenceImages, roomFurnitureReferenceText, selectSecondaryReferencePhotos } from "../_shared/roomFurnitureEditing.ts";
import { multimodalConditioningClause, proposalRefinementInputs, safePrivateRoomFurnitureInputs, studioFurnitureInputs } from "../_shared/studioFurnitureReferences.ts";
import { buildReferenceManifest, requireBrowserReferences, type ProductReferenceManifestEntry } from "../_shared/productReferenceManifest.ts";
import { safeFetch } from "../_shared/safeFetch.ts";
import { findSideAngle, SIDE_ROOM_ANGLES, roomTurntablePrompt, singleAnglePrompt, type SideRoomAngle } from "../_shared/roomTurntable.ts";
import { angleInspectionPrompt, angleInspectionSchema, angleRetryFeedback, evaluateAngleInspection, MAX_ANGLE_ATTEMPTS, parseAngleInspectionReport, type AngleCheckResult, type AngleViolation } from "../_shared/roomAngleChecks.ts";
import { FLASH_IMAGE_MODEL, PRO_IMAGE_MODEL, resolveImageRenderModel } from "../_shared/imageRenderTier.ts";
import { surfaceEditPrompt } from "../_shared/eyeLevelSurfaces.ts";
import { detectRoomHotspots } from "../_shared/roomHotspotDetection.ts";
import type { DetectedRoomHotspot } from "../_shared/roomHotspots.ts";
import { evaluateShellInspection, parseShellInspectionReport, reverseShellInspectionPrompt, reverseShellRetryFeedback, shellInspectionPrompt, shellInspectionSchema, shellRetryFeedback, type ShellCheckResult } from "../_shared/eyeLevelShellChecks.ts";
import {
  AXO_CUTAWAY_CAMERA_GUARD,
  buildAxoStyleText,
  buildSkipStyleReferenceClause,
  getAxoStyleProfile,
  isAxoExtrusionMode,
} from "../_shared/axonometricPrompt.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  let releasePrivateJob: (() => Promise<void>) | null = null;
  try {
    // Auth check – admin only
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Missing authorization header");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const sb = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const token = authHeader.replace(/^Bearer\s+/i, "");
    let body = await req.json();
    const privateRoomRequest = Boolean(body.viewingRoomRenderId);
    let privateJobUser: { id: string; email: string | null } | null = null;
    if (privateRoomRequest) {
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!serviceKey || token !== serviceKey || !/^[0-9a-f-]{36}$/i.test(body.viewingRoomRenderId)) throw new Error("Unauthorized");
      const svc = createClient(supabaseUrl, serviceKey);
      const claimed = await svc.from("viewing_room_visualizations").update({ status: "running" }).eq("id",body.viewingRoomRenderId).eq("status","pending").gt("created_at",new Date(Date.now()-300000).toISOString()).select("payload,package_id").single();
      const claimedMode = claimed.data?.payload?.mode;
      const allowedPrivateMode = claimedMode === "eye_level_proposal" || (claimedMode === "product_swap" && claimed.data?.payload?.fullFrameFurnitureEdit === true && (claimed.data?.payload?.singleItemReferenceReplacement === true || claimed.data?.payload?.surgicalDiffEdit === true));
      if (claimed.error || !claimed.data || !allowedPrivateMode) throw new Error("Visualization unavailable");
      const privateJobId = body.viewingRoomRenderId as string;
      releasePrivateJob = async () => {
        const released = await svc.from("viewing_room_visualizations").update({ status: "failed" }).eq("id", privateJobId).eq("status", "running");
        if (released.error) console.error("Private visualization lock release failed:", released.error.message);
      };
      body = claimed.data.payload;
      // A validated, single-use server job is the only guest pathway; caller payloads are ignored.
      privateJobUser = { id: claimed.data.package_id, email: null };
    }
    // Direct browser calls require a verified admin role before any paid AI work.
    // The only exception is the service-role, single-use private-room job claimed above.
    const user = privateJobUser ?? await requireAiRenderAdmin(sb, token);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");
    const REPLICATE_API_KEY = Deno.env.get("REPLICATE_API_KEY");

    const { imageUrl, mode, style, overlayImages, technicalDrawingUrl, maskDataUrl, placements, referenceImageUrl, refinementPrompt, styleReferenceUrl, skipStyleReference, markerHints, qualityTier, lightingStrength } = body;
    // mode: "elevation_to_axo" | "section_to_axo" | "stylize" | "composite" | "3d_to_cad" | "cad_overlay" | "cad_dimension_overlay" | "product_swap" | "scene_edit" | "freeform" | "turntable_angle" | "hotspot_detection"
    const useDepthMap = body.useDepthMap !== false; // default ON

    if (!imageUrl) throw new Error("imageUrl is required");
    if (mode === "hotspot_detection") {
      if (privateRoomRequest || !Array.isArray(placements)) throw new Error("Hotspot detection requires an admin-reviewed furnished render.");
      const hotspots = await detectRoomHotspots(imageUrl, placements);
      return new Response(JSON.stringify({ hotspots }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (mode === "proposal_refine") requireRoomFurnitureReferences(placements);
    // Browser-prepared product photos are mandatory once requested: never degrade to text-only staging.
    const browserReferences = body.browserReferenceImages === true;
    let referenceManifest: ProductReferenceManifestEntry[] | null = null;
    if (browserReferences && !privateRoomRequest) {
      if (mode !== "eye_level_proposal" && mode !== "proposal_refine" && mode !== "multi_view") throw new Error("Prepared product photos are only accepted for proposal staging and refinement.");
      requireBrowserReferences(placements);
      referenceManifest = await buildReferenceManifest(placements);
    }
    if (body.surfaceStagingId) {
      if (mode !== "proposal_refine" || !Array.isArray(placements) || placements[0]?.id !== body.surfaceStagingId || placements.filter((p: any) => p.id === body.surfaceStagingId).length !== 1) throw new Error("Choose exactly one rug or artwork to stage.");
      surfaceEditPrompt(placements[0]);
    }
    if (body.fullFrameFurnitureEdit) {
      if (mode !== "product_swap" || maskDataUrl) throw new Error("Full-frame furniture correction requires a product swap without a mask.");
      if (!privateRoomRequest) requireRoomFurnitureReferences(placements);
    }
    if (body.singleItemReferenceReplacement === true && (!body.fullFrameFurnitureEdit || mode !== "product_swap" || !Array.isArray(body.swaps) || body.swaps.length !== 1)) {
      throw new Error("Choose exactly one active furniture piece to correct.");
    }
    if (body.surgicalDiffEdit === true && (!body.fullFrameFurnitureEdit || mode !== "product_swap" || !Array.isArray(body.swaps) || body.swaps.length === 0 || body.swaps.length > 5)) {
      throw new Error("Choose between 1 and 5 modified room pieces to update.");
    }
    if (body.roomType && !Object.hasOwn(ROOM_TYPES, body.roomType)) throw new Error("Choose a supported room type.");
    const reverseShell = mode === "eye_level_shell" && body.reverseOfApprovedShell === true;
    if (body.reverseOfApprovedShell !== undefined && typeof body.reverseOfApprovedShell !== "boolean") throw new Error("Invalid reverse-shell request.");
    if (body.reverseMasterFurnished !== undefined && typeof body.reverseMasterFurnished !== "boolean") throw new Error("Invalid reverse-master flag.");
    const reverseMasterFurnished = reverseShell && body.reverseMasterFurnished === true;
    if (body.flooringMaterial !== undefined && (typeof body.flooringMaterial !== "string" || !Object.hasOwn(EYE_LEVEL_FLOORING_OPTIONS, body.flooringMaterial))) {
      throw new Error("Choose a supported flooring material.");
    }
    const flooringMaterial = resolveFlooringMaterial(body.flooringMaterial);
    if (body.materialReferenceImageUrl !== undefined && body.materialReferenceImageUrl !== null && typeof body.materialReferenceImageUrl !== "string") {
      throw new Error("Invalid material reference image.");
    }
    const materialReferenceImageUrl = mode === "eye_level_shell" && !reverseShell && typeof body.materialReferenceImageUrl === "string" && body.materialReferenceImageUrl.trim()
      ? body.materialReferenceImageUrl.trim()
      : null;
    if (mode === "eye_level_shell" && body.roomType && referenceImageUrl) throw new Error("Room shells accept only the cropped room image, not the full apartment.");
    if (mode === "eye_level_shell" && (typeof body.cameraGuideImageUrl !== "string" || !body.cameraGuideImageUrl.startsWith("data:image/"))) throw new Error("Room shells require the cropped camera-direction guide.");
    if (reverseShell && (body.masterVerified !== true || typeof body.reverseMasterImageUrl !== "string" || !body.reverseMasterImageUrl)) throw new Error("Reverse view requires the approved current shell as its visual master.");
    if (reverseShell && (typeof body.originalCameraGuideImageUrl !== "string" || !body.originalCameraGuideImageUrl.startsWith("data:image/"))) throw new Error("Reverse view requires both original and opposite camera guides.");
    if (body.shellRetryFeedback !== undefined && (mode !== "eye_level_shell" || typeof body.shellRetryFeedback !== "string" || body.shellRetryFeedback.length > 20000)) throw new Error("Invalid shell retry feedback.");
    const shellRetryRequested = mode === "eye_level_shell" && body.shellRetryRequested === true;
    if (mode === "eye_level_proposal" && !privateRoomRequest) {
      if (!Array.isArray(placements) || placements.length === 0 || placements.length > 10) throw new Error("Select between 1 and 10 products.");
      requireEyeLevelTargets(placements);
    }
    // Shared by admin staging, private-room jobs and subsequent full-frame edits.
    const preserveFrame = (mode === "eye_level_shell" && !reverseShell) || mode === "eye_level_proposal" || mode === "proposal_refine" || (mode === "product_swap" && body.fullFrameFurnitureEdit === true);
    const preparedFrame = preserveFrame
      ? await prepareEyeLevelFrame(
        imageUrl,
        privateRoomRequest ? PRIVATE_ROOM_IMAGE_CONFIG.aspect_ratio : undefined,
        privateRoomRequest ? { maxDimension: PRIVATE_ROOM_SHELL_MAX_PX, jpegQuality: 88 } : undefined,
      )
      : null;
    let privatePreparedInputs: Awaited<ReturnType<typeof safePrivateRoomFurnitureInputs>> | null = null;
    if (privateRoomRequest && mode === "eye_level_proposal") {
      const candidatePlacements = Array.isArray(placements) ? placements : [];
      privatePreparedInputs = await safePrivateRoomFurnitureInputs(
        candidatePlacements,
        (source, label) => preparePrivateProductThumbnail(source, label, (url, init) => safeFetch(String(url), init), PRIVATE_ROOM_PRODUCT_MAX_PX, 80),
      );
      if (browserReferences) {
        referenceManifest = await buildReferenceManifest(privatePreparedInputs.resolvedPieces, Math.max(50, privatePreparedInputs.resolvedPieces.length));
      }
    }
    const reverseMasterAspect = reverseShell ? await eyeLevelImageAspect(body.reverseMasterImageUrl) : null;

    // ---- Depth map helper (Replicate Depth Anything V2 via Lovable gateway) ----
    // Returns a public depth-map URL for the given input image, or null on failure.
    async function generateDepthMap(srcUrl: string): Promise<string | null> {
      if (!REPLICATE_API_KEY) {
        console.warn("[axo-gen] REPLICATE_API_KEY not set — skipping depth map");
        return null;
      }
      const GW = "https://connector-gateway.lovable.dev/replicate/v1";
      const headers = {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "X-Connection-Api-Key": REPLICATE_API_KEY,
        "Content-Type": "application/json",
      };
      try {
        const createRes = await fetch(`${GW}/models/chenxwh/depth-anything-v2/predictions`, {
          method: "POST",
          headers,
          body: JSON.stringify({ input: { image: srcUrl } }),
        });
        if (!createRes.ok) {
          console.warn("[axo-gen] depth create failed", createRes.status, await createRes.text().catch(() => ""));
          return null;
        }
        const created = await createRes.json();
        const id = created.id;
        if (!id) return null;
        // Poll (depth is fast — usually <5s)
        for (let i = 0; i < 40; i++) {
          await new Promise((r) => setTimeout(r, i < 4 ? 1000 : 2000));
          const pollRes = await fetch(`${GW}/predictions/${id}`, { headers });
          if (!pollRes.ok) continue;
          const p = await pollRes.json();
          if (p.status === "succeeded") {
            const out = Array.isArray(p.output) ? p.output[0] : p.output;
            if (typeof out === "string") {
              console.log("[axo-gen] depth map ready");
              return out;
            }
            // Some Depth Anything variants return { grey_depth, color_depth } — prefer grey
            if (out && typeof out === "object") {
              return out.grey_depth || out.color_depth || out.depth || null;
            }
            return null;
          }
          if (p.status === "failed" || p.status === "canceled") {
            console.warn("[axo-gen] depth prediction failed", p.error);
            return null;
          }
        }
        console.warn("[axo-gen] depth prediction timed out");
        return null;
      } catch (err) {
        console.warn("[axo-gen] depth helper error", err);
        return null;
      }
    }


    // Creative brief fields from request form
    const briefRoomType = body.roomType as string | undefined;
    const briefStyleDirection = body.styleDirection as string | undefined;
    const briefLightingMood = body.lightingMood as string | undefined;
    const briefRenderEngine = body.renderEngine as string | undefined;
    const briefCameraAngles = body.cameraAngles as string | undefined;
    const briefNotes = body.briefNotes as string | undefined;

    const axoExtrusion = isAxoExtrusionMode(mode);
    const styleProfile = getAxoStyleProfile(style || briefStyleDirection, axoExtrusion);
    const hasLockedReference = Boolean(
      referenceImageUrl && axoExtrusion
    );

    // Build a rich style string that incorporates the creative brief
    const buildStyle = () =>
      buildAxoStyleText({
        mode,
        style,
        styleProfile,
        hasLockedReference,
        brief: {
          roomType: briefRoomType,
          styleDirection: briefStyleDirection,
          lightingMood: briefLightingMood,
          renderEngine: briefRenderEngine,
          cameraAngles: briefCameraAngles,
          briefNotes,
        },
      });

    // Turntable angle mode — generates a single view at a specified angle
    const turntableAngle = body.turntableAngle as number | undefined;

    let prompt = "";
    const defaultStyle = buildStyle();

    // Hard guard against the model hallucinating drafting-sheet artifacts
    // (title blocks, sheet numbers, legends, scale bars, project codes, watermarks).
    // Without this, Gemini auto-appends a fake title block with gibberish text
    // because architectural drawings in its training set almost always have one.
    const NO_DRAFTING_FRAME = `\n\nABSOLUTELY FORBIDDEN — NO TEXT OR DRAFTING FRAME:
- Do NOT add a title block, drawing border, sheet number, project name, scale bar, north arrow, legend, key, or revision table.
- Do NOT render any text, labels, room names, dimensions, annotations, watermarks, logos, or signatures anywhere in the image.
- Do NOT add a paper background, drawing sheet edge, hole-punch marks, or any "architectural drawing sheet" framing.
- Output ONLY the 3D render on a clean, neutral background. Any text or title block in the output is a TOTAL FAILURE.`;

    if (mode === "elevation_to_axo") {
      prompt = `RULE #1 — LAYOUT FIDELITY (THIS IS THE MOST IMPORTANT RULE — VIOLATING IT MEANS TOTAL FAILURE):
You are given a 2D floor plan drawing. Your output MUST be an EXACT 3D extrusion of that drawing's layout. This means:
- The NUMBER OF ROOMS must match the floor plan exactly. If the plan shows 5 rooms, the render must have exactly 5 rooms. Do NOT merge, split, add, or remove rooms.
- The SHAPE and POSITION of every room must match the plan. If a room is L-shaped in the plan, it must be L-shaped in the render. If a bedroom is in the top-right corner, it must be in the top-right corner.
- The PROPORTIONS between rooms must match. If the living room is twice the width of the bedroom in the plan, it must be twice the width in the render.
- WALL POSITIONS: Every interior partition wall must appear at the EXACT position shown in the plan. Walls that form corridors, separate rooms, or create alcoves must all be present.
- DOOR and WINDOW positions must match the plan exactly.
- Think of it as EXTRUDING the 2D plan upward into 3D — the floor plan footprint must be identical when viewed from above.
- If you overlay your output onto the input floor plan from a top-down view, the room boundaries must align.

RULE #2 — WALL RENDERING:
The input drawing uses thick hatched lines for walls — this is a 2D drafting convention. In your 3D render:
- EXTERIOR WALLS: Completely REMOVE them. The perimeter should be OPEN — no walls along the outer boundary. The floor slab edge is the only boundary.
- INTERIOR PARTITION WALLS: Render as THIN (100-150mm), ELEGANT painted plaster in white/off-white/light warm tones.
- FORBIDDEN: Black walls, dark grey walls, walls thicker than ~200mm, solid block walls. These are failures.
- Think "architectural model with the shell removed" — an open dollhouse viewed from above.

RULE #3 — FURNITURE PLACEMENT:
Study the floor plan CAREFULLY. Every piece of furniture shown must appear at the EXACT same position, orientation, and relative scale. Do NOT invent, add, remove, or reposition furniture. The count of each furniture type must match exactly.

PHOTOREALISTIC MATERIAL & LIGHTING:
- FLOORING: Realistic marble/stone veining with depth and polished reflections. Hardwood with visible grain and plank variation.
- WALLS: Light plaster/paint — NEVER dark, NEVER thick.
- UPHOLSTERY: Visible fabric weave/leather grain with natural cushion creasing.
- WOOD: Realistic grain, edge profiles, matte vs lacquered distinction.
- METALS: Brushed vs polished vs satin vs oxidized finishes.
- GLASS: Subtle reflections, transparency, edge refractions.
- LIGHTING: Warm natural light (3500-4500K) with soft penumbra shadows and ambient occlusion.

Render from an elevated oblique angle (approximately 45° azimuth, 35°–45° elevation) showing the ENTIRE uploaded floor plan as ONE open cutaway architectural model. Style: ${defaultStyle}. The result must look like a professional Corona/V-Ray archviz output.${AXO_CUTAWAY_CAMERA_GUARD}${NO_DRAFTING_FRAME}`;
    } else if (mode === "section_to_axo") {
      prompt = `RULE #1 — LAYOUT FIDELITY (MOST IMPORTANT — VIOLATING IT MEANS TOTAL FAILURE):
You are given a 2D architectural section drawing. Your output MUST faithfully reproduce the EXACT spatial arrangement shown:
- The NUMBER OF SPACES/LEVELS must match exactly. Do NOT merge, split, add, or remove rooms or levels.
- The SHAPE and POSITION of every space must match. Room widths, corridor positions, and adjacencies must be preserved.
- WALL POSITIONS: Every interior partition must appear at the EXACT position shown in the section.
- PROPORTIONS: Wall heights, floor-to-ceiling distances, opening sizes, and room widths must match exactly.
- DOOR/WINDOW positions and sizes must match.
- Think of it as extruding the section into depth — the cross-section footprint must be identical when sliced.

RULE #2 — WALL RENDERING:
Thick hatched lines in the section are a 2D drafting convention. In your 3D render:
- EXTERIOR WALLS: Completely REMOVE. The perimeter should be OPEN.
- INTERIOR PARTITIONS: THIN (100-150mm), light plaster in white/off-white.
- FORBIDDEN: Black walls, dark grey walls, thick block walls.

RULE #3 — FURNITURE & FIXTURES:
Every element visible in the section must appear at the EXACT same position, height, and relative scale.

PHOTOREALISTIC MATERIALS: PBR stone veining, visible wood grain, fabric texture with creasing, distinct metal finishes.
LIGHTING: Warm natural (3500-4500K) with soft shadows and ambient occlusion. Interior walls: light plaster — NEVER dark or thick.

Style: ${defaultStyle}. The result must look like a professional Corona/V-Ray archviz output.${AXO_CUTAWAY_CAMERA_GUARD}${NO_DRAFTING_FRAME}`;
    } else if (mode === "stylize") {
      prompt = `Dramatically enhance this architectural 3D axonometric view to professional archviz portfolio quality. Apply physically-based material rendering: realistic marble/stone veining with depth, visible wood grain and plank variation, fabric textures with weave and natural creasing, distinct metal finishes. Add warm natural lighting (3500-4500K) with soft shadows featuring proper penumbra, ambient occlusion in all corners and junctions, and subtle atmospheric perspective. Keep the geometry and layout exactly the same but elevate every surface to photorealistic quality matching ${defaultStyle}.${NO_DRAFTING_FRAME}`;
    } else if (mode === "composite") {
      prompt = `You are given a source architectural view and one or more product/furniture images to incorporate into it.

SOURCE INTERPRETATION (read the source image first, then follow the matching rule):
- If the source is already a 3D axonometric / perspective interior render: preserve the EXISTING scene exactly — same walls, openings, floor edges, fixed elements, camera angle, lens, lighting, and every piece of furniture already present. Only ADD the new product images at sensible empty positions; do not redesign the room.
- If the source is a 2D floor plan, elevation, or section drawing (top-down line drawing, no perspective, with walls/doors/windows shown as 2D symbols): treat the plan as a STRICT LAYOUT BLUEPRINT. Lift it into a 3D axonometric view (≈60–75° elevation, dollhouse-style top-down) while preserving the EXACT footprint, wall positions, door/window openings, and room proportions. Then place each provided product at the SAME XY position it (or an equivalent placeholder block) occupies in the plan, with the same orientation/rotation indicated by the 2D symbol. Do NOT invent additional furniture, rearrange the layout, or change room dimensions. If the plan shows a sofa against the north wall, the rendered sofa must be against that same wall in the output.

PRODUCT FIDELITY: Reproduce each provided product's exact silhouette, materials, and proportions from its photo. Match scale to the room (use door height ≈2.1m as reference). Add physically plausible shadows and contact points so each product sits naturally on the floor / against the wall.

CRITICAL: Do not crop, rotate, or re-frame the scene relative to the source. The architectural shell in your output must align with the source. Style: ${defaultStyle}.`;
    } else if (mode === "3d_to_cad") {
      prompt = `Convert this 3D product/furniture image into a clean 2D CAD-style technical vector block drawing. Generate multiple orthographic views: front elevation, side elevation, and top/plan view. Use clean black line work on a white background, similar to an AutoCAD or technical architecture block. Estimate and label the approximate dimensions (width × depth × height) in millimeters based on the visible proportions and typical furniture/object sizing. Include dimension lines with arrows. The output should look like a professional CAD furniture block ready to be inserted into architectural floor plans or elevation drawings. No shading, no color — pure technical line drawing style.`;
    } else if (mode === "cad_overlay") {
      prompt = `Take this architectural technical drawing (floor plan or elevation) and insert the provided CAD furniture/product block drawings into the appropriate positions. Scale the blocks to match the drawing's proportions. Maintain the technical drawing style — clean lines, no shading. Position the product blocks logically within rooms or against walls as appropriate for the product type. Keep the original technical drawing intact and overlay the product blocks seamlessly.`;
    } else if (mode === "product_swap") {
      const swaps = body.swaps as { prompt: string; imageUrl: string; productId?: string | null; productName?: string | null }[] | undefined;
      // Legacy single-swap support
      const singlePrompt = body.swapPrompt || "";
      const singleImage = body.replacementImageUrl;

      const swapList = swaps && swaps.length > 0
        ? swaps
        : (singleImage && singlePrompt.trim()) ? [{ prompt: singlePrompt, imageUrl: singleImage }] : [];

      if (swapList.length === 0) throw new Error("At least one swap (prompt + replacement image) is required");
      if (swapList.length > 10) throw new Error("Maximum 10 swaps per generation");

      const swapInstructions = swapList
        .map((s, i) => `${i + 1}. ${s.prompt}`)
        .join("\n");
      const targetNames = swapList
        .map((s) => ("productName" in s && typeof s.productName === "string" ? s.productName : ""))
        .filter(Boolean);

      prompt = `You are given an interior architectural render. The user wants to swap ${swapList.length === 1 ? "a specific piece" : "multiple pieces"} of furniture/products in the scene. For each swap instruction below, remove the specified item and replace it IN THE EXACT SAME POSITION with the corresponding replacement product image (provided in order after the scene image). Match scale, perspective, lighting, and shadows perfectly so each replacement looks naturally integrated.\n\nCRITICAL: You MUST preserve EVERY other element in the scene EXACTLY as they are — all other furniture, walls, flooring, decorations, lighting fixtures, plants, artwork, windows, rugs, and architectural details must remain completely unchanged. Do NOT remove, move, or alter anything that is not explicitly mentioned in the swap instructions. The output image should be pixel-identical to the input except for the swapped items.\n\nSwap instructions:\n${swapInstructions}\n\nStyle: ${defaultStyle}.`;
      prompt += `\n\n${fullFrameFurnitureLock(Array.isArray(placements) ? placements : [], targetNames)}`;
    } else if (mode === "freeform") {
      const userPrompt = body.userPrompt;
      if (!userPrompt?.trim()) throw new Error("userPrompt is required for freeform mode");
      prompt = `You are an expert architectural visualization AI. You are given an interior/architectural render. Apply the following user instruction to this image.\n\nCRITICAL RULE: You MUST keep ALL other elements in the scene EXACTLY as they are. Only modify what is explicitly requested. Every piece of furniture, decoration, wall, floor, ceiling, plant, artwork, rug, lighting fixture, and architectural detail that is NOT mentioned in the instruction must remain completely unchanged and in its exact original position. The output should be identical to the input except for the specific change requested.\n\nInstruction: "${userPrompt}"\n\nStyle: ${defaultStyle}. Produce a single cohesive professional architectural rendering as output.`;
    } else if (mode === "clean_room") {
      prompt = `You are given a 3D axonometric architectural interior render. REMOVE ALL movable furniture, decorations, rugs, plants, artwork, and accessories from the scene. Keep ONLY the architectural shell: walls, floors, ceilings, windows, doors, built-in cabinetry, and fixed architectural elements. Fill the areas where furniture was removed with matching floor/wall textures so the room looks naturally empty and clean. The result should be a pristine, empty architectural space ready for new furniture placement.\n\nStyle: ${defaultStyle}.`;
    }

    // For proposal modes, override placement.dimensions with parsed CAD bbox when available.
    // bbox_mm is the source of truth — exact W×D×Hcm beats the free-text dimensions field.
    // We also write one row per placement to `axonometric_cad_qa` so admins can flag drift.
    let qaRowsForResponse: any[] = [];
    if ((mode === "proposal_render" || mode === "eye_level_proposal" || mode === "proposal_refine" || mode === "cad_dimension_overlay") && Array.isArray(placements) && placements.length > 0) {
      const productIds = Array.from(new Set(
        placements.map((p: any) => p?.product_id).filter((id: any) => typeof id === "string" && id.length > 0),
      ));
      if (productIds.length > 0) {
        try {
          const svc = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
          const { data: geomRows } = await svc
            .from("product_cad_asset_geometry")
            .select("product_id, bbox_mm, status, parsed_at")
            .in("product_id", productIds)
            .order("parsed_at", { ascending: false });
          // Keep newest geometry row per product, regardless of status (so we can label cad_unparsed).
          const latestByProduct = new Map<string, { bbox_mm: any; status: string }>();
          for (const row of (geomRows || []) as any[]) {
            if (latestByProduct.has(row.product_id)) continue;
            latestByProduct.set(row.product_id, { bbox_mm: row.bbox_mm, status: row.status });
          }

          // --- CAD QA helpers (inline mirror of src/lib/axonometricCadQa.ts) ---
          const parseDimText = (text: string | null | undefined): { w: number | null; d: number | null; h: number | null } | null => {
            if (!text) return null;
            const s = String(text).replace(/\s+/g, " ");
            const isMm = /\bmm\b/i.test(s) && !/\bcm\b/i.test(s);
            const grab = (letter: string) => {
              const m = s.match(new RegExp(`${letter}\\s*([0-9]+(?:\\.[0-9]+)?)`, "i"));
              if (!m) return null;
              const n = parseFloat(m[1]);
              return isFinite(n) ? (isMm ? n / 10 : n) : null;
            };
            const w = grab("W"), d = grab("D"), h = grab("H");
            return (w == null && d == null && h == null) ? null : { w, d, h };
          };
          const TOLERANCE_CM = 1;

          const qaRows: any[] = [];
          for (const p of placements as any[]) {
            if (!p?.product_id) continue;
            const originalDim: string | null = p.dimensions || null;
            const latest = latestByProduct.get(p.product_id);

            let status: "match" | "mismatch" | "no_cad" | "cad_unparsed" = "no_cad";
            let expected_bbox_mm: any = null;
            let expected_dim_text: string | null = null;
            let delta_cm: any = null;
            let appliedDim: string | null = originalDim;

            if (!latest) {
              status = "no_cad";
            } else if (latest.status !== "ready" || !latest.bbox_mm?.w || !latest.bbox_mm?.d) {
              status = "cad_unparsed";
              expected_bbox_mm = latest.bbox_mm ?? null;
            } else {
              const bb = latest.bbox_mm as { w: number; d: number; h?: number };
              const wCm = bb.w / 10;
              const dCm = bb.d / 10;
              const hCm = bb.h ? bb.h / 10 : 0;
              expected_bbox_mm = { w: bb.w, d: bb.d, h: bb.h || 0 };
              expected_dim_text = hCm
                ? `W${wCm} × D${dCm} × H${hCm} cm (from CAD)`
                : `W${wCm} × D${dCm} cm (from CAD)`;
              // Inject CAD-exact dimensions into the prompt.
              p.dimensions = expected_dim_text;
              p.cad_geometry_mm = expected_bbox_mm;
              appliedDim = expected_dim_text;

              const applied = parseDimText(appliedDim);
              if (!applied) {
                status = "mismatch";
                delta_cm = { w: null, d: null, h: null };
              } else {
                delta_cm = {
                  w: applied.w != null ? applied.w - wCm : null,
                  d: applied.d != null ? applied.d - dCm : null,
                  h: applied.h != null && hCm ? applied.h - hCm : null,
                };
                const drift = (Object.values(delta_cm) as Array<number | null>)
                  .some((v) => v != null && Math.abs(v) > TOLERANCE_CM);
                status = drift ? "mismatch" : "match";
              }
            }

            qaRows.push({
              user_id: user.id,
              mode,
              product_id: p.product_id,
              product_name: p.product_name ?? null,
              brand_name: p.brand_name ?? null,
              expected_bbox_mm,
              expected_dim_text,
              applied_dim_text: appliedDim,
              original_dim_text: originalDim,
              status,
              delta_cm,
              tolerance_cm: TOLERANCE_CM,
            });
          }

          if (qaRows.length > 0) {
            qaRowsForResponse = qaRows;
            // Best-effort: never block the render on QA logging.
            svc.from("axonometric_cad_qa").insert(qaRows).then(({ error }) => {
              if (error) console.warn("[axo cad qa] insert failed:", error.message);
            });
          }
        } catch (e) {
          console.warn("[axonometric-generate] CAD geometry lookup failed:", e instanceof Error ? e.message : e);
        }
      }
    }

    if (mode === "cad_dimension_overlay") {
      if (!Array.isArray(placements) || placements.length === 0) {
        throw new Error("cad_dimension_overlay requires at least one placement with product_id");
      }
      const overlayList = (placements || [])
        .map((p: any, i: number) => {
          const cad = p.cad_geometry_mm
            ? `CAD W${Math.round(p.cad_geometry_mm.w / 10)}×D${Math.round(p.cad_geometry_mm.d / 10)}${p.cad_geometry_mm.h ? `×H${Math.round(p.cad_geometry_mm.h / 10)}` : ""}cm`
            : "CAD unknown";
          const orig = p.dimensions || "no applied dim";
          return `${i + 1}. "${p.product_name}" — ${cad} | applied: ${orig}`;
        })
        .join("\n");

      const mismatchSummary = qaRowsForResponse
        .filter((r) => r.status === "mismatch")
        .map((r) => {
          const d = r.delta_cm || {};
          const parts: string[] = [];
          if (d.w != null) parts.push(`Δw=${d.w}cm`);
          if (d.d != null) parts.push(`Δd=${d.d}cm`);
          if (d.h != null) parts.push(`Δh=${d.h}cm`);
          return `- ${r.product_name}: ${parts.join(", ") || "no applied dims"}`;
        })
        .join("\n");

      prompt = `You are given ONE input image: a rendered 3D axonometric interior. Produce a TRANSPARENT PNG OVERLAY (same width × height, fully transparent background) that, when laid exactly on top of the input image, annotates each piece of furniture with its CAD-derived orthographic dimensions and visually highlights where the rendered scale appears to diverge from the CAD dimensions.

OUTPUT REQUIREMENTS — NON-NEGOTIABLE:
- The output MUST be a PNG with a FULLY TRANSPARENT background (alpha = 0 everywhere except the overlay marks). Do NOT redraw the room, furniture, walls, floor, lighting, shadows, or any pixels from the input. The overlay must be readable when composited on top of the original render.
- The output canvas must have the EXACT same aspect ratio and framing as the input image so the overlay aligns 1:1.
- Use crisp vector-style line work, not painterly strokes.

WHAT TO DRAW (per product, in order listed below):
1. A thin orthographic bounding-box silhouette tracing the W×D×H envelope of each product in the render, in the axonometric perspective of the input image (lines only, ~2px).
2. A small dimension callout (sans-serif, ~14–18px, white text on a dark pill background for legibility) anchored to each product, reading exactly the CAD W×D×Hcm value provided below.
3. Color-coding for each silhouette and callout:
   - GREEN (#16a34a) when CAD and applied dimensions match (within tolerance).
   - AMBER (#f59e0b) when CAD geometry is missing or unparsed.
   - RED (#dc2626) when the rendered product clearly looks wrong-scale vs the CAD dimensions (mismatch). Add a small red "Δ" badge listing the per-axis delta in cm.
4. A compact legend in the bottom-right corner (also on transparent background) with the three color states.

PRODUCTS (numbered to match their visible position in the render — left-to-right, then top-to-bottom):
${overlayList}

${mismatchSummary ? `KNOWN MISMATCHES (highlight these in RED with the listed deltas):\n${mismatchSummary}` : "No pre-computed mismatches — judge from the visible geometry."}

ABSOLUTE PROHIBITIONS:
- Do NOT include any pixels of the original room, walls, floor, products, or shadows. Background must be transparent.
- Do NOT add a title block, sheet border, scale bar, north arrow, or watermark.
- Do NOT relabel products or invent dimensions — use the exact CAD values listed above.`;
    } else if (mode === "eye_level_shell") {
      prompt = reverseShell
        ? eyeLevelReverseShellPrompt(body.camera, body.roomType as RoomType | undefined, body.sightlineCues, { furnishedMaster: reverseMasterFurnished })
        : eyeLevelShellPrompt(body.camera, body.roomType as RoomType | undefined, body.sightlineCues, { flooringMaterial, hasMaterialReference: Boolean(materialReferenceImageUrl) });
    } else if (mode === "eye_level_proposal") {
      const activePlacements = privatePreparedInputs ? privatePreparedInputs.resolvedPieces : placements;
      if (!Array.isArray(activePlacements) || !activePlacements.length || (!privatePreparedInputs && activePlacements.some((p: any) => !p?.image_url || !p?.product_name))) {
        throw new Error("Provide the empty room shell and each selected furniture photo.");
      }
      prompt = eyeLevelStagingPrompt(activePlacements, { requireTargets: !privateRoomRequest || body.requirePlacementPins === true, hasLayout: Boolean(referenceImageUrl), ...(privateRoomRequest ? { maxPieces: Math.max(50, activePlacements.length) } : {}), ...(body.roomType ? { roomType: body.roomType as RoomType } : {}), ...(typeof refinementPrompt === "string" ? { refinement: refinementPrompt.slice(0, 2000) } : {}) });
    } else if (mode === "proposal_render") {
      const hasMaterialOverrides = (placements || []).some((p: any) => p.material_override?.trim());
      const productList = (placements || [])
        .map((p: any, i: number) => {
          const rotNote = p.rotation ? ` — ROTATE this product ${p.rotation}° clockwise from its original orientation in the product photo` : "";
          const dimNote = p.dimensions ? ` [Dimensions: ${p.dimensions}]` : "";
          const matNote = p.material_override?.trim() ? ` — MATERIAL OVERRIDE: render this product in ${p.material_override.trim()} finish instead of its original material/color` : "";
          return `${i + 1}. "${p.product_name}" by ${p.brand_name}${dimNote}${rotNote}${matNote}`;
        })
        .join("\n");
      if (!placements || placements.length === 0) throw new Error("At least one product placement is required");
      prompt = `You are a PHOTOREALISTIC architectural interior renderer. You will receive images in this EXACT order:
1. REFERENCE LAYOUT: The client's original 3D axonometric furnished room — use this for BOTH spatial positioning AND as the MANDATORY camera/viewpoint reference.
2. EMPTY ROOM: The same room with all furniture removed — this is your blank canvas.
3-${placements.length + 2}. PRODUCT PHOTOS (${placements.length} images): Each image shows the EXACT product to place. These are real product photographs.

REPLACEMENT PRODUCTS (each numbered entry corresponds to the product photo in that position):
${productList}

YOUR TASK — STRICT RULES:
Place each product from its PRODUCT PHOTO into the EMPTY ROOM at the position indicated by the REFERENCE LAYOUT.

CAMERA & VIEWPOINT (HIGHEST PRIORITY — NON-NEGOTIABLE):
- Study the REFERENCE LAYOUT image and replicate its EXACT camera position: the same bird's-eye / top-down axonometric angle looking almost straight down at the floor plan
- If the reference uses a steep top-down view (≈60-75° elevation, nearly overhead), your output MUST also use that SAME steep top-down view — do NOT lower the camera to a dramatic or cinematic perspective
- Match the identical azimuth rotation (compass direction the camera faces), the identical tilt/elevation angle, and the identical zoom / field of view
- The architectural shell (walls, floor edges, windows, doors) in your output must align pixel-for-pixel with the REFERENCE LAYOUT
- If the EMPTY ROOM image has a slightly different crop or angle, IGNORE it — always match the REFERENCE LAYOUT's viewpoint
- The viewer should be able to overlay the reference and the output and see the room structure line up exactly
- ABSOLUTELY DO NOT use a low-angle, eye-level, or dramatic perspective — keep the same overhead dollhouse-style viewpoint as the reference

SHAPE & APPEARANCE FIDELITY (MOST IMPORTANT):
- You MUST reproduce the EXACT shape, silhouette, proportions, and design of each product AS IT APPEARS in its product photo
- If a product photo shows a ROUND table, render a ROUND table — never change it to rectangular, oval, or any other shape
- If a product photo shows a curved sofa, render a curved sofa — never straighten it
${hasMaterialOverrides ? `- MATERIAL OVERRIDES: When a product has a "MATERIAL OVERRIDE" note, change ONLY the surface material/finish/color to match that override while keeping the EXACT same shape, silhouette, and design. For example, if the override says "brushed brass", render the same product form but in brushed brass finish.
- For products WITHOUT a material override, use the EXACT color, material, and upholstery shown in the product photo.` : `- If a product photo shows a specific upholstery color or pattern, use that EXACT color and pattern`}
- Every visible detail (legs, armrests, cushions, base shape, edge profiles) must match the product photo precisely
- Think of each product photo as a manufacturing specification — the render must look like THAT EXACT product was photographed in the room${hasMaterialOverrides ? " (with the specified finish change applied)" : ""}

POSITIONING & SCALE RULES:
- Place EVERY product listed above — do NOT skip any. There are ${placements.length} products and ALL ${placements.length} must appear in the output
- Map each replacement product to its corresponding furniture TYPE in the reference layout (sofa→sofa position, dining table→dining table position, dining chairs→dining chair positions, armchair→armchair position, side table→side table position, etc.)
- Place each product at the EXACT same position, facing the EXACT same direction as the furniture it replaces in the reference layout
- Maintain the same distances from walls and between pieces as shown in the reference
- Apply correct 3D axonometric perspective transformation to each product
- When dimensions are provided (e.g. W65 × D58 × H79cm), use them to scale each product correctly RELATIVE to the room and to other furniture — a side table should be noticeably smaller than a sofa, a dining table taller than a coffee table, etc.

ARCHITECTURAL PRESERVATION:
- ${ZERO_NEW_WALLS_ARCHITECTURAL_IMMUTABILITY_RULE}
- ${STORAGE_EXISTING_SOLID_WALL_RULE}
- Keep ALL architectural elements (walls, floors, ceilings, windows, doors, built-ins, lighting) from the EMPTY ROOM exactly as they are
- Add realistic shadows, reflections, and ambient lighting that match the room's existing lighting conditions

ABSOLUTE PROHIBITIONS:
- Do NOT reproduce or copy ANY furniture appearance from the REFERENCE LAYOUT — it is ONLY for spatial positioning and camera angle
- Do NOT invent, add, or hallucinate any furniture not in the product photos
- Do NOT change the shape, color, material, or design of any product from what is shown in its photo
- Do NOT approximate — if the product photo shows a specific design, render that SPECIFIC design
- Do NOT omit any product — all ${placements.length} products MUST be placed

Style: ${defaultStyle}.`;
    } else if (mode === "proposal_refine") {
      const productList = roomFurnitureReferenceText(placements || []);

      const removeHintLines = (markerHints?.remove_points || [])
        .map((m: any, i: number) => `${i + 1}. (${m.x_percent}%, ${m.y_percent}%)${m.label ? ` — ${m.label}` : ""}`)
        .join("\n");

      const moveHintLine = markerHints?.move_from && markerHints?.move_to
        ? `Move hint: from (${markerHints.move_from.x_percent}%, ${markerHints.move_from.y_percent}%) to (${markerHints.move_to.x_percent}%, ${markerHints.move_to.y_percent}%).`
        : "";

      const userInstruction = body.surfaceStagingId ? surfaceEditPrompt(placements[0]) : refinementPrompt || "Improve the placement and integration of furniture.";

      prompt = `You are performing a TARGETED edit on an already-generated proposal render.

IMAGE ORDER:
1. CURRENT PROPOSAL (base image to preserve)
2+ ORIGINAL STUDIO PRODUCT PHOTOS (one per placed instance), then labelled swatches/angles. No original layout or empty shell is supplied; IMAGE 1 alone governs architecture and positioning.

PRODUCT REFERENCES:
${productList || "No explicit product list provided."}

ADMIN REFINEMENT REQUEST:
"${userInstruction}"

${moveHintLine}
${removeHintLines ? `Remove markers:\n${removeHintLines}` : ""}

STRICT EDIT RULES:
- Start from IMAGE 1 (CURRENT PROPOSAL) and keep it as the visual baseline.
- Only change what the admin explicitly asked for.
- Keep all untouched areas pixel-consistent with IMAGE 1 (same walls, floor, lighting, décor, and camera framing).
- IMAGE 2 onward show authentic catalogue pieces, not a layout. Use each only to preserve its own product identity.
- For swaps/replacements, match products to the PRODUCT REFERENCE IMAGES exactly (shape, color, material, silhouette, and scale).
- If remove markers are provided, remove objects at those coordinates and inpaint naturally with surrounding surfaces.
- Do not introduce new furniture or alter unrelated objects.

Style: ${defaultStyle}. Output one cohesive render with minimal collateral changes.
${proposalRefinementLock(placements)}`;
    } else if (mode === "apply_texture") {
      const wallDescription = body.wallDescription || "the most prominent wall";
      prompt = `You are given an interior architectural render AND a texture/wallpaper swatch image. Apply the provided texture/wallpaper to ${wallDescription} in the scene. The texture should be applied realistically — matching the wall's perspective, lighting, and scale. Tile or repeat the pattern naturally as a real wallpaper installation would look.

CRITICAL: You MUST preserve EVERY other element in the scene EXACTLY as they are — all furniture, other walls, flooring, ceiling, decorations, lighting fixtures, plants, artwork, windows, rugs, and architectural details must remain completely unchanged and in their exact original positions. The output should be identical to the input except for the specified wall surface.

Style: ${defaultStyle}. Produce a single cohesive professional architectural rendering as output.`;
    } else if (mode === "scene_edit") {
      const placementDesc = (placements || [])
        .map((p: any, i: number) => `${i + 1}. "${p.product_name}" by ${p.brand_name} at position (${p.position?.x_percent ?? 50}% from left, ${p.position?.y_percent ?? 50}% from top), size ${p.size_percent ?? 15}% of image width, rotated ${p.rotation_degrees ?? 0}°`)
        .join("\n");

      const hasMask = !!maskDataUrl;
      const hasProducts = placements && placements.length > 0;

      if (hasMask && hasProducts) {
        prompt = `You are given an architectural 3D axonometric interior render. The areas marked in RED in the mask overlay should have the existing furniture REMOVED and replaced with a clean, empty version of that space (matching the room's flooring, wall texture, and lighting). Then, place the following product images into the scene at their specified positions, blending them naturally with correct perspective, shadows, and lighting:\n${placementDesc}\n\nCRITICAL: You MUST preserve EVERY other element in the scene EXACTLY as they are — all other furniture, walls, flooring, decorations, lighting fixtures, plants, artwork, windows, rugs, and architectural details that are NOT in the masked RED areas must remain completely unchanged and in their exact original positions. The output should be identical to the input except for the masked areas and newly placed products.\n\nStyle: ${defaultStyle}. Make the final result look like a single cohesive professional architectural rendering.`;
      } else if (hasMask) {
        prompt = `You are given an architectural 3D axonometric interior render. The areas marked in RED in the mask overlay contain furniture that should be REMOVED. Replace those areas with a clean, empty version of the space — matching the surrounding flooring, wall textures, and lighting.\n\nCRITICAL: You MUST keep EVERY other element in the scene EXACTLY as they are. All furniture, decorations, walls, flooring, plants, artwork, rugs, lighting fixtures, and architectural details OUTSIDE the masked RED areas must remain completely unchanged and in their exact original positions. The output should be pixel-identical to the input except for the masked areas.\n\nStyle: ${defaultStyle}.`;
      } else if (hasProducts) {
        prompt = `You are given an architectural 3D axonometric interior render. Place the following product images into the scene at their specified positions, blending them naturally with correct axonometric perspective, realistic shadows, and lighting:\n${placementDesc}\n\nCRITICAL: You MUST preserve EVERY existing element in the scene EXACTLY as they are — all furniture, walls, flooring, decorations, lighting fixtures, plants, artwork, windows, rugs, and architectural details must remain completely unchanged and in their exact original positions. Only ADD the new products; do NOT remove or alter anything else.\n\nStyle: ${defaultStyle}. Make the final result look like a single cohesive professional architectural rendering.`;
      } else {
        throw new Error("Scene edit requires either a mask (erase areas) or product placements");
      }
    } else if (mode === "multi_view") {
      prompt = roomTurntablePrompt(body.roomZone, body.views, imageUrl, body.masterVerified === true, placements ?? []);
      if (!body.masterVerified || body.lockedRoomUrl !== imageUrl) throw new Error("The verified master proposal must be IMAGE 1.");
      if (referenceImageUrl || styleReferenceUrl) throw new Error("Room angles use only the verified master and catalogue references.");
      if (Array.isArray(placements) && placements.length) {
        requireBrowserReferences(placements);
        if (!browserReferences) throw new Error("Attach browser-prepared photos for every room piece.");
      }
      if (body.targetAngle !== undefined) findSideAngle(body.targetAngle);
    } else if (![
      "elevation_to_axo",
      "section_to_axo",
      "stylize",
      "composite",
      "3d_to_cad",
      "cad_overlay",
      "product_swap",
      "freeform",
      "clean_room",
    ].includes(mode)) {
      throw new Error("Invalid mode. Use: elevation_to_axo, section_to_axo, stylize, composite, 3d_to_cad, cad_overlay, cad_dimension_overlay, product_swap, freeform, clean_room, apply_texture, scene_edit, proposal_render, proposal_refine, multi_view");
    }

    if (referenceImageUrl && (mode === "elevation_to_axo" || mode === "section_to_axo")) {
      // When a reference render exists, REPLACE the entire prompt with a refinement-focused one
      prompt = `You are given TWO images:
1. REFERENCE RENDER (first image): A previous 3D architectural render of this project. This is your PRIMARY input.
2. SOURCE FLOOR PLAN (second image): The original 2D drawing for geometric verification only.

YOUR TASK: Produce an IMPROVED version of the REFERENCE RENDER. This is NOT a fresh generation — it is a REFINEMENT of the existing render.

REFERENCE LOCK PROTOCOL (ABSOLUTE PRIORITY):
- Lighting match strength: ${typeof lightingStrength === "number" ? lightingStrength : 80}%.
${(typeof lightingStrength !== "number" || lightingStrength >= 70) ? `- Treat IMAGE 1 as the lighting master, exposure master, material-quality benchmark, camera lock, and composition lock.
- Match the reference render's exact key-light direction, shadow length, shadow softness, ambient occlusion density, white balance, warmth, highlight intensity, black point, reflection intensity, and overall brightness distribution.
- If the reference is moodier, stay moody. If the reference is warmer, stay warm. Do NOT flatten it into generic daylight. Do NOT cool it down. Do NOT brighten the shadows unless the reference already does so.
- The floor plan is ONLY a checksum for layout accuracy. Never derive lighting, camera, or mood from the floor plan.` : (typeof lightingStrength === "number" && lightingStrength >= 40) ? `- Use the reference render as a strong lighting guide: keep the same key-light direction, shadow pattern, and overall warmth. You may subtly adjust exposure or contrast to better serve the selected style preset, but do NOT fundamentally change the lighting character.
- The floor plan is ONLY a checksum for layout accuracy.` : `- Use the reference render as a loose lighting suggestion. You may re-light the scene to better suit the style preset while keeping the same camera angle and room layout from the reference.
- The floor plan is ONLY a checksum for layout accuracy.`}

WHAT YOU MUST KEEP IDENTICAL (NON-NEGOTIABLE):
- The EXACT same room layout, wall positions, room count, and room shapes as the reference render
- The EXACT same camera angle, elevation, azimuth, crop, and field of view
- The EXACT same lighting setup: same shadow directions, same ambient occlusion depth, same warm color temperature (3500-4500K), same contact shadows under furniture
- The EXACT same wall treatment: if the reference has NO exterior walls (open perimeter with just a floor slab edge), your output must also have NO exterior walls. Do NOT add exterior walls, thick perimeter shells, or boundary walls that don't exist in the reference.
- The EXACT same overall composition and visual style

WHAT YOU MAY IMPROVE:
- Material texture resolution and realism (sharper marble veining, more visible wood grain, fabric weave detail)
- Shadow softness and penumbra quality
- Anti-aliasing and edge quality
- Subtle atmospheric depth
- Furniture detail and realism

CRITICAL FAILURES (any of these means the output is REJECTED):
- Adding exterior walls or a thick perimeter shell that doesn't exist in the reference
- Changing the room layout, moving walls, or altering room proportions
- Flattening the lighting or reducing shadow depth compared to the reference
- Producing weaker contrast, cooler color temperature, brighter flatter midtones, or less pronounced reflections than the reference
- Changing the camera angle or composition
- Removing or repositioning furniture

STYLE PRESET DIFFERENTIATION FOR THIS RUN:
- ${styleProfile.lockedReferenceBehavior}

Style: ${buildStyle()}. The output must look like the SAME render session as the reference — only cleaner and higher fidelity — not a different lighting setup or a fresh reinterpretation.`;
    }

    if (styleReferenceUrl) {
      prompt += `\n\nIMPORTANT STYLE REFERENCE (FINISH & PALETTE ONLY — NEVER COPY LAYOUT):
- The LAST image in this message is a STYLE-ONLY swatch showing the desired rendering finish, lighting warmth, shadow softness, and material quality.
- IMAGE 1 (the source floor plan / section drawing) is the SOLE AND EXCLUSIVE AUTHORITY for the building outline, perimeter shape, room count, room shapes, wall positions, doors, windows, and furniture layout.
- ABSOLUTE PROHIBITION: NEVER copy any room layout, floor plan shape, curved walls, exterior shell, terrace, or furniture arrangement from the LAST (style reference) image. Copying the style reference's floor plan instead of IMAGE 1 is a TOTAL FAILURE.`;
    } else if (skipStyleReference) {
      prompt += buildSkipStyleReferenceClause(mode);
    }

    // Build message content
    const content: any[] = [{ type: "text", text: prompt }];

    // Pre-compute monocular depth map for elevation/section modes — gives Gemini
    // explicit geometric grounding so wall thickness, room depth and floor extents
    // come from real depth inference instead of the hatched-line prompt-hack.
    let depthMapUrl: string | null = null;
    if (useDepthMap && (mode === "elevation_to_axo" || mode === "section_to_axo")) {
      const cached = await withCache(
        { feature: "axonometric_depth_map", model: "depth-anything-v2", prompt: `depth:${imageUrl}`, ttlSec: 60 * 60 * 24 * 7 },
        async () => {
          const url = await generateDepthMap(imageUrl);
          return { value: url };
        }
      );
      depthMapUrl = cached.value;
      if (cached.cached) {
        console.log("[axo-gen] depth map cache hit");
      }
      if (depthMapUrl) {
        const depthNote = `\n\nDEPTH MAP REFERENCE (provided as an additional image at the end of the image list): A monocular depth estimation of the input drawing is provided. Brighter pixels = closer to camera / taller geometry, darker pixels = farther / lower. Use this depth map as the AUTHORITATIVE source for: (a) wall positions and partition extents, (b) room boundaries and floor footprint, (c) relative heights of furniture and architectural elements, (d) where openings and voids exist. The depth map overrides any ambiguity from the hatched 2D linework — trust the depth signal for geometry. Do NOT render the depth map itself; use it only as a 3D scaffold for the final photoreal output.`;
        content[0].text = (content[0].text || "") + depthNote;
      }
    }

    if (reverseShell) {
      content.push({ type: "text", text: `APPROVED ORIGINAL MASTER ROOM — IMAGE 1: this is the exact approved room whose camera must rotate 180° in place. Reproduce its exact wood/stone floor colour and plank direction, plaster wall tone, ceiling profile, window mullion finish and thickness, curved glazing radius, daylight character and material quality.${reverseMasterFurnished ? " IMAGE 1 contains staged furniture—ignore and completely remove all movable furniture so the reverse shell is 100% empty." : ""} Never redesign it or substitute a generic pale-oak apartment.` });
      content.push({ type: "image_url", image_url: { url: body.reverseMasterImageUrl } });
      content.push({ type: "text", text: "CROPPED TOP-DOWN FLOOR PLAN — IMAGE 2: spatial blueprint for the unseen architecture behind IMAGE 1's camera. Ignore and erase every printed 2D furniture symbol." });
      content.push({ type: "image_url", image_url: { url: imageUrl } });
    } else if ((mode === "elevation_to_axo" || mode === "section_to_axo") && referenceImageUrl) {
      content.push({ type: "image_url", image_url: { url: referenceImageUrl } });
      content.push({ type: "image_url", image_url: { url: imageUrl } });
    } else {
      content.push({ type: "image_url", image_url: { url: imageUrl } });
    }

    if (depthMapUrl) {
      content.push({ type: "image_url", image_url: { url: depthMapUrl } });
    }


    // Resolve secondary angle photos from trade_products.gallery_images so low front-on shots
    // never hide a piece's true 3D footprint (e.g. Rift CTS's 108×108 rounded-square corners).
    const secondaryPhotosByKey = new Map<string, string[]>();
    if (["product_swap", "eye_level_proposal", "proposal_refine"].includes(mode)) {
      const swapItems = Array.isArray(body.swaps) ? body.swaps : [];
      const placementItems = Array.isArray(placements) ? placements : [];
      const lookupIds = Array.from(new Set([
        ...swapItems.map((s: any) => s?.productId),
        ...placementItems.map((p: any) => p?.product_id),
      ].filter((id: any): id is string => typeof id === "string" && id.length > 0)));
      const lookupNames = Array.from(new Set([
        ...swapItems.map((s: any) => s?.productName),
        ...placementItems.map((p: any) => p?.product_name),
      ].filter((name: any): name is string => typeof name === "string" && name.trim().length > 0)));
      if (lookupIds.length > 0 || lookupNames.length > 0) {
        try {
          const svc = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
          const galleryRows: any[] = [];
          if (lookupIds.length > 0) {
            const { data } = await svc.from("trade_products").select("id, product_name, image_url, gallery_images").in("id", lookupIds);
            if (data) galleryRows.push(...data);
          }
          if (lookupNames.length > 0) {
            const { data } = await svc.from("trade_products").select("id, product_name, image_url, gallery_images").in("product_name", lookupNames);
            if (data) galleryRows.push(...data);
          }
          for (const row of galleryRows) {
            const extras = selectSecondaryReferencePhotos(row.image_url || "", row.gallery_images, 2);
            if (!extras.length) continue;
            if (row.id) secondaryPhotosByKey.set(`id:${row.id}`, extras);
            if (row.product_name) secondaryPhotosByKey.set(`name:${String(row.product_name).trim().toLowerCase()}`, extras);
          }
        } catch (galleryErr) {
          console.warn("[axo-gen] Secondary gallery photo lookup skipped:", galleryErr);
        }
      }
    }
    const getSecondaryPhotos = (id?: string | null, name?: string | null, primaryUrl?: string | null) => {
      const found = (id ? secondaryPhotosByKey.get(`id:${id}`) : undefined)
        || (name ? secondaryPhotosByKey.get(`name:${name.trim().toLowerCase()}`) : undefined)
        || [];
      return primaryUrl ? found.filter((u) => u !== primaryUrl) : found;
    };

    // Add replacement product images for product_swap mode
    if (mode === "product_swap") {
      const swaps = body.swaps as { prompt: string; imageUrl: string; productId?: string | null; productName?: string | null; changeKind?: "swap" | "finish" }[] | undefined;
      const singleImage = body.replacementImageUrl;
      const swapList = swaps && swaps.length > 0
        ? swaps
        : singleImage ? [{ prompt: "", imageUrl: singleImage }] : [];
      const swapTargetNames = swapList
        .map((s) => ("productName" in s && typeof s.productName === "string" ? s.productName : ""))
        .filter(Boolean);
      const isSurgicalOnly = body.singleItemReferenceReplacement === true || body.surgicalDiffEdit === true;
      if (isSurgicalOnly) {
        const unchangedList = Array.isArray(body.unchangedPieceNames)
          ? (body.unchangedPieceNames as unknown[]).filter((n): n is string => typeof n === "string" && n.trim().length > 0)
          : [];
        let imageIndex = 2;
        const targetNamesAttached: string[] = [];
        for (const swap of swapList) {
          const target = (placements || []).find((p: any) => (swap.productId && (p.product_id === swap.productId || p.id === swap.productId)) || (swap.productName && p.product_name === swap.productName));
          if (!target || !swap?.imageUrl) throw new Error("Choose an active room piece with a studio photo to update.");
          targetNamesAttached.push(target.product_name || swap.productName || "Target piece");
          if (privateRoomRequest) {
            const preparedTarget = await preparePrivateProductThumbnail(
              target.reference_image_data || swap.imageUrl,
              target.product_name || "Target piece",
              (url, init) => safeFetch(String(url), init),
              PRIVATE_ROOM_PRODUCT_MAX_PX,
              80,
            );
            content.push(
              { type: "text", text: `REFERENCE IMAGE ${imageIndex} (IMAGE ${imageIndex}): EXACT MODIFIED TARGET — ${target.product_name} by ${target.brand_name || "recorded maker"}. Original studio photograph: exact visual replica, not a style suggestion. ${eyeLevelSilhouetteCallout(target)} Match silhouette, proportions, base, legs, joinery and materials; no generic substitute or redesign.` },
              { type: "image_url", image_url: { url: preparedTarget } },
            );
            imageIndex += 1;
            const finishSwatches = Array.isArray(target.selected_finishes)
              ? target.selected_finishes.filter((f: any) => typeof f?.image_url === "string" && f.image_url.startsWith("https://")).slice(0, 2)
              : [];
            for (const sw of finishSwatches) {
              try {
                const preparedSwatch = await preparePrivateProductThumbnail(
                  sw.image_url,
                  `${target.product_name || "Target piece"} ${sw.axis || "finish"} swatch`,
                  (url, init) => safeFetch(String(url), init),
                  PRIVATE_ROOM_PRODUCT_MAX_PX,
                  80,
                );
                content.push(
                  { type: "text", text: `Selected ${sw.axis || "finish"} swatch for ${target.product_name}: ${sw.name}. Apply this exact material/colour ONLY to ${target.product_name}.` },
                  { type: "image_url", image_url: { url: preparedSwatch } },
                );
                imageIndex += 1;
              } catch (err) {
                console.warn(`[axo-gen] skipping private finish swatch for ${target.product_name}:`, err);
              }
            }
            if (swapList.length === 1 && swap.changeKind !== "finish") {
              const extraAngles = getSecondaryPhotos(swap.productId, swap.productName, target.image_url || swap.imageUrl).slice(0, 1);
              for (const extraUrl of extraAngles) {
                try {
                  const preparedExtra = await preparePrivateProductThumbnail(
                    extraUrl,
                    `${target.product_name || "Target piece"} secondary angle`,
                    (url, init) => safeFetch(String(url), init),
                    PRIVATE_ROOM_PRODUCT_MAX_PX,
                    80,
                  );
                  content.push(
                    { type: "text", text: `Additional studio angle for ${target.product_name}: confirms exact sculptural silhouette, base/pedestals, and joinery.` },
                    { type: "image_url", image_url: { url: preparedExtra } },
                  );
                  imageIndex += 1;
                } catch (err) {
                  console.warn(`[axo-gen] skipping secondary private angle for ${target.product_name}:`, err);
                }
              }
            }
          } else {
            content.push(...await studioFurnitureInputs([{ ...target, image_url: swap.imageUrl, secondary_image_urls: getSecondaryPhotos(swap.productId, swap.productName, swap.imageUrl) }], (url, init) => safeFetch(String(url), init)));
          }
        }
        const unchangedClause = unchangedList.length
          ? `Keep the entire room, windows, ${unchangedList.join(", ")}, and all unchanged pieces 100% identical.`
          : "Keep the entire room, windows, and all unchanged pieces 100% identical.";
        content.push({ type: "text", text: `SURGICAL SINGLE-ITEM DIFF LOCK: ${unchangedClause} Do NOT add any extra sofas, armchairs, chairs, tables, rugs, lamps, or decor. Modify ONLY ${targetNamesAttached.join(", ")} using the attached studio reference photo(s)${privateRoomRequest ? " and labelled finish swatch(es)" : ""}. Never restage, move, duplicate, or alter any other piece in IMAGE 1.` });
      } else for (const s of swapList.slice(0, 10)) {
        content.push({
          type: "image_url",
          image_url: { url: s.imageUrl },
        });
        const targetExtras = getSecondaryPhotos("productId" in s ? s.productId : null, "productName" in s ? s.productName : null, s.imageUrl);
        for (const extraUrl of targetExtras) {
          content.push({
            type: "text",
            text: `Additional angle reference photo for replacement piece (${("productName" in s && s.productName) || "target piece"}): use this angle together with the main product photo to match its true 3D footprint, corners and proportions.`,
          });
          content.push({ type: "image_url", image_url: { url: extraUrl } });
        }
      }
      if (!isSurgicalOnly && Array.isArray(placements) && placements.length) content.push(...roomFurnitureReferenceImages(placements, swapTargetNames));
    }

    // Add overlay product images for composite mode
    if (mode === "composite" && overlayImages && Array.isArray(overlayImages)) {
      for (const img of overlayImages.slice(0, 5)) {
        content.push({
          type: "image_url",
          image_url: { url: img },
        });
      }
    }

    // Add texture/wallpaper swatch image for apply_texture mode
    if (mode === "apply_texture") {
      const textureUrl = body.textureImageUrl;
      if (textureUrl) {
        content.push({
          type: "image_url",
          image_url: { url: textureUrl },
        });
      }
    }

    // Add CAD blocks + technical drawing for cad_overlay mode
    if (mode === "cad_overlay") {
      if (technicalDrawingUrl) {
        content.push({
          type: "image_url",
          image_url: { url: technicalDrawingUrl },
        });
      }
      if (overlayImages && Array.isArray(overlayImages)) {
        for (const img of overlayImages.slice(0, 5)) {
          content.push({
            type: "image_url",
            image_url: { url: img },
          });
        }
      }
    }

    // Scene edit: add mask image + product images
    if (mode === "scene_edit") {
      if (maskDataUrl) {
        content.push({
          type: "image_url",
          image_url: { url: maskDataUrl },
        });
      }
      if (overlayImages && Array.isArray(overlayImages)) {
        for (const img of overlayImages.slice(0, 5)) {
          content.push({
            type: "image_url",
            image_url: { url: img },
          });
        }
      }
    }

    // Proposal render: add reference (original furnished) image, then empty room is already the main imageUrl, then product images
    if (mode === "proposal_render") {
      // Insert original furnished image BEFORE the empty room (which is already content[1])
      if (referenceImageUrl) {
        // The main imageUrl = empty room. We need original first, then empty, then products.
        // Restructure: [text_prompt, original_furnished, empty_room, ...product_images]
        const emptyRoomEntry = content[1]; // the imageUrl (empty room)
        content[1] = { type: "image_url", image_url: { url: referenceImageUrl } };
        content.splice(2, 0, emptyRoomEntry);
      }
      if (placements && Array.isArray(placements)) {
        for (const p of placements.slice(0, 10)) {
          if (p.image_url) {
            content.push({
              type: "image_url",
              image_url: { url: p.image_url },
            });
          }
        }
      }
    }

    if (mode === "multi_view") {
      const tier = (qualityTier as string) || "standard";
      const angleModel = resolveImageRenderModel({ qualityTier: tier, highRes: body.highRes, premium: body.premium });
      const masterAspect = await prepareEyeLevelFrame(imageUrl).then((p) => p.frame.aspect).catch(() => "16:9" as const);
      const studioInputs = Array.isArray(placements) && placements.length
        ? [
            { type: "text", text: multimodalConditioningClause(placements, "the verified master proposal (IMAGE 1)") },
            ...await studioFurnitureInputs(placements, (url, init) => safeFetch(String(url), init), true),
          ]
        : [];
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const adminSb = createClient(supabaseUrl, serviceKey);

      const inspectAngle = async (candidateDataUrl: string, angle: SideRoomAngle): Promise<AngleCheckResult> => {
        try {
          const checkRes = await generateResponse({
            model: "openai/gpt-6-astra",
            reasoning: { effort: "low" },
            text: { format: { type: "json_schema", name: "room_angle_audit", schema: angleInspectionSchema as unknown as Record<string, unknown>, strict: true } },
            input: [{
              role: "user",
              content: [
                { type: "input_text", text: angleInspectionPrompt(angle.label, angle.azimuth, placements ?? []) },
                { type: "input_image", image_url: imageUrl, detail: "high" },
                { type: "input_image", image_url: candidateDataUrl, detail: "high" },
              ],
            }],
          }, { maxRetries: 1 });
          const usage = (checkRes as { usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number } }).usage;
          logAiUsage({ feature: "axonometric-angle-check", model: "openai/gpt-6-astra", usage: usage ? { prompt_tokens: usage.input_tokens, completion_tokens: usage.output_tokens, total_tokens: usage.total_tokens } : null }).catch(() => {});
          const rawText = (checkRes as { output_text?: string; output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }> }).output_text
            ?? (checkRes as { output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }> }).output?.flatMap((item) => item.content ?? []).find((part) => part.type === "output_text" && typeof part.text === "string")?.text;
          if (!rawText) throw new Error("Empty automated angle check response.");
          const report = parseAngleInspectionReport(JSON.parse(rawText));
          return evaluateAngleInspection(report, placements ?? []);
        } catch (err) {
          console.warn(`[axo-gen] angle check failed for ${angle.label}:`, err instanceof Error ? err.message : err);
          return {
            passed: false,
            violations: [{ code: "inspection_failed", message: "Automated angle check could not confirm this render." }],
            report: null,
          };
        }
      };

      const generateVerifiedAngle = async (angle: SideRoomAngle) => {
        const history: Array<{ attempt: number; passed: boolean; violations: AngleViolation[]; summary: string }> = [];
        let correctionClause: string | undefined;
        for (let attempt = 1; attempt <= MAX_ANGLE_ATTEMPTS; attempt++) {
          const anglePrompt = singleAnglePrompt(body.roomZone, angle, imageUrl, true, placements ?? [], correctionClause);
          const angleContent: any[] = [
            { type: "text", text: anglePrompt },
            { type: "image_url", image_url: { url: imageUrl } },
            ...studioInputs,
          ];
          const request = { messages: [{ role: "user" as const, content: angleContent }], modalities: ["image", "text"] as ["image", "text"], temperature: attempt === 1 ? 0 : 0.25, image_config: { aspect_ratio: masterAspect } };
          const genResult = angleModel === PRO_IMAGE_MODEL
            ? await generateChatCompletion({ ...request, model: PRO_IMAGE_MODEL }, { maxRetries: 0 })
            : await generateChatCompletion({ ...request, model: FLASH_IMAGE_MODEL }, { maxRetries: 0 });
          logAiUsage({ feature: "axonometric-generate", model: angleModel, usage: genResult.usage }).catch(() => {});
          const candidate = genResult.choices?.[0]?.message?.images?.[0]?.image_url?.url;
          if (!candidate) {
            const v: AngleViolation[] = [{ code: "inspection_failed", message: "No image was returned for this angle." }];
            history.push({ attempt, passed: false, violations: v, summary: "" });
            correctionClause = angleRetryFeedback(v, null, placements ?? []);
            continue;
          }
          const check = await inspectAngle(candidate, angle);
          history.push({ attempt, passed: check.passed, violations: check.violations, summary: check.report?.summary ?? "" });
          console.log(`[axo-gen] angle="${angle.label}" attempt=${attempt}/${MAX_ANGLE_ATTEMPTS} passed=${check.passed} violations=${check.violations.map((v) => v.code).join(",") || "none"}`);
          if (check.passed) {
            const base64Data = candidate.replace(/^data:image\/\w+;base64,/, "");
            const binaryData = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));
            const fileName = `axonometric/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`;
            const { error: uploadErr } = await adminSb.storage.from("assets").upload(fileName, binaryData, { contentType: "image/png" });
            const storedUrl = uploadErr ? null : adminSb.storage.from("assets").getPublicUrl(fileName).data.publicUrl;
            return {
              label: angle.label,
              azimuth: angle.azimuth,
              url: storedUrl || candidate,
              imageUrl: candidate,
              storedUrl,
              passed: true,
              attempts: attempt,
              rejectedAttempts: attempt - 1,
              violations: [] as AngleViolation[],
              summary: check.report?.summary ?? "",
              history,
            };
          }
          correctionClause = angleRetryFeedback(check.violations, check.report, placements ?? []);
        }
        const last = history[history.length - 1];
        return {
          label: angle.label,
          azimuth: angle.azimuth,
          url: null as string | null,
          imageUrl: null as string | null,
          storedUrl: null as string | null,
          passed: false,
          attempts: MAX_ANGLE_ATTEMPTS,
          rejectedAttempts: MAX_ANGLE_ATTEMPTS,
          violations: last?.violations ?? [{ code: "inspection_failed", message: "Angle failed automated checks." }],
          summary: last?.summary ?? "",
          history,
        };
      };

      if (body.targetAngle !== undefined) {
        const target = findSideAngle(body.targetAngle);
        const outcome = await generateVerifiedAngle(target);
        return new Response(
          JSON.stringify({
            imageUrl: outcome.imageUrl,
            storedUrl: outcome.storedUrl,
            rejected: !outcome.passed,
            error: outcome.passed ? undefined : `${outcome.label} was rejected after ${outcome.attempts} attempts: ${outcome.violations.map((v) => v.message).join(" ")}`,
            angle: {
              label: outcome.label,
              azimuth: outcome.azimuth,
              url: outcome.url,
              passed: outcome.passed,
              attempts: outcome.attempts,
              rejectedAttempts: outcome.rejectedAttempts,
              violations: outcome.violations,
              summary: outcome.summary,
              history: outcome.history,
            },
            referenceManifest,
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const outcomes = await Promise.all(SIDE_ROOM_ANGLES.map((angle) => generateVerifiedAngle(angle)));
      const rejected = outcomes.some((o) => !o.passed);
      return new Response(
        JSON.stringify({
          rejected,
          error: rejected ? outcomes.filter((o) => !o.passed).map((o) => `${o.label}: ${o.violations.map((v) => v.message).join(" ")}`).join(" | ") : undefined,
          angles: outcomes.map(({ label, azimuth, url, passed, attempts, rejectedAttempts, violations, summary, history }) => ({ label, azimuth, url, passed, attempts, rejectedAttempts, violations, summary, history })),
          referenceManifest,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Eye-level shell uses plan architecture, never an inherited axonometric camera.
    if (mode === "eye_level_shell" && referenceImageUrl) {
      content.push({ type: "image_url", image_url: { url: referenceImageUrl } });
    }
    if (mode === "eye_level_proposal") {
      if (privatePreparedInputs) {
        const references = privatePreparedInputs.resolvedPieces.map((p: any) => ({
          ...p,
          secondary_image_urls: [],
          selected_finishes: (p.selected_finishes ?? []).map(({ image_url: _image, ...finish }: any) => finish),
        }));
        content.push({ type: "text", text: multimodalConditioningClause(references, "the empty room shell (IMAGE 1)") });
        content.push(...privatePreparedInputs.inputs);
      } else {
        let extraBudget = 6;
        const references = placements.map((p: any) => {
          const extras = getSecondaryPhotos(p.product_id, p.product_name, p.image_url).slice(0, Math.min(2, extraBudget));
          extraBudget -= extras.length;
          return { ...p, secondary_image_urls: extras };
        });
        content.push({ type: "text", text: multimodalConditioningClause(references, "the empty room shell (IMAGE 1)") });
        content.push(...await studioFurnitureInputs(references, (url, init) => safeFetch(String(url), init)));
      }
      if (referenceImageUrl) {
        content.push({ type: "text", text: "SECONDARY TOP-DOWN LAYOUT: furniture zones only; not a studio product reference. IMAGE 1 remains the camera and architecture authority." });
        content.push({ type: "image_url", image_url: { url: referenceImageUrl } });
      }
    }

    // Move/remove/refine share one immutable active render, then ALL original product references.
    if (mode === "proposal_refine") {
      // content already has [text_prompt, current_proposal_image]
      if (placements && Array.isArray(placements)) {
        let extraBudget = 6;
        const references = placements.map((p: any) => {
          const extras = getSecondaryPhotos(p.product_id, p.product_name, p.image_url).slice(0, Math.min(2, extraBudget));
          extraBudget -= extras.length;
          return { ...p, secondary_image_urls: extras };
        });
        if (references.length) {
          content.splice(1, content.length - 1, ...await proposalRefinementInputs(imageUrl, references, (url, init) => safeFetch(String(url), init)));
          content.push({ type: "text", text: multimodalConditioningClause(references, "the current active render (IMAGE 1)") });
          content.push({ type: "text", text: "Refinement references are identity checks only: preserve every non-target item and its current finish exactly as IMAGE 1 shows. Apply studio geometry/swatches ONLY to an explicitly requested change; never restage the other furniture." });
          if (body.surfaceStagingId) content.push({ type: "text", text: surfaceEditPrompt(placements[0]) });
        }
      }
    }

    // Label exact selected finish swatches after product photos in both proposal views/edits.
    if (["proposal_render", "product_swap"].includes(mode) && body.singleItemReferenceReplacement !== true) {
      for (const [index, p] of (placements || []).entries()) {
        for (const finish of (p.selected_finishes || []).slice(0, 8)) {
          if (!finish.image_url) continue;
          content.push({ type: "text", text: `Selected finish for product ${index + 1} (${p.product_name}), axis ${finish.axis}: ${finish.name}. ${mode === "product_swap" || mode === "proposal_refine" ? "Visual ground truth only; preserve existing appearance unless this product/axis is explicitly targeted." : "Apply only to this axis."}` });
          content.push({ type: "image_url", image_url: { url: finish.image_url } });
        }
      }
    }

    // Append style reference image as the LAST image so the AI sees it after all other inputs
    if (styleReferenceUrl && mode !== "proposal_refine") {
      content.push({
        type: "image_url",
        image_url: { url: styleReferenceUrl },
      });
    }

    // Quality tier model selection
    const tier = (qualityTier as string) || "standard";
    const selectedModel = resolveImageRenderModel({ qualityTier: tier, highRes: body.highRes, premium: body.premium });

    // For premium tier, add comprehensive archviz fidelity instructions
    if (tier === "premium") {
      const fidelityBoost = `

PREMIUM ARCHVIZ QUALITY — RENDER AT MAXIMUM FIDELITY:

PHYSICALLY-BASED MATERIALS (PBR):
- MARBLE/STONE: Render with translucent depth — light should partially penetrate the surface (subsurface scattering). Show realistic veining with color variation and depth, not flat painted patterns. Polished marble must show environment reflections and wet-look gloss.
- WOOD: Show individual plank variation with realistic grain direction, natural knots, and tonal shifts. Distinguish matte vs lacquered vs oiled finishes through reflection sharpness.
- FABRIC/UPHOLSTERY: Render visible weave or knit texture at close range. Show natural creasing, compression shadows on cushions, and subtle pile direction on velvet.
- LEATHER: Show natural grain texture, slight sheen, and edge wear/patina on exposed corners.
- METALS: Brushed metal must show directional micro-scratches catching light. Polished metal must show sharp environment reflections. Satin/matte metal should have soft diffused highlights. Bronze and brass must show warm tonal depth.
- GLASS: Render with fresnel reflections (stronger at glancing angles), edge tinting, and visible transparency to objects behind.

LIGHTING & SHADOWS:
- Primary warm natural light (3800K) from windows with realistic fall-off and color temperature gradient.
- Soft area-light shadows with proper penumbra proportional to light source size — absolutely NO hard-edged shadows anywhere.
- Deep ambient occlusion in every corner, under furniture, where objects meet floors/walls, and in architectural crevices.
- Subtle bounce light — warm tones reflecting off wooden floors, cool tones from marble.
- Contact shadows: small, dark, sharp shadows directly where furniture legs meet the floor.

GEOMETRIC DETAIL:
- Furniture edges should have subtle chamfers/rounds — no perfectly sharp CG edges.
- Cushions and soft furnishings should show realistic volume with subtle deformation from gravity.
- Rugs should show pile height with edge shadow and subtle surface undulation.
- Anti-aliased edges on all elements with no visible jaggies or pixelation.

ATMOSPHERIC DEPTH:
- Subtle warm atmospheric haze increasing with distance from camera.
- Natural color temperature shift — cooler tones in shadows, warmer in lit areas.
- Gentle depth-of-field suggestion at the furthest edges of the scene.

The final output must be indistinguishable from a professional Corona Renderer 12 or V-Ray 6 production render at presentation quality.`;
      const lastText = content.findIndex((c: any) => c.type === "text");
      if (lastText !== -1) {
        content[lastText].text += fidelityBoost;
      }
    }

    console.log(`[axo-gen] mode=${mode}, tier=${tier}, model=${selectedModel}, images=${content.filter((c: any) => c.type === "image_url").length}`);
    if (mode === "eye_level_proposal") content.push({ type: "text", text: `Final priority: immutable IMAGE 1 architecture and the assigned product pins override ALL style/quality/refinement suggestions. ${ZERO_NEW_WALLS_ARCHITECTURAL_IMMUTABILITY_RULE} ${STORAGE_EXISTING_SOLID_WALL_RULE} Keep original daylight, wall/window/floor lines and existing built-ins. Never invent a kitchen island or place storage against glass or in a kitchen work zone.` });
    if (privateRoomRequest) content.push({
      type: "text",
      text: mode === "product_swap"
        ? "PRIVATE ROOM SINGLE-PIECE OUTPUT: return one crisp 16:9 eye-level image preserving IMAGE 1 (the current room render) 100% identically except for replacing the single targeted piece with an exact replica of IMAGE 2 (its 512px studio product reference)."
        : "PRIVATE ROOM OUTPUT: return one crisp 16:9 eye-level image matching the 1024px empty room shell (IMAGE 1) and every 512px studio product reference (IMAGE 2 onward), with sharp furniture silhouettes, authentic material detail and exact architectural lines.",
    });
    if (mode === "product_swap" || mode === "proposal_refine") content.push({ type: "text", text: `FINAL EDIT PRIORITY overrides style and premium quality suggestions: ${ZERO_NEW_WALLS_ARCHITECTURAL_IMMUTABILITY_RULE} ${STORAGE_EXISTING_SOLID_WALL_RULE} ${eyeLevelExactQuantityPrompt(Array.isArray(placements) ? placements : [])} ${SIDE_TABLE_SEATING_PAIRING_RULE} Preserve the COMPLETE IMAGE 1 framing, aspect ratio, lens, daylight, colour, architectural edges and all non-target furniture exactly. Do not zoom, pan, crop, widen, relight or redesign the room. Return one seamless full-frame image; no patches, inset images, overlays or annotations. Change ONLY explicitly requested furniture and necessary contact shadows/reflections.` });
    if (preparedFrame) {
      const f = preparedFrame.frame;
      content[1] = { type: "image_url", image_url: { url: preparedFrame.imageUrl } };
      content.push({ type: "text", text: `EXACT CANVAS LOCK: output ${f.aspect} canvas, matching IMAGE 1 edge to edge. IMAGE 1 contains the COMPLETE original ${f.width} × ${f.height} room inside a temporary neutral matte. Room bounds on this canvas: left ${(100*f.x/f.canvasWidth).toFixed(4)}%, top ${(100*f.y/f.canvasHeight).toFixed(4)}%, width ${(100*f.width/f.canvasWidth).toFixed(4)}%, height ${(100*f.height/f.canvasHeight).toFixed(4)}%. ALL earlier camera/pin/target/removal percentages refer to this INNER ROOM rectangle, NOT the outer padded canvas. Preserve the matte and room boundaries exactly: never expand the room into the matte, crop, zoom, pan, stretch, change lens or recompose the base. ${mode === "eye_level_shell" ? "Project only the supplied cropped room into the requested eye-level direction; no additional rooms." : "Keep every source room edge and architectural landmark at its identical normalized position; furniture insertion/edits must not reframe the room."} The matte is removed after generation, restoring the exact original room crop and aspect ratio.` });
    }
    if (reverseShell) {
      content.push({ type: "text", text: "ORIGINAL CAMERA DIRECTION GUIDE — IMAGE 3: this arrow matches IMAGE 1's current viewing direction. Compare it with IMAGE 4: the CAMERA dot must remain identical while the arrow rotates exactly 180°." });
      content.push({ type: "image_url", image_url: { url: body.originalCameraGuideImageUrl } });
    }
    if (mode === "eye_level_shell" && typeof body.cameraGuideImageUrl === "string") {
      content.push({ type: "text", text: `${reverseShell ? "OPPOSITE CAMERA DIRECTION GUIDE — IMAGE 4" : "CAMERA DIRECTION GUIDE"}: same cropped floor plan overlaid with the bold 'CAMERA' marker (standing position) and 'VIEW DIRECTION' arrow (direction to face). Stand at CAMERA looking along VIEW DIRECTION so every window, solid wall, and open kitchen sits on the EXACT left/center/right side shown in the plan. Remove all CAMERA/VIEW DIRECTION markers, arrows and labels from the generated photograph.` });
      content.push({ type: "image_url", image_url: { url: body.cameraGuideImageUrl } });
    }
    if (mode === "eye_level_shell" && !reverseShell && materialReferenceImageUrl) {
      content.push({
        type: "text",
        text: `3D AXONOMETRIC MATERIAL REFERENCE (FINISHES ONLY — NEVER COPY CAMERA, FULL APARTMENT OR FURNITURE): ${eyeLevelFlooringInstruction(flooringMaterial, true)}`,
      });
      content.push({ type: "image_url", image_url: { url: materialReferenceImageUrl } });
    }
    if (mode === "eye_level_shell") {
      const finalCues = validEyeLevelCamera(body.camera) ? resolveSightlineCues(body.camera, body.sightlineCues) : null;
      const cueSummary = finalCues
        ? ` Strictly enforce Left = "${finalCues.left}", Ahead = "${finalCues.ahead}", Right = "${finalCues.right}". Never mirror left and right.`
        : "";
      const endWallSummary = ` ${eyeLevelEndWallInstruction(finalCues)}`;
      const columnSummary = ` ${eyeLevelColumnInstruction(finalCues)}`;
      const curvedGlazingSummary = ` ${eyeLevelCurvedGlazingInstruction(finalCues)}`;
      const flooringSummary = ` ${eyeLevelFlooringInstruction(flooringMaterial, Boolean(materialReferenceImageUrl))}`;
      const flooringPhrase = eyeLevelFlooringPhrase(flooringMaterial);
      content.push({ type: "text", text: reverseShell
        ? `FINAL REVERSE-VIEW CHECK: IMAGE 1 is the approved master room (sole visual, material, wood/stone floor colour, plaster wall, ceiling, curved glazing mullion and lighting authority). Compare ORIGINAL guide IMAGE 3 with OPPOSITE guide IMAGE 4 on floor plan IMAGE 2. Stand at the identical plan camera position and rotate EXACTLY 180° in place along IMAGE 4's arrow; whatever is ahead in IMAGE 1 must be behind this reverse camera. Render the same room's opposite side with identical materials, proportions, curved glazing and fixed built-ins.${reverseMasterFurnished ? " Strip all movable furniture shown in IMAGE 1 so the reverse shell is 100% empty." : ""}${cueSummary}${endWallSummary}${columnSummary}${curvedGlazingSummary} No translation, mirroring, side angle, generic pale-oak replacement room, furniture, invented openings or columns. Output one full-bleed unfurnished eye-level photograph without annotations.`
        : `FINAL SHELL ARCHITECTURE CHECK: generate a 1.5m eye-level unfurnished interior strictly from the CAMERA marker looking along the VIEW DIRECTION arrow—placing windows, solid walls, and any visible open kitchen strictly on the exact left/center/right sides shown in the cropped floor plan.${cueSummary}${endWallSummary}${columnSummary}${curvedGlazingSummary}${flooringSummary} IGNORE AND ERASE ALL printed 2D blueprint furniture icons: absolutely no dining tables, dining chairs, sofas, armchairs, coffee/side tables, beds, rugs, plants or decor. Keep only warm white cove-lit plaster walls, ceiling, the exact glazing geometry drawn in IMAGE 1, ${flooringPhrase}, and explicitly drawn fixed built-in fluted Italian oak kitchen cabinetry/islands—with zero invented columns or pillars; all remaining floor space must be completely bare for later furniture pins. Every reconstructed wall without a drawn opening stays solid; never add an unshown window, door, doorway, corridor, hallway, balcony door or opening, and never copy the CAMERA/VIEW DIRECTION overlay into the photograph.` });
    }

    const inspectShell = async (candidateDataUrl: string): Promise<ShellCheckResult> => {
      try {
        const cues = resolveSightlineCues(body.camera, body.sightlineCues);
        const checkRes = await generateResponse({
          model: "openai/gpt-6-astra",
          reasoning: { effort: "medium" },
          text: { format: { type: "json_schema", name: "eye_level_shell_audit", schema: shellInspectionSchema as unknown as Record<string, unknown>, strict: true } },
          input: [{
            role: "user",
            content: reverseShell
              ? [
                  { type: "input_text", text: reverseShellInspectionPrompt(cues, { furnishedMaster: reverseMasterFurnished }) },
                  { type: "input_image", image_url: body.reverseMasterImageUrl, detail: "high" },
                  { type: "input_image", image_url: imageUrl, detail: "high" },
                  { type: "input_image", image_url: body.originalCameraGuideImageUrl, detail: "high" },
                  { type: "input_image", image_url: body.cameraGuideImageUrl, detail: "high" },
                  { type: "input_image", image_url: candidateDataUrl, detail: "high" },
                ]
              : [
                  { type: "input_text", text: shellInspectionPrompt(cues, flooringMaterial) },
                  { type: "input_image", image_url: preparedFrame?.imageUrl ?? imageUrl, detail: "high" },
                  { type: "input_image", image_url: body.cameraGuideImageUrl, detail: "high" },
                  { type: "input_image", image_url: candidateDataUrl, detail: "high" },
                ],
          }],
        }, { maxRetries: 1 });
        const usage = (checkRes as { usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number } }).usage;
        logAiUsage({ feature: "axonometric-shell-check", model: "openai/gpt-6-astra", usage: usage ? { prompt_tokens: usage.input_tokens, completion_tokens: usage.output_tokens, total_tokens: usage.total_tokens } : null }).catch(() => {});
        const rawText = (checkRes as { output_text?: string; output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }> }).output_text
          ?? (checkRes as { output?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }> }).output?.flatMap((item) => item.content ?? []).find((part) => part.type === "output_text" && typeof part.text === "string")?.text;
        if (!rawText) throw new Error("Empty automated shell check response.");
        return evaluateShellInspection(parseShellInspectionReport(JSON.parse(rawText)));
      } catch (err) {
        console.warn("[axo-gen] shell check failed:", err instanceof Error ? err.message : err);
        return { passed: false, violations: [{ code: "inspection_failed", message: "Automated architecture checks could not confirm this shell." }], report: null };
      }
    };

    const MAX_ATTEMPTS = 3;
    // Shell candidates are reviewed by the administrator after every single attempt.
    const maxAttempts = mode === "eye_level_shell" ? 1 : (preparedFrame || mode === "multi_view" ? 1 : MAX_ATTEMPTS);
    let generatedImage: string | undefined;
    let textResponse = "";
    let shellCheck: ShellCheckResult | null = null;
    let nextShellRetryFeedback: string | null = null;
    const shellCorrection = shellRetryRequested
      ? (typeof body.shellRetryFeedback === "string" && body.shellRetryFeedback.trim()
        ? body.shellRetryFeedback
        : reverseShell
          ? "NEW REVERSE-VIEW ATTEMPT — keep approved master IMAGE 1's exact materials, wood/stone floor colour, plaster walls, ceiling, glazing mullions and daylight. Compare original guide IMAGE 3 with opposite guide IMAGE 4 on floor plan IMAGE 2 and rotate IMAGE 1's camera exactly 180° in place. Preserve the same room and every architectural constraint; do not reuse or restage any previous candidate."
          : "NEW SHELL ATTEMPT — generate a fresh eye-level interpretation from the original crop and exact CAMERA/VIEW DIRECTION guide. Preserve every architectural constraint; do not reuse or restage any previous candidate.")
      : null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const attemptModel = selectedModel;
      const attemptContent = shellCorrection ? [...content, { type: "text", text: shellCorrection }] : content;
      if (attempt > 1) {
        console.log(`[axo-gen] Retry attempt ${attempt} with model=${attemptModel}`);
      }

      if (preparedFrame || reverseShell || mode === "multi_view") {
        const request = { messages: [{ role: "user" as const, content: attemptContent }], modalities: ["image", "text"] as ["image", "text"], temperature: shellRetryRequested || attempt > 1 ? 0.2 : 0, image_config: privateRoomRequest ? PRIVATE_ROOM_IMAGE_CONFIG : { aspect_ratio: preparedFrame ? preparedFrame.frame.aspect : (reverseMasterAspect ?? "16:9" as const) } };
        const result = selectedModel === PRO_IMAGE_MODEL
          ? await generateChatCompletion({ ...request, model: PRO_IMAGE_MODEL }, { maxRetries: 0 })
          : await generateChatCompletion({ ...request, model: FLASH_IMAGE_MODEL }, { maxRetries: 0 });
        logAiUsage({ feature: "axonometric-generate", model: attemptModel, usage: result.usage }).catch(() => {});
        generatedImage = result.choices?.[0]?.message?.images?.[0]?.image_url?.url;
        const responseText = result.choices?.[0]?.message?.content;
        textResponse = typeof responseText === "string" ? responseText : "";
        if (!generatedImage) throw new Error("No room image was returned. Your shell and furniture are unchanged.");
        if (mode === "eye_level_shell") {
          shellCheck = await inspectShell(generatedImage);
          console.log(`[axo-gen] shell candidate ready for manual review; passed=${shellCheck.passed} violations=${shellCheck.violations.map((v) => v.code).join(",") || "none"}`);
          nextShellRetryFeedback = shellCheck.passed
            ? null
            : (reverseShell
                ? reverseShellRetryFeedback(shellCheck.violations, shellCheck.report, resolveSightlineCues(body.camera, body.sightlineCues))
                : shellRetryFeedback(shellCheck.violations, shellCheck.report, resolveSightlineCues(body.camera, body.sightlineCues), flooringMaterial));
        }
        break;
      }
      const aiResponse = await fetch(
        "https://ai.gateway.lovable.dev/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: attemptModel,
            messages: [{ role: "user", content }],
            modalities: ["image", "text"],
            temperature: hasLockedReference ? 0 : attempt > 1 ? 0.2 : 0,
          }),
        }
      );

      if (!aiResponse.ok) {
        const status = aiResponse.status;
        const errBody = await aiResponse.text();
        if (status === 429) {
          // On rate limit, wait briefly and retry instead of failing immediately
          if (attempt < MAX_ATTEMPTS) {
            console.warn(`[axo-gen] Rate limited on attempt ${attempt}, waiting 3s...`);
            await new Promise(r => setTimeout(r, 3000));
            continue;
          }
          return new Response(
            JSON.stringify({ error: "Rate limit exceeded. Please try again shortly." }),
            { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        if (status === 402) {
          return new Response(
            JSON.stringify({ error: "AI credits exhausted. Please top up in workspace settings." }),
            { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
        console.error(`AI gateway error (attempt ${attempt}):`, status, errBody);
        if (attempt === MAX_ATTEMPTS) throw new Error(`AI generation failed [${status}]`);
        continue;
      }

      const aiData = await aiResponse.json();
      logAiUsage({ feature: "axonometric-generate", model: attemptModel, usage: aiData?.usage }).catch(() => {});
      generatedImage = aiData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
      textResponse = aiData.choices?.[0]?.message?.content || "";

      if (generatedImage) {
        console.log(`[axo-gen] Image generated on attempt ${attempt}`);
        break;
      }
      console.warn(`[axo-gen] No image on attempt ${attempt}, textResponse length=${textResponse.length}`);
      if (attempt === MAX_ATTEMPTS) {
        throw new Error("No image was generated after retries. The AI may not have understood the input — try with fewer products or a simpler prompt.");
      }
    }

    if (!generatedImage) {
      throw new Error("No image was generated. The AI may not have understood the input.");
    }
    if (preparedFrame) {
      const stagedPieces = privatePreparedInputs ? privatePreparedInputs.resolvedPieces : (Array.isArray(placements) ? placements : null);
      const maxHeaderDeviation = stableRoomFrameTolerance(stagedPieces, privateRoomRequest);
      generatedImage = await restoreEyeLevelFrame(
        generatedImage,
        preparedFrame.frame,
        mode === "eye_level_shell" ? undefined : imageUrl,
        preparedFrame.sourceStrip,
        privateRoomRequest
          ? { retainGeneratedResolution: true, jpegQuality: 92, maxHeaderDeviation }
          : { maxHeaderDeviation },
      );
    }

    // Locate visible furniture centers on the exact final frame, after border/aspect restoration.
    let detectedHotspots: DetectedRoomHotspot[] = [];
    if (mode === "eye_level_proposal" || mode === "proposal_refine" || (mode === "product_swap" && body.fullFrameFurnitureEdit === true)) {
      const hotspotPieces = privatePreparedInputs?.resolvedPieces ?? (Array.isArray(placements) ? placements : []);
      try {
        detectedHotspots = await detectRoomHotspots(generatedImage, hotspotPieces);
        console.log(`[axo-gen] detected ${detectedHotspots.length}/${hotspotPieces.length} furniture centers`);
      } catch (error) {
        // Keep the successfully generated image; unresolved pieces retain prior pins and new guesses stay hidden.
        console.error("[axo-gen] furniture-center detection failed:", error instanceof Error ? error.message : error);
      }
    }

    // Upload the generated image to storage
    const mimeMatch = generatedImage.match(/^data:(image\/(?:png|jpeg|webp));base64,/i);
    const contentType = mimeMatch?.[1]?.toLowerCase() ?? "image/png";
    const ext = contentType === "image/jpeg" ? "jpg" : contentType === "image/webp" ? "webp" : "png";
    const base64Data = generatedImage.replace(/^data:image\/\w+;base64,/i, "");
    const binaryData = new Uint8Array(Buffer.from(base64Data, "base64"));
    const fileName = `axonometric/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminSb = createClient(supabaseUrl, serviceKey);

    const { error: uploadErr } = await adminSb.storage
      .from("assets")
      .upload(fileName, binaryData, { contentType });

    if (uploadErr) {
      console.error("Upload error:", uploadErr);
      // Still return the base64 image even if upload fails
      return new Response(
        JSON.stringify({ error: `Storage upload failed: ${uploadErr.message}`, imageUrl: privateRoomRequest ? null : generatedImage, storedUrl: null, text: textResponse, cadQa: qaRowsForResponse, referenceManifest, shellCheck, shellRetryFeedback: nextShellRetryFeedback }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: urlData } = adminSb.storage.from("assets").getPublicUrl(fileName);

    return new Response(
      JSON.stringify({
        imageUrl: privateRoomRequest ? urlData.publicUrl : generatedImage,
        storedUrl: urlData.publicUrl,
        hotspots: detectedHotspots,
        text: textResponse,
        cadQa: qaRowsForResponse,
        referenceManifest,
        shellCheck,
        shellRetryFeedback: nextShellRetryFeedback,
        ...(privatePreparedInputs?.skipped.length ? { skippedPieces: privatePreparedInputs.skipped.map(item => item.product_name) } : {}),
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("axonometric-generate error:", e);
    const errObj = e as { message?: string; code?: string; httpStatus?: number } | null;
    const baseMsg = e instanceof Error ? e.message : (typeof errObj?.message === "string" ? errObj.message : "Unknown error");
    const meta = [errObj?.code, errObj?.httpStatus ? `HTTP ${errObj.httpStatus}` : null].filter(Boolean).join(", ");
    const msg = meta && !baseMsg.includes(meta) ? `${baseMsg} (${meta})` : baseMsg;
    return new Response(JSON.stringify({ error: msg }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } finally {
    if (releasePrivateJob) {
      try { await releasePrivateJob(); }
      catch (error) { console.error("Private visualization lock release failed:", error); }
    }
  }
});
