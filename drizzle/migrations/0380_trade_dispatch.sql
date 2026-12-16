CREATE TABLE public.trade_dispatches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_key uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  sent_by uuid NOT NULL,
  pick_id uuid,
  product_title text NOT NULL,
  designer_name text NOT NULL,
  subject text NOT NULL,
  issue_label text NOT NULL DEFAULT '',
  include_newsletter boolean NOT NULL DEFAULT false,
  recipient_count integer NOT NULL DEFAULT 0,
  sent_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'sending' CHECK (status IN ('sending','sent','partial','failed')),
  content jsonb NOT NULL DEFAULT '{}'::jsonb
);
GRANT SELECT ON public.trade_dispatches TO authenticated;
GRANT ALL ON public.trade_dispatches TO service_role;
ALTER TABLE public.trade_dispatches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read trade dispatches" ON public.trade_dispatches
  FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'super_admin')));

CREATE TABLE public.trade_dispatch_preferences (
  email text PRIMARY KEY CHECK (email = lower(email)),
  token text NOT NULL UNIQUE,
  unsubscribed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.trade_dispatch_preferences FROM anon, authenticated;
GRANT ALL ON public.trade_dispatch_preferences TO service_role;
ALTER TABLE public.trade_dispatch_preferences ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.trade_dispatch_audience(p_include_newsletter boolean)
RETURNS TABLE (email text, first_name text, token text)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH members AS (
    SELECT lower(p.email) AS email, nullif(trim(p.first_name), '') AS first_name
    FROM public.profiles p
    JOIN public.user_roles r ON r.user_id = p.id AND r.role = 'trade_user'
    WHERE p.trade_status = 'approved' AND coalesce(p.email, '') <> ''
  ), news AS (
    SELECT lower(u.email) AS email, nullif(trim(u.raw_user_meta_data->>'first_name'), '') AS first_name
    FROM auth.users u
    WHERE p_include_newsletter
      AND u.raw_user_meta_data->>'newsletter' = 'true'
      AND u.email_confirmed_at IS NOT NULL
      AND coalesce(u.email, '') <> ''
  ), audience AS (
    SELECT DISTINCT ON (a.email) a.email, a.first_name
    FROM (SELECT * FROM members UNION ALL SELECT * FROM news) a
    ORDER BY a.email, a.first_name NULLS LAST
  ), eligible AS (
    SELECT a.email, a.first_name
    FROM audience a
    WHERE NOT EXISTS (SELECT 1 FROM public.suppressed_emails s WHERE lower(s.email) = a.email)
      AND NOT EXISTS (
        SELECT 1 FROM public.trade_dispatch_preferences d
        WHERE d.email = a.email AND d.unsubscribed_at IS NOT NULL
      )
  ), ins AS (
    INSERT INTO public.trade_dispatch_preferences (email, token)
    SELECT e.email, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
    FROM eligible e
    ON CONFLICT (email) DO NOTHING
    RETURNING trade_dispatch_preferences.email, trade_dispatch_preferences.token
  )
  SELECT e.email, e.first_name, coalesce(i.token, d.token)
  FROM eligible e
  LEFT JOIN ins i ON i.email = e.email
  LEFT JOIN public.trade_dispatch_preferences d ON d.email = e.email
  ORDER BY e.email;
$$;
REVOKE ALL ON FUNCTION public.trade_dispatch_audience(boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.trade_dispatch_audience(boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.trade_dispatch_preference(p_token text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object('subscribed', d.unsubscribed_at IS NULL)
  FROM public.trade_dispatch_preferences d
  WHERE length(p_token) = 64 AND d.token = p_token;
$$;

CREATE OR REPLACE FUNCTION public.set_trade_dispatch_preference(p_token text, p_subscribed boolean)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_done boolean;
BEGIN
  IF p_token IS NULL OR length(p_token) <> 64 OR p_subscribed IS NULL THEN
    RETURN NULL;
  END IF;
  UPDATE public.trade_dispatch_preferences
     SET unsubscribed_at = CASE WHEN p_subscribed THEN NULL ELSE coalesce(unsubscribed_at, now()) END,
         updated_at = now()
   WHERE token = p_token
  RETURNING true INTO v_done;
  IF v_done IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object('subscribed', p_subscribed);
END;
$$;
REVOKE ALL ON FUNCTION public.trade_dispatch_preference(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_trade_dispatch_preference(text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.trade_dispatch_preference(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_trade_dispatch_preference(text, boolean) TO anon, authenticated, service_role;