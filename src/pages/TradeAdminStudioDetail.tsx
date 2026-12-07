import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useRef, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useParams } from '@/lib/router-compat';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Building2, Mail, RefreshCw, Trash2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { StudioInviteHistory } from '@/components/trade/admin/StudioInviteHistory';

type MemberRole = 'owner' | 'admin' | 'editor' | 'viewer';

interface StudioDetails {
  studio: { id: string; name: string; display_name: string | null; billing_email: string | null; created_at: string };
  members: { id: string; name: string; email: string | null; role: MemberRole; joined_at: string }[];
  invitations: { id: string; email: string; role: string; created_at: string; expires_at: string; expired: boolean }[];
}
const date = (value: string) => new Date(value).toLocaleDateString('en-GB', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' });

export default function TradeAdminStudioDetail() {
  const frenchCopy = useFrenchCopy();
  const { studioId } = useParams();
  const { user, rolesLoaded, isAdmin, isSuperAdmin } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [pending, setPending] = useState<{ member: StudioDetails['members'][number]; role?: Exclude<MemberRole, 'owner'> } | null>(null);
  const [actionError, setActionError] = useState('');
  const [revokeInvite, setRevokeInvite] = useState<StudioDetails['invitations'][number] | null>(null);
  const [revokeError, setRevokeError] = useState('');
  const inviteAttempts = useRef(new Map<string, string>());
  const enabled = Boolean(user && rolesLoaded && (isAdmin || isSuperAdmin) && studioId);
  const query = useQuery({
    queryKey: ['admin-studio-detail', user?.id, studioId], enabled,
    queryFn: async () => {
      if (!studioId) return null;
      const { data, error } = await supabase.rpc('admin_studio_details', { _studio_id: studioId });
      if (error) throw error;
      return data as unknown as StudioDetails | null;
    },
  });
  const data = enabled ? query.data : undefined;
  const resend = useMutation({
    mutationFn: async (invite: StudioDetails['invitations'][number]) => {
      if (!enabled || !data?.invitations.some(item => item.id === invite.id)) throw new Error('Pending invitation required.');
      const attempt = inviteAttempts.current.get(invite.id) || crypto.randomUUID();
      inviteAttempts.current.set(invite.id, attempt);
      const { data: result, error } = await supabase.functions.invoke('send-transactional-email', {
        body: { templateName: 'studio-teammate-invite', idempotencyKey: `studio-invite-${invite.id}-${attempt}`, templateData: { inviteId: invite.id } },
      });
      if (error || result?.success !== true) throw new Error('The invitation email could not be queued. Please retry.');
      inviteAttempts.current.delete(invite.id);
    },
    onSuccess: (_, invite) => toast({ title: frenchCopy("Invitation email queued"), description: `A fresh invitation is on its way to ${invite.email}.` }),
    onError: error => toast({ title: frenchCopy("Email not sent"), description: error.message, variant: 'destructive' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['admin-studio-detail'] }),
  });
  const revoke = useMutation({
    mutationFn: async (invite: StudioDetails['invitations'][number]) => {
      if (!enabled || !studioId) throw new Error('Administrator access required.');
      const { error } = await supabase.rpc('admin_revoke_studio_invitation', { _studio_id: studioId, _invite_id: invite.id });
      if (error) throw error;
    },
    onSuccess: async (_, invite) => {
      setRevokeInvite(null);
      setRevokeError('');
      inviteAttempts.current.delete(invite.id);
      toast({ title: frenchCopy("Invitation revoked"), description: frenchCopy("The unused invitation link no longer works.") });
      await queryClient.invalidateQueries({ queryKey: ['admin-studio-detail'] });
    },
    onError: error => setRevokeError(error.message || 'The invitation could not be revoked. Please retry.'),
  });
  const mutation = useMutation({
    mutationFn: async (change: NonNullable<typeof pending>) => {
      if (!enabled || !studioId) throw new Error('Administrator access required.');
      const { error } = await supabase.rpc('admin_manage_studio_member', {
        _studio_id: studioId, _member_id: change.member.id,
        _action: change.role ? 'change_role' : 'remove',
        _expected_role: change.member.role, _role: change.role,
      });
      if (error) throw error;
    },
    onSuccess: async (_, change) => {
      setPending(null);
      setActionError('');
      toast({ title: change.role ? 'Member role updated' : 'Member removed' });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-studio-detail'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-studios'] }),
        queryClient.invalidateQueries({ queryKey: ['studios'] }),
      ]);
    },
    onError: (error) => setActionError(error.message || 'The member could not be updated. Please retry.'),
  });
  const review = (change: NonNullable<typeof pending>) => { setActionError(''); setPending(change); };
  return <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-6">
    <Helmet><title>{data?.studio.name || 'Studio details'} <FrenchText text={"— Maison Affluency"} /></title><meta name="description" content="Private studio membership and invitation details." /><meta name="robots" content="noindex, nofollow" /></Helmet>
    {!rolesLoaded ? <p className="text-muted-foreground"><FrenchText text={"Checking access…"} /></p> : !enabled ? <p className="text-destructive"><FrenchText text={"Administrator access required."} /></p> : <>
      <Link to="/trade/admin/studios" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /><FrenchText text={"Studios"} /></Link>
      {query.isError ? <div role="alert" className="text-destructive"><FrenchText text={"Studio details could not be loaded."} /> <Button variant="link" onClick={() => query.refetch()}><FrenchText text={"Retry"} /></Button></div> : query.isPending ? <p role="status" className="text-muted-foreground"><FrenchText text={"Loading studio…"} /></p> : !data ? <p className="text-muted-foreground"><FrenchText text={"Studio not found."} /></p> : <>
        <header className="flex items-start justify-between gap-4"><div className="min-w-0"><h1 className="flex items-center gap-3 break-words font-display text-3xl text-foreground"><Building2 className="h-6 w-6 shrink-0" />{data.studio.name}</h1>{data.studio.display_name && data.studio.display_name !== data.studio.name && <p className="mt-2 text-muted-foreground">{data.studio.display_name}</p>}<p className="mt-3 text-sm text-muted-foreground"><FrenchText text={"Created"} /> {date(data.studio.created_at)} <FrenchText text={"(UTC)"} /></p>{data.studio.billing_email && <p className="mt-1 break-all text-sm text-muted-foreground">{data.studio.billing_email}</p>}</div><Button variant="outline" size="icon" title={frenchCopy("Refresh studio")} aria-label={frenchCopy("Refresh studio")} disabled={query.isFetching} onClick={() => query.refetch()}><RefreshCw className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ''}`} /></Button></header>
        <section aria-labelledby="studio-members">
          <h2 id="studio-members" className="mb-4 font-display text-xl text-foreground"><FrenchText text={"Members"} /> <span className="text-muted-foreground">({data.members.length})</span></h2>
          {!data.members.length ? <p className="text-sm text-muted-foreground"><FrenchText text={"No members."} /></p> : <div className="overflow-x-auto"><table className="w-full min-w-[660px] text-left text-sm">
            <thead className="border-y border-border text-xs text-muted-foreground"><tr>{['Member', 'Role', 'Joined (UTC)', ''].map(label => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}</tr></thead>
            <tbody>{data.members.map(member => <tr key={member.id} className="border-b border-border">
              <td className="px-4 py-4"><p className="font-medium text-foreground">{member.name}</p><p className="mt-1 text-xs text-muted-foreground">{member.email || '—'}</p></td>
              <td className="px-4 py-4">{member.role === 'owner' ? <span className="capitalize"><FrenchText text={"Owner"} /></span> : <Select value={member.role} disabled={mutation.isPending} onValueChange={role => { if (role === 'admin' || role === 'editor' || role === 'viewer') review({ member, role }); }}>
                <SelectTrigger className="w-36 capitalize" aria-label={`Role for ${member.name}`}><SelectValue /></SelectTrigger>
                <SelectContent>{(['admin', 'editor', 'viewer'] as const).map(role => <SelectItem key={role} value={role} className="capitalize">{role}</SelectItem>)}</SelectContent>
              </Select>}</td>
              <td className="whitespace-nowrap px-4 py-4 text-muted-foreground">{date(member.joined_at)}</td>
              <td className="px-4 py-4 text-right">{member.role === 'owner' ? <span className="whitespace-nowrap text-xs text-muted-foreground"><FrenchText text={"Owner protected"} /></span> : <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" title={`Remove ${member.name}`} aria-label={`Remove ${member.name}`} disabled={mutation.isPending} onClick={() => review({ member })}><Trash2 className="h-4 w-4" /></Button>}</td>
            </tr>)}</tbody>
          </table></div>}
        </section>
        <section aria-labelledby="studio-invitations"><h2 id="studio-invitations" className="mb-4 font-display text-xl text-foreground"><FrenchText text={"Pending invitations"} /> <span className="text-muted-foreground">({data.invitations.length})</span></h2>{!data.invitations.length ? <p className="text-sm text-muted-foreground"><FrenchText text={"No pending invitations."} /></p> : <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="border-y border-border text-xs text-muted-foreground"><tr>{['Email', 'Role', 'Status', 'Invited (UTC)', 'Expires (UTC)', ''].map(label => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}</tr></thead><tbody>{data.invitations.map(invite => <tr key={invite.id} className="border-b border-border"><td className="px-4 py-4 text-foreground">{invite.email}</td><td className="px-4 py-4 capitalize">{invite.role}</td><td className={`px-4 py-4 ${invite.expired ? "text-destructive" : "text-muted-foreground"}`}>{invite.expired ? frenchCopy("Expired") : frenchCopy("Pending")}</td><td className="whitespace-nowrap px-4 py-4 text-muted-foreground">{date(invite.created_at)}</td><td className="whitespace-nowrap px-4 py-4 text-muted-foreground">{date(invite.expires_at)}</td><td className="px-4 py-4"><Button variant="outline" size="sm" className="whitespace-nowrap" aria-label={`Resend invitation to ${invite.email}`} disabled={resend.isPending || revoke.isPending || invite.role === 'owner'} onClick={() => resend.mutate(invite)}><Mail className="mr-2 h-4 w-4" />{resend.isPending && resend.variables?.id === invite.id ? frenchCopy("Sending…") : frenchCopy("Resend invitation")}</Button><Button variant="ghost" size="icon" className="ml-2 text-destructive hover:text-destructive" title={`Revoke invitation to ${invite.email}`} aria-label={`Revoke invitation to ${invite.email}`} disabled={resend.isPending || revoke.isPending} onClick={() => { setRevokeError(''); setRevokeInvite(invite); }}><Trash2 className="h-4 w-4" /></Button></td></tr>)}</tbody></table></div>}</section>
        {studioId && <StudioInviteHistory studioId={studioId} enabled={!!enabled} />}
      </>}
    </>}
    <AlertDialog open={enabled && Boolean(revokeInvite)} onOpenChange={open => { if (!open && !revoke.isPending) { setRevokeInvite(null); setRevokeError(''); } }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle><FrenchText text={"Revoke studio invitation?"} /></AlertDialogTitle>
          <AlertDialogDescription><FrenchText text={"Revoke the invitation to"} /> {revokeInvite?.email} <FrenchText text={"for"} /> {data?.studio.name}<FrenchText text={"? Its unused link will stop working. Existing members and their accounts will not be affected."} /></AlertDialogDescription>
        </AlertDialogHeader>
        {revokeError && <p role="alert" className="text-sm text-destructive">{revokeError}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={revoke.isPending}><FrenchText text={"Cancel"} /></AlertDialogCancel>
          <Button variant="destructive" disabled={revoke.isPending} onClick={() => { if (revokeInvite) revoke.mutate(revokeInvite); }}>{revoke.isPending ? frenchCopy("Revoking…") : frenchCopy("Revoke invitation")}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <AlertDialog open={enabled && Boolean(pending)} onOpenChange={open => { if (!open && !mutation.isPending) { setPending(null); setActionError(''); } }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{pending?.role ? frenchCopy("Change member role?") : frenchCopy("Remove studio member?")}</AlertDialogTitle>
          <AlertDialogDescription>{pending?.role ? <><FrenchText text={"Change"} /> {pending.member.name} <FrenchText text={"from"} /> <span className="capitalize">{pending.member.role}</span> <FrenchText text={"to"} /> <span className="capitalize">{pending.role}</span> <FrenchText text={"in"} /> {data?.studio.name}<FrenchText text={"? This changes their studio permissions, not their platform role."} /></> : <><FrenchText text={"Remove"} /> {pending?.member.name} <FrenchText text={"from"} /> {data?.studio.name}<FrenchText text={"? They will lose membership access to this studio. Their account and studio records will not be deleted."} /></>}</AlertDialogDescription>
        </AlertDialogHeader>
        {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}><FrenchText text={"Cancel"} /></AlertDialogCancel>
          <Button variant={pending?.role ? "default" : "destructive"} disabled={mutation.isPending} onClick={() => { if (pending) mutation.mutate(pending); }}>{mutation.isPending ? frenchCopy("Saving…") : pending?.role ? frenchCopy("Confirm role change") : frenchCopy("Remove member")}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}