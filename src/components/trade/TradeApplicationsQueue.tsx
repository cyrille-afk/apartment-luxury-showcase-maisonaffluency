import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@/lib/router-compat";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { phoneCountryMismatch } from "@/lib/phoneCountry";
import { CheckCircle2, Loader2, Mail, PauseCircle, RefreshCw, X } from "lucide-react";
import VisualThemeAnalysis, { type VisualThemeDna } from "@/components/trade/VisualThemeAnalysis";
import { WaitingClock } from "@/components/trade/TimeToApproval";
import { updateTradeApplication, declineAndDeleteTradeApplication, resendTradeActivation } from "@/lib/tradeApplicationActions";
import InstagramConnectionCard from './InstagramConnectionCard';
import { radarEvidence } from "@/lib/radarEvidence";
import ApplicationNotificationDrawer from './ApplicationNotificationDrawer';
import { createApplicationDraft, type NotificationDraft } from '../../../supabase/functions/_shared/applicationNotificationCopy';
import {
  buildPortalStats,
  filterAccountsByPortalActivity,
  portalFilterCounts,
  type PortalFilter,
  type PortalStats,
} from "@/lib/portalEmailActivity";

type Dna = VisualThemeDna & {
  status: string;
  error: string | null;
};
type Account = {
  id: string;
  email: string;
  studio_name: string | null;
  contact_name: string | null;
  country: string | null;
  phone_number: string | null;
  website_or_ig: string | null;
  business_reg_number: string | null;
  status: "pending_review" | "on_hold" | "approved" | "rejected";
  user_id: string | null;
  created_at: string;
  radar_score: number | null;
  radar_flag: string | null;
  radar_status: string | null;
  radar_breakdown?: unknown;
  studio_aesthetic_dna: Dna | Dna[] | null;
};

const EMPTY_PORTAL_STATS: PortalStats = { clicked: {}, sent: new Set<string>() };

const PORTAL_FILTERS: [PortalFilter, string][] = [
  ["all", "All studios"],
  ["opened", "Opened from email"],
  ["not_opened", "Not opened"],
];

const EFFECT_LABEL = { supports: "Supports", neutral: "No penalty", missing: "Not found" } as const;

type RadarCategory = { key: string; label: string; points: number; max: number; basis: string };

function EvidenceBreakdown({ a }: { a: Account }) {
  const points = Array.isArray(a.radar_breakdown) ? (a.radar_breakdown as RadarCategory[]) : null;
  if (points?.length) {
    const total = points.reduce((s, c) => s + c.points, 0);
    return (
      <div className="mt-2 border-t border-border pt-2">
        <p className="mb-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground"><FrenchText text={"Score breakdown"} /></p>
        <ul className="space-y-1 text-xs">
          {points.map((c) => (
            <li key={c.key} className="flex gap-2">
              <span className="w-14 shrink-0 font-medium tabular-nums text-foreground">{c.points}/{c.max}</span>
              <span className="text-muted-foreground"><span className="text-foreground">{c.label}:</span> {c.basis}</span>
            </li>
          ))}
          <li className="flex gap-2 border-t border-border pt-1">
            <span className="w-14 shrink-0 font-medium tabular-nums text-foreground">{total}/100</span>
            <span className="text-muted-foreground"><FrenchText text={"Total. Points not earned are not yet evidenced — never deductions."} /></span>
          </li>
        </ul>
      </div>
    );
  }
  const dna = Array.isArray(a.studio_aesthetic_dna) ? a.studio_aesthetic_dna[0] : a.studio_aesthetic_dna;
  const rows = radarEvidence({ ...a, dnaStatus: dna?.status ?? null });
  return (
    <div className="mt-2 border-t border-border pt-2">
      <p className="mb-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground"><FrenchText text={"Evidence breakdown"} /></p>
      <ul className="space-y-1 text-xs">
        {rows.map((r) => (
          <li key={r.label} className="flex gap-2">
            <span className={`w-20 shrink-0 uppercase tracking-wider text-[10px] ${r.effect === "supports" ? "text-foreground font-medium" : "text-muted-foreground"}`}>
              {EFFECT_LABEL[r.effect]}
            </span>
            <span className="text-muted-foreground"><span className="text-foreground">{r.label}:</span> {r.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function priorityFor(score: number | null): { label: "High" | "Medium" | "Low"; variant: "default" | "secondary" | "destructive" } {
  if (score === null) return { label: "Low", variant: "secondary" };
  if (score >= 80) return { label: "High", variant: "default" };
  if (score >= 50) return { label: "Medium", variant: "secondary" };
  return { label: "Low", variant: "destructive" };
}

const STATUS_LABEL: Record<Account["status"], string> = {
  pending_review: "Pending Review",
  on_hold: "On Hold",
  approved: "Approved",
  rejected: "Rejected",
};

function linkFor(ref: string) {
  if (ref.startsWith("@")) return `https://www.instagram.com/${ref.slice(1)}/`;
  return /^https?:\/\//i.test(ref) ? ref : `https://${ref}`;
}

export default function TradeApplicationsQueue() {
  const frenchCopy = useFrenchCopy();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [portalFilter, setPortalFilter] = useState<PortalFilter>("all");
  const [review, setReview] = useState<{ account: Account; approval: boolean; draft: NotificationDraft; resendAttempt?: string } | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);

  const openReview = (account: Account, approval: boolean) => {
    setDraftError(null);
    setReview({ account, approval, draft: createApplicationDraft(approval ? 'approved' : 'rejected', account.contact_name, account.studio_name, account.country), ...(approval && account.status === 'approved' ? { resendAttempt: crypto.randomUUID() } : {}) });
  };

  const { data: accounts = [], isLoading } = useQuery({
    queryKey: ["trade-applications-queue", showDone, portalFilter],
    refetchInterval: 30_000,
    queryFn: async () => {
      let q = supabase
        .from("trade_accounts")
        .select(
          "id, email, studio_name, contact_name, country, phone_number, website_or_ig, business_reg_number, status, user_id, created_at, radar_score, radar_flag, radar_status, studio_aesthetic_dna(status, aesthetic_label, aesthetic_summary, dominant_tones, historical_affinities, materials, image_urls, error)",
        )
        .order("created_at", { ascending: false })
        .limit(200);
      // Portal-activity filters only make sense once a studio has been emailed,
      // so decided applications have to be in scope for them to return anything.
      if (!showDone && portalFilter === "all") q = q.in("status", ["pending_review", "on_hold"]);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as Account[];
    },
  });

  const { data: portalStats = EMPTY_PORTAL_STATS } = useQuery({
    queryKey: ["trade-portal-email-activity"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("email_portal_links")
        .select("recipient_email, click_count, last_clicked_at")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return buildPortalStats(data ?? []);
    },
  });

  const visibleAccounts = useMemo(
    () => filterAccountsByPortalActivity(accounts, portalStats, portalFilter),
    [accounts, portalStats, portalFilter],
  );
  // Chip counts stay accurate in the "open only" view, where decided studios are not listed.
  const { data: allAccountEmails = [] } = useQuery({
    queryKey: ["trade-applications-queue-emails"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("trade_accounts")
        .select("email")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as { email: string }[];
    },
  });

  const portalCounts = useMemo(
    () => portalFilterCounts(allAccountEmails, portalStats),
    [allAccountEmails, portalStats],
  );

  const setStatus = async (a: Account, status: Account["status"]) => {
    setBusy(a.id + status);
    try {
      const { notified } = await updateTradeApplication(a, status);
      toast.success(`${a.studio_name ?? a.email} — ${STATUS_LABEL[status]}`);
      if (notified === false) toast.error(frenchCopy("Status saved, but the notification email could not be queued."));
      else if (notified) toast.success(`Notification email queued for ${a.email}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update the application.");
    } finally {
      setBusy(null);
      qc.invalidateQueries({ queryKey: ["trade-applications-queue"] });
      qc.invalidateQueries({ queryKey: ["trade-time-to-approval"] });
    }
  };

  const rerun = async (a: Account) => {
    setBusy(a.id + "dna");
    const { data, error } = await supabase.functions.invoke("analyze-studio-aesthetic", {
      body: { trade_account_id: a.id },
    });
    setBusy(null);
    if (error || data?.ok === false) toast.error(data?.error ?? "Analysis failed.");
    else if (data?.unverified) toast.info(data.message ?? "Instagram profile still unverified; no score penalty applied. Retry once access is available.");
    else if (data?.radar?.score != null) toast.success(`Verification complete — scored ${data.radar.score}/100 on portfolio evidence.`);
    else toast.success(frenchCopy("Aesthetic analysis updated."));
    qc.invalidateQueries({ queryKey: ["trade-applications-queue"] });
  };

  const confirmNotification = async (draft: NotificationDraft) => {
    if (!review || busy !== null) return;
    const a = review.account;
    setDraftError(null);
    setBusy(a.id + (review.approval ? "approved" : "delete"));
    try {
      if (review.approval) {
        const result = review.resendAttempt
          ? await resendTradeActivation(a, draft, review.resendAttempt)
          : await updateTradeApplication(a, 'approved', draft);
        if (!result.notified) {
          setReview(current => current ? { ...current, account: { ...a, status: 'approved' }, draft } : null);
          throw new Error('Studio remains approved, but the email could not be queued. Your draft is kept here for retry.');
        }
        toast.success(`Password-setup email queued for ${a.email}`);
      } else {
        await declineAndDeleteTradeApplication(a, draft);
        toast.success(frenchCopy("Decline email queued and trade application permanently deleted."));
        navigate("/trade/admin/trade-applications", { replace: true });
      }
      setReview(null);
    } catch (error) {
      setDraftError(error instanceof Error ? error.message : "Could not send the notification.");
    } finally {
      setBusy(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["trade-applications-queue"] }),
        qc.invalidateQueries({ queryKey: ["trade-time-to-approval"] }),
      ]);
    }
  };

  return (
    <section className="border border-border">
      <header className="flex flex-col gap-3 border-b border-border px-6 py-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground"><FrenchText text={"Inbound"} /></p>
          <h2 className="font-serif text-2xl tracking-tight text-foreground"><FrenchText text={"Trade Applications"} /></h2>
        </div>
        <div className="flex flex-col items-start gap-3 md:items-end">
          <div className="flex flex-wrap gap-2" role="group" aria-label={frenchCopy("Filter by portal email activity")}>
            {PORTAL_FILTERS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPortalFilter(key)}
                aria-pressed={portalFilter === key}
                className={
                  "border px-3 py-1.5 text-[10px] uppercase tracking-[0.2em] " +
                  (portalFilter === key
                    ? "border-foreground bg-foreground text-background"
                    : "border-border text-muted-foreground hover:text-foreground")
                }
              >
                {label}
                {key === "opened" && portalCounts.opened > 0 ? ` (${portalCounts.opened})` : ""}
                {key === "not_opened" && portalCounts.notOpened > 0 ? ` (${portalCounts.notOpened})` : ""}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowDone((v) => !v)}
            className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            {showDone ? frenchCopy("Show open only") : frenchCopy("Show approved & rejected")}
          </button>
        </div>
      </header>
      <InstagramConnectionCard />

      {isLoading ? (
        <div className="flex items-center gap-2 px-6 py-8 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> <FrenchText text={" Loading applications…"} /></div>
      ) : visibleAccounts.length === 0 ? (
        <p className="px-6 py-8 text-sm text-muted-foreground">
          {accounts.length === 0
            ? frenchCopy("No applications awaiting review.")
            : frenchCopy("No applications match this filter.")}
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {visibleAccounts.map((a) => {
            const dna = Array.isArray(a.studio_aesthetic_dna) ? a.studio_aesthetic_dna[0] : a.studio_aesthetic_dna;
            return (
              <li key={a.id} className="bg-background">
                <div className="grid gap-5 px-6 py-5 md:grid-cols-[1.1fr_1fr_auto]">
                 <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground">{a.studio_name ?? frenchCopy("(studio not provided)")}</span>
                    <Badge variant={a.status === "approved" ? "default" : "outline"} className="rounded-none text-[10px] uppercase tracking-wider">
                      {STATUS_LABEL[a.status]}
                    </Badge>
                  </div>
                  {a.contact_name && <div className="text-muted-foreground">{a.contact_name}</div>}
                  <div className="text-muted-foreground">{a.email}</div>
                  {(a.country || a.phone_number) && <div className="text-xs text-muted-foreground">{[a.country, a.phone_number].filter(Boolean).join(" · ")}</div>}
                  {(() => { const m = phoneCountryMismatch(a.phone_number, a.country); return m ? <Badge variant="destructive" className="rounded-none text-[10px] uppercase tracking-wider"><FrenchText text={"Country mismatch · "} />{m}</Badge> : null; })()}
                  {a.status === "approved" && <div className="text-xs text-muted-foreground">{a.user_id ? frenchCopy("Account linked to approved studio") : frenchCopy("Awaiting password setup")}</div>}
                  {(() => {
                    const key = a.email.toLowerCase();
                    const c = portalStats.clicked[key];
                    return c ? (
                      <div className="text-[11px] text-foreground">
                        <FrenchText text={"Opened portal from email · "} />{c.count} <FrenchText text={" click"} />{c.count === 1 ? "" : "s"} <FrenchText text={" · last "} />{new Date(c.last).toLocaleString()}
                      </div>
                    ) : portalStats.sent.has(key) ? (
                      <div className="text-[11px] text-muted-foreground"><FrenchText text={"Portal link not yet opened"} /></div>
                    ) : null;
                  })()}
                  {a.website_or_ig && (
                    <a href={linkFor(a.website_or_ig)} target="_blank" rel="noreferrer" className="text-foreground underline underline-offset-4">
                      {a.website_or_ig}
                    </a>
                  )}
                  {a.business_reg_number && <div className="text-xs text-muted-foreground"><FrenchText text={"Reg. "} />{a.business_reg_number}</div>}
                  <div className="pt-1">
                    <WaitingClock
                      createdAt={a.created_at}
                      open={a.status === "pending_review" || a.status === "on_hold"}
                      highIntent={a.radar_score !== null && a.radar_score >= 80}
                    />
                  </div>
                </div>

                 <div className="space-y-2 text-sm">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground"><FrenchText text={"AI Critical Radar"} /></p>
                  {a.radar_status === "scored" && a.radar_score !== null ? (
                    <>
                      <div className="flex items-center gap-2">
                        <span className="font-serif text-lg text-foreground">{a.radar_score}/100</span>
                        <Badge variant={priorityFor(a.radar_score).variant} className="rounded-none text-[10px] uppercase tracking-wider">
                          {priorityFor(a.radar_score).label} <FrenchText text={" priority"} /></Badge>
                      </div>
                      {a.radar_flag && <p className="text-muted-foreground">{a.radar_flag}</p>}
                      <EvidenceBreakdown a={a} />
                    </>
                  ) : a.radar_status === "unverified" ? (
                    <div className="space-y-2 text-muted-foreground">
                      <Badge variant="outline" className="rounded-none text-[10px] uppercase tracking-wider"><FrenchText text={"Unverified"} /></Badge>
                      <p>{a.radar_flag ?? frenchCopy("Portfolio access unavailable. No score or priority assigned without evidence.")}</p>
                      <EvidenceBreakdown a={a} />
                    </div>
                  ) : a.radar_status === "failed" ? (
                    <p className="text-destructive"><FrenchText text={"Scoring failed"} />{a.radar_flag ? `: ${a.radar_flag}` : ""}</p>
                  ) : (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" /> <FrenchText text={" Scoring…"} /></div>
                  )}
                </div>

                 <div className="flex flex-col gap-2 md:w-56">
                  <Button
                    onClick={() => openReview(a, true)}
                    disabled={busy !== null}
                    className="h-11 rounded-none text-[11px] uppercase tracking-[0.2em]"
                  >
                    {busy === a.id + "approved" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : a.status === "approved" ? <Mail className="mr-2 h-4 w-4" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                    {a.status === "approved" ? frenchCopy("Resend password-setup email") : frenchCopy("Approve Trade Account")}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setStatus(a, "on_hold")}
                    disabled={a.status === "on_hold" || busy !== null}
                    className="h-11 rounded-none text-[11px] uppercase tracking-[0.2em]"
                  >
                    {busy === a.id + "on_hold" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PauseCircle className="mr-2 h-4 w-4" />}
                    <FrenchText text={"Hold / Review"} /></Button>
                  {a.radar_status === "unverified" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => rerun(a)}
                      disabled={busy !== null}
                      className="mt-1 rounded-none text-[10px] uppercase tracking-[0.18em]"
                    >
                      {busy === a.id + "dna" ? <Loader2 className="mr-2 h-3 w-3 animate-spin" /> : <RefreshCw className="mr-2 h-3 w-3" />}
                      <FrenchText text={"Retry Instagram verification"} /></Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => rerun(a)}
                    disabled={busy === a.id + "dna" || busy !== null}
                    className="mt-1 rounded-none text-[10px] uppercase tracking-[0.18em] text-muted-foreground"
                  >
                    {busy === a.id + "dna" ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                    <FrenchText text={"Re-run analysis"} /></Button>
                   <Button
                     type="button"
                     variant="ghost"
                     size="sm"
                      onClick={() => openReview(a, false)}
                     disabled={busy !== null}
                     className="h-auto justify-start rounded-none px-0 py-1 text-xs font-medium tracking-wide text-neutral-400 antialiased transition-colors hover:bg-transparent hover:text-red-600"
                   >
                     {busy === a.id + "delete" ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
                     <FrenchText text={"Decline & Delete Application"} /></Button>
                </div>
                </div>

                {!dna || dna.status === "pending" || dna.status === "processing" ? (
                  <div className="flex items-center gap-2 border-t border-border px-6 py-6 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> <FrenchText text={" Analysing portfolio…"} /></div>
                ) : dna.status === "failed" ? (
                  <>
                    <div className={`border-t border-border px-6 pt-5 text-xs ${dna.error?.startsWith("Instagram profile unverified") ? "text-muted-foreground" : "text-destructive"}`}>{dna.error ?? frenchCopy("Analysis failed")} <FrenchText text={" — use “Re-run analysis” to retry."} /></div>
                    <VisualThemeAnalysis dna={dna} accountId={a.id} onSaved={() => qc.invalidateQueries({ queryKey: ["trade-applications-queue"] })} />
                  </>
                ) : (
                  <VisualThemeAnalysis dna={dna} accountId={a.id} onSaved={() => qc.invalidateQueries({ queryKey: ["trade-applications-queue"] })} />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {review && <ApplicationNotificationDrawer key={`${review.account.id}-${review.approval}`} recipient={review.account.email} company={review.account.studio_name ?? review.account.email} approval={review.approval} activationResend={Boolean(review.resendAttempt)} initialDraft={review.draft} busy={busy !== null} error={draftError} onClose={() => setReview(null)} onSend={confirmNotification} />}
    </section>
  );
}
