import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { dispatchSummary, readDispatchSchedule, refreshDispatchQueueItem, removeDispatchQueueItem, rescheduleDispatchQueueItem, saveDispatchSchedule, sendDispatch, sendDispatchTest } from "./tradeDispatch.server";

type RoleClient = {
  rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" | "super_admin" }) => PromiseLike<{ data: boolean | null; error: unknown }>;
};

/** A failed lookup is reported as temporary, never as "not an admin". */
async function adminError(supabase: RoleClient, userId: string): Promise<string | null> {
  const [admin, superAdmin] = await Promise.all([
    supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    supabase.rpc("has_role", { _user_id: userId, _role: "super_admin" }),
  ]);
  if (admin.error && superAdmin.error) return "Could not verify your permissions, please retry.";
  return admin.data || superAdmin.data ? null : "Admin access required.";
}

const contentSchema = z.record(z.string(), z.string().max(2000));

export const getTradeDispatchSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const denied = await adminError(context.supabase as unknown as RoleClient, context.userId);
    if (denied) return { ok: false as const, error: denied };
    return dispatchSummary();
  });

export const getTradeDispatchSchedule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const denied = await adminError(context.supabase as unknown as RoleClient, context.userId);
    if (denied) return { ok: false as const, error: denied };
    return readDispatchSchedule();
  });

export const saveTradeDispatchSchedule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    content: contentSchema,
    pickId: z.string().uuid().nullable(),
    includeNewsletter: z.boolean(),
  }))
  .handler(async ({ data, context }) => {
    const denied = await adminError(context.supabase as unknown as RoleClient, context.userId);
    if (denied) return { ok: false as const, error: denied };
    return saveDispatchSchedule({ ...data, userId: context.userId });
  });

export const rescheduleTradeDispatchQueueItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), scheduledFor: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }))
  .handler(async ({ data, context }) => {
    const denied = await adminError(context.supabase as unknown as RoleClient, context.userId);
    if (denied) return { ok: false as const, error: denied };
    return rescheduleDispatchQueueItem(data.id, data.scheduledFor);
  });

export const refreshTradeDispatchQueueItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), pickId: z.string().uuid(), content: contentSchema }))
  .handler(async ({ data, context }) => {
    const denied = await adminError(context.supabase as unknown as RoleClient, context.userId);
    if (denied) return { ok: false as const, error: denied };
    return refreshDispatchQueueItem(data);
  });

export const removeTradeDispatchQueueItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const denied = await adminError(context.supabase as unknown as RoleClient, context.userId);
    if (denied) return { ok: false as const, error: denied };
    return removeDispatchQueueItem(data.id);
  });

export const sendTradeDispatchTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ content: contentSchema, to: z.string().trim().min(3).max(254) }))
  .handler(async ({ data, context }) => {
    const denied = await adminError(context.supabase as unknown as RoleClient, context.userId);
    if (denied) return { ok: false as const, error: denied };
    return sendDispatchTest(data.content, data.to);
  });

export const sendTradeDispatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    content: contentSchema,
    attemptKey: z.string().uuid(),
    pickId: z.string().uuid().nullable(),
    includeNewsletter: z.boolean(),
  }))
  .handler(async ({ data, context }) => {
    const denied = await adminError(context.supabase as unknown as RoleClient, context.userId);
    if (denied) return { ok: false as const, error: denied };
    return sendDispatch({ ...data, userId: context.userId });
  });
