DO $do$
DECLARE
  v_def text;
  v_new text;
  v_pat constant text := '''x-cron-secret''\s*,\s*''[^'']+''';
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'invoke_scrape_products_with_retry';
  IF v_def IS NULL THEN
    RAISE EXCEPTION 'scheduled scrape function not found';
  END IF;
  v_new := regexp_replace(v_def, v_pat, '''x-internal-token'', public._internal_job_token()', 'gi');
  IF v_new ~* v_pat OR v_new !~ '_internal_job_token' THEN
    RAISE EXCEPTION 'inline credential could not be removed from the scheduled scrape function';
  END IF;
  EXECUTE v_new;
END
$do$;