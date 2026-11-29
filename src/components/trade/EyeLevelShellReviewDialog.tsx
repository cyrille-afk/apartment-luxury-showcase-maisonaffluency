import { Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import type { ShellCheckResult } from "../../../supabase/functions/_shared/eyeLevelShellChecks";

export interface EyeLevelShellCandidate {
  url: string;
  shellKey: string;
  attempt: number;
  check: ShellCheckResult | null;
  retryFeedback: string | null;
}

type Props = {
  candidate: EyeLevelShellCandidate;
  generating: boolean;
  error: string | null;
  onApprove: () => void;
  onRetry: () => void;
  onClose: () => void;
};

export default function EyeLevelShellReviewDialog({ candidate, generating, error, onApprove, onRetry, onClose }: Props) {
  const violations = candidate.check?.violations ?? [];
  const reviewMessage = !candidate.check
    ? "No automated review was returned. Check the room carefully before using it."
    : candidate.check.passed
      ? "Automated review found no architecture mismatches. Check the image before using it."
      : "Automated review flagged possible mismatches. You can still use this shell or request another attempt.";

  return (
    <Dialog open onOpenChange={open => { if (!open && !generating) onClose(); }}>
      <DialogContent hideClose={generating} className="flex max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-border p-5 pl-12 pr-12 text-left sm:p-6 sm:pl-6 sm:pr-12">
          <DialogTitle className="font-display text-xl">Review generated shell · Attempt {candidate.attempt}</DialogTitle>
          <DialogDescription>This is only a preview. Your current room stays unchanged until you use this shell.</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          <div className="relative rounded-lg border border-border bg-muted/20 p-2 sm:p-4">
            <img src={candidate.url} alt={`Generated eye-level shell, attempt ${candidate.attempt}`} className="mx-auto max-h-[56dvh] w-auto max-w-full object-contain" />
            {generating && (
              <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-lg bg-background/90 text-sm">
                <DotCircleLoader size="md" />
                Generating another shell…
              </div>
            )}
          </div>

          <div className="space-y-2 rounded-lg border border-border bg-muted/10 p-4">
            <p className="text-sm font-medium">{reviewMessage}</p>
            {candidate.check?.report?.summary && <p className="text-sm text-muted-foreground">{candidate.check.report.summary}</p>}
            {violations.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                {violations.map(violation => <li key={violation.code}>{violation.message}</li>)}
              </ul>
            )}
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-4 sm:px-6">
          <Button type="button" variant="ghost" disabled={generating} onClick={onClose}>Keep Current Shell</Button>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={generating} onClick={onRetry}>
              {generating ? <DotCircleLoader size="sm" /> : <RefreshCw />}Request Another Attempt
            </Button>
            <Button type="button" disabled={generating} onClick={onApprove}><Check />Use This Shell</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
