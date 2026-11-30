import { assertEquals, assertRejects } from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { requireAiRenderAdmin } from "./aiRenderAccess.ts";

function clientWith(roles: Array<{ role: string }> | null, rolesError: unknown = null, claims: { sub?: string; email?: string } | undefined = { sub: "user-1", email: "trade@example.com" }) {
  return {
    auth: {
      getClaims: async (_token: string) => ({ data: claims ? { claims } : null, error: claims ? null : new Error("invalid token") }),
    },
    from: (table: "user_roles") => {
      assertEquals(table, "user_roles");
      return {
        select: (columns: "role") => {
          assertEquals(columns, "role");
          return {
            eq: async (column: "user_id", userId: string) => {
              assertEquals(column, "user_id");
              assertEquals(userId, "user-1");
              return { data: roles, error: rolesError };
            },
          };
        },
      };
    },
  };
}

Deno.test("AI render access accepts admin and super_admin roles", async () => {
  for (const role of ["admin", "super_admin"]) {
    const user = await requireAiRenderAdmin(clientWith([{ role }]), "token");
    assertEquals(user, { id: "user-1", email: "trade@example.com" });
  }
});

Deno.test("AI render access rejects an authenticated Trade user", async () => {
  await assertRejects(
    () => requireAiRenderAdmin(clientWith([{ role: "trade_user" }]), "token"),
    Error,
    "Admin access required",
  );
});

Deno.test("AI render access fails closed when roles cannot be read", async () => {
  await assertRejects(
    () => requireAiRenderAdmin(clientWith(null, new Error("database unavailable")), "token"),
    Error,
    "Admin access required",
  );
});

Deno.test("AI render access rejects an unauthenticated caller", async () => {
  await assertRejects(
    () => requireAiRenderAdmin(clientWith([], null, {}), "invalid"),
    Error,
    "Unauthorized",
  );
});
