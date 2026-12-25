import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  buildSubmission, designerUrl, INDEXNOW_ENDPOINT, isIndexNowKey, isInsertOrUpdate,
  journalUrl, pickUrl, recordIds, sourceForTable, type IndexNowSource,
} from "./searchEngineNotify";

const NAME = "notify-search-engines";
type Result = { status: number; body: Record<string, unknown> };

function sameToken(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Publication state and addresses are read live, never trusted from the caller. */
async function publicUrls(source: IndexNowSource, ids: string[]): Promise<string[]> {
  const urls: string[] = [];
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));

  if (source === "designers") {
    for (const chunk of chunks) {
      const { data, error } = await supabaseAdmin.from("designers").select("slug, is_published, trade_only").in("id", chunk);
      if (error) throw new Error(error.message);
      for (const row of data ?? []) { const url = designerUrl(row); if (url) urls.push(url); }
    }
    return urls;
  }
  if (source === "journal") {
    for (const chunk of chunks) {
      const { data, error } = await supabaseAdmin.from("journal_articles").select("slug, is_published, published_at").in("id", chunk);
      if (error) throw new Error(error.message);
      for (const row of data ?? []) { const url = journalUrl(row); if (url) urls.push(url); }
    }
    return urls;
  }
  const { data: credits, error: creditsError } = await supabaseAdmin.rpc("public_catalog_designer_credits");
  if (creditsError) throw new Error(creditsError.message);
  const makers = new Map<string, string>();
  for (const maker of credits ?? []) if (maker.id && maker.slug) makers.set(maker.id, maker.slug);
  for (const chunk of chunks) {
    const { data, error } = await supabaseAdmin.from("designer_curator_picks_public").select("slug, is_hidden, designer_id").in("id", chunk);
    if (error) throw new Error(error.message);
    for (const row of data ?? []) {
      const url = pickUrl(row, row.designer_id ? makers.get(row.designer_id) : undefined);
      if (url) urls.push(url);
    }
  }
  return urls;
}

/** Verifies the database caller, then reports changed public pages to IndexNow. Answers 200 once verified. */
export async function notifySearchEngines(internalToken: string | null, payload: unknown): Promise<Result> {
  if (!internalToken || internalToken.length < 32) return { status: 401, body: { error: "Unauthorized" } };
  const { data: job, error: jobError } = await supabaseAdmin.from("internal_job_tokens").select("token").eq("name", "scheduler").maybeSingle();
  if (jobError) return { status: 503, body: { error: "Could not verify the caller" } };
  if (!job?.token || !sameToken(job.token, internalToken)) return { status: 401, body: { error: "Unauthorized" } };

  const ok = (body: Record<string, unknown>): Result => ({ status: 200, body });
  try {
    const event = (payload ?? {}) as { table?: unknown; type?: unknown };
    const source = sourceForTable(event.table);
    if (!source || !isInsertOrUpdate(event.type)) return ok({ submitted: false, reason: "ignored_event" });
    const ids = recordIds(payload);
    if (!ids.length) return ok({ submitted: false, reason: "no_records" });

    const key = process.env["INDEXNOW_API_KEY"];
    if (!isIndexNowKey(key)) {
      console.error(`[${NAME}] INDEXNOW_API_KEY is missing or malformed`);
      return ok({ submitted: false, reason: "key_not_configured" });
    }

    const urls = await publicUrls(source, ids);
    if (!urls.length) {
      console.log(`[${NAME}] ${String(event.table)} ${String(event.type)}: ${ids.length} record(s), none public, nothing sent`);
      return ok({ submitted: false, reason: "not_public" });
    }

    const response = await fetch(INDEXNOW_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(buildSubmission(key, urls)),
      signal: AbortSignal.timeout(10000),
    });
    await response.body?.cancel();
    console.log(`[${NAME}] ${String(event.table)} ${String(event.type)}: IndexNow HTTP ${response.status} for ${urls.length} page(s), first ${urls[0] ?? ""}`);
    return ok({ submitted: response.ok, indexnow_status: response.status, pages: urls.length });
  } catch (error) {
    console.error(`[${NAME}] failed: ${error instanceof Error ? error.message : String(error)}`);
    return ok({ submitted: false, reason: "error" });
  }
}
