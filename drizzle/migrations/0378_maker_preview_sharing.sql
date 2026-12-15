CREATE TABLE public.maker_preview_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  designer_id uuid NOT NULL REFERENCES public.designers(id) ON DELETE CASCADE,
  email text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
  invited_by uuid,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX maker_preview_invites_designer_idx ON public.maker_preview_invites (designer_id, created_at DESC);

CREATE TABLE public.maker_preview_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  designer_id uuid NOT NULL REFERENCES public.designers(id) ON DELETE CASCADE,
  invite_id uuid REFERENCES public.maker_preview_invites(id) ON DELETE SET NULL,
  pick_id uuid REFERENCES public.designer_curator_picks(id) ON DELETE CASCADE,
  author_email text NOT NULL,
  from_staff boolean NOT NULL DEFAULT false,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX maker_preview_comments_designer_idx ON public.maker_preview_comments (designer_id, created_at);
CREATE INDEX maker_preview_comments_invite_idx ON public.maker_preview_comments (invite_id);
CREATE INDEX maker_preview_comments_pick_idx ON public.maker_preview_comments (pick_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.maker_preview_invites, public.maker_preview_comments TO authenticated;
GRANT ALL ON public.maker_preview_invites, public.maker_preview_comments TO service_role;

ALTER TABLE public.maker_preview_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_preview_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage maker preview invites" ON public.maker_preview_invites
  FOR ALL TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins manage maker preview comments" ON public.maker_preview_comments
  FOR ALL TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));

CREATE FUNCTION public.create_maker_preview_invite(_designer_id uuid, _email text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions' AS $$
DECLARE _token text; _id uuid; _e text := lower(trim(_email));
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(_e) > 255 THEN RAISE EXCEPTION 'Invalid email'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.designers WHERE id = _designer_id) THEN RAISE EXCEPTION 'Unknown maker'; END IF;
  _token := encode(extensions.gen_random_bytes(24), 'hex');
  INSERT INTO public.maker_preview_invites(designer_id, email, token_hash, invited_by)
  VALUES (_designer_id, _e, encode(extensions.digest(_token, 'sha256'), 'hex'), auth.uid())
  RETURNING id INTO _id;
  RETURN jsonb_build_object('id', _id, 'token', _token);
END $$;

CREATE FUNCTION public._maker_preview_invite(_token text)
RETURNS public.maker_preview_invites LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public', 'extensions' AS $$
  SELECT i.* FROM public.maker_preview_invites i
  WHERE i.status = 'active' AND i.expires_at > now()
    AND i.token_hash = encode(extensions.digest(coalesce(_token, ''), 'sha256'), 'hex')
  LIMIT 1
$$;

CREATE FUNCTION public._maker_preview_comment_json(c public.maker_preview_comments)
RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT jsonb_build_object('id', c.id, 'pick_id', c.pick_id, 'author_email', c.author_email,
    'from_staff', c.from_staff, 'body', c.body, 'resolved', c.resolved_at IS NOT NULL, 'created_at', c.created_at)
$$;

CREATE FUNCTION public.maker_preview_view(_token text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions' AS $$
DECLARE inv public.maker_preview_invites;
BEGIN
  inv := public._maker_preview_invite(_token);
  IF inv.id IS NULL THEN RETURN NULL; END IF;
  UPDATE public.maker_preview_invites SET last_seen_at = now() WHERE id = inv.id;
  RETURN jsonb_build_object(
    'viewer_email', inv.email,
    'expires_at', inv.expires_at,
    'designer', (SELECT jsonb_build_object(
        'name', coalesce(nullif(trim(d.display_name), ''), d.name), 'specialty', d.specialty,
        'biography', d.biography, 'philosophy', d.philosophy, 'notable_works', d.notable_works,
        'image_url', d.image_url, 'hero_image_url', coalesce(nullif(d.wide_hero_image_url, ''), d.hero_image_url),
        'logo_url', d.logo_url)
      FROM public.designers d WHERE d.id = inv.designer_id),
    'pieces', coalesce((SELECT jsonb_agg(jsonb_build_object(
        'id', p.id, 'title', trim(p.title), 'subtitle', p.subtitle, 'category', p.category, 'subcategory', p.subcategory,
        'materials', p.materials, 'materials_description', p.materials_description, 'dimensions', p.dimensions,
        'description', p.description, 'edition', p.edition, 'lead_time', p.lead_time, 'origin', p.origin,
        'image_url', p.image_url, 'hover_image_url', p.hover_image_url, 'gallery_images', coalesce(to_jsonb(p.gallery_images), '[]'::jsonb),
        'variants', coalesce((SELECT jsonb_agg(jsonb_build_object('label', v->>'label', 'base', v->>'base', 'top', v->>'top'))
          FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p.size_variants) = 'array' THEN p.size_variants ELSE '[]'::jsonb END) v), '[]'::jsonb)
      ) ORDER BY p.sort_order, p.title)
      FROM public.designer_curator_picks p
      WHERE p.designer_id = inv.designer_id AND NOT coalesce(p.is_hidden, false)), '[]'::jsonb),
    'comments', coalesce((SELECT jsonb_agg(public._maker_preview_comment_json(c) ORDER BY c.created_at)
      FROM public.maker_preview_comments c WHERE c.designer_id = inv.designer_id), '[]'::jsonb)
  );
END $$;

CREATE FUNCTION public.add_maker_preview_comment(_token text, _pick_id uuid, _body text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions' AS $$
DECLARE inv public.maker_preview_invites; c public.maker_preview_comments; _b text := trim(coalesce(_body, ''));
BEGIN
  inv := public._maker_preview_invite(_token);
  IF inv.id IS NULL THEN RAISE EXCEPTION 'Access ended'; END IF;
  IF char_length(_b) < 1 OR char_length(_b) > 2000 THEN RAISE EXCEPTION 'Invalid comment'; END IF;
  IF _pick_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.designer_curator_picks p
    WHERE p.id = _pick_id AND p.designer_id = inv.designer_id AND NOT coalesce(p.is_hidden, false)
  ) THEN RAISE EXCEPTION 'Unknown piece'; END IF;
  IF (SELECT count(*) FROM public.maker_preview_comments x
      WHERE x.invite_id = inv.id AND x.created_at > now() - interval '1 hour') >= 60 THEN
    RAISE EXCEPTION 'Too many comments';
  END IF;
  INSERT INTO public.maker_preview_comments(designer_id, invite_id, pick_id, author_email, body)
  VALUES (inv.designer_id, inv.id, _pick_id, inv.email, _b) RETURNING * INTO c;
  RETURN public._maker_preview_comment_json(c);
END $$;

REVOKE EXECUTE ON FUNCTION public.create_maker_preview_invite(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_maker_preview_invite(uuid, text) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public._maker_preview_invite(text) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._maker_preview_comment_json(public.maker_preview_comments) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.maker_preview_view(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.add_maker_preview_comment(text, uuid, text) TO anon, authenticated, service_role;