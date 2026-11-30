ALTER TABLE public.developer_projects
  ADD COLUMN IF NOT EXISTS invited_emails text[] NOT NULL DEFAULT '{}';

UPDATE public.developer_projects
SET invited_emails = ARRAY[lower(trim(client_email))]
WHERE client_email IS NOT NULL
  AND trim(client_email) <> ''
  AND NOT (lower(trim(client_email)) = ANY(invited_emails));

CREATE OR REPLACE FUNCTION public.sync_developer_project_invited_emails()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE normalized text;
BEGIN
  IF NEW.invited_emails IS NULL THEN
    NEW.invited_emails := '{}';
  END IF;
  IF NEW.client_email IS NOT NULL AND trim(NEW.client_email) <> '' THEN
    normalized := lower(trim(NEW.client_email));
    IF NOT (normalized = ANY(NEW.invited_emails)) THEN
      NEW.invited_emails := array_append(NEW.invited_emails, normalized);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_developer_projects_sync_invited_emails ON public.developer_projects;
CREATE TRIGGER trg_developer_projects_sync_invited_emails
  BEFORE INSERT OR UPDATE OF client_email ON public.developer_projects
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_developer_project_invited_emails();

CREATE TABLE IF NOT EXISTS public.viewing_room_access_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  developer_project_id uuid NOT NULL REFERENCES public.developer_projects(id) ON DELETE CASCADE,
  email text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamptz NOT NULL DEFAULT now(),
  used_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_viewing_room_access_codes_lookup
  ON public.viewing_room_access_codes (developer_project_id, lower(email), sent_at DESC);

GRANT ALL ON public.viewing_room_access_codes TO service_role;

ALTER TABLE public.viewing_room_access_codes ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.request_viewing_room_email_code(
  _developer_project_id uuid,
  _email text,
  _attempt_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
DECLARE
  permitted boolean;
  d public.developer_projects;
  normalized_email text;
  recent_sent timestamptz;
  _code text;
  _id uuid := gen_random_uuid();
BEGIN
  IF _developer_project_id IS NULL OR _email IS NULL OR trim(_email) = '' OR _attempt_key IS NULL OR length(_attempt_key) <> 64 THEN
    RETURN NULL;
  END IF;

  SELECT allowed INTO permitted
  FROM public.concierge_check_rate_limit('viewing-room-otp-req:' || _attempt_key, 10, 900);
  IF NOT permitted THEN
    RETURN jsonb_build_object('status', 'rate_limited');
  END IF;

  normalized_email := lower(trim(_email));

  SELECT * INTO d
  FROM public.developer_projects
  WHERE id = _developer_project_id
    AND access_revoked_at IS NULL
    AND (access_expires_at IS NULL OR access_expires_at > now())
    AND (
      lower(trim(coalesce(client_email, ''))) = normalized_email
      OR normalized_email = ANY(invited_emails)
    )
  LIMIT 1;

  IF d.id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT sent_at INTO recent_sent
  FROM public.viewing_room_access_codes
  WHERE developer_project_id = d.id
    AND lower(email) = normalized_email
  ORDER BY sent_at DESC
  LIMIT 1;

  IF recent_sent IS NOT NULL AND recent_sent > now() - interval '45 seconds' THEN
    RETURN jsonb_build_object('status', 'cooldown');
  END IF;

  _code := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');

  INSERT INTO public.viewing_room_access_codes (
    id, developer_project_id, email, code_hash, expires_at, attempts, sent_at
  ) VALUES (
    _id,
    d.id,
    normalized_email,
    encode(extensions.digest(_code || _id::text, 'sha256'), 'hex'),
    now() + interval '10 minutes',
    0,
    now()
  );

  RETURN jsonb_build_object(
    'status', 'issued',
    'id', _id,
    'email', normalized_email,
    'code', _code,
    'developer_name', d.developer_name,
    'developer_logo_url', d.developer_logo_url
  );
END;
$$;

REVOKE ALL ON FUNCTION public.request_viewing_room_email_code(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_viewing_room_email_code(uuid, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.verify_viewing_room_email_code(
  _developer_project_id uuid,
  _email text,
  _code text,
  _attempt_key text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
DECLARE
  permitted boolean;
  d public.developer_projects;
  rec public.viewing_room_access_codes;
  normalized_email text;
  cleaned_code text;
BEGIN
  cleaned_code := trim(coalesce(_code, ''));
  IF _developer_project_id IS NULL OR _email IS NULL OR trim(_email) = '' OR cleaned_code !~ '^\d{6}$' OR _attempt_key IS NULL OR length(_attempt_key) <> 64 THEN
    RETURN NULL;
  END IF;

  SELECT allowed INTO permitted
  FROM public.concierge_check_rate_limit('viewing-room-otp-ver:' || _attempt_key, 20, 900);
  IF NOT permitted THEN
    RETURN NULL;
  END IF;

  normalized_email := lower(trim(_email));

  SELECT * INTO d
  FROM public.developer_projects
  WHERE id = _developer_project_id
    AND access_revoked_at IS NULL
    AND (access_expires_at IS NULL OR access_expires_at > now())
  LIMIT 1;

  IF d.id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO rec
  FROM public.viewing_room_access_codes
  WHERE developer_project_id = d.id
    AND lower(email) = normalized_email
  ORDER BY sent_at DESC
  LIMIT 1
  FOR UPDATE;

  IF rec.id IS NULL OR rec.used_at IS NOT NULL OR rec.expires_at <= now() OR rec.attempts >= 5 THEN
    RETURN NULL;
  END IF;

  IF rec.code_hash <> encode(extensions.digest(cleaned_code || rec.id::text, 'sha256'), 'hex') THEN
    UPDATE public.viewing_room_access_codes
    SET attempts = attempts + 1
    WHERE id = rec.id;
    RETURN NULL;
  END IF;

  UPDATE public.viewing_room_access_codes
  SET used_at = now()
  WHERE id = rec.id;

  RETURN d.access_token;
END;
$$;

REVOKE ALL ON FUNCTION public.verify_viewing_room_email_code(uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_viewing_room_email_code(uuid, text, text, text) TO service_role;