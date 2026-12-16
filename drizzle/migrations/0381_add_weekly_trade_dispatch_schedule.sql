CREATE TABLE public.trade_dispatch_schedules (
  id text PRIMARY KEY DEFAULT 'weekly' CHECK (id = 'weekly'),
  enabled boolean NOT NULL DEFAULT false,
  content jsonb NOT NULL DEFAULT '{}'::jsonb,
  pick_id uuid,
  include_newsletter boolean NOT NULL DEFAULT false,
  updated_by uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.trade_dispatch_schedules TO service_role;
REVOKE ALL ON public.trade_dispatch_schedules FROM anon, authenticated;
ALTER TABLE public.trade_dispatch_schedules ENABLE ROW LEVEL SECURITY;