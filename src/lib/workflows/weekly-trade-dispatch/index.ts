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
  const result = await ctx.step("send-next-queued-issue", async () => {
    const { sendSavedWeeklyDispatch } = await import("@/lib/tradeDispatch.server");
    return sendSavedWeeklyDispatch();
  }, {
    timeout: 600000,
    meta: {
      title: "Send next queued issue",
      description: `Claims and sends the next due issue that an administrator explicitly queued.
- Each queue entry has its own Tuesday and stable send reference, so it goes out once only.
- Uses approved Trade members with Trade access, adding newsletter subscribers only for an entry saved with that audience.
- Excludes unsubscribed and bounced addresses.
- Sends nothing when the queue is empty, disabled or no recipients are eligible.
- Records accepted and failed sends in the dispatch history and marks the queue entry complete.`,
    },
  });

  if (!result.ok) throw new Error(result.error);
  return result;
});
