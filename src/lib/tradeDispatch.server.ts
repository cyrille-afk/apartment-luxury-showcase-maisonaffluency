// Weekly Trade Dispatch sender (server only): Resend through the connector gateway.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  DISPATCH_MAX_BYTES,
  DISPATCH_SITE,
  dispatchBytes,
  dispatchLinks,
  normalizeDispatch,
  renderTradeDispatch,
  renderTradeDispatchText,
  type TradeDispatchContent,
} from "./tradeDispatchEmail";

const GATEWAY = "https://connector-gateway.lovable.dev/resend";
const FROM = "Maison Affluency <weekly@dispatch.maisonaffluency.com>";
const REPLY_TO = "cyrille@maisonaffluency.com";
const BATCH = 100;
const EMAIL_RE = /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/;
export const DISPATCH_TOKEN_RE = /^[0-9a-f]{64}$/;

type Recipient = { email: string; first_name: string | null; token: string };
export type DispatchResult<T> = ({ ok: true } & T) | { ok: false; error: string };

function message(content: TradeDispatchContent, to: string, token: string, subject: string) {
  const links = dispatchLinks(token);
  return {
    from: FROM,
    to: [to],
    reply_to: REPLY_TO,
    subject,
    html: renderTradeDispatch(content, links),
    text: renderTradeDispatchText(content, links),
    headers: {
      "List-Unsubscribe": `<${DISPATCH_SITE}/api/public/dispatch-unsubscribe?token=${token}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

async function resend(path: string, body: unknown, idempotencyKey?: string) {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const resendKey = process.env["RESEND_API_KEY"];
  if (!lovableKey || !resendKey) return { ok: false, status: 500, text: "Email sending is not configured" };
  const res = await fetch(`${GATEWAY}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": resendKey,
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) console.error(`Resend request failed [${res.status}]: ${text}`);
  return { ok: res.ok, status: res.status, text };
}

/** One plain sentence for the admin; the full provider reply stays in the server log. */
function refusal(status: number, text: string): string {
  if (/not verified/i.test(text)) {
    return "Resend has not verified weekly@dispatch.maisonaffluency.com yet. Verify dispatch.maisonaffluency.com in Resend, then try again.";
  }
  if (status === 429) return "Resend is limiting sends right now. Wait a minute, then try again.";
  if (status === 401 || status === 403) return "Resend refused the connection's permission to send. Reconnect Resend, then try again.";
  return `Resend could not accept the email (code ${status}). Please try again shortly.`;
}

async function audience(includeNewsletter: boolean): Promise<Recipient[] | null> {
  const { data, error } = await supabaseAdmin.rpc("trade_dispatch_audience", {
    p_include_newsletter: includeNewsletter,
  });
  if (error) {
    console.error("Trade dispatch audience lookup failed", error.message);
    return null;
  }
  return ((data ?? []) as Recipient[]).filter((r) => EMAIL_RE.test(r.email) && DISPATCH_TOKEN_RE.test(r.token));
}

function prepare(input: unknown): DispatchResult<{ content: TradeDispatchContent }> {
  const { content, errors } = normalizeDispatch(input);
  if (errors.length) return { ok: false, error: errors.join("; ") };
  const size = dispatchBytes(renderTradeDispatch(content, dispatchLinks("0".repeat(64))));
  if (size > DISPATCH_MAX_BYTES) return { ok: false, error: "The email is too large; shorten the copy." };
  return { ok: true, content };
}

export async function dispatchSummary(): Promise<DispatchResult<{ members: number; withNewsletter: number }>> {
  const [members, all] = await Promise.all([audience(false), audience(true)]);
  if (!members || !all) return { ok: false, error: "Could not count recipients." };
  return { ok: true, members: members.length, withNewsletter: all.length };
}

export async function sendDispatchTest(input: unknown, toRaw: string): Promise<DispatchResult<{ to: string }>> {
  const prepared = prepare(input);
  if (!prepared.ok) return prepared;
  const to = toRaw.trim().toLowerCase();
  if (!EMAIL_RE.test(to) || to.length > 254) return { ok: false, error: "Enter a valid test email address." };
  const token = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "");
  await supabaseAdmin
    .from("trade_dispatch_preferences")
    .upsert({ email: to, token }, { onConflict: "email", ignoreDuplicates: true });
  const { data: pref } = await supabaseAdmin
    .from("trade_dispatch_preferences")
    .select("token")
    .eq("email", to)
    .maybeSingle();
  if (!pref?.token) return { ok: false, error: "Could not prepare the test email." };
  const out = await resend("/emails", message(prepared.content, to, pref.token, `[TEST] ${prepared.content.subject}`));
  if (!out.ok) return { ok: false, error: refusal(out.status, out.text) };
  return { ok: true, to };
}

export async function sendDispatch(args: {
  content: unknown;
  attemptKey: string;
  pickId: string | null;
  includeNewsletter: boolean;
  userId: string;
}): Promise<DispatchResult<{ recipients: number; sent: number; failed: number; detail: string }>> {
  const prepared = prepare(args.content);
  if (!prepared.ok) return prepared;
  const content = prepared.content;
  const recipients = await audience(args.includeNewsletter);
  if (!recipients) return { ok: false, error: "Could not load recipients; nothing was sent." };
  if (recipients.length === 0) return { ok: false, error: "There are no eligible recipients." };

  const { data: row, error: insertError } = await supabaseAdmin
    .from("trade_dispatches")
    .insert({
      attempt_key: args.attemptKey,
      sent_by: args.userId,
      pick_id: args.pickId,
      product_title: content.productTitle,
      designer_name: content.designerName,
      subject: content.subject,
      issue_label: content.issueLabel,
      include_newsletter: args.includeNewsletter,
      recipient_count: recipients.length,
      content: { ...content },
    })
    .select("id")
    .single();
  if (insertError || !row) {
    if (insertError?.code === "23505") return { ok: false, error: "This dispatch has already been sent." };
    return { ok: false, error: "Could not record the dispatch; nothing was sent." };
  }

  let sent = 0;
  let failed = 0;
  let detail = "";
  for (let i = 0; i < recipients.length; i += BATCH) {
    const chunk = recipients.slice(i, i + BATCH);
    const out = await resend(
      "/emails/batch",
      chunk.map((r) => message(content, r.email, r.token, content.subject)),
      `trade-dispatch-${row.id}-${i / BATCH}`,
    );
    if (out.ok) sent += chunk.length;
    else {
      failed += chunk.length;
      if (!detail) detail = refusal(out.status, out.text);
    }
  }

  await supabaseAdmin
    .from("trade_dispatches")
    .update({
      sent_count: sent,
      failed_count: failed,
      status: failed === 0 ? "sent" : sent === 0 ? "failed" : "partial",
      completed_at: new Date().toISOString(),
    })
    .eq("id", row.id);

  return { ok: true, recipients: recipients.length, sent, failed, detail };
}

export type DispatchQueueItem = {
  id: string;
  pickId: string | null;
  scheduledFor: string;
  subject: string;
  productTitle: string;
  designerName: string;
  includeNewsletter: boolean;
  status: string;
  content: TradeDispatchContent;
};

export type DispatchScheduleStatus = {
  enabled: boolean;
  includeNewsletter: boolean;
  updatedAt: string;
  queue: DispatchQueueItem[];
};

/** A piece goes to members once: matched by catalogue piece, or by subject for hand-written issues. Null when the check failed. */
async function issueAlreadySent(pickId: string | null, subject: string): Promise<boolean | null> {
  const { data, error } = await supabaseAdmin
    .from("trade_dispatches")
    .select("id")
    .gt("sent_count", 0)
    .eq(pickId ? "pick_id" : "subject", pickId ?? subject)
    .limit(1);
  if (error) return null;
  return (data ?? []).length > 0;
}

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Next Tuesday strictly after today, then one Tuesday after the last queued issue. */
export function nextDispatchTuesday(today: string, latestQueued?: string): string {
  const tuesday = addDays(today, ((8 - new Date(`${today}T00:00:00.000Z`).getUTCDay()) % 7) + 1);
  return latestQueued && latestQueued >= tuesday ? addDays(latestQueued, 7) : tuesday;
}

function queueItem(row: {
  id: string;
  pick_id: string | null;
  scheduled_for: string;
  content: unknown;
  include_newsletter: boolean;
  status: string;
}): DispatchQueueItem {
  const content = normalizeDispatch(row.content).content;
  return {
    id: row.id,
    pickId: row.pick_id,
    scheduledFor: row.scheduled_for,
    subject: content.subject,
    productTitle: content.productTitle,
    designerName: content.designerName,
    includeNewsletter: row.include_newsletter,
    status: row.status,
    content,
  };
}

export async function readDispatchSchedule(): Promise<DispatchResult<{ schedule: DispatchScheduleStatus | null }>> {
  const [{ data, error }, queued] = await Promise.all([
    supabaseAdmin.from("trade_dispatch_schedules").select("enabled, include_newsletter, updated_at").eq("id", "weekly").maybeSingle(),
    supabaseAdmin.from("trade_dispatch_queue").select("id, pick_id, scheduled_for, content, include_newsletter, status")
      .in("status", ["queued", "sending"]).order("scheduled_for").order("created_at"),
  ]);
  if (error || queued.error) return { ok: false, error: "Could not load the dispatch queue." };
  if (!data) return { ok: true, schedule: null };
  return {
    ok: true,
    schedule: {
      enabled: data.enabled,
      includeNewsletter: data.include_newsletter,
      updatedAt: data.updated_at,
      queue: (queued.data ?? []).map(queueItem),
    },
  };
}

export async function saveDispatchSchedule(args: {
  content: unknown;
  pickId: string | null;
  includeNewsletter: boolean;
  userId: string;
}): Promise<DispatchResult<{ schedule: DispatchScheduleStatus; queuedFor: string }>> {
  const prepared = prepare(args.content);
  if (!prepared.ok) return prepared;
  const alreadySent = await issueAlreadySent(args.pickId, prepared.content.subject);
  if (alreadySent === null) return { ok: false, error: "Could not add this piece to the queue; nothing was sent." };
  if (alreadySent) return { ok: false, error: "This piece has already been sent to members. Choose a different piece." };

  const existing = await supabaseAdmin.from("trade_dispatch_queue").select("scheduled_for")
    .in("status", ["queued", "sending"]).order("scheduled_for", { ascending: false }).limit(1);
  if (existing.error) return { ok: false, error: "Could not add this piece to the queue; nothing was sent." };
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Singapore", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const scheduledFor = nextDispatchTuesday(today, existing.data?.[0]?.scheduled_for);
  const inserted = await supabaseAdmin.from("trade_dispatch_queue").insert({
    scheduled_for: scheduledFor,
    content: { ...prepared.content },
    pick_id: args.pickId,
    include_newsletter: args.includeNewsletter,
    created_by: args.userId,
  }).select("id").single();
  if (inserted.error || !inserted.data) {
    const duplicate = inserted.error?.code === "23505";
    return { ok: false, error: duplicate ? "This piece or Tuesday is already in the queue." : "Could not add this piece to the queue; nothing was sent." };
  }

  const settings = await supabaseAdmin.from("trade_dispatch_schedules").upsert({
    id: "weekly",
    enabled: true,
    include_newsletter: args.includeNewsletter,
    updated_by: args.userId,
    updated_at: new Date().toISOString(),
  });
  if (settings.error) {
    await supabaseAdmin.from("trade_dispatch_queue").delete().eq("id", inserted.data.id).eq("status", "queued");
    return { ok: false, error: "Could not add this piece to the queue; nothing was sent." };
  }
  const schedule = await readDispatchSchedule();
  if (!schedule.ok || !schedule.schedule) return { ok: false, error: "The piece was queued, but the queue could not be refreshed." };
  return { ok: true, schedule: schedule.schedule, queuedFor: scheduledFor };
}

