import { useState } from "react";
import { ArrowUpRight, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import Turnstile from "@/components/Turnstile";
import { supabase } from "@/integrations/supabase/client";
import { categoryUrl } from "@/lib/categorySlugs";
import { CATEGORY_ORDER, SUBCATEGORY_MAP } from "@/lib/productTaxonomy";
import type { ViewingRoomChoice } from "@/lib/viewingRoom";

export function alternativeCollectionUrl(piece: Pick<ViewingRoomChoice, "category" | "subcategory" | "product_name">) {
  const category = CATEGORY_ORDER.find(value => value.toLowerCase() === piece.category?.toLowerCase());
  const subcategory = category ? SUBCATEGORY_MAP[category]?.find(value => value.toLowerCase() === piece.subcategory?.toLowerCase()) : undefined;
  if (category) return `https://www.maisonaffluency.com${categoryUrl(category, subcategory ?? null)}`;
  const name = piece.product_name;
  const fallback = /sofa|armchair|chair|ottoman|bench/i.test(name) ? "Seating" : /table|console/i.test(name) ? "Tables" : /lamp|light|pendant/i.test(name) ? "Lighting" : /rug/i.test(name) ? "Rugs" : /cabinet|sideboard|bookcase|shelf/i.test(name) ? "Storage" : "Décor";
  return `https://www.maisonaffluency.com${categoryUrl(fallback, null)}`;
}

export default function ViewingRoomAlternativeRequest({ piece, residence, developer }: { piece: ViewingRoomChoice; residence: string; developer: string }) {
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [verification, setVerification] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [sent, setSent] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || sent || !verification || !message.trim() || !name.trim() || !email.trim()) return;
    setBusy(true); setFeedback("");
    try {
      const result = await supabase.functions.invoke("send-inquiry", { body: {
        name: name.trim(), email: email.trim(), firm: "", phone: "", profession: "Other",
        subject: `Alternative / Price Quote — ${piece.product_name}`,
        message: `Private Viewing Room: ${developer}\nResidence: ${residence}\nPiece: ${piece.product_name}\n\n${message.trim()}`,
        productName: piece.product_name, source: "contact_form", turnstileToken: verification,
      } });
      if (result.error || result.data?.error || result.data?.success === false) throw new Error("Request failed");
      setSent(true); setFeedback("Your request has been sent to the Maison Affluency advisory team.");
    } catch { setFeedback("Your request couldn’t be sent. Please retry or email concierge@maisonaffluency.com."); }
    finally { setBusy(false); }
  }
  return <div className="space-y-5 border-t border-border pt-5">
    <Button asChild variant="link" className="h-auto justify-start whitespace-normal px-0 text-left"><a href={alternativeCollectionUrl(piece)} target="_blank" rel="noopener noreferrer">Explore the matching collection<ArrowUpRight className="size-4 shrink-0" /></a></Button>
    <form onSubmit={event => void submit(event)} className="space-y-3">
      <label htmlFor="alternative-request" className="block font-display text-lg">Request Alternative / Price Quote</label>
      <Textarea id="alternative-request" value={message} onChange={event => setMessage(event.target.value)} placeholder="A different piece, preferred finish, or a price quote…" maxLength={1200} required disabled={busy || sent} />
      <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1"><label htmlFor="alternative-name" className="text-xs">Your name</label><Input id="alternative-name" autoComplete="name" value={name} onChange={event => setName(event.target.value)} maxLength={100} required disabled={busy || sent} /></div><div className="space-y-1"><label htmlFor="alternative-email" className="text-xs">Email</label><Input id="alternative-email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} maxLength={255} required disabled={busy || sent} /></div></div>
      {!sent && <div className="overflow-x-auto"><Turnstile onVerify={setVerification} onExpire={() => setVerification("")} /></div>}
      <Button type="submit" variant="outline" disabled={busy || sent || !verification || !message.trim() || !name.trim() || !email.trim()}><Send className="size-4" />{busy ? "Sending…" : sent ? "Request Sent" : "Send Request"}</Button>
      {feedback && <p role="status" className="text-sm text-muted-foreground">{feedback}</p>}
    </form>
  </div>;
}