import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { roomTypeSchema } from "./residenceRooms";

const imageUrl = z.string().url().startsWith("https://").max(4096);
export const publishResidenceArchitecture = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ layoutId: z.string().uuid(), roomName: z.string().trim().min(1).max(120), roomType: roomTypeSchema, shellUrl: imageUrl, schematicUrl: imageUrl.nullable() }))
  .handler(async ({ data, context }) => {
    const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error || !role.data) throw new Error("Admin access required.");
    const layout = await context.supabase.from("residence_layouts").select("id").eq("id", data.layoutId).single();
    if (layout.error) throw new Error("Choose an available residence.");
    const saved = await context.supabase.from("residence_room_shells").upsert({
      residence_layout_id: data.layoutId, room_name: data.roomName, room_type: data.roomType,
      shell_url: data.shellUrl, camera_schematic_url: data.schematicUrl, updated_at: new Date().toISOString(),
    }, { onConflict: "residence_layout_id,room_name" }).select("id").single();
    if (saved.error) throw new Error("The room shell couldn’t be published. Your saved assignment is unchanged.");
    return saved.data;
  });

export const listResidenceArchitecture = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ layoutId: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error || !role.data) throw new Error("Admin access required.");
    const [assigned, saved] = await Promise.all([
      context.supabase.from("residence_room_shells").select("id,room_name,room_type,shell_url,camera_schematic_url").eq("residence_layout_id", data.layoutId),
      context.supabase.from("residence_room_renders").select("id,room_name,room_type,shell_url,camera_schematic_url").eq("residence_layout_id", data.layoutId),
    ]);
    if (assigned.error || saved.error) throw new Error("Assigned rooms couldn’t load. Please retry.");
    const rooms = new Map([...saved.data, ...assigned.data].map(room => [room.room_name, room]));
    return [...rooms.values()].sort((a, b) => a.room_name.localeCompare(b.room_name));
  });