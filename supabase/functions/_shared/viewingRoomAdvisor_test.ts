import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { resolveViewingRoomAdvisor } from "./viewingRoomAdvisor.ts";

function client(results: Record<string, unknown>) {
  const calls: string[] = [];
  return {
    calls,
    from(table: string) {
      calls.push(table);
      const query = {
        select: () => query,
        eq: () => query,
        is: () => query,
        or: () => query,
        maybeSingle: async () => ({ data: results[table] ?? null, error: null }),
      };
      return query;
    },
  };
}

Deno.test("private-room advisor recipient is the linked project owner", async () => {
  const db = client({
    developer_projects: { project_id: "project-1" },
    projects: { name: "Cipriani Miami", user_id: "owner-1" },
    profiles: { email: "Advisor@MaisonAffluency.com", first_name: "Cyrille", last_name: "Delval" },
  });
  assertEquals(await resolveViewingRoomAdvisor(db, "private-test-credential"), {
    email: "advisor@maisonaffluency.com", name: "Cyrille Delval", projectName: "Cipriani Miami",
  });
  assertEquals(db.calls, ["developer_projects", "projects", "profiles"]);
});

Deno.test("an invalid room credential cannot select an advisor recipient", async () => {
  const db = client({});
  assertEquals(await resolveViewingRoomAdvisor(db, "not-a-room"), null);
  assertEquals(db.calls, []);
});
