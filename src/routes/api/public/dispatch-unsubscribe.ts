import { createFileRoute } from "@tanstack/react-router";

// One-click unsubscribe from the mail client (RFC 8058) for the Weekly Trade
// Dispatch. The private 64-character token in the address is the credential;
// it only ever turns that one recipient's dispatch off.
export const Route = createFileRoute("/api/public/dispatch-unsubscribe")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = new URL(request.url).searchParams.get("token") ?? "";
        const { unsubscribeDispatchToken } = await import("@/lib/tradeDispatch.server");
        const outcome = await unsubscribeDispatchToken(token);
        if (outcome === "done") return Response.json({ success: true });
        if (outcome === "invalid") return Response.json({ error: "Invalid link" }, { status: 404 });
        return Response.json({ error: "Could not update the preference" }, { status: 500 });
      },
    },
  },
});
