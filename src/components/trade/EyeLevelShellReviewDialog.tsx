import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { Check, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DotCircleLoader } from "@/components/ui/dot-circle-loader";
import type { EyeLevelSightlineCues } from "../../../supabase/functions/_shared/eyeLevelCamera";
import type { ShellCheckCode, ShellCheckResult } from "../../../supabase/functions/_shared/eyeLevelShellChecks";

export interface EyeLevelShellCandidate {
  url: string;
  shellKey: string;
  attempt: number;
  check: ShellCheckResult | null;
  retryFeedback: string | null;
  sightlineCues?: EyeLevelSightlineCues | null;
  direction?: "original" | "reverse";
  camera?: import("../../../supabase/functions/_shared/eyeLevelCamera").EyeLevelCamera | null;
}

type LayoutDetailIssue = { key: string; label: string; detail: string };

const VIOLATION_LABELS: Record<ShellCheckCode, string> = {
  wrong_room: "Room shape & architecture",
  wrong_camera: "Camera position & view direction",
  wrong_sightline: "Camera sightlines",
  invented_openings: "Windows, doors & openings",
  invented_columns: "Columns & pillars",
  straightened_curve: "Curved bay window",
  kitchen_mismatch: "Fixed kitchen cabinetry & island",
  furniture_in_shell: "Empty room",
  inspection_failed: "Automatic room-match check",
};

export function canApproveShellCandidate(candidate: EyeLevelShellCandidate | null | undefined): boolean {
  return Boolean(candidate?.url?.trim());
}

function failedLayoutDetails(
  check: ShellCheckResult | null,
  sightlineCues?: EyeLevelSightlineCues | null,
): LayoutDetailIssue[] {
  if (!check) {
    return [{
      key: "missing_check",
      label: "Automatic room-match check",
      detail: "No room-match result was returned. Request another attempt so the layout can be verified before use.",
    }];
  }
  if (check.passed) return [];

  const report = check.report;
  if (report) {
    const issues: LayoutDetailIssue[] = [];
    if (!report.architectureMatchesCrop) {
      issues.push({
        key: "architecture",
        label: "Room shape & architecture",
        detail: "Walls, room proportions, or fixed structure do not match the cropped floor plan.",
      });
    }
    if (!report.cameraDirectionMatches) {
      issues.push({
        key: "camera",
        label: "Camera position & view direction",
        detail: "View is not from the marked camera position facing along the arrow.",
      });
    }
    if (!report.leftSideMatches) {
      issues.push({
        key: "left",
        label: "Left of camera",
        detail: sightlineCues?.left
          ? `Does not match expected left view (${sightlineCues.left}).`
          : "Left-side architecture does not match the marked sightline.",
      });
    }
    if (!report.aheadMatches) {
      issues.push({
        key: "ahead",
        label: "Straight ahead",
        detail: sightlineCues?.ahead
          ? `Does not match expected ahead view (${sightlineCues.ahead}).`
          : "Far wall or straight-ahead view does not match the marked sightline.",
      });
    }
    if (!report.rightSideMatches) {
      issues.push({
        key: "right",
        label: "Right of camera",
        detail: sightlineCues?.right
          ? `Does not match expected right view (${sightlineCues.right}).`
          : "Right-side architecture does not match the marked sightline.",
      });
    }
    if (!report.onlyDrawnOpenings) {
      issues.push({
        key: "openings",
        label: "Windows, doors & openings",
        detail: "Adds or moves windows, doorways, corridors, or glazing not shown in the crop and sightlines.",
      });
    }
    if (!report.noInventedColumns) {
      issues.push({
        key: "columns",
        label: "Columns & pillars",
        detail: "Adds freestanding columns, pillars, or posts not present in the cropped floor plan.",
      });
    }
    if (!report.curvedGlazingMatches) {
      issues.push({
        key: "curved_glazing",
        label: "Curved bay window",
        detail: "Interior glass wall is straight, jogged, or curves the wrong way instead of matching the curved bay in the plan.",
      });
    }
    if (!report.fixedKitchenMatchesPlan) {
      issues.push({
        key: "kitchen",
        label: "Fixed kitchen cabinetry & island",
        detail: "Fixed cabinetry or the kitchen island is missing, moved, or invented.",
      });
    }
    if (!report.emptyOfMovableFurniture) {
      issues.push({
        key: "empty",
        label: "Empty room",
        detail: "Contains movable furniture, rugs, plants, or decor instead of bare floor space.",
      });
    }
    if (issues.length > 0) return issues;
  }

  if (check.violations.length > 0) {
    return check.violations.map((violation) => ({
      key: violation.code,
      label: VIOLATION_LABELS[violation.code],
      detail: violation.message,
    }));
  }

  return [{
    key: "unconfirmed",
    label: "Automatic room-match check",
    detail: "This shell did not pass the automatic room-match check.",
  }];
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
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const checkPassed = candidate.check?.passed === true;
  const canApprove = canApproveShellCandidate(candidate);
  const reversing = candidate.direction === "reverse";
  const failedDetails = failedLayoutDetails(candidate.check, candidate.sightlineCues);
  const reviewMessage = checkPassed
    ? "Room-match check passed. Review the image before using this shell."
    : !candidate.check
      ? "Room-match check unavailable — review carefully before using."
      : "Room-match check flagged layout warnings — review carefully before using.";

  return (
    <Dialog open onOpenChange={open => { if (!open && !generating) onClose(); }}>
      <DialogContent hideClose={generating} className="flex max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-5xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-border p-5 pl-12 pr-12 text-left sm:p-6 sm:pl-6 sm:pr-12">
          <DialogTitle className="font-display text-xl"><FrenchText text={"Review "} />{reversing ? frenchCopy("180° reverse") : frenchCopy("generated")} <FrenchText text={" shell · Attempt "} />{candidate.attempt}</DialogTitle>
          <DialogDescription>
            {checkPassed
              ? frenchCopy("This is only a preview. Your current room stays unchanged until you use this shell.")
              : frenchCopy("This is only a preview. Automatic checks flagged warnings below, but you can still use this shell, request another attempt, or discard it.")}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          <div className="relative rounded-lg border border-border bg-muted/20 p-2 sm:p-4">
            <img src={candidate.url} alt={frenchTemplate("__MA_VALUE_0__ eye-level shell, attempt __MA_VALUE_1__", [reversing ? frenchCopy("Reverse") : frenchCopy("Generated"), candidate.attempt])} className="mx-auto max-h-[56dvh] w-auto max-w-full object-contain" />
            {generating && (
              <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-lg bg-background/90 text-sm">
                <DotCircleLoader size="md" />
                <FrenchText text={"Generating another shell…"} /></div>
            )}
          </div>

          <div className={`space-y-3 rounded-lg border p-4 ${checkPassed ? "border-border bg-muted/10" : "border-destructive/40 bg-destructive/5"}`}>
            <p className={`text-sm font-medium ${checkPassed ? "text-foreground" : "text-destructive"}`}>{reviewMessage}</p>
            {candidate.check?.report?.summary && <p className="text-sm text-foreground">{candidate.check.report.summary}</p>}
            {failedDetails.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground"><FrenchText text={"Layout warnings from automatic check"} /></p>
                <ul className="list-disc space-y-1.5 pl-5 text-xs">
                  {failedDetails.map(issue => (
                    <li key={issue.key}>
                      <span className="font-medium text-foreground">{issue.label}:</span>{" "}
                      <span className="text-muted-foreground">{issue.detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!checkPassed && candidate.check?.report?.observedLayout && (
              <p className="border-t border-border/60 pt-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground"><FrenchText text={"Observed in preview:"} /></span> {candidate.check.report.observedLayout}
              </p>
            )}
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-4 sm:px-6">
          <Button type="button" variant="ghost" disabled={generating} onClick={onClose}><FrenchText text={"Discard Preview"} /></Button>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" disabled={generating} onClick={onRetry}>
              {generating ? <DotCircleLoader size="sm" /> : <RefreshCw />}<FrenchText text={"Request Another Attempt"} /></Button>
            <Button type="button" variant="default" disabled={generating || !canApprove} onClick={onApprove}>
              <Check /><FrenchText text={"Use This Shell"} /></Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
