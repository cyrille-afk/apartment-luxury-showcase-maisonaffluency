-- 1. Unschedule dead retry-trade-verification-15m and empty-polling studio-push-dispatch-15m
DO $$
DECLARE
  jid bigint;
BEGIN
  FOR jid IN
    SELECT jobid
    FROM cron.job
    WHERE jobname IN ('retry-trade-verification-15m', 'studio-push-dispatch-15m')
  LOOP
    PERFORM cron.unschedule(jid);
  END LOOP;
END $$;

-- 2. Event-driven wake for studio_alerts push notifications (private hashed single-use wake tokens)
CREATE TABLE IF NOT EXISTS public.studio_push_wakes (
  token_hash text PRIMARY KEY,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '10 minutes'
);

GRANT ALL ON public.studio_push_wakes TO service_role;
ALTER TABLE public.studio_push_wakes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.consume_studio_push_wake(wake_token text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $function$
DECLARE
  v_ok boolean := false;
BEGIN
  IF wake_token IS NULL OR length(wake_token) < 32 THEN
    RETURN false;
  END IF;
  DELETE FROM public.studio_push_wakes
   WHERE token_hash = encode(digest(wake_token, 'sha256'), 'hex')
     AND expires_at > now()
   RETURNING true INTO v_ok;
  RETURN COALESCE(v_ok, false);
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_studio_push_wake(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_studio_push_wake(text) TO service_role;

CREATE OR REPLACE FUNCTION public.studio_alerts_dispatch_push()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $function$
DECLARE
  v_token text;
BEGIN
  v_token := encode(gen_random_bytes(32), 'hex');
  DELETE FROM public.studio_push_wakes WHERE expires_at < now();
  INSERT INTO public.studio_push_wakes(token_hash)
  VALUES (encode(digest(v_token, 'sha256'), 'hex'));

  PERFORM net.http_post(
    url := 'https://dcrauiygaezoduwdjmsm.supabase.co/functions/v1/dispatch-studio-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-wake-token', v_token
    ),
    body := '{}'::jsonb
  );
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'studio_alerts_dispatch_push failed (alert preserved): %', SQLERRM;
  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.studio_alerts_dispatch_push() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_studio_alerts_dispatch_push ON public.studio_alerts;
CREATE TRIGGER trg_studio_alerts_dispatch_push
  AFTER INSERT ON public.studio_alerts
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.studio_alerts_dispatch_push();

-- 3. Relax sub-hourly monitoring jobs to hourly (0 * * * *)
DO $$
DECLARE
  rec record;
BEGIN
  FOR rec IN
    SELECT jobid
    FROM cron.job
    WHERE jobname IN ('uptime-monitor-5m', 'monitor-webhook-worker', 'security-monitor-15min')
  LOOP
    PERFORM cron.alter_job(rec.jobid, schedule := '0 * * * *');
  END LOOP;
END $$;

-- 4. Daily retention for cron.job_run_details (keep 7 days)
DO $$
DECLARE
  jid bigint;
BEGIN
  FOR jid IN
    SELECT jobid
    FROM cron.job
    WHERE jobname = 'prune-cron-job-run-details-daily'
  LOOP
    PERFORM cron.unschedule(jid);
  END LOOP;
END $$;

SELECT cron.schedule(
  'prune-cron-job-run-details-daily',
  '15 4 * * *',
  $$
  DELETE FROM cron.job_run_details
  WHERE end_time < now() - interval '7 days';
  $$
);