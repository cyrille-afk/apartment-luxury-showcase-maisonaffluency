import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ error: null as unknown, missing: false }));
vi.mock("@/lib/catalogSource", () => ({ getCachedCatalog: async () => ({
  designers: [{ id: "maker", name: "Maker", slug: "maker" }],
  picks: [{ id: "piece", title: "Piece", slug: "piece", designer_id: "maker" }],
}) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: (table: string) => {
    const result = () => table === "designers" ? { data: { id: "maker", name: "Maker", slug: "maker" }, error: null }
      : table === "trade_products" ? { data: [], error: null }
      : { data: state.error || state.missing ? null : { id: "piece", title: "Piece", slug: "piece", designer_id: "maker" }, error: state.error };
    const chain = { select: () => chain, eq: () => chain, in: () => chain, order: () => chain, limit: () => chain,
      abortSignal: () => chain, maybeSingle: async () => result(), then: (resolve: (value: unknown) => unknown) => Promise.resolve(result()).then(resolve) };
    return chain;
  },
} }));
import { fetchPublicProductPage } from "./publicProductPageQuery";
beforeEach(() => { state.error = null; state.missing = false; });
describe("authoritative public product lookup", () => {
  it("reports a failed live read as a failure, not a missing piece", async () => {
    state.error = { message: "Connection timeout" };
    await expect(fetchPublicProductPage("maker", "piece")).rejects.toThrow("The collection could not be loaded");
  });
  it("never renders a cached piece that is no longer publicly visible", async () => {
    state.missing = true;
    expect(await fetchPublicProductPage("maker", "piece")).toBeNull();
  });
  it("renders the piece after the authoritative live read succeeds", async () => {
    expect((await fetchPublicProductPage("maker", "piece"))?.product.id).toBe("piece");
  });
});
