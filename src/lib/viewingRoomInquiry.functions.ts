import { createServerFn } from "@tanstack/react-start";
import { getCookie, setResponseHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { viewingRoomChoiceSchema, viewingRoomSchema, viewingRoomSlotSchema } from "./viewingRoom";
import { viewingRoomCookieName, viewingRoomPath } from "./viewingRoomLink";

const locator = z.string().min(1).max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const submissionSchema = z.object({
  token: locator,
  packageId: z.string().uuid(),
  pieceId: z.string().uuid(),
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255),
  message: z.string().trim().min(1).max(1200),
  turnstileToken: z.string().trim().min(10).max(4096),
});

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"];
  if (!key || !url) throw new Error("The request service is temporarily unavailable.");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
}

export const submitViewingRoomAlternativeRequest = createServerFn({ method: "POST" })
  .inputValidator(submissionSchema)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const credential = getCookie(viewingRoomCookieName(data.token));
    if (!credential) throw new Error("Please enter your private access code again.");

    const client = publicClient();
    const { data: rawRoom, error: roomError } = await client.rpc("get_developer_viewing_room", { _token: credential });
    if (roomError) throw new Error("Your request couldn’t be sent. Please retry.");
    const room = rawRoom ? viewingRoomSchema.parse(rawRoom) : null;
    if (!room || viewingRoomPath(room.name) !== `/viewing-room/${data.token}`) throw new Error("Please enter your private access code again.");
    const layout = room.layouts.find(row => row.packages.some(item => item.id === data.packageId));
    const selectedPackage = layout?.packages.find(item => item.id === data.packageId);
    if (!layout || !selectedPackage) throw new Error("This collection is no longer available.");

    const { data: rawChoices, error: choicesError } = await client.rpc("get_viewing_room_personalization", { _token: credential, _package_id: data.packageId });
    if (choicesError) throw new Error("Your request couldn’t be sent. Please retry.");
    const slots = z.object({ items: z.array(viewingRoomSlotSchema) }).parse(rawChoices).items;
    const slot = slots.find(item => item.id === data.pieceId || item.alternatives.some(option => option.id === data.pieceId));
    let piece = slot?.id === data.pieceId ? slot : slot?.alternatives.find(option => option.id === data.pieceId);
    if (!piece) {
      for (const candidateSlot of slots) {
        if (!candidateSlot.is_swappable) continue;
        const details = await client.rpc("get_viewing_room_product_details", {
          _token: credential,
          _package_id: data.packageId,
          _slot_id: candidateSlot.id,
          _product_id: data.pieceId,
        });
        if (!details.error && details.data) {
          piece = viewingRoomChoiceSchema.parse(details.data);
          break;
        }
      }
    }
    if (!piece) throw new Error("This piece is no longer in your collection.");
    const selectedFinish = viewingRoomChoiceSchema.parse(piece).finish_options.find(option => option.key === piece.finish_key)?.label
      ?? Object.values(piece.materials).map(material => material.name).filter(Boolean).join(" / ");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.functions.invoke("send-inquiry", { body: {
      name: data.name,
      email: data.email,
      firm: "",
      phone: "",
      subject: `Buyer alternative / price request — ${piece.product_name}`,
      message: `Private Viewing Room: ${room.name}\nResidence: ${layout.name}\nCollection: ${selectedPackage.tier_name}\nPiece: ${piece.product_name}\n\n${data.message}`,
      productName: piece.product_name,
      ...(piece.brand_name ? { designerName: piece.brand_name } : {}),
      ...(selectedFinish ? { selectedFinish } : {}),
      source: "contact_form",
      turnstileToken: data.turnstileToken,
      viewingRoomCredential: credential,
    } });
    if (result.error || result.data?.error || result.data?.success === false) throw new Error("Your request couldn’t be sent. Please retry.");
    return { success: true as const, advisorNotified: result.data?.advisorNotified === true };
  });