export async function rescheduleDispatchQueueItem(id: string, scheduledFor: string): Promise<DispatchResult<{ scheduledFor: string }>> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledFor) || Number.isNaN(Date.parse(`${scheduledFor}T00:00:00.000Z`))) {
    return { ok: false, error: "Choose a valid Tuesday." };
  }
  if (new Date(`${scheduledFor}T00:00:00.000Z`).getUTCDay() !== 2) return { ok: false, error: "Dispatches can be scheduled only on Tuesdays." };
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Singapore", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  if (scheduledFor <= today) return { ok: false, error: "Choose a future Tuesday." };
  const { data, error } = await supabaseAdmin.from("trade_dispatch_queue").update({ scheduled_for: scheduledFor })
    .eq("id", id).eq("status", "queued").select("id");
  if (error?.code === "23505") return { ok: false, error: "Another piece is already scheduled for that Tuesday." };
  if (error) return { ok: false, error: "Could not change that dispatch date." };
  if (!data?.length) return { ok: false, error: "That dispatch is no longer available to reschedule." };
  return { ok: true, scheduledFor };
}

export async function refreshDispatchQueueItem(args: {
  id: string;
  pickId: string;
  content: unknown;
}): Promise<DispatchResult<{ scheduledFor: string }>> {
  const prepared = prepare(args.content);
  if (!prepared.ok) return prepared;
  const { data, error } = await supabaseAdmin.from("trade_dispatch_queue")
    .update({ content: { ...prepared.content } })
    .eq("id", args.id).eq("pick_id", args.pickId).eq("status", "queued")
    .select("scheduled_for");
  if (error) return { ok: false, error: "Could not refresh that queued dispatch." };
  const row = data?.[0];
  if (!row) return { ok: false, error: "That dispatch is no longer available to refresh." };
  return { ok: true, scheduledFor: row.scheduled_for };
}

export async function removeDispatchQueueItem(id: string): Promise<DispatchResult<{ removed: boolean }>> {
  const { data, error } = await supabaseAdmin.from("trade_dispatch_queue").delete()
    .eq("id", id).eq("status", "queued").select("id");
  if (error) return { ok: false, error: "Could not remove that queued dispatch." };
  return { ok: true, removed: (data ?? []).length > 0 };
}

export type ScheduledDispatchResult = DispatchResult<{
  status: "sent" | "skipped";
  recipients: number;
  sent: number;
  failed: number;
  detail: string;
}>;

export async function sendSavedWeeklyDispatch(): Promise<ScheduledDispatchResult> {
  const { data, error } = await supabaseAdmin.rpc("claim_trade_dispatch_issue");
  if (error) return { ok: false, error: "Could not claim the next queued dispatch; nothing was sent." };
  const issue = data?.[0];
  if (!issue) {
    return { ok: true, status: "skipped", recipients: 0, sent: 0, failed: 0, detail: "The dispatch queue is empty or disabled." };
  }
  const result = await sendDispatch({
    content: issue.content,
    attemptKey: issue.id,
    pickId: issue.pick_id,
    includeNewsletter: issue.include_newsletter,
    userId: issue.created_by,
  });
  if (!result.ok) return result;
  const status = result.failed === 0 ? "sent" : result.sent === 0 ? "failed" : "partial";
  const completed = await supabaseAdmin.rpc("complete_trade_dispatch_issue", { p_id: issue.id, p_status: status });
  if (completed.error) return { ok: false, error: "The emails were processed, but the queue result could not be saved. Check dispatch history before retrying." };
  return { ...result, ok: true, status: "sent" };
}

export async function unsubscribeDispatchToken(token: string): Promise<"done" | "invalid" | "error"> {
  if (!DISPATCH_TOKEN_RE.test(token)) return "invalid";
  const { data, error } = await supabaseAdmin.rpc("set_trade_dispatch_preference", {
    p_token: token,
    p_subscribed: false,
  });
  if (error) return "error";
  return data ? "done" : "invalid";
}
