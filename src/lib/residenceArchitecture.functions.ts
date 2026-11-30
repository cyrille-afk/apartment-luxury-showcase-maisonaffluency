import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { roomTypeSchema } from "./residenceRooms";
import { cameraSchematicSchema } from "./residenceCameraSchematic";

const imageUrl = z.string().url().startsWith("https://").max(4096);
export const publishResidenceArchitecture = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ layoutId: z.string().uuid(), roomName: z.string().trim().min(1).max(120), roomType: roomTypeSchema, shellUrl: imageUrl, schematicUrl: imageUrl.nullable(), floorplanUrl: imageUrl.optional(), cameraSchematicData: cameraSchematicSchema.optional() }))
  .handler(async ({ data, context }) => {
    const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error || !role.data) throw new Error("Admin access required.");
    if (data.floorplanUrl) {
      if (!data.schematicUrl) throw new Error("Prepare the camera schematic before publishing.");
      const visuals = {
        _layout_id: data.layoutId, _room_name: data.roomName, _room_type: data.roomType,
        _shell_url: data.shellUrl, _schematic_url: data.schematicUrl, _floorplan_url: data.floorplanUrl,
      };
      const saved = data.cameraSchematicData
        ? await context.supabase.rpc("publish_residence_architecture_with_camera", { ...visuals, _camera_schematic_data: data.cameraSchematicData })
        : await context.supabase.rpc("publish_complete_residence_architecture", visuals);
      if (saved.error) throw new Error("The three visuals couldn’t be published. Your saved assignment is unchanged.");
      return { id: saved.data };
    }
    const layout = await context.supabase.from("residence_layouts").select("id").eq("id", data.layoutId).single();
    if (layout.error) throw new Error("Choose an available residence.");
    const saved = await context.supabase.from("residence_room_shells").upsert({
      residence_layout_id: data.layoutId, room_name: data.roomName, room_type: data.roomType,
      shell_url: data.shellUrl, camera_schematic_url: data.schematicUrl, updated_at: new Date().toISOString(),
    }, { onConflict: "residence_layout_id,room_name" }).select("id").single();
    if (saved.error) throw new Error("The room shell couldn’t be published. Your saved assignment is unchanged.");
    return saved.data;
  });

export const publishResidenceFloorplan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ layoutId: z.string().uuid(), floorplanUrl: imageUrl }))
  .handler(async ({ data, context }) => {
    const role = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (role.error || !role.data) throw new Error("Admin access required.");
    const saved = await context.supabase.from("residence_layouts").update({ rendered_floorplan_url: data.floorplanUrl }).eq("id", data.layoutId).select("id").single();
    if (saved.error) throw new Error("The floor plan couldn’t be published. Your saved plan is unchanged.");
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