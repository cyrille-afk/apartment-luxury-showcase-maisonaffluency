import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { boardInvitationPermission, boardInvitationStatus } from "./boardInvitationStatus";
import ResendBoardInvitation from "./ResendBoardInvitation";

export default function TearsheetBoardInvitationStatus({ projectId, refreshKey, boardId = null }: { projectId: string; refreshKey: number; boardId?: string | null }) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { user } = useAuth();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: ["tearsheet-board-access", projectId, boardId, user?.id, refreshKey],
    enabled: !!user,
    queryFn: async () => {
      if (!user) throw new Error("Sign in required");
      let boardQuery = supabase.from("client_boards").select("id, title").eq("project_id", projectId);
      // Active sub-folder: scope to it (RLS grants studio access); otherwise the user's own project folders.
      boardQuery = boardId ? boardQuery.eq("id", boardId) : boardQuery.eq("user_id", user.id);
      const { data: boards, error } = await boardQuery.order("updated_at", { ascending: false });
      if (error) throw error;
      if (!boards?.length) return { boards: [], invites: [] };
      const { data: invites, error: inviteError } = await supabase.from("board_invites")
        .select("id, board_id, email, status, expires_at, last_seen_at, view_only, role")
        .in("board_id", boards.map(board => board.id)).order("created_at", { ascending: false });
      if (inviteError) throw inviteError;
      return { boards, invites: invites ?? [] };
    },
  });

  return <section aria-label={frenchCopy("Project board invitation status")} className="space-y-3 border-b border-border pb-5" data-trade-sensitive>
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 font-display text-lg"><Users className="h-4 w-4 text-muted-foreground" /><FrenchText text={"Board invitation status"} /></h2>
      <Button size="icon" variant="ghost" aria-label={frenchCopy("Refresh invitation status")} title={frenchCopy("Refresh invitation status")} disabled={isFetching} onClick={() => { setNow(Date.now()); void refetch(); }}><RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} /></Button>
    </div>
    {isPending ? <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /><FrenchText text={"Checking invitations…"} /></p>
      : isError ? <p role="alert" className="text-sm text-destructive"><FrenchText text={"Invitation status could not be confirmed. Refresh to try again."} /></p>
      : !data?.boards.length ? <p className="text-sm text-muted-foreground"><FrenchText text={"No boards in this project yet."} /></p>
      : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{data.boards.map(board => {
        const invites = data.invites.filter(invite => invite.board_id === board.id);
        const viewerCount = new Set(invites.filter(invite => boardInvitationStatus(invite, now).canView).map(invite => invite.email.trim().toLowerCase())).size;
        return <article key={board.id} aria-label={frenchTemplate("__MA_VALUE_0__ invitations", [board.title])} className="min-w-0 rounded-md border border-border p-4">
          <h3 className="break-words font-display text-base">{board.title}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{viewerCount} <FrenchText text={" invited "} />{viewerCount === 1 ? frenchCopy("viewer") : frenchCopy("viewers")} <FrenchText text={" with current access"} /></p>
          {!invites.length ? <p className="mt-3 text-sm text-muted-foreground"><FrenchText text={"No invitations yet."} /></p> : <ul className="mt-3 max-h-56 divide-y divide-border overflow-y-auto">{invites.map(invite => {
            const status = boardInvitationStatus(invite, now);
            return <li key={invite.id} className="py-2 text-xs">
              <p className="break-all text-sm">{invite.email}</p>
              <p className={`mt-1 ${status.canView ? "text-foreground" : "text-muted-foreground"}`}>{status.label} · {status.canView ? frenchCopy("Can view") : frenchCopy("No current access")}</p>
              <p className="mt-1 text-muted-foreground">{boardInvitationPermission(invite)} <FrenchText text={" · Expires "} />{new Date(invite.expires_at).toLocaleDateString("en-GB")}</p>
              {invite.last_seen_at && <p className="mt-1 text-muted-foreground"><FrenchText text={"Last viewed "} />{new Date(invite.last_seen_at).toLocaleString("en-GB")}</p>}
               <ResendBoardInvitation projectId={projectId} boardId={board.id} invite={invite} now={now} onRenewed={() => { setNow(Date.now()); void refetch(); }} />
            </li>;
          })}</ul>}
        </article>;
      })}</div>}
  </section>;
}