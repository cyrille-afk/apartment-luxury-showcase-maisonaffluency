import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { designerInitialImagery } from "./publicCatalogueImagery.server";
const designer = { id: "maker", slug: "maker", name: "Maker", display_name: null, founder: null, biography: "", hero_image_url: "https://example.com/hero.jpg", image_url: "https://example.com/portrait.jpg", wide_hero_image_url: null, biography_images: ["https://example.com/bio.jpg | Photo caption"] };
function client(rows: Record<string, unknown>[], error: unknown = null) {
  let calls = 0;
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "neq", "or", "in", "order", "range"]) chain[method] = vi.fn(() => chain);
  chain['abortSignal'] = vi.fn(async () => ({ data: calls++ === 0 ? rows : [], error }));
  const api = { rpc: vi.fn(async () => ({ data: [{ id: "maker", name: "Maker", slug: "maker", founder: null }], error: null })), from: vi.fn(() => chain) };
  return { api: api as unknown as SupabaseClient<Database>, chain, from: api.from };
}
describe("public designer imagery projection", () => {
  it("reads only public picks and never adds a pick without a public maker credit", async () => {
    const c = client([{ id: "yes", designer_id: "maker", title: "Public piece", image_url: "https://example.com/piece.jpg" }, { id: "no", designer_id: "private", title: "Private piece", image_url: "https://example.com/private.jpg" }]);
    const result = await designerInitialImagery(c.api, designer);
    expect(c.from).toHaveBeenCalledWith("designer_curator_picks_public");
    expect(result.images.map(i => i.src)).toContain("https://example.com/piece.jpg");
    expect(result.images.map(i => i.src)).not.toContain("https://example.com/private.jpg");
    expect(result.images.map(i => i.src)).toContain("https://example.com/bio.jpg");
    expect(JSON.stringify(result)).not.toContain("trade_price");
  });
  it("does not disguise failed public reads as an empty successful gallery", async () => {
    const c = client([], { message: "failure" });
    await expect(designerInitialImagery(c.api, designer)).rejects.toThrow("Designer imagery unavailable");
  });
  it("continues paged reads after a short nonempty page", async () => {
    const c = client([{ id: "yes", designer_id: "maker", title: "Public piece", image_url: "https://example.com/piece.jpg" }]);
    await designerInitialImagery(c.api, designer);
    expect(c.chain['range']).toHaveBeenCalledWith(1, 100);
  });
});
