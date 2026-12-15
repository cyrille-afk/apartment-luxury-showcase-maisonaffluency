ALTER TABLE public.maker_preview_invites
  ADD COLUMN IF NOT EXISTS access_code_hash text,
  ADD COLUMN IF NOT EXISTS access_code_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS access_code_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS access_code_sent_at timestamptz;

CREATE TABLE public.maker_preview_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_id uuid NOT NULL REFERENCES public.maker_preview_invites(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX maker_preview_sessions_invite_id_idx ON public.maker_preview_sessions (invite_id);
GRANT ALL ON public.maker_preview_sessions TO service_role;
ALTER TABLE public.maker_preview_sessions ENABLE ROW LEVEL SECURITY;
-- No policies: sessions are reached only through SECURITY DEFINER functions.

-- A preview credential is now a verified session, never the invitation token.
CREATE OR REPLACE FUNCTION public._maker_preview_invite(_token text)
 RETURNS public.maker_preview_invites
 LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $$
  SELECT i.* FROM public.maker_preview_sessions s
  JOIN public.maker_preview_invites i ON i.id = s.invite_id
  WHERE s.token_hash = encode(extensions.digest(coalesce(_token, ''), 'sha256'), 'hex')
    AND s.expires_at > now() AND i.status = 'active' AND i.expires_at > now()
  LIMIT 1
$$;
REVOKE ALL ON FUNCTION public._maker_preview_invite(text) FROM PUBLIC, anon, authenticated;

-- Earlier emails carried the long invitation token: it now only reveals which short address to open.
CREATE OR REPLACE FUNCTION public.maker_preview_slug(_token text)
 RETURNS text
 LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $$
  SELECT d.slug FROM public.maker_preview_invites i
  JOIN public.designers d ON d.id = i.designer_id
  WHERE i.status = 'active' AND i.expires_at > now()
    AND i.token_hash = encode(extensions.digest(coalesce(_token, ''), 'sha256'), 'hex')
  LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION public.maker_preview_slug(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.maker_preview_access_request(_slug text, _email text)
 RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $$
DECLARE inv public.maker_preview_invites; _code text; _name text;
BEGIN
  SELECT i.* INTO inv FROM public.maker_preview_invites i
  JOIN public.designers d ON d.id = i.designer_id
  WHERE d.slug = lower(trim(_slug)) AND i.email = lower(trim(_email))
    AND i.status = 'active' AND i.expires_at > now()
  ORDER BY i.created_at DESC LIMIT 1;
  IF inv.id IS NULL THEN RETURN NULL; END IF;
  IF inv.access_code_sent_at > now() - interval '45 seconds' THEN RAISE EXCEPTION 'Please wait before requesting another code'; END IF;
  _code := lpad(((('x' || encode(extensions.gen_random_bytes(4), 'hex'))::bit(32)::bigint) % 1000000)::text, 6, '0');
  UPDATE public.maker_preview_invites SET access_code_hash = encode(extensions.digest(_code || inv.id::text, 'sha256'), 'hex'),
    access_code_expires_at = now() + interval '10 minutes', access_code_attempts = 0, access_code_sent_at = now()
  WHERE id = inv.id;
  SELECT coalesce(nullif(trim(d.display_name), ''), d.name) INTO _name FROM public.designers d WHERE d.id = inv.designer_id;
  RETURN jsonb_build_object('email', inv.email, 'code', _code, 'maker_name', _name);
END $$;

CREATE OR REPLACE FUNCTION public.maker_preview_access_verify(_slug text, _email text, _code text)
 RETURNS text
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $$
DECLARE inv public.maker_preview_invites; _token text;
BEGIN
  SELECT i.* INTO inv FROM public.maker_preview_invites i
  JOIN public.designers d ON d.id = i.designer_id
  WHERE d.slug = lower(trim(_slug)) AND i.email = lower(trim(_email))
    AND i.status = 'active' AND i.expires_at > now() AND i.access_code_hash IS NOT NULL
  ORDER BY i.access_code_sent_at DESC NULLS LAST LIMIT 1;
  IF inv.id IS NULL OR inv.access_code_expires_at < now() OR inv.access_code_attempts >= 5 THEN RETURN NULL; END IF;
  IF inv.access_code_hash <> encode(extensions.digest(coalesce(_code, '') || inv.id::text, 'sha256'), 'hex') THEN
    UPDATE public.maker_preview_invites SET access_code_attempts = access_code_attempts + 1 WHERE id = inv.id;
    RETURN NULL;
  END IF;
  _token := encode(extensions.gen_random_bytes(24), 'hex');
  INSERT INTO public.maker_preview_sessions(invite_id, token_hash, expires_at)
  VALUES (inv.id, encode(extensions.digest(_token, 'sha256'), 'hex'), inv.expires_at);
  UPDATE public.maker_preview_invites SET access_code_hash = NULL, access_code_expires_at = NULL, access_code_attempts = 0 WHERE id = inv.id;
  RETURN _token;
END $$;

REVOKE ALL ON FUNCTION public.maker_preview_access_request(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.maker_preview_access_verify(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.maker_preview_access_request(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.maker_preview_access_verify(text, text, text) TO service_role;