CREATE OR REPLACE FUNCTION public._viewing_room_axis_colours_for_pick(_pick_id uuid, _brand text, _value text, _textile boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  val text := btrim(coalesce(_value, ''));
  fam text := btrim(regexp_replace(val, '\s*(leather\s+)?range\s*$', '', 'i'));
  fam_short text := btrim(regexp_replace(fam, '\s+(fabric|leather)\s*$', '', 'i'));
  out jsonb := '[]'::jsonb;
BEGIN
  IF val ~* '(^|\y)com(\y|$)|customer' THEN
    RETURN '[]'::jsonb;
  END IF;

  IF _pick_id IS NOT NULL THEN
    IF val = '' OR val ~* '^(upholster(ed|y)?(\s+fabric)?|selected\s+fabrics?|all\s+fabrics?|fabrics?|textiles?)$' THEN
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', s.fabric_id,
        'name', s.name,
        'category', s.category,
        'brand_name', coalesce(s.supplier, _brand, ''),
        'image_url', s.image_url,
        'material_type', NULL,
        'color_family', NULL
      ) ORDER BY s.sort_order NULLS LAST, s.name), '[]'::jsonb) INTO out
      FROM (
        SELECT DISTINCT ON (s.fabric_id) s.fabric_id, s.name, s.category, s.supplier, s.image_url, s.sort_order
        FROM public.product_fabric_swatches_public s
        WHERE s.pick_id = _pick_id
          AND s.is_active
          AND s.image_url IS NOT NULL
          AND CASE WHEN _textile THEN s.category ~* 'fabric|leather|upholster' ELSE s.category !~* 'fabric|leather|upholster' END
        ORDER BY s.fabric_id, s.sort_order NULLS LAST, s.name
      ) s;
      IF jsonb_array_length(out) > 0 THEN
        RETURN out;
      END IF;
    ELSIF length(fam) >= 2 THEN
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'id', s.fabric_id,
        'name', s.name,
        'category', s.category,
        'brand_name', coalesce(s.supplier, _brand, ''),
        'image_url', s.image_url,
        'material_type', NULL,
        'color_family', NULL
      ) ORDER BY s.sort_order NULLS LAST, s.name), '[]'::jsonb) INTO out
      FROM (
        SELECT DISTINCT ON (s.fabric_id) s.fabric_id, s.name, s.category, s.supplier, s.image_url, s.sort_order
        FROM public.product_fabric_swatches_public s
        WHERE s.pick_id = _pick_id
          AND s.is_active
          AND s.image_url IS NOT NULL
          AND CASE WHEN _textile THEN s.category ~* 'fabric|leather|upholster' ELSE s.category !~* 'fabric|leather|upholster' END
          AND (
            lower(btrim(coalesce(s.price_tier_label, ''))) = lower(val)
            OR lower(btrim(coalesce(s.price_tier_label, ''))) = lower(fam)
            OR lower(btrim(s.name)) = lower(fam)
            OR lower(btrim(s.name)) LIKE lower(fam) || ' %'
            OR lower(btrim(s.name)) LIKE lower(fam) || '-%'
            OR (length(fam_short) >= 3 AND (
              lower(btrim(s.name)) = lower(fam_short)
              OR lower(btrim(s.name)) LIKE lower(fam_short) || ' %'
              OR lower(btrim(s.name)) LIKE lower(fam_short) || '-%'
            ))
            OR (NOT _textile AND lower(btrim(s.name)) LIKE '%' || lower(fam) || '%')
          )
        ORDER BY s.fabric_id, s.sort_order NULLS LAST, s.name
        LIMIT 48
      ) s;
      IF jsonb_array_length(out) > 0 THEN
        RETURN out;
      END IF;
    END IF;
  END IF;

  RETURN public._viewing_room_axis_colours(_brand, _value, _textile);
END $function$;

CREATE OR REPLACE FUNCTION public.get_viewing_room_subcategory_alternatives(_token text, _package_id uuid, _slot_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  p public.furniture_packages;
  r public.hotspot_slot_rules;
  src public.trade_products;
  result jsonb;
BEGIN
  IF _token IS NULL OR length(_token) > 128 THEN RETURN NULL; END IF;
  SELECT fp.* INTO p
  FROM public.furniture_packages fp
  JOIN public.residence_layouts rl ON rl.id = fp.residence_layout_id
  JOIN public.developer_projects dp ON dp.id = rl.developer_project_id
  WHERE fp.id = _package_id
    AND dp.access_token = _token
    AND dp.access_revoked_at IS NULL
    AND (dp.access_expires_at IS NULL OR dp.access_expires_at > now());
  IF p.id IS NULL THEN RETURN NULL; END IF;

  SELECT * INTO r FROM public.hotspot_slot_rules WHERE furniture_package_id = p.id AND board_item_id = _slot_id;
  IF NOT coalesce(p.allow_alternatives, false) OR NOT coalesce(r.is_swappable, true) THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT t.* INTO src
  FROM public.client_board_items i
  JOIN public.trade_products t ON t.id = i.product_id
  WHERE i.id = _slot_id AND i.board_id = p.moodboard_id;
  IF src.id IS NULL THEN RETURN '[]'::jsonb; END IF;

  SELECT coalesce(jsonb_agg(item ORDER BY pin_order NULLS LAST, has_price DESC, has_image DESC, product_name, id), '[]'::jsonb) INTO result
  FROM (
    SELECT DISTINCT ON (lower(btrim(t.product_name)), lower(btrim(coalesce(t.brand_name, ''))))
      t.id,
      t.product_name,
      array_position(r.pinned_alternative_ids, t.id) AS pin_order,
      (pr.retail_price IS NOT NULL) AS has_price,
      (nullif(btrim(t.image_url), '') IS NOT NULL) AS has_image,
      jsonb_build_object(
        'id', t.id,
        'product_name', t.product_name,
        'brand_name', t.brand_name,
        'category', t.category,
        'subcategory', t.subcategory,
        'image_url', t.image_url,
        'dimensions', public._viewing_room_product_dimensions(t, NULL),
        'width_mm', coalesce(t.width_mm, dcp.width_mm),
        'depth_mm', coalesce(t.depth_mm, dcp.depth_mm),
        'height_mm', coalesce(t.height_mm, dcp.height_mm),
        'glb_url', coalesce((SELECT c.glb_url_compressed FROM public.catalog_items c WHERE c.id = t.id), t.glb_url),
        'lead_time', t.lead_time,
        'materials', '{}'::jsonb,
        'retail_price', pr.retail_price,
        'retail_price_from', pr.retail_price_from,
        'finish_options', '[]'::jsonb,
        'size_options', '[]'::jsonb
      ) AS item
    FROM public.trade_products t
    LEFT JOIN public.designer_curator_picks dcp ON dcp.id = t.source_pick_id
    CROSS JOIN LATERAL (
      SELECT CASE
        WHEN coalesce(t.currency, 'EUR') = p.currency THEN 1::numeric
        ELSE (SELECT cr.rate FROM public.currency_rates cr WHERE cr.base_currency = coalesce(t.currency, 'EUR') AND cr.target_currency = p.currency ORDER BY cr.rate_date DESC LIMIT 1)
      END AS rate
    ) fx
    CROSS JOIN LATERAL (
      SELECT public._shared_board_retail_price(t.rrp_price_cents, t.size_variants, NULL) AS raw
    ) rp
    CROSS JOIN LATERAL (
      SELECT
        CASE WHEN fx.rate > 0 AND (rp.raw->>'cents') IS NOT NULL THEN round((rp.raw->>'cents')::numeric * fx.rate) / 100 ELSE NULL END AS retail_price,
        coalesce((rp.raw->>'from')::boolean, false) AS retail_price_from
    ) pr
    WHERE t.is_active
      AND NOT coalesce(t.is_hidden, false)
      AND t.id <> src.id
      AND NOT (lower(btrim(t.product_name)) = lower(btrim(src.product_name)) AND lower(btrim(coalesce(t.brand_name, ''))) = lower(btrim(coalesce(src.brand_name, ''))))
      AND CASE
        WHEN nullif(btrim(src.subcategory), '') IS NOT NULL THEN public._viewing_room_subcategory_matches(src.subcategory, t.subcategory)
        WHEN nullif(btrim(src.category), '') IS NOT NULL THEN public._viewing_room_subcategory_matches(src.category, t.category)
        ELSE false
      END
    ORDER BY
      lower(btrim(t.product_name)),
      lower(btrim(coalesce(t.brand_name, ''))),
      (t.source_pick_id IS NOT NULL) DESC,
      (jsonb_typeof(t.size_variants) = 'array' AND jsonb_array_length(t.size_variants) > 0) DESC,
      (pr.retail_price IS NOT NULL) DESC,
      (t.glb_url IS NOT NULL) DESC,
      t.id
  ) rows;

  RETURN result;
END $function$;