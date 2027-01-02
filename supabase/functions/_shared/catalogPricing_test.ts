import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { verifyCatalogLines } from "./catalogPricing.ts";

const admin = {
  from(table: string) {
    return {
      select() {
        return {
          or() { return Promise.resolve({ data: [{ id: "piece", source_pick_id: "pick", rrp_price_cents: 10000, currency: "eur", public_rrp_visible: true, is_active: true }], error: null }); },
          in() { return Promise.resolve({ data: table === "designer_curator_picks" ? [{ id: "pick", size_variants: [] }] : [], error: null }); },
        };
      },
    };
  },
};

Deno.test("a three-percent shortfall requires explicit acceptance of the canonical price", async () => {
  const result = await verifyCatalogLines(admin, [{ pickId: "pick", title: "Piece", unitCents: 9700, quantity: 2 }], "eur");
  assertEquals(result.ok, false);
  if (result.ok) throw new Error("A stale price was accepted");
  assertEquals(result.status, 409);
  assertEquals(result.recovery?.currentUnitCents, 10000);
});

Deno.test("prices outside the permitted drift are refused", async () => {
  const result = await verifyCatalogLines(admin, [{ pickId: "pick", title: "Piece", unitCents: 9600, quantity: 1 }], "eur");
  assertEquals(result.ok, false);
});
Deno.test("an accepted exact catalogue price retains the correct total", async () => {
  const result = await verifyCatalogLines(admin, [{ pickId: "pick", title: "Piece", unitCents: 10000, quantity: 2 }], "eur");
  assertEquals(result.ok, true);
  if (!result.ok) throw new Error(result.error);
  assertEquals(result.subtotalCents, 20000);
});
