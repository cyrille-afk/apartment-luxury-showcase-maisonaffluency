export type ViewingRoomAdvisor = {
  email: string;
  name: string;
  projectName: string;
};

/** The recipient is derived from the validated room credential, never from buyer input. */
export async function resolveViewingRoomAdvisor(supabase: any, credential: string): Promise<ViewingRoomAdvisor | null> {
  if (!/^[a-zA-Z0-9_-]{20,128}$/.test(credential)) return null;
  const { data: developer, error: developerError } = await supabase
    .from("developer_projects")
    .select("project_id")
    .eq("access_token", credential)
    .is("access_revoked_at", null)
    .or(`access_expires_at.is.null,access_expires_at.gt.${new Date().toISOString()}`)
    .maybeSingle();
  if (developerError || !developer?.project_id) return null;

  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("name, user_id")
    .eq("id", developer.project_id)
    .maybeSingle();
  if (projectError || !project?.user_id) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("email, first_name, last_name")
    .eq("id", project.user_id)
    .maybeSingle();
  const email = typeof profile?.email === "string" ? profile.email.trim().toLowerCase() : "";
  if (profileError || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return {
    email,
    name: [profile.first_name, profile.last_name].filter(Boolean).join(" ").trim() || "Maison Affluency Advisor",
    projectName: typeof project.name === "string" ? project.name : "Private Viewing Room",
  };
}
