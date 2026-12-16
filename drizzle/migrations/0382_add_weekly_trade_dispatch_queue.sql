CREATE TABLE public.trade_dispatch_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scheduled_for date NOT NULL UNIQUE,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  pick_id uuid,
  include_newsletter boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sending','sent','partial','failed')),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
GRANT ALL ON public.trade_dispatch_queue TO service_role;
REVOKE ALL ON public.trade_dispatch_queue FROM anon, authenticated;
ALTER TABLE public.trade_dispatch_queue ENABLE ROW LEVEL SECURITY;
CREATE INDEX trade_dispatch_queue_due_idx ON public.trade_dispatch_queue (status, scheduled_for);
CREATE UNIQUE INDEX trade_dispatch_queue_queued_pick_idx ON public.trade_dispatch_queue (pick_id) WHERE pick_id IS NOT NULL AND status IN ('queued','sending');

INSERT INTO public.trade_dispatch_queue (scheduled_for, content, pick_id, include_newsletter, created_by)
SELECT DATE '2026-12-22', s.content, s.pick_id, s.include_newsletter, s.updated_by
FROM public.trade_dispatch_schedules s
WHERE s.id = 'weekly' AND s.enabled
  AND NOT EXISTS (SELECT 1 FROM public.trade_dispatch_queue q WHERE q.scheduled_for = DATE '2026-12-22');

COMMENT ON COLUMN public.trade_dispatch_schedules.content IS 'DEPRECATED: replaced by trade_dispatch_queue.content';
COMMENT ON COLUMN public.trade_dispatch_schedules.pick_id IS 'DEPRECATED: replaced by trade_dispatch_queue.pick_id';

CREATE OR REPLACE FUNCTION public.claim_trade_dispatch_issue()
RETURNS SETOF public.trade_dispatch_queue
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.trade_dispatch_schedules WHERE id = 'weekly' AND enabled) THEN
    RETURN;
  END IF;
  RETURN QUERY
  UPDATE public.trade_dispatch_queue q
     SET status = 'sending'
   WHERE q.id = (
     SELECT candidate.id FROM public.trade_dispatch_queue candidate
     WHERE candidate.status = 'queued'
       AND candidate.scheduled_for <= (now() AT TIME ZONE 'Asia/Singapore')::date
     ORDER BY candidate.scheduled_for, candidate.created_at, candidate.id
     FOR UPDATE SKIP LOCKED
     LIMIT 1
   )
  RETURNING q.*;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_trade_dispatch_issue() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_trade_dispatch_issue() TO service_role;

CREATE OR REPLACE FUNCTION public.complete_trade_dispatch_issue(p_id uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_status NOT IN ('sent','partial','failed') THEN
    RAISE EXCEPTION 'Invalid dispatch result';
  END IF;
  UPDATE public.trade_dispatch_queue
     SET status = p_status, completed_at = now()
   WHERE id = p_id AND status = 'sending';
END;
$$;
REVOKE ALL ON FUNCTION public.complete_trade_dispatch_issue(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_trade_dispatch_issue(uuid, text) TO service_role;