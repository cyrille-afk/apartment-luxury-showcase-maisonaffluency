import { useFrenchCopy, useFrenchTemplate } from "@/components/FrenchText";
import { usePublicLanguage } from "@/contexts/PublicLanguageValue";
import { useState } from "react";
import { ArrowUpRight, CheckCircle2, RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import Turnstile from "@/components/Turnstile";
import { categoryUrl } from "@/lib/categorySlugs";
import { CATEGORY_ORDER, SUBCATEGORY_MAP } from "@/lib/productTaxonomy";
import { submitViewingRoomAlternativeRequest } from "@/lib/viewingRoomInquiry.functions";
import type { ViewingRoomChoice } from "@/lib/viewingRoom";

export function alternativeCollectionUrl(piece: Pick<ViewingRoomChoice, "category" | "subcategory" | "product_name">) {
  const category = CATEGORY_ORDER.find(value => value.toLowerCase() === piece.category?.toLowerCase());
  const subcategory = category ? SUBCATEGORY_MAP[category]?.find(value => value.toLowerCase() === piece.subcategory?.toLowerCase()) : undefined;
  if (category) return `https://www.maisonaffluency.com${categoryUrl(category, subcategory ?? null)}`;
  const name = piece.product_name;
  const fallback = /sofa|armchair|chair|ottoman|bench/i.test(name) ? "Seating" : /table|console/i.test(name) ? "Tables" : /lamp|light|pendant/i.test(name) ? "Lighting" : /rug/i.test(name) ? "Rugs" : /cabinet|sideboard|bookcase|shelf/i.test(name) ? "Storage" : "Décor";
  return `https://www.maisonaffluency.com${categoryUrl(fallback, null)}`;
}

type Props = { token: string; packageId: string; piece: ViewingRoomChoice; residence: string; developer: string };
export default function ViewingRoomAlternativeRequest({ token, packageId, piece, residence, developer }: Props) {
  const { language } = usePublicLanguage();
  const frenchCopy = useFrenchCopy();
  const frenchTemplate = useFrenchTemplate();
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [verification, setVerification] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [confirmation, setConfirmation] = useState<{ message: string; advisorNotified: boolean } | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || confirmation || !verification || !message.trim() || !name.trim() || !email.trim()) return;
    setBusy(true); setFeedback("");
    try {
      const result = await submitViewingRoomAlternativeRequest({ data: {
        token, packageId, pieceId: piece.id,
        name: name.trim(), email: email.trim(), message: message.trim(), turnstileToken: verification,
      } });
      setConfirmation({ message: message.trim(), advisorNotified: result.advisorNotified });
    } catch { setFeedback(frenchCopy("Your request couldn’t be sent. Please retry or email concierge@maisonaffluency.com.")); }
    finally { setBusy(false); }
  }

  return <div className="space-y-5 border-t border-border pt-5">
    <Button asChild variant="link" className="h-auto justify-start whitespace-normal px-0 text-left"><a href={alternativeCollectionUrl(piece)} target="_blank" rel="noopener noreferrer">{frenchCopy("Explore the matching collection")}<ArrowUpRight className="size-4 shrink-0" /></a></Button>
    {confirmation ? <section aria-label={frenchCopy("Request confirmation")} className="space-y-4 border border-border bg-muted/30 p-5" role="status">
      <CheckCircle2 className="size-6 text-foreground" strokeWidth={1.5} />
      <div><h3 className="font-display text-xl">{frenchCopy("Request sent")}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{confirmation.advisorNotified
        ? frenchCopy("Your advisor has been notified with the selected piece and your request details.")
        : frenchCopy("Your request is saved with our advisory team. The direct advisor notification is delayed; the concierge team has received it.")}</p></div>
      <dl className="space-y-2 border-y border-border py-4 text-sm">
        <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3"><dt className="text-muted-foreground">{frenchCopy("Piece")}</dt><dd>{piece.product_name}</dd></div>
        <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3"><dt className="text-muted-foreground">{frenchCopy("Residence")}</dt><dd>{residence}</dd></div>
        <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3"><dt className="text-muted-foreground">{frenchCopy("Request")}</dt><dd className="whitespace-pre-wrap break-words">{confirmation.message}</dd></div>
      </dl>
      <p className="text-xs text-muted-foreground">{developer} · {frenchTemplate("Reply-to email: __MA_VALUE_0__", [email])}</p>
      <Button variant="outline" onClick={() => { setConfirmation(null); setMessage(""); setVerification(""); setFeedback(""); }}><RotateCcw className="size-4" />{frenchCopy("Send another request")}</Button>
    </section> : <form onSubmit={event => void submit(event)} className="space-y-3">
      <label htmlFor="alternative-request" className="block font-display text-lg">{frenchCopy("Request Alternative / Price Quote")}</label>
      <Textarea id="alternative-request" value={message} onChange={event => setMessage(event.target.value)} placeholder={frenchCopy("A different piece, preferred finish, or a price quote…")} maxLength={1200} required disabled={busy} />
      <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><label htmlFor="alternative-name" className="text-xs">{frenchCopy("Your name")}</label><Input id="alternative-name" autoComplete="name" value={name} onChange={event => setName(event.target.value)} maxLength={100} required disabled={busy} /></div><div className="space-y-1"><label htmlFor="alternative-email" className="text-xs">{frenchCopy("Email")}</label><Input id="alternative-email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} maxLength={255} required disabled={busy} /></div></div>
      <div className="overflow-x-auto"><Turnstile onVerify={setVerification} onExpire={() => setVerification("")} {...(language === "fr" ? { language: "fr" as const } : {})} /></div>
      <Button type="submit" variant="outline" disabled={busy || !verification || !message.trim() || !name.trim() || !email.trim()}><Send className="size-4" />{busy ? frenchCopy("Sending…") : frenchCopy("Send Request")}</Button>
      {feedback && <p role="status" className="text-sm text-muted-foreground">{feedback}</p>}
    </form>}
  </div>;
}
