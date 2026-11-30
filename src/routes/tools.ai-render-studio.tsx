import { createFileRoute } from "@tanstack/react-router";
import { Navigate, useLocation } from "@/lib/router-compat";

function RedirectToAdminRenderStudio() {
  const location = useLocation();
  return <Navigate to={`/admin/ai-render-studio${location.search || ""}`} replace />;
}

export const Route = createFileRoute("/tools/ai-render-studio")({
  component: RedirectToAdminRenderStudio,
});
