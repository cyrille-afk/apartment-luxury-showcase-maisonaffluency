import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, MessageSquare, Send, Undo2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { copyTextToClipboard } from "@/lib/clipboard";
import { commentsFor, makerInviteState, openMakerComments, validMakerComment } from "@/lib/makerPreview";

type Invite = { id: string; email: string; status: string; expires_at: string; last_seen_at: string | null; created_at: string };
type Comment = { id: string; pick_id: string | null; author_email: string; from_staff: boolean; body: string; resolved: boolean; created_at: string };
type PieceName = { id: string; title: string };

// Links must point at the public site: the preview origin is not reachable by guests.
const shareOrigin = () =>
  typeof window !== "undefined" && (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
    ? window.location.origin : "https://www.maisonaffluency.com";
const day = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const emailPattern = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const eyebrow = "font-body text-[10px] uppercase tracking-[0.18em] text-muted-foreground";

/** Admin-only: invite a maker's team to a private, price-free preview of their page and read their comments. */
export default function MakerPreviewShare({ designerId, designerSlug, designerName }: { designerId: string; designerSlug: string; designerName: string }) {
  const [open, setOpen] = useState(false);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [pieces, setPieces] = useState<PieceName[]>([]);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  // The address names the maker only: it opens nothing without an invited email and its emailed code.
  const link = `${shareOrigin()}/shared/maker/${designerSlug}`;
  const [replyTo, setReplyTo] = useState<string | null | undefined>(undefined);
  const [reply, setReply] = useState("");
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(async () => {
    const [inviteRows, commentRows, pieceRows] = await Promise.all([
      supabase.from("maker_preview_invites").select("id, email, status, expires_at, last_seen_at, created_at").eq("designer_id", designerId).order("created_at", { ascending: false }),
      supabase.from("maker_preview_comments").select("id, pick_id, author_email, from_staff, body, resolved_at, created_at").eq("designer_id", designerId).order("created_at"),
      supabase.from("designer_curator_picks").select("id, title").eq("designer_id", designerId).order("sort_order"),
    ]);
    setLoadError(!!(inviteRows.error || commentRows.error || pieceRows.error));
    setInvites((inviteRows.data ?? []) as Invite[]);
    setComments((commentRows.data ?? []).map(row => ({ ...row, resolved: !!row.resolved_at })));
    setPieces((pieceRows.data ?? []).map(row => ({ id: row.id, title: (row.title ?? "").trim() })));
  }, [designerId]);
  useEffect(() => { void load(); }, [load]);

  const invite = async () => {
    const address = email.trim().toLowerCase();
    if (sending) return;
    if (!emailPattern.test(address)) { setFeedback({ ok: false, text: "Enter a valid email address." }); return; }
    setSending(true); setFeedback(null);
    const { data, error } = await supabase.rpc("create_maker_preview_invite", { _designer_id: designerId, _email: address });
    if (error || !data) { setSending(false); setFeedback({ ok: false, text: "The invitation could not be created. Please try again." }); return; }
    const { id, token } = data as { id: string; token: string };
    const { error: mailError } = await supabase.functions.invoke("send-transactional-email", {
      body: { templateName: "maker-preview-invite", recipientEmail: address, idempotencyKey: `maker-preview-invite-${id}`, templateData: { token } },
    });
    setSending(false); setEmail("");
    setFeedback(mailError
      ? { ok: false, text: `Invitation created for ${address}, but the email could not be sent. Copy the link below and send it to them yourself.` }
      : { ok: true, text: `Invitation sent to ${address}.` });
    void load();
  };

  const endAccess = async (id: string) => {
    const { error } = await supabase.from("maker_preview_invites").update({ status: "revoked" }).eq("id", id);
    if (error) setFeedback({ ok: false, text: "Access could not be ended. Please try again." });
    void load();
  };
  const setDone = async (comment: Comment) => {
    const { error } = await supabase.from("maker_preview_comments").update({ resolved_at: comment.resolved ? null : new Date().toISOString() }).eq("id", comment.id);
    if (error) setFeedback({ ok: false, text: "The comment could not be updated. Please try again." });
    void load();
  };
  const sendReply = async () => {
    if (replyTo === undefined || !validMakerComment(reply)) return;
    const { error } = await supabase.from("maker_preview_comments").insert({ designer_id: designerId, pick_id: replyTo, author_email: "Maison Affluency", from_staff: true, body: reply.trim() });
    if (error) { setFeedback({ ok: false, text: "The reply could not be saved. Please try again." }); return; }
    setReply(""); setReplyTo(undefined);
    void load();
  };

  const groups = useMemo(() => {
    const keys: (string | null)[] = [null, ...pieces.map(piece => piece.id)];
    return keys.map(key => ({ key, title: key ? pieces.find(piece => piece.id === key)?.title ?? "Piece" : "The page as a whole", items: commentsFor(comments, key) }))
      .filter(group => group.items.length > 0);
  }, [comments, pieces]);
  const waiting = openMakerComments(comments);

  return (
    <>
      <Button variant="outline" size="sm" className="rounded-none" onClick={() => { setOpen(true); void load(); }}>
        <MessageSquare className="h-3.5 w-3.5" /> Maker preview{waiting > 0 ? ` · ${waiting}` : ""}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-y-auto bg-background text-foreground sm:max-w-xl">
          <div className="border-b border-border pb-5 pr-10">
            <SheetTitle className="font-display text-2xl font-normal">Maker preview</SheetTitle>
            <SheetDescription className="font-body text-xs">Invite the {designerName} team to a private view of their profile and pieces, without prices. They can comment on the page or on any piece. They confirm their email with a code, and access lasts 30 days.</SheetDescription>
          </div>

          <section className="space-y-3 border-b border-border py-6">
            <Label htmlFor="maker-preview-email" className={eyebrow}>Invite by email</Label>
            <div className="flex gap-2">
              <Input id="maker-preview-email" type="email" value={email} maxLength={255} disabled={sending} placeholder="name@example.com" className="rounded-none"
                onChange={event => { setEmail(event.target.value); setFeedback(null); }} onKeyDown={event => { if (event.key === "Enter") void invite(); }} />
              <Button className="rounded-none" disabled={sending || !email.trim()} onClick={() => void invite()}><Send className="h-3.5 w-3.5" />{sending ? "Sending…" : "Send"}</Button>
            </div>
            <p role={feedback?.ok ? "status" : "alert"} className={`min-h-5 font-body text-xs ${feedback?.ok ? "text-muted-foreground" : "text-destructive"}`}>{feedback?.text ?? (loadError ? "Invitations and comments could not be loaded." : "")}</p>
            <div className="flex items-center gap-2">
              <Input readOnly value={link} aria-label="Private preview link" className="rounded-none font-body text-xs text-muted-foreground" />
              <Button variant="outline" className="rounded-none whitespace-nowrap" onClick={() => void copyTextToClipboard(link)}><Copy className="h-3.5 w-3.5" /> Copy link</Button>
            </div>
            <p className="font-body text-[11px] text-muted-foreground">Only invited emails can open this link, after entering a 6-digit code we email them.</p>
          </section>

          <section className="border-b border-border py-6">
            <h3 className={eyebrow}>Invitations</h3>
            {invites.length === 0 ? <p className="mt-3 font-body text-sm text-muted-foreground">Nobody has been invited yet.</p> : <ul className="mt-3 divide-y divide-border">
              {invites.map(item => {
                const state = makerInviteState(item);
                return <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-body text-sm">{item.email}</p>
                    <p className="font-body text-[11px] text-muted-foreground">
                      {state === "active" ? `Active until ${day(item.expires_at)}` : state === "expired" ? "Expired" : "Access ended"} · {item.last_seen_at ? `last opened ${day(item.last_seen_at)}` : "not opened yet"}
                    </p>
                  </div>
                  {state === "active" && <Button variant="outline" size="sm" className="rounded-none" onClick={() => void endAccess(item.id)}>End access</Button>}
                </li>;
              })}
            </ul>}
          </section>

          <section className="py-6">
            <h3 className={eyebrow}>Comments{waiting > 0 ? ` · ${waiting} to review` : ""}</h3>
            {groups.length === 0 ? <p className="mt-3 font-body text-sm text-muted-foreground">No comments yet.</p> : <div className="mt-4 space-y-7">
              {groups.map(group => <div key={group.key ?? "page"}>
                <p className="font-display text-base">{group.title}</p>
                <ul className="mt-2 space-y-3">
                  {group.items.map(comment => <li key={comment.id} className={`border-l-2 pl-4 ${comment.resolved ? "border-border opacity-60" : "border-foreground"}`}>
                    <p className="font-body text-[11px] text-muted-foreground">{comment.from_staff ? "Maison Affluency" : comment.author_email} · {day(comment.created_at)}{comment.resolved ? " · Done" : ""}</p>
                    <p className="mt-1 whitespace-pre-wrap font-body text-sm leading-relaxed">{comment.body}</p>
                    {!comment.from_staff && <button type="button" onClick={() => void setDone(comment)} className="mt-1.5 inline-flex items-center gap-1 font-body text-[11px] underline underline-offset-4">
                      {comment.resolved ? <><Undo2 className="h-3 w-3" /> Reopen</> : <><Check className="h-3 w-3" /> Mark as done</>}
                    </button>}
                  </li>)}
                </ul>
                {replyTo === group.key ? <div className="mt-3 space-y-2">
                  <Textarea aria-label={`Reply about ${group.title}`} value={reply} maxLength={2000} onChange={event => setReply(event.target.value)} className="min-h-20 rounded-none font-body text-sm" />
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" className="rounded-none" onClick={() => { setReplyTo(undefined); setReply(""); }}>Cancel</Button>
                    <Button size="sm" className="rounded-none" disabled={!validMakerComment(reply)} onClick={() => void sendReply()}>Send reply</Button>
                  </div>
                </div> : <button type="button" onClick={() => { setReplyTo(group.key); setReply(""); }} className="mt-3 font-body text-[11px] uppercase tracking-[0.18em] underline underline-offset-4">Reply</button>}
              </div>)}
            </div>}
          </section>
        </SheetContent>
      </Sheet>
    </>
  );
}
