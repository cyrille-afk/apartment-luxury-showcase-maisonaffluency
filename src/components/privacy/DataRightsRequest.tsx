import { useEffect, useState } from "react";
import { useSearchParams } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";

type RequestType = "access" | "portability" | "erasure" | "rectification" | "restriction";

const OPTIONS: { value: RequestType; label: string; labelFr: string }[] = [
  { value: "access", label: "A copy of my data (access)", labelFr: "Une copie de mes données (accès)" },
  { value: "portability", label: "My data in a portable file", labelFr: "Mes données dans un fichier portable" },
  { value: "rectification", label: "Correct my data", labelFr: "Corriger mes données" },
  { value: "restriction", label: "Restrict processing of my data", labelFr: "Limiter le traitement de mes données" },
  { value: "erasure", label: "Erase my data", labelFr: "Effacer mes données" },
];

/**
 * Formal GDPR / PDPA data-rights intake. Requests are recorded server-side
 * with a statutory 30-day deadline; nothing is released until the requester
 * confirms control of the email address.
 */
const DataRightsRequest = () => {
  const [params, setParams] = useSearchParams();
  const { language } = usePublicLanguage();
  const isFrench = language === "fr";
  const [email, setEmail] = useState("");
  const [requestType, setRequestType] = useState<RequestType>("access");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  // Confirmation link from the verification email: /privacy?dsar=…&token=…
  useEffect(() => {
    const id = params.get("dsar");
    const token = params.get("token");
    if (!id || !token) return;
    (async () => {
      const { data, error } = await supabase.functions.invoke("data-subject-request", {
        body: { action: "verify", id, token },
      });
      if (error || (data as { error?: string })?.error) {
        toast.error(isFrench ? "Ce lien de confirmation n’est plus valide." : "That confirmation link is no longer valid.");
      } else {
        setConfirmed(true);
        toast.success(isFrench ? "Demande confirmée. Nous vous répondrons dans un délai de 30 jours." : "Request confirmed. We will respond within 30 days.");
      }
      params.delete("dsar");
      params.delete("token");
      setParams(params, { replace: true });
    })();
    // The confirmation token is consumed once; only the display language may change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFrench]);

  const submit = async () => {
    if (!email.trim()) return;
    setSubmitting(true);
    const { data, error } = await supabase.functions.invoke("data-subject-request", {
      body: { action: "submit", email, requestType, details },
    });
    setSubmitting(false);
    const failure = error?.message || (data as { error?: string })?.error;
    if (failure) {
      toast.error(isFrench ? "La demande n’a pas pu être envoyée. Veuillez réessayer." : failure);
      return;
    }
    setSubmitted(true);
  };

  if (confirmed || submitted) {
    return (
      <div className="mt-6 rounded-lg border border-border p-6">
        <p className="text-sm text-foreground">
          {confirmed
            ? isFrench
              ? "Votre demande est confirmée et enregistrée. Notre service de conformité vous répondra dans un délai de 30 jours."
              : "Your request is confirmed and recorded. Our compliance desk will respond within 30 days."
            : isFrench
              ? "Consultez votre messagerie : nous vous avons envoyé un lien de confirmation. Votre demande commence dès que vous l’avez confirmée."
              : "Check your inbox — we have sent a confirmation link. Your request starts once you confirm it."}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-lg border border-border p-6 space-y-4">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
        {isFrench ? "Exercer vos droits relatifs aux données" : "Exercise your data rights"}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={isFrench ? "Votre adresse e-mail" : "Your email address"}
          aria-label={isFrench ? "Votre adresse e-mail" : "Your email address"}
        />
        <Select value={requestType} onValueChange={(v) => setRequestType(v as RequestType)}>
          <SelectTrigger aria-label={isFrench ? "Type de demande" : "Request type"}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {isFrench ? o.labelFr : o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Textarea
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        placeholder={isFrench ? "Tout élément pouvant nous aider à retrouver vos données (facultatif)" : "Anything that helps us find your records (optional)"}
        rows={3}
      />
      <Button onClick={submit} disabled={submitting || !email.trim()} className="tracking-wider">
        {submitting ? (isFrench ? "Envoi…" : "Sending…") : (isFrench ? "Envoyer la demande" : "Submit request")}
      </Button>
      <p className="text-xs text-muted-foreground">
        {isFrench
          ? "Nous vous envoyons d’abord un lien de confirmation par e-mail. Aucune donnée n’est communiquée ni effacée avant que vous n’ayez confirmé l’adresse et qu’un membre de notre service de conformité n’ait vérifié votre identité."
          : "We email a confirmation link first. No data is released or erased until you confirm the address and a member of our compliance desk verifies your identity."}
      </p>
    </div>
  );
};

export default DataRightsRequest;
