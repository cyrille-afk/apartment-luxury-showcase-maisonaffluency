import { useCallback, useEffect, useMemo, useState } from "react";
import { MessageSquare } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate, useParams } from "@/lib/router-compat";
import { Input } from "@/components/ui/input";
import { addMakerPreviewComment, legacyMakerPreviewSlug, readMakerPreview, requestMakerPreviewCode, verifyMakerPreviewCode } from "@/lib/makerPreviewAccess.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import EditorialBiographyColumns from "@/components/EditorialBiographyColumns";
import { MAKER_COMMENT_MAX, isLegacyMakerPreviewToken, biographyParagraphs, commentsFor, validMakerComment, type MakerPreviewComment } from "@/lib/makerPreview";

type Variant = { label: string | null; base: string | null; top: string | null };
type Piece = {
  id: string; title: string; subtitle: string | null; category: string | null; subcategory: string | null;
  materials: string | null; materials_description: string | null; dimensions: string | null; description: string | null;
  edition: string | null; lead_time: string | null; origin: string | null;
  image_url: string | null; hover_image_url: string | null; gallery_images: string[]; variants: Variant[];
};
type Preview = {
  viewer_email: string; expires_at: string;
  designer: { name: string; specialty: string | null; biography: string | null; image_url: string | null; hero_image_url: string | null } | null;
  pieces: Piece[]; comments: MakerPreviewComment[];
};

const day = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const eyebrow = "font-body text-[10px] uppercase tracking-[0.2em] text-muted-foreground";

function Thread({ comments, onSend, label }: { comments: MakerPreviewComment[]; onSend: (body: string) => Promise<boolean>; label: string }) {
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const submit = async () => {
    if (sending || !validMakerComment(body)) return;
    setSending(true); setError("");
    const ok = await onSend(body.trim());
    setSending(false);
    if (ok) setBody(""); else setError("Your comment could not be saved. Please try again.");
  };
  return (
    <div className="space-y-4">
      {comments.length > 0 && <ul className="space-y-3">
        {comments.map(comment => <li key={comment.id} className="border-l-2 border-border pl-4">
          <p className="font-body text-[11px] text-muted-foreground">
            {comment.from_staff ? "Maison Affluency" : comment.author_email} · {day(comment.created_at)}{comment.resolved ? " · Done" : ""}
          </p>
          <p className="mt-1 whitespace-pre-wrap font-body text-sm leading-relaxed text-foreground">{comment.body}</p>
        </li>)}
      </ul>}
      <div className="space-y-2">
        <Textarea aria-label={label} value={body} maxLength={MAKER_COMMENT_MAX} disabled={sending} onChange={event => setBody(event.target.value)}
          placeholder="What should we change or improve?" className="min-h-24 rounded-none font-body text-sm" />
        <div className="flex items-center justify-between gap-3">
          <p role="alert" className="min-h-4 font-body text-xs text-destructive">{error}</p>
          <Button onClick={() => void submit()} disabled={sending || !validMakerComment(body)} className="rounded-none">{sending ? "Sending…" : "Add comment"}</Button>
        </div>
      </div>
    </div>
  );
}

/** Email + emailed 6-digit code; the verified session is kept in an HttpOnly cookie by the server. */
function AccessGate({ slug, onVerified }: { slug: string; onVerified: () => void }) {
  const requestCode = useServerFn(requestMakerPreviewCode);
  const verifyCode = useServerFn(verifyMakerPreviewCode);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    // Browser autofill can fill the field without firing onChange.
    const address = (event.currentTarget.querySelector<HTMLInputElement>('input[type="email"]')?.value || email).trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address) || address.length > 255) { setError("Enter a valid email address."); return; }
    if (step === "code" && !/^\d{6}$/.test(code)) { setError("Enter the 6-digit code from the email."); return; }
    setBusy(true); setError(""); setEmail(address);
    try {
      if (step === "email") { await requestCode({ data: { slug, email: address } }); setStep("code"); }
      else {
        const result = await verifyCode({ data: { slug, email: address, code } });
        if (result.ok) { onVerified(); return; }
        setError("That code is incorrect or has expired. Check it, or request a new one.");
      }
    } catch { setError(step === "email" ? "We could not send a code. Please try again in a moment." : "We could not check the code. Please try again."); }
    setBusy(false);
  };

  return (
    <main className="grid min-h-screen place-items-center bg-background px-6">
      <form onSubmit={event => void submit(event)} className="w-full max-w-sm text-center" noValidate>
        <p className={eyebrow}>Maison Affluency · Private preview</p>
        <h1 className="mt-3 font-display text-2xl font-normal text-foreground">{step === "email" ? "Verify your email" : "Enter your code"}</h1>
        <p className="mt-2 font-body text-sm leading-relaxed text-muted-foreground">
          {step === "email" ? "Enter the email address your invitation was sent to. We will email you a 6-digit code." : `If ${email} was invited, a 6-digit code is on its way. It expires in 10 minutes.`}
        </p>
        <div className="mt-6 space-y-3">
          {step === "email"
            ? <Input type="email" name="email" aria-label="Email address" value={email} maxLength={255} autoComplete="email" autoFocus placeholder="name@example.com" className="rounded-none"
                onChange={event => { setEmail(event.target.value); setError(""); }} />
            : <Input inputMode="numeric" aria-label="6-digit code" value={code} autoComplete="one-time-code" autoFocus placeholder="000000" className="rounded-none text-center tracking-[0.5em]"
                onChange={event => { setCode(event.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }} />}
          <p role="alert" className="min-h-4 font-body text-xs text-destructive">{error}</p>
          <Button type="submit" disabled={busy} className="w-full rounded-none">{busy ? "Please wait…" : step === "email" ? "Send code" : "Open preview"}</Button>
          {step === "code" && <button type="button" className="w-full font-body text-xs text-muted-foreground underline underline-offset-4" onClick={() => { setStep("email"); setCode(""); setError(""); }}>Use a different email or resend the code</button>}
        </div>
      </form>
    </main>
  );
}

export default function SharedMakerPreview() {
  // The address segment is the maker's readable name; earlier emails carried a long invitation token instead.
  const { token: slug = "" } = useParams();
  const navigate = useNavigate();
  const readPreview = useServerFn(readMakerPreview);
  const addComment = useServerFn(addMakerPreviewComment);
  const legacySlug = useServerFn(legacyMakerPreviewSlug);
  const [reload, setReload] = useState(0);
  // undefined = loading, null = needs the email code, false = old link that no longer resolves.
  const [data, setData] = useState<Preview | null | false | undefined>(undefined);
  const [openId, setOpenId] = useState<string | null>(null);
  const [photo, setPhoto] = useState(0);
  const [fullBio, setFullBio] = useState(false);

  useEffect(() => {
    let active = true;
    setData(undefined);
    if (isLegacyMakerPreviewToken(slug)) {
      void legacySlug({ data: { token: slug } }).then(found => {
        if (!active) return;
        if (found) navigate(`/shared/maker/${found}`, { replace: true }); else setData(false);
      }).catch(() => { if (active) setData(false); });
    } else {
      void readPreview({ data: { slug } }).then(result => { if (active) setData((result as Preview | null) ?? null); })
        .catch(() => { if (active) setData(null); });
    }
    return () => { active = false; };
  }, [slug, reload, legacySlug, readPreview, navigate]);

  const send = useCallback(async (pieceId: string | null, body: string) => {
    try {
      const saved = await addComment({ data: { slug, pieceId, body } });
      if (!saved) return false;
      setData(current => current ? { ...current, comments: [...current.comments, saved as MakerPreviewComment] } : current);
      return true;
    } catch { return false; }
  }, [slug, addComment]);

  const piece = useMemo(() => (data ? data.pieces.find(item => item.id === openId) : null) ?? null, [data, openId]);
  const photos = useMemo(() => piece ? Array.from(new Set([piece.image_url, piece.hover_image_url, ...piece.gallery_images].filter((url): url is string => !!url))) : [], [piece]);

  if (data === undefined) return <main className="grid min-h-screen place-items-center bg-background"><p className={eyebrow}>Loading private preview…</p></main>;
  if (data === null) return <AccessGate slug={slug} onVerified={() => setReload(value => value + 1)} />;
  if (!data || !data.designer) return (
    <main className="grid min-h-screen place-items-center bg-background px-6 text-center">
      <div className="max-w-md space-y-3">
        <p className={eyebrow}>Maison Affluency</p>
        <h1 className="font-display text-2xl font-normal text-foreground">This private preview is no longer available</h1>
        <p className="font-body text-sm leading-relaxed text-muted-foreground">This link has expired or access has ended. Please ask your Maison Affluency contact for a new invitation.</p>
      </div>
    </main>
  );

  const { designer } = data;
  const bio = biographyParagraphs(designer.biography);
  const bioBlockCount = (designer.biography ?? "").split(/\n\s*\n/).filter(block => block.trim()).length;
  const canExpandBio = bio.length > 2 || bioBlockCount > bio.length;
  const cover = designer.hero_image_url || designer.image_url;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-6 py-4 md:px-10">
        <p className="font-display text-sm uppercase tracking-[0.25em]">Maison Affluency</p>
        <p className={eyebrow}>Private preview · {data.viewer_email}</p>
      </header>

      <section className="mx-auto max-w-6xl px-6 py-10 md:px-10 md:py-14">
        <p className={eyebrow}>Trade Program · Maker page</p>
        <h1 className="mt-2 font-display text-3xl font-normal md:text-4xl">{designer.name}</h1>
        {designer.specialty && <p className="mt-2 font-body text-sm italic text-muted-foreground">{designer.specialty}</p>}
        {fullBio ? (
          <EditorialBiographyColumns
            biography={designer.biography || ""}
            designerName={designer.name}
            containerClassName="w-full pt-0"
            closePortraitLabel="Show less"
            onClosePortrait={() => setFullBio(false)}
          />
        ) : (
          <div className="mt-8 grid gap-8 md:grid-cols-2">
            {cover && <img src={cover} alt={designer.name} className="aspect-[4/3] w-full bg-muted object-cover"
              onError={event => { const fallback = designer.image_url; if (fallback && event.currentTarget.src !== fallback) event.currentTarget.src = fallback; }} />}
            <div className="space-y-4">
              {bio.slice(0, 2).map((paragraph, index) => <p key={index} className="font-body text-sm leading-[1.85] text-foreground/80">{paragraph}</p>)}
              {canExpandBio && <button type="button" onClick={() => setFullBio(true)} className="font-body text-[11px] uppercase tracking-[0.2em] underline underline-offset-4">Read the full biography</button>}
            </div>
          </div>
        )}
      </section>

      <section className="border-y border-border bg-muted/40">
        <div className="mx-auto max-w-6xl px-6 py-10 md:px-10">
          <h2 className="font-display text-xl font-normal">Comments on the page</h2>
          <p className="mb-6 mt-1 max-w-2xl font-body text-sm text-muted-foreground">Leave general notes here on the biography, photographs or presentation. To comment on one piece, open it below. Everyone invited to this preview and the Maison Affluency team can read the comments.</p>
          <div className="max-w-2xl"><Thread comments={commentsFor(data.comments, null)} onSend={body => send(null, body)} label="Comment on the page" /></div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 py-10 md:px-10 md:py-14">
        <h2 className="font-display text-xl font-normal">The collection</h2>
        <p className={`mt-1 ${eyebrow}`}>{data.pieces.length} {data.pieces.length === 1 ? "piece" : "pieces"}</p>
        <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
          {data.pieces.map(item => {
            const count = commentsFor(data.comments, item.id).length;
            return <li key={item.id}>
              <button type="button" onClick={() => { setPhoto(0); setOpenId(item.id); }} className="group block w-full text-left">
                <span className="relative block aspect-square bg-muted">
                  {item.image_url && <img src={item.image_url} alt={item.title} loading="lazy" className="h-full w-full object-contain transition-opacity group-hover:opacity-90" />}
                  {count > 0 && <span className="absolute right-2 top-2 flex items-center gap-1 bg-foreground px-2 py-1 font-body text-[10px] text-background"><MessageSquare className="h-3 w-3" />{count}</span>}
                </span>
                <span className="mt-3 block font-display text-sm text-foreground">{item.title}</span>
                <span className="mt-0.5 block font-body text-[11px] text-muted-foreground">{[item.category, item.edition].filter(Boolean).join(" · ")}</span>
                <span className="mt-2 block font-body text-[10px] uppercase tracking-[0.18em] text-foreground underline-offset-4 group-hover:underline">{count > 0 ? "View & comment" : "Open & comment"}</span>
              </button>
            </li>;
          })}
        </ul>
      </section>

      <footer className="border-t border-border px-6 py-6 text-center md:px-10">
        <p className={eyebrow}>Private preview · access until {day(data.expires_at)}</p>
      </footer>

      <Dialog open={!!piece} onOpenChange={open => { if (!open) setOpenId(null); }}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto rounded-none">
          {piece && <div className="grid gap-8 md:grid-cols-2">
            <div>
              <div className="aspect-square bg-muted">{photos[photo] && <img src={photos[photo]} alt={piece.title} className="h-full w-full object-contain" />}</div>
              {photos.length > 1 && <div className="mt-2 flex flex-wrap gap-2">
                {photos.map((url, index) => <button key={url} type="button" aria-label={`Photo ${index + 1}`} aria-pressed={index === photo} onClick={() => setPhoto(index)}
                  className={`h-14 w-14 bg-muted ${index === photo ? "ring-1 ring-foreground" : "opacity-70 hover:opacity-100"}`}><img src={url} alt="" loading="lazy" className="h-full w-full object-cover" /></button>)}
              </div>}
            </div>
            <div className="space-y-5">
              <div>
                <DialogTitle className="font-display text-2xl font-normal">{piece.title}</DialogTitle>
                <DialogDescription className="mt-1 font-body text-xs text-muted-foreground">{[piece.subtitle, piece.category, piece.subcategory].filter(Boolean).join(" · ") || designer.name}</DialogDescription>
              </div>
              <dl className="space-y-1.5 font-body text-sm">
                {([["Edition", piece.edition], ["Dimensions", piece.dimensions], ["Materials", piece.materials_description || piece.materials], ["Lead time", piece.lead_time], ["Origin", piece.origin]] as const)
                  .filter(([, value]) => !!value).map(([name, value]) => <div key={name} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3"><dt className="text-muted-foreground">{name}</dt><dd>{value}</dd></div>)}
              </dl>
              {piece.variants.length > 0 && <div>
                <p className={eyebrow}>Sizes and finishes shown</p>
                <ul className="mt-2 space-y-1 font-body text-xs text-foreground/80">
                  {piece.variants.map((variant, index) => <li key={index}>{[variant.label, variant.base, variant.top].map(part => part?.trim()).filter(Boolean).join(" · ")}</li>)}
                </ul>
              </div>}
              {piece.description && <p className="whitespace-pre-wrap font-body text-sm leading-relaxed text-foreground/80">{piece.description.replace(/<[^>]*>/g, "")}</p>}
              <div className="border-t border-border pt-5">
                <p className={`mb-3 ${eyebrow}`}>Comments on this piece</p>
                <Thread key={piece.id} comments={commentsFor(data.comments, piece.id)} onSend={body => send(piece.id, body)} label={`Comment on ${piece.title}`} />
              </div>
            </div>
          </div>}
        </DialogContent>
      </Dialog>
    </main>
  );
}
