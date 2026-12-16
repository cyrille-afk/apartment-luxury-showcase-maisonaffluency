CREATE OR REPLACE FUNCTION public.maker_preview_view(_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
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
        -- Finish choices only: option names, axis titles and the photo each finish maps to. Never prices.
        'base_axis_label', p.base_axis_label, 'top_axis_label', p.top_axis_label,
        'variant_image_map', coalesce(to_jsonb(p.variant_image_map), '{}'::jsonb),
        'swatches', coalesce((SELECT jsonb_agg(jsonb_build_object(
            'name', f.name, 'image_url', f.image_url, 'category', f.category, 'image_indices', coalesce(to_jsonb(pf.image_indices), '[]'::jsonb))
            ORDER BY pf.sort_order, f.name)
          FROM public.product_fabrics pf JOIN public.fabrics f ON f.id = pf.fabric_id
          WHERE pf.pick_id = p.id AND coalesce(f.is_active, true)), '[]'::jsonb),
        'variants', coalesce((SELECT jsonb_agg(jsonb_build_object('label', v->>'label', 'base', v->>'base', 'top', v->>'top'))
          FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p.size_variants) = 'array' THEN p.size_variants ELSE '[]'::jsonb END) v), '[]'::jsonb)
      ) ORDER BY p.sort_order, p.title)
      FROM public.designer_curator_picks p
      WHERE p.designer_id = inv.designer_id AND NOT coalesce(p.is_hidden, false)), '[]'::jsonb),
    'comments', coalesce((SELECT jsonb_agg(public._maker_preview_comment_json(c) ORDER BY c.created_at)
      FROM public.maker_preview_comments c WHERE c.designer_id = inv.designer_id), '[]'::jsonb)
  );
END $function$;