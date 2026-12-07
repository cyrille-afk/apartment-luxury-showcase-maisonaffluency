import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
/**
 * LinkedIn Premium Outreach Workspace — same layout as the B2B/Instagram workspaces.
 */
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, Copy, ExternalLink, Linkedin } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { resolveGreeting } from "./InstagramOutreachModal";
import { useAuth } from "@/hooks/useAuth";
import { buildOutreachLink } from "@/lib/outreachLink";

type Props = {
  open: boolean;
  leadId?: string;
  onOpenChange: (open: boolean) => void;
  studioName: string;
  founderName: string | null;
  linkedinUrl: string | null;
  onLaunched?: (hook: "A" | "B" | "C") => void;
};

const buildScript = (tab: "A" | "B" | "C", name: string | null, company: string) => {
  const hi = name ? `Hi ${name},` : "Hi there,";
  if (tab === "C") {
    return `${hi} I sent a formal briefing to your inbox earlier this week regarding your studio's priority trade allocation for the global launch of the Maison Affluency Trade Program. \n\nRecognizing the scale of your current luxury residential and commercial pipelines at ${company}, we wanted to fast-track your design partners with verified international trade credentials. \n\nThe architecture completely streamlines the client presentation barrier: your teams can curate interactive 3D material boards, allow clients to drop live feedback directly on the canvas, and switch on a pristine White-Label Presentation mode—completely embedding your own logo while strictly isolating your internal trade costs and manufacturer data from external guests.\n\nWe have reserved ${company}'s secure access key. Should I pass your onboarding credentials and private sandbox token directly to your chat here?`;
  }
  return tab === "A"
    ? `${hi} beautiful execution on your recent projects. I wanted to reach out as we recently launched the Maison Affluency Trade Program—an enterprise-grade digital sourcing architecture built explicitly to streamline procurement operations for elite firms like ${company}. \n\nWe have aggregated real-time catalog pricing, global manufacturer lead times, and cross-border logistics metrics for premier international artisan design houses into a single, automated ledger to eliminate manual quoting delays and administrative friction. \n\nWe would love to fast-track your studio partners with premium trade status. Would you be open to receiving a secure onboarding credential key to your team's inbox?`
    : `${hi} exceptional portfolio curation. I wanted to briefly introduce the Maison Affluency Trade Program, engineered specifically to elevate client presentation workflows for leading studios like ${company}. \n\nThe architecture allows your team to manage fluid project grids and instantly toggle on a pristine, fully white-labeled Client Presentation Mode. This seamlessly embeds your custom studio logo and assets while completely locking away and protecting your internal trade costs, wholesale margins, and manufacturer data from external guests. \n\nWe would love to set up a private, secure sandbox credential for your design partners. Should I pass an onboarding token to your inbox?`;
};

const LinkedInOutreachModal = ({ open, leadId, onOpenChange, studioName, founderName, linkedinUrl, onLaunched }: Props) => {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const [tab, setTab] = useState<"A" | "B" | "C">("A");
  const [copied, setCopied] = useState(false);
  const { greetingName } = useMemo(() => resolveGreeting(founderName, studioName), [founderName, studioName]);
  const script = useMemo(() => buildScript(tab, greetingName, studioName), [tab, greetingName, studioName]);
  const { user } = useAuth();
  const trackedLink = useMemo(
    () => buildOutreachLink({ channel: "linkedin" as const, hook: tab, agentId: user?.id, leadId }),
    [tab, user?.id, leadId],
  );
  const fullText = `${script}\n\n${trackedLink}`;

  const copy = async () => {
    try { await navigator.clipboard.writeText(fullText); } catch {
      const ta = document.createElement("textarea"); ta.value = fullText; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }
    setCopied(true);
    toast.success(frenchCopy("Personalised message copied to clipboard."));
    window.setTimeout(() => setCopied(false), 2000);
  };

  const launch = () => {
    if (!linkedinUrl) return;
    window.open(linkedinUrl, "_blank", "noopener,noreferrer");
    onLaunched?.(tab);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl"><FrenchText text={"Maison Affluency — LinkedIn Premium Outreach Workspace"} /></DialogTitle>
          <DialogDescription>{studioName} <FrenchText text={" · LinkedIn Workspace"} /></DialogDescription>
        </DialogHeader>

        <div className="flex gap-2">
          {(["A", "B", "C"] as const).map((v) => (
            <button key={v} type="button" onClick={() => setTab(v)}
              className={`h-9 flex-1 border px-4 text-[10px] uppercase tracking-[0.18em] transition-colors ${
                tab === v ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:bg-muted/40"}`}>
              {v === "A" ? frenchCopy("A · System Speed Hook") : v === "B" ? frenchCopy("B · Revenue Preservation Hook") : frenchCopy("C · Follow-Up")}
            </button>
          ))}
        </div>

        <div className="space-y-2 border border-border bg-muted/20 p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground"><FrenchText text={"Resolved salutation"} /></span>
            <span className={`text-[10px] uppercase tracking-[0.12em] ${greetingName ? "text-emerald-600" : "text-amber-600"}`}>
              {greetingName ? frenchCopy("Personal") : frenchCopy("Generic fallback")}
            </span>
          </div>
          <p className="font-serif text-lg text-foreground">{greetingName ? frenchTemplate("Hi __MA_VALUE_0__,", [greetingName]) : frenchCopy("Hi there,")}</p>
          <p className="text-xs text-muted-foreground">
            {greetingName
              ? frenchTemplate("Greeting will use \"__MA_VALUE_0__\" from the active lead data field.", [greetingName])
              : frenchCopy("No personal first name in the lead's contact field, so the generic greeting is used.")}
          </p>
        </div>

        <div className="whitespace-pre-wrap border border-border bg-muted/20 p-5 text-sm leading-relaxed text-foreground">{fullText}</div>

        <div className="grid gap-2 sm:grid-cols-2">
          <Button type="button" onClick={copy} className="h-11 gap-2">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? frenchCopy("Copied!") : frenchCopy("Copy Message Text")}
          </Button>
          <Button type="button" variant="outline" onClick={launch} disabled={!linkedinUrl} className="h-11 gap-2">
            <Linkedin className="h-4 w-4" />
            {linkedinUrl ? frenchCopy("Launch LinkedIn Profile") : frenchCopy("No LinkedIn URL on file")}
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default LinkedInOutreachModal;
