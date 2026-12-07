import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useState } from "react";
import { Mail, Clock, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useRealtimeTables } from "@/contexts/RealtimeMultiplexerContext";
import { useAuth } from "@/hooks/useAuth";
import { useStudio } from "@/hooks/useStudio";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import { useSearchParams } from "@/lib/router-compat";
import { inviteLinkGuidance, type InviteLinkStatus } from "@/lib/studioInvitationLink";

interface PendingInvite {
  id: string;
  studio_id: string;
  studio_name: string | null;
  role: string;
  invited_by_name: string | null;
  expires_at: string | null;
  created_at: string;
  is_expired: boolean;
  is_accepted: boolean;
}

const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  editor: "Editor",
  viewer: "Viewer",
};

export function PendingInvitesBanner() {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const linkedInviteId = params.get("studioInvite");
  const { refresh, setCurrentStudioId } = useStudio();
  const { toast } = useToast();
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const [linkStatus, setLinkStatus] = useState<{ status: InviteLinkStatus; studio_id?: string; studio_name?: string; is_member?: boolean } | null>(null);

  useEffect(() => {
    if (!user || !linkedInviteId) { setLinkStatus(null); return; }
    let live = true;
    supabase.rpc("studio_invite_link_status", { _invite_id: linkedInviteId }).then(({ data, error }) => {
      if (!live) return;
      setLinkStatus(error ? { status: "unavailable" } : (data as any));
    });
    return () => { live = false; };
  }, [user?.id, linkedInviteId, invites.length]);

  const load = async (showLoading = true) => {
    if (!user) return;
    if (showLoading) setLoading(true);
    const { data, error } = await supabase.rpc("get_my_pending_invites");
    if (error) {
      setLoadFailed(true);
    } else {
      setLoadFailed(false);
      setInvites((data ?? []) as PendingInvite[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Keep invites in sync if the underlying table changes (e.g. accepted elsewhere)
  useRealtimeTables(
    "studio_invites",
    (event) => {
      const row = (event.new ?? event.old) as { email?: string } | null;
      if (row?.email && row.email !== user?.email) return;
      load(false);
    },
    !!user?.email,
  );

  const handleAccept = async (inv: PendingInvite) => {
    if (!user || inv.is_expired) return;
    setAcceptingId(inv.id);
    try {
    const { data, error } = await supabase.rpc("accept_studio_invite", { _invite_id: inv.id });
    if (error) throw error;
    const accepted = data as { studio_id?: string; role?: string } | null;
    if (!accepted?.studio_id || !accepted.role || !ROLE_LABEL[accepted.role]) throw new Error("Your membership could not be confirmed. Please try again.");
    setCurrentStudioId(accepted.studio_id);
    await refresh();
    toast({ title: frenchCopy("Joined studio"), description: `You're now a ${ROLE_LABEL[accepted.role]} of ${inv.studio_name ?? "the studio"}.` });
    await load(false);
    } catch (error) {
      toast({ title: frenchCopy("Could not accept invitation"), description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
    } finally {
      setAcceptingId(null);
    }
  };

  if (loading) return null;
  if (loadFailed) return <div role="alert" className="border border-border p-4 space-y-3"><p className="text-sm text-muted-foreground"><FrenchText text={"Your studio invitations could not be loaded."} /></p><Button variant="outline" size="sm" onClick={() => void load(true)}><FrenchText text={"Try again"} /></Button></div>;
  const visibleInvites = linkedInviteId ? invites.filter(inv => inv.id === linkedInviteId) : invites;
  const usable = visibleInvites.some(inv => !inv.is_expired);
  if (linkedInviteId && !usable) {
    if (!linkStatus) return null;
    const guidance = inviteLinkGuidance(linkStatus.status === "pending" ? "unavailable" : linkStatus.status, linkStatus.studio_name, !!linkStatus.is_member);
    if (!guidance) return null;
    return (
      <div role="status" className="rounded-lg border border-border bg-muted/30 p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-medium"><AlertTriangle className="h-4 w-4 text-muted-foreground" />{guidance.title}</div>
        <p className="text-sm text-muted-foreground">{guidance.body}</p>
        {guidance.action === "studio" && linkStatus.studio_id && (
          <Button size="sm" variant="outline" onClick={() => { if (linkStatus.studio_id) setCurrentStudioId(linkStatus.studio_id); }}><FrenchText text={"Open "} />{linkStatus.studio_name ?? frenchCopy("studio")}</Button>
        )}
      </div>
    );
  }
  if (visibleInvites.length === 0) return null;

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Mail className="h-4 w-4" />
        <FrenchText text={"Studio invitations ("} />{visibleInvites.length})
      </div>
      <ul className="space-y-2">
        {visibleInvites.map((inv) => (
          <li
            key={inv.id}
            className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 rounded-md border border-border/60 bg-background px-3 py-2"
          >
            <div className="min-w-0">
              <div className="text-sm truncate">
                <span className="font-medium">{inv.studio_name ?? frenchCopy("Studio")}</span>
                <span className="text-muted-foreground"> · {ROLE_LABEL[inv.role] ?? inv.role}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5">
                {inv.is_expired ? (
                  <>
                    <AlertTriangle className="h-3 w-3 text-destructive" />
                    <span className="text-destructive">
                      <FrenchText text={"Expired "} />{inv.expires_at ? formatDistanceToNow(new Date(inv.expires_at), { addSuffix: true }) : ""}
                    </span>
                  </>
                ) : (
                  <>
                    <Clock className="h-3 w-3" />
                    <span>
                      {inv.expires_at
                        ? frenchTemplate("Expires __MA_VALUE_0__", [formatDistanceToNow(new Date(inv.expires_at), { addSuffix: true })])
                        : frenchCopy("No expiry")}
                    </span>
                  </>
                )}
                {inv.invited_by_name && <span><FrenchText text={"· Invited by "} />{inv.invited_by_name}</span>}
              </div>
            </div>
            <div className="shrink-0">
              {inv.is_expired ? (
                <Button size="sm" variant="outline" disabled>
                  <FrenchText text={"Expired"} /></Button>
              ) : (
                <Button size="sm" onClick={() => handleAccept(inv)} disabled={acceptingId === inv.id}>
                  {acceptingId === inv.id ? frenchCopy("Joining…") : frenchCopy("Accept")}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
