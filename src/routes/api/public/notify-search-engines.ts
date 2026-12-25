import { createFileRoute } from "@tanstack/react-router";

// Called by the database triggers on designers, public pieces and journal
// articles. The caller is verified with the internal job token before any work.
export const Route = createFileRoute("/api/public/notify-search-engines")({
  server: { handlers: {
    POST: async ({ request }) => {
      const token = request.headers.get("x-internal-token");
      const payload: unknown = await request.json().catch(() => null);
      const { notifySearchEngines } = await import("@/lib/searchEngineNotify.server");
      const result = await notifySearchEngines(token, payload);
      return Response.json(result.body, { status: result.status });
    },
  } },
});
