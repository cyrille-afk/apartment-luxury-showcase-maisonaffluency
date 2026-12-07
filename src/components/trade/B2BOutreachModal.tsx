import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
/**
 * B2B Outreach Acquisition Workspace — same layout as the Instagram workspace,
 * with AI-procurement and white-label hooks.
 */
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, Copy, ExternalLink, Instagram, Linkedin } from "lucide-react";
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
  instagramHandle: string | null;
  linkedinUrl: string | null;
  onInstagramLaunched?: (hook: "A" | "B") => void;
};

const buildScript = (tab: "A" | "B", name: string | null, company: string) => {
  const hi = name ? `Hi ${name},` : "Hi there,";
  return tab === "A"
    ? `${hi} beautiful execution on your recent projects. We just launched Maison Affluency—a digital sourcing architecture built specifically for elite firms like ${company}. We’ve centralized priority net pricing, accurate global lead times, and shipping logistics for world-class artisan collections into a single, RAG-optimized interface to eliminate manual quoting delays. We'd love to fast-track your team with premium international trade status. Would you like us to drop a secure access credential key to your team's inbox?`
    : `${hi} exceptional portfolio curation. We recently launched the Maison Affluency Trade Program, engineered specifically to streamline client presentations for enterprise firms like ${company}. The platform allows your team to curate fluid 3D material boards and instantly switch on a pristine Client Mode—fully white-labeling the interface with your own studio logo while completely locking away your trade costs and margins from external guests. We'd love to set up a private sandbox credential for your design partners. Should I pass an onboarding token to your inbox?`;
};

const B2BOutreachModal = ({ open, leadId, onOpenChange, studioName, founderName, instagramHandle, linkedinUrl, onInstagramLaunched }: Props) => {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const [tab, setTab] = useState<"A" | "B">("A");
  const [copied, setCopied] = useState(false);
  const handle = (instagramHandle ?? "").replace(/^@+/, "").trim();
  const { greetingName } = useMemo(() => resolveGreeting(founderName, studioName), [founderName, studioName]);
  const script = useMemo(() => buildScript(tab, greetingName, studioName), [tab, greetingName, studioName]);
  const { user } = useAuth();
  const trackedLink = useMemo(
    () => buildOutreachLink({ channel: (handle ? "instagram" : "linkedin") as "instagram" | "linkedin", hook: tab, agentId: user?.id, leadId }),
    [tab, user?.id, leadId, handle],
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
    if (handle) {
      window.open(`https://instagram.com/${handle}`, "_blank", "noopener,noreferrer");
      onInstagramLaunched?.(tab);
    } else if (linkedinUrl) {
      window.open(linkedinUrl, "_blank", "noopener,noreferrer");
      onInstagramLaunched?.(tab);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl"><FrenchText text={"Maison Affluency — B2B Acquisition Workspace"} /></DialogTitle>
          <DialogDescription>
            {studioName}{handle ? ` · @${handle}` : linkedinUrl ? frenchCopy(" · LinkedIn") : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-2">
          {(["A", "B"] as const).map((v) => (
            <button key={v} type="button" onClick={() => setTab(v)}
              className={`h-9 flex-1 border px-4 text-[10px] uppercase tracking-[0.18em] transition-colors ${
                tab === v ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground hover:bg-muted/40"}`}>
              {v === "A" ? frenchCopy("A · AI Procurement Hook") : frenchCopy("B · White-Label Hook")}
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
          <Button type="button" variant="outline" onClick={launch} disabled={!handle && !linkedinUrl} className="h-11 gap-2">
            {handle ? <Instagram className="h-4 w-4" /> : <Linkedin className="h-4 w-4" />}
            {handle ? frenchCopy("Launch Instagram Profile") : frenchCopy("Open LinkedIn Workspace")}
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default B2BOutreachModal;
