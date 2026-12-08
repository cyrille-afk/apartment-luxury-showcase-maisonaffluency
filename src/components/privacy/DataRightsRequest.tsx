import { useEffect, useRef, useState } from "react";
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

const OPTIONS: { value: RequestType; label: string; labelFr: string; labelZh: string }[] = [
  { value: "access", label: "A copy of my data (access)", labelFr: "Une copie de mes données (accès)", labelZh: "获取我的数据副本（访问）" },
  { value: "portability", label: "My data in a portable file", labelFr: "Mes données dans un fichier portable", labelZh: "以便携文件格式获取我的数据" },
  { value: "rectification", label: "Correct my data", labelFr: "Corriger mes données", labelZh: "更正我的数据" },
  { value: "restriction", label: "Restrict processing of my data", labelFr: "Limiter le traitement de mes données", labelZh: "限制对我的数据进行处理" },
  { value: "erasure", label: "Erase my data", labelFr: "Effacer mes données", labelZh: "删除我的数据" },
];

/**
 * Formal GDPR / PDPA data-rights intake. Requests are recorded server-side
 * with a statutory 30-day deadline; nothing is released until the requester
 * confirms control of the email address.
 */
const DataRightsRequest = () => {
  const [params, setParams] = useSearchParams();
  const { language, t } = usePublicLanguage();
  const isFrench = language === "fr";
  const isChinese = language === "zh-CN";
  const copy = (english: string, french: string, chinese: string) => isFrench ? french : isChinese ? chinese : t(english);
  const [email, setEmail] = useState("");
  const [requestType, setRequestType] = useState<RequestType>("access");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const verificationStarted = useRef(false);
  const confirmationCopy = useRef(copy);

  useEffect(() => {
    confirmationCopy.current = copy;
  });

  // Confirmation link from the verification email: /privacy?dsar=…&token=…
  useEffect(() => {
    const id = params.get("dsar");
    const token = params.get("token");
    if (!id || !token || verificationStarted.current) return;
    // Claim synchronously, before hydration or Strict Mode can rerun the effect.
    verificationStarted.current = true;
    (async () => {
      const { data, error } = await supabase.functions.invoke("data-subject-request", {
        body: { action: "verify", id, token },
      });
      if (error || (data as { error?: string })?.error) {
        toast.error(confirmationCopy.current("That confirmation link is no longer valid.", "Ce lien de confirmation n’est plus valide.", "该确认链接已失效。"));
      } else {
        setConfirmed(true);
        toast.success(confirmationCopy.current("Request confirmed. We will respond within 30 days.", "Demande confirmée. Nous vous répondrons dans un délai de 30 jours.", "请求已确认。我们将在 30 天内回复。"));
      }
      params.delete("dsar");
      params.delete("token");
      setParams(params, { replace: true });
    })();
    // Language changes update feedback, never restart verification.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  const submit = async () => {
    if (!email.trim()) return;
    setSubmitting(true);
    const { data, error } = await supabase.functions.invoke("data-subject-request", {
      body: { action: "submit", email, requestType, details },
    });
    setSubmitting(false);
    const failure = error?.message || (data as { error?: string })?.error;
    if (failure) {
      toast.error(copy(failure, "La demande n’a pas pu être envoyée. Veuillez réessayer.", "请求无法发送。请重试。"));
      return;
    }
    setSubmitted(true);
  };

  if (confirmed || submitted) {
    return (
      <div className="mt-6 rounded-lg border border-border p-6">
        <p className="text-sm text-foreground">
          {confirmed
            ? copy(
                "Your request is confirmed and recorded. Our compliance desk will respond within 30 days.",
                "Votre demande est confirmée et enregistrée. Notre service de conformité vous répondra dans un délai de 30 jours.",
                "您的请求已确认并记录。我们的合规团队将在 30 天内回复。",
              )
            : copy(
                "Check your inbox — we have sent a confirmation link. Your request starts once you confirm it.",
                "Consultez votre messagerie : nous vous avons envoyé un lien de confirmation. Votre demande commence dès que vous l’avez confirmée.",
                "请查收收件箱——我们已向您发送确认链接。确认后，您的请求即开始处理。",
              )}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-lg border border-border p-6 space-y-4">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
        {copy("Exercise your data rights", "Exercer vos droits relatifs aux données", "行使您的数据权利")}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={copy("Your email address", "Votre adresse e-mail", "您的电子邮箱地址")}
          aria-label={copy("Your email address", "Votre adresse e-mail", "您的电子邮箱地址")}
        />
        <Select value={requestType} onValueChange={(v) => setRequestType(v as RequestType)}>
          <SelectTrigger aria-label={copy("Request type", "Type de demande", "请求类型")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {isFrench ? o.labelFr : isChinese ? o.labelZh : t(o.label)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <Textarea
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        placeholder={copy("Anything that helps us find your records (optional)", "Tout élément pouvant nous aider à retrouver vos données (facultatif)", "任何有助于我们查找您记录的信息（可选）")}
        rows={3}
      />
      <Button onClick={submit} disabled={submitting || !email.trim()} className="tracking-wider">
        {submitting ? copy("Sending…", "Envoi…", "正在发送…") : copy("Submit request", "Envoyer la demande", "提交请求")}
      </Button>
      <p className="text-xs text-muted-foreground">
        {copy(
          "We email a confirmation link first. No data is released or erased until you confirm the address and a member of our compliance desk verifies your identity.",
          "Nous vous envoyons d’abord un lien de confirmation par e-mail. Aucune donnée n’est communiquée ni effacée avant que vous n’ayez confirmé l’adresse et qu’un membre de notre service de conformité n’ait vérifié votre identité.",
          "我们会先通过电子邮件发送确认链接。在您确认邮箱地址且我们的合规团队成员验证您的身份之前，不会披露或删除任何数据。",
        )}
      </p>
    </div>
  );
};

export default DataRightsRequest;
