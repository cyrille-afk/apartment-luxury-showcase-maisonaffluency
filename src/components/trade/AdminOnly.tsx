import { ReactNode } from "react";
import { Navigate } from "@/lib/router-compat";
import { useAuth } from "@/hooks/useAuth";

/** Admin-only gate: waits for role lookup before deciding, so a pending lookup never redirects an admin. */
export default function AdminOnly({ children, redirectTo = "/trade" }: { children: ReactNode; redirectTo?: string }) {
  const { isAdmin, rolesLoaded } = useAuth() as { isAdmin: boolean; rolesLoaded: boolean };
  if (!rolesLoaded) return null;
  if (!isAdmin) return <Navigate to={redirectTo} replace />;
  return <>{children}</>;
}
