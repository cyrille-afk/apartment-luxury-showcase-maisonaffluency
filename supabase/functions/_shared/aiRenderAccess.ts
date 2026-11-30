export type AiRenderUser = { id: string; email: string | null };

type Claims = { sub?: string; email?: string };
type RoleRow = { role?: string };
type AuthClient = {
  auth: {
    getClaims(token: string): Promise<{
      data: { claims?: Claims } | null;
      error: unknown;
    }>;
  };
  from(table: "user_roles"): {
    select(columns: "role"): {
      eq(column: "user_id", userId: string): PromiseLike<{ data: RoleRow[] | null; error: unknown }>;
    };
  };
};

/** Verifies the caller and their server-side role before any paid render work. */
export async function requireAiRenderAdmin(client: AuthClient, token: string): Promise<AiRenderUser> {
  const { data: claimsData, error: authError } = await client.auth.getClaims(token);
  const claims = claimsData?.claims;
  if (authError || !claims?.sub) throw new Error("Unauthorized");

  const { data: roles, error: rolesError } = await client
    .from("user_roles")
    .select("role")
    .eq("user_id", claims.sub);

  // Missing, unreadable or explicitly non-admin roles all fail closed.
  if (rolesError || !roles?.some((row) => row.role === "admin" || row.role === "super_admin")) {
    throw new Error("Admin access required");
  }

  return { id: claims.sub, email: claims.email ?? null };
}
