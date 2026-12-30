DO $do$
DECLARE
  r record;
  v_new text;
  v_tok constant text := '''x-internal-token'', public._internal_job_token()';
BEGIN
  FOR r IN SELECT jobid, jobname, command FROM cron.job WHERE command ~* 'x-cron-secret' LOOP
    v_new := r.command;
    -- jsonb_build_object(..., 'X-Cron-Secret', '<inline>')
    v_new := regexp_replace(v_new, '''x-cron-secret''\s*,\s*''[^'']+''', v_tok, 'gi');
    -- jsonb_build_object(..., 'x-cron-secret', (SELECT ... LIMIT 1))
    v_new := regexp_replace(v_new, '''x-cron-secret''\s*,\s*\(SELECT[^)]*\)', v_tok, 'gi');
    -- '{..., "X-Cron-Secret": "<inline>"}'::jsonb
    v_new := regexp_replace(
      v_new,
      '(headers\s*:=\s*''\{[^'']*?),\s*"x-cron-secret"\s*:\s*"[^"]+"\s*(\}''::jsonb)',
      '\1\2 || jsonb_build_object(' || v_tok || ')',
      'gi');
    IF v_new ~* 'x-cron-secret' OR v_new !~ '_internal_job_token\(\)' THEN
      RAISE EXCEPTION 'scheduled job % still carries the shared key', r.jobname;
    END IF;
    PERFORM cron.alter_job(job_id := r.jobid, command := v_new);
  END LOOP;
  IF EXISTS (SELECT 1 FROM cron.job WHERE command ~* 'x-cron-secret') THEN
    RAISE EXCEPTION 'a scheduled job still carries the shared key';
  END IF;
END
$do$;