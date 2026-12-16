import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";

/** An old invitation token may name the board, but never unlock a new page visit. */
export const legacyBoardLinkSlug = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: z.string().regex(/^[0-9a-f]{48}$/) }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: invite, error } = await supabaseAdmin.rpc("_board_invite_by_token", { _token: data.token });
    if (error || !invite?.board_id) return null;
    const { data: slug } = await supabaseAdmin.rpc("_board_slug", { _board_id: invite.board_id });
    return typeof slug === "string" && slug ? slug : null;
  });