CREATE OR REPLACE FUNCTION public.notify_search_engines_dispatch()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  ids jsonb;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT jsonb_agg(jsonb_build_object('id', n.id)) INTO ids
    FROM (SELECT id FROM new_rows LIMIT 500) n;
  ELSE
    SELECT jsonb_agg(jsonb_build_object('id', c.id)) INTO ids
    FROM (
      SELECT n.id
      FROM new_rows n
      JOIN old_rows o ON o.id = n.id
      WHERE (to_jsonb(n) - 'updated_at' - 'facets_updated_at')
        IS DISTINCT FROM (to_jsonb(o) - 'updated_at' - 'facets_updated_at')
      LIMIT 500
    ) c;
  END IF;

  IF ids IS NULL THEN
    RETURN NULL;
  END IF;

  PERFORM net.http_post(
    url := 'https://project--02208d51-b513-401f-a97f-9e38a2a4260f.lovable.app/api/public/notify-search-engines',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-internal-token', public._internal_job_token()
    ),
    body := jsonb_build_object(
      'type', TG_OP,
      'schema', TG_TABLE_SCHEMA,
      'table', TG_TABLE_NAME,
      'records', ids
    ),
    timeout_milliseconds := 30000
  );
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_search_engines_dispatch() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_indexnow_designers_insert
  AFTER INSERT ON public.designers
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.notify_search_engines_dispatch();
CREATE TRIGGER trg_indexnow_designers_update
  AFTER UPDATE ON public.designers
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.notify_search_engines_dispatch();

CREATE TRIGGER trg_indexnow_public_picks_insert
  AFTER INSERT ON public.designer_curator_picks_public
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.notify_search_engines_dispatch();
CREATE TRIGGER trg_indexnow_public_picks_update
  AFTER UPDATE ON public.designer_curator_picks_public
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.notify_search_engines_dispatch();

CREATE TRIGGER trg_indexnow_journal_insert
  AFTER INSERT ON public.journal_articles
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.notify_search_engines_dispatch();
CREATE TRIGGER trg_indexnow_journal_update
  AFTER UPDATE ON public.journal_articles
  REFERENCING OLD TABLE AS old_rows NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.notify_search_engines_dispatch();