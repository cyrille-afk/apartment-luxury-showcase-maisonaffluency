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

export type DispatchScheduleStatus = {
  enabled: boolean;
  includeNewsletter: boolean;
  subject: string;
  updatedAt: string;
  /** True once this saved piece has gone out: the next Tuesday sends nothing until a new piece is saved. */
  alreadySent: boolean;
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

export async function readDispatchSchedule(): Promise<DispatchResult<{ schedule: DispatchScheduleStatus | null }>> {
  const { data, error } = await supabaseAdmin
    .from("trade_dispatch_schedules")
    .select("enabled, include_newsletter, content, pick_id, updated_at")
    .eq("id", "weekly")
    .maybeSingle();
  if (error) return { ok: false, error: "Could not load the weekly schedule." };
  if (!data) return { ok: true, schedule: null };
  const subject = normalizeDispatch(data.content).content.subject;
  const alreadySent = await issueAlreadySent(data.pick_id, subject);
  if (alreadySent === null) return { ok: false, error: "Could not load the weekly schedule." };
  return {
    ok: true,
    schedule: {
      enabled: data.enabled,
      includeNewsletter: data.include_newsletter,
      subject,
      updatedAt: data.updated_at,
      alreadySent,
    },
  };
}

export async function saveDispatchSchedule(args: {
  content: unknown;
  pickId: string | null;
  includeNewsletter: boolean;
  userId: string;
}): Promise<DispatchResult<{ schedule: DispatchScheduleStatus }>> {
  const prepared = prepare(args.content);
  if (!prepared.ok) return prepared;
  const alreadySent = await issueAlreadySent(args.pickId, prepared.content.subject);
  if (alreadySent === null) return { ok: false, error: "Could not save the weekly schedule; nothing was sent." };
  if (alreadySent) return { ok: false, error: "This piece has already been sent to members. Choose a different piece for next Tuesday." };
  const { data, error } = await supabaseAdmin
    .from("trade_dispatch_schedules")
    .upsert({
      id: "weekly",
      enabled: true,
      content: { ...prepared.content },
      pick_id: args.pickId,
      include_newsletter: args.includeNewsletter,
      updated_by: args.userId,
      updated_at: new Date().toISOString(),
    })
    .select("enabled, include_newsletter, content, updated_at")
    .single();
  if (error || !data) return { ok: false, error: "Could not save the weekly schedule; nothing was sent." };
  return {
    ok: true,
    schedule: {
      enabled: data.enabled,
      includeNewsletter: data.include_newsletter,
      subject: normalizeDispatch(data.content).content.subject,
      updatedAt: data.updated_at,
      alreadySent: false,
    },
  };
}

export type ScheduledDispatchResult = DispatchResult<{
  status: "sent" | "skipped";
  recipients: number;
  sent: number;
  failed: number;
  detail: string;
}>;

export async function sendSavedWeeklyDispatch(attemptKey: string): Promise<ScheduledDispatchResult> {
  const { data, error } = await supabaseAdmin
    .from("trade_dispatch_schedules")
    .select("enabled, content, pick_id, include_newsletter, updated_by")
    .eq("id", "weekly")
    .maybeSingle();
  if (error) return { ok: false, error: "Could not load the weekly schedule; nothing was sent." };
  if (!data?.enabled) {
    return { ok: true, status: "skipped", recipients: 0, sent: 0, failed: 0, detail: "No enabled weekly issue is saved." };
  }
  const alreadySent = await issueAlreadySent(data.pick_id, normalizeDispatch(data.content).content.subject);
  if (alreadySent === null) return { ok: false, error: "Could not check earlier dispatches; nothing was sent." };
  if (alreadySent) {
    return { ok: true, status: "skipped", recipients: 0, sent: 0, failed: 0, detail: "The saved piece has already been sent; no new piece was saved for this week." };
  }
  const result = await sendDispatch({
    content: data.content,
    attemptKey,
    pickId: data.pick_id,
    includeNewsletter: data.include_newsletter,
    userId: data.updated_by,
  });
  if (!result.ok) return result;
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
