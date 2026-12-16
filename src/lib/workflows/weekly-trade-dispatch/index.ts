import { createWorkflow } from "@lovable.dev/workflows-sdk";
import { z } from "zod";

export const weeklyTradeDispatch = createWorkflow({
  id: "weekly-trade-dispatch",
  version: "v1",
  description: "Sends the admin-reviewed Weekly Trade Dispatch to its saved recipient audience.",
  input: z.object({}),
  output: z.object({
    status: z.enum(["sent", "skipped"]),
    recipients: z.number(),
    sent: z.number(),
    failed: z.number(),
    detail: z.string(),
  }),
}).handler(async (ctx) => {
  const attemptKey = await ctx.uuid({
    id: "create-dispatch-reference",
    meta: {
      title: "Create dispatch reference",
      description: "Creates one unique reference for this weekly run so a repeated send attempt cannot create a second dispatch record.",
    },
  });

  const result = await ctx.step("send-saved-weekly-issue", async () => {
    const { sendSavedWeeklyDispatch } = await import("@/lib/tradeDispatch.server");
    return sendSavedWeeklyDispatch(attemptKey);
  }, {
    timeout: 600000,
    meta: {
      title: "Send saved weekly issue",
      description: `Sends the latest issue that an administrator explicitly saved and enabled.
- Uses approved Trade members with Trade access, adding newsletter subscribers only when the saved audience includes them.
- Excludes unsubscribed and bounced addresses.
- Sends nothing when no issue is enabled or no recipients are eligible.
- Records accepted and failed sends in the dispatch history.`,
    },
  });

  if (!result.ok) throw new Error(result.error);
  return result;
});
