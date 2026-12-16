import { createServerFn } from "@tanstack/react-start";
import { getCookie, setCookie, setResponseHeader, getRequestUrl } from "@tanstack/react-start/server";
import { z } from "zod";

// The address names the maker only; it is never a credential.
const slug = z.string().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const email = z.string().trim().toLowerCase().email().max(255);
const cookieName = (value: string) => `ma_maker_${value}`;
const token = z.string().regex(/^[0-9a-f]{48}$/).optional();

export const readMakerPreview = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ slug, token }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const session = getCookie(cookieName(data.slug));
    // The cookie alone never opens a new visit. The current page must also hold
    // the token returned by its own successful code verification, in memory only.
    if (!data.token || session !== data.token) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: preview, error } = await supabaseAdmin.rpc("maker_preview_view", { _token: session });
    if (error) throw new Error("The preview could not be loaded. Please try again.");
    return preview ?? null;
  });

export const requestMakerPreviewCode = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ slug, email }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Service-only RPC: matches the invited email for this maker and throttles resends.
    const { data: result, error } = await supabaseAdmin.rpc("maker_preview_access_request", { _slug: data.slug, _email: data.email });
    if (!error && result && typeof result === "object" && !Array.isArray(result) && typeof result["email"] === "string" && typeof result["code"] === "string") {
      const { error: sendError } = await supabaseAdmin.functions.invoke("send-transactional-email", { body: {
        templateName: "maker-preview-access-code", recipientEmail: result["email"],
        idempotencyKey: `maker-preview-code-${crypto.randomUUID()}`,
        templateData: { code: result["code"], makerName: typeof result["maker_name"] === "string" ? result["maker_name"] : undefined },
      } });
      if (sendError) throw new Error("The verification email could not be sent. Please try again shortly.");
    }
    // Same answer for an uninvited email, an unknown address and resend throttling.
    return { ok: true };
  });

export const verifyMakerPreviewCode = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ slug, email, code: z.string().regex(/^\d{6}$/) }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: session, error } = await supabaseAdmin.rpc("maker_preview_access_verify", { _slug: data.slug, _email: data.email, _code: data.code });
    if (error || !session) return { ok: false };
    // Pair the HttpOnly cookie with a page-local proof; a reopened page has no proof.
    setCookie(cookieName(data.slug), session, { httpOnly: true, secure: getRequestUrl().protocol === "https:", sameSite: "strict", path: "/" });
    return { ok: true, token: session };
  });

export const addMakerPreviewComment = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ slug, token, pieceId: z.string().uuid().nullable(), body: z.string().trim().min(1).max(2000) }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const session = getCookie(cookieName(data.slug));
    if (!data.token || session !== data.token) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: saved, error } = await supabaseAdmin.rpc("add_maker_preview_comment", { _token: session, _pick_id: data.pieceId as string, _body: data.body });
    if (error || !saved) return null;
    return saved;
  });

/** Earlier invitation emails carried a long token; it now only names the readable address to open. */
export const legacyMakerPreviewSlug = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: z.string().regex(/^[0-9a-f]{48}$/) }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: found } = await supabaseAdmin.rpc("maker_preview_slug", { _token: data.token });
    return typeof found === "string" && found ? found : null;
  });
