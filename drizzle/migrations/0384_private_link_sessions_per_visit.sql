CREATE OR REPLACE FUNCTION public.board_access_verify(_slug text, _email text, _code text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE inv public.board_invites; _token text;
BEGIN
  SELECT i.* INTO inv FROM public.board_invites i
  WHERE lower(i.email) = lower(trim(_email)) AND i.status <> 'revoked' AND i.expires_at > now()
    AND public._board_slug(i.board_id) = public._norm_board_path(_slug) AND i.access_code_hash IS NOT NULL
  ORDER BY i.created_at DESC LIMIT 1;
  IF inv.id IS NULL OR inv.access_code_expires_at < now() OR inv.access_code_attempts >= 5 THEN RETURN NULL; END IF;
  IF inv.access_code_hash <> encode(digest(coalesce(_code,'') || inv.id::text, 'sha256'), 'hex') THEN
    UPDATE public.board_invites SET access_code_attempts = access_code_attempts + 1 WHERE id = inv.id;
    RETURN NULL;
  END IF;
  _token := encode(gen_random_bytes(24), 'hex');
  -- A visit, not a standing pass: the browser drops its cookie on close and this caps a browser left open.
  INSERT INTO public.board_guest_sessions(invite_id, token_hash, expires_at)
  VALUES (inv.id, encode(digest(_token, 'sha256'), 'hex'), least(inv.expires_at, now() + interval '12 hours'));
  UPDATE public.board_invites SET access_code_hash = NULL, access_code_expires_at = NULL, access_code_attempts = 0,
    status = CASE WHEN status = 'pending' THEN 'accepted' ELSE status END
  WHERE id = inv.id;
  RETURN _token;
END $function$;

CREATE OR REPLACE FUNCTION public.maker_preview_access_verify(_slug text, _email text, _code text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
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
  -- A visit, not a standing pass: the browser drops its cookie on close and this caps a browser left open.
  INSERT INTO public.maker_preview_sessions(invite_id, token_hash, expires_at)
  VALUES (inv.id, encode(extensions.digest(_token, 'sha256'), 'hex'), least(inv.expires_at, now() + interval '12 hours'));
  UPDATE public.maker_preview_invites SET access_code_hash = NULL, access_code_expires_at = NULL, access_code_attempts = 0 WHERE id = inv.id;
  RETURN _token;
END $function$;