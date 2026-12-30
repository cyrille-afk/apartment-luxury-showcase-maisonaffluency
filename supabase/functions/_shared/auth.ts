// Shared auth helpers for edge functions.
// All Lovable Cloud edge functions deploy with verify_jwt = false,
// so we MUST validate JWTs in code via supabase.auth.getClaims(token).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";

/** Fire-and-forget audit log for unauthorized/forbidden attempts. */
export function recordAuthFailure(
  req: Request,
  source: string,
  kind: "edge_unauthorized" | "edge_forbidden",
  userId?: string | null,
): void {
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) return;
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("cf-connecting-ip") ||
      "unknown";
    const payload = {
      _event_type: kind,
      _source: source,
      _user_id: userId ?? null,
      _ip: ip,
      _details: {
        path: new URL(req.url).pathname,
        method: req.method,
        ua: req.headers.get("user-agent") ?? null,
      },
    };
    // Fire-and-forget — do not await
    fetch(`${url}/rest/v1/rpc/record_security_event`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(payload),
    }).catch(() => {});
  } catch {
    /* swallow */
  }
}

export type AuthOk = {
  ok: true;
  userId: string;
  authHeader: string;
  claims: Record<string, unknown>;
};
export type AuthErr = { ok: false; status: number; body: { error: string } };

/** Require a valid JWT. Returns userId or a 401 response payload. */
export async function requireUser(
  req: Request,
  source = "unknown",
): Promise<AuthOk | AuthErr> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    recordAuthFailure(req, source, "edge_unauthorized", null);
    return { ok: false, status: 401, body: { error: "Unauthorized" } };
  }
  const token = authHeader.slice(7);
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
  );
  const { data, error } = await supabase.auth.getClaims(token);
  if (error || !data?.claims?.sub) {
    recordAuthFailure(req, source, "edge_unauthorized", null);
    return { ok: false, status: 401, body: { error: "Unauthorized" } };
  }
  return {
    ok: true,
    userId: String(data.claims.sub),
    authHeader,
    claims: data.claims as Record<string, unknown>,
  };
}

/** Require an admin or super_admin role. */
export async function requireAdmin(
  req: Request,
  source = "unknown",
): Promise<AuthOk | AuthErr> {
  const auth = await requireUser(req, source);
  if (!auth.ok) return auth;
  const svc = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  // Retry the role lookup: a transient database blip must never be reported
  // as "not an admin".
  let data: { role: string }[] | null = null;
  let error: { message?: string } | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await svc
      .from("user_roles")
      .select("role")
      .eq("user_id", auth.userId)
      .in("role", ["admin", "super_admin"]);
    data = (res.data as { role: string }[] | null) ?? null;
    error = res.error ? { message: res.error.message } : null;
    if (!error) break;
    await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
  }
  if (error) {
    // Could not determine the role — fail as a temporary error, not a denial.
    return {
      ok: false,
      status: 503,
      body: { error: "Could not verify your permissions, please retry" },
    };
  }
  if (!data || data.length === 0) {
    recordAuthFailure(req, source, "edge_forbidden", auth.userId);
    return { ok: false, status: 403, body: { error: "Forbidden" } };
  }
  return auth;
}

/** Require an admin/super_admin role OR a gold/platinum trade tier. */
export async function requireAdminOrGoldTier(
  req: Request,
  source = "unknown",
): Promise<AuthOk | AuthErr> {
  const auth = await requireUser(req, source);
  if (!auth.ok) return auth;
  const svc = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  // Retry the lookups: a transient database blip must never be reported
  // as "not allowed".
  let allowed: boolean | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const [roles, profile] = await Promise.all([
      svc.from("user_roles").select("role").eq("user_id", auth.userId).in("role", ["admin", "super_admin"]),
      svc.from("profiles").select("trade_tier").eq("id", auth.userId).maybeSingle(),
    ]);
    if (roles.error || profile.error) {
      await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
      continue;
    }
    const tier = (profile.data as { trade_tier?: string } | null)?.trade_tier;
    allowed = (roles.data?.length ?? 0) > 0 || tier === "gold" || tier === "platinum";
    break;
  }
  if (allowed === null) {
    return {
      ok: false,
      status: 503,
      body: { error: "Could not verify your permissions, please retry" },
    };
  }
  if (!allowed) {
    recordAuthFailure(req, source, "edge_forbidden", auth.userId);
    return { ok: false, status: 403, body: { error: "Forbidden" } };
  }
  return auth;
}

/** Tiny in-memory per-IP / per-user rate limiter (best-effort, edge-instance scoped). */
const buckets = new Map<string, { count: number; resetAt: number }>();
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { ok: true } | { ok: false; retryInSec: number } {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true };
  }
  if (b.count >= limit) {
    return { ok: false, retryInSec: Math.ceil((b.resetAt - now) / 1000) };
  }
  b.count++;
  return { ok: true };
}

export function clientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("cf-connecting-ip") ||
    "unknown"
  );
}

/**
 * Privileged caller gate for scheduled / internal endpoints.
 * Accepts: `x-cron-secret` matching CRON_SECRET, a service-role bearer, or an
 * authenticated admin / super_admin. Everyone else is rejected.
 */
export async function requireCronOrAdmin(
  req: Request,
  source = "unknown",
): Promise<{ ok: true; via: "cron" | "service" | "admin"; userId?: string } | AuthErr> {
  const cronSecret = Deno.env.get("CRON_SECRET");
  const hdr = req.headers.get("x-cron-secret");
  if (cronSecret && hdr && hdr === cronSecret) return { ok: true, via: "cron" };
  const internal = req.headers.get("x-internal-token");
  if (internal && internal.length >= 32) {
    const svc = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data } = await svc.from("internal_job_tokens").select("token").eq("name", "scheduler").maybeSingle();
    if (data?.token && data.token === internal) return { ok: true, via: "cron" };
  }
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (serviceKey && req.headers.get("Authorization") === `Bearer ${serviceKey}`) {
    return { ok: true, via: "service" };
  }
  const admin = await requireAdmin(req, source);
  if (!admin.ok) return admin;
  return { ok: true, via: "admin", userId: admin.userId };
}

/** True when the request carries the service-role key (internal fn-to-fn call). */
export function isServiceCall(req: Request): boolean {
  const k = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  return !!k && req.headers.get("Authorization") === `Bearer ${k}`;
}

/**
 * True when the request carries the database scheduler's own token
 * (`x-internal-token`, held in internal_job_tokens — never in project files).
 */
export async function isSchedulerCall(req: Request): Promise<boolean> {
  const internal = req.headers.get("x-internal-token");
  if (!internal || internal.length < 32) return false;
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return false;
  const svc = createClient(url, key);
  const { data } = await svc.from("internal_job_tokens").select("token").eq("name", "scheduler").maybeSingle();
  return !!data?.token && data.token === internal;
}
