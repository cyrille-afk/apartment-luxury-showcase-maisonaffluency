CREATE INDEX IF NOT EXISTS fabrics_active_lower_supplier_idx
  ON public.fabrics (lower(supplier))
  WHERE is_active AND image_url IS NOT NULL;

CREATE INDEX IF NOT EXISTS fabrics_active_lower_name_idx
  ON public.fabrics (lower(btrim(name)) text_pattern_ops)
  WHERE is_active AND image_url IS NOT NULL;

CREATE INDEX IF NOT EXISTS product_fabric_swatches_public_active_pick_idx
  ON public.product_fabric_swatches_public (pick_id, sort_order, name)
  WHERE is_active AND image_url IS NOT NULL;

CREATE OR REPLACE FUNCTION public._viewing_room_proposal_metadata(_item jsonb, _product uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result jsonb := _item;
  maker text;
  resolved jsonb;
BEGIN
  SELECT brand_name INTO maker FROM public.trade_products WHERE id = _product;
  SELECT coalesce(jsonb_object_agg(
    m.key,
    CASE
      WHEN btrim(coalesce(m.value->>'name', '')) ~ '^\d+$'
        THEN m.value || jsonb_build_object(
          'name',
          coalesce(
            f.name,
            'Selected ' || coalesce(nullif(m.value->>'category', ''), 'material') || ' — name to be confirmed'
          )
        )
      ELSE m.value
    END
  ), '{}'::jsonb) INTO resolved
  FROM jsonb_each(coalesce(_item->'materials', '{}'::jsonb)) m
  LEFT JOIN public.fabrics f
    ON btrim(coalesce(m.value->>'name', '')) ~ '^\d+$'
   AND m.value->>'id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   AND f.id = (m.value->>'id')::uuid
  WHERE m.key NOT LIKE 'default-%';
  RETURN result || jsonb_build_object('brand_name', maker, 'materials', resolved);
END $function$;

CREATE OR REPLACE FUNCTION public._viewing_room_editorial_product_without_sizes(_item jsonb, _product uuid, _currency text, _variant text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  t public.trade_products;
  dcp_w int;
  dcp_d int;
  dcp_h int;
  rate numeric;
  retail jsonb;
  options jsonb;
  variants jsonb;
  has_label_match boolean;
  has_base_size_match boolean;
  hydrated jsonb;
  resolved_dims text;
  resolved_glb text;
BEGIN
  SELECT * INTO t FROM public.trade_products WHERE id = _product AND is_active AND NOT coalesce(is_hidden, false);
  IF t.id IS NULL THEN
    RETURN _item || jsonb_build_object('finish_options', '[]'::jsonb);
  END IF;

  IF t.source_pick_id IS NOT NULL THEN
    SELECT width_mm, depth_mm, height_mm INTO dcp_w, dcp_d, dcp_h FROM public.designer_curator_picks WHERE id = t.source_pick_id;
  END IF;

  rate := CASE
    WHEN coalesce(t.currency, 'EUR') = _currency THEN 1
    ELSE (SELECT r.rate FROM public.currency_rates r WHERE r.base_currency = coalesce(t.currency, 'EUR') AND r.target_currency = _currency ORDER BY r.rate_date DESC LIMIT 1)
  END;
  retail := public._shared_board_retail_price(t.rrp_price_cents, t.size_variants, _variant);
  variants := CASE WHEN jsonb_typeof(t.size_variants) = 'array' THEN t.size_variants ELSE '[]'::jsonb END;

  has_label_match := coalesce(btrim(_variant), '') <> '' AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(variants) x
    WHERE coalesce(btrim(x->>'label'), '') <> '' AND _variant LIKE '%' || btrim(x->>'label') || '%'
  );
  has_base_size_match := coalesce(btrim(_variant), '') <> '' AND EXISTS (
    SELECT 1 FROM jsonb_array_elements(variants) x
    WHERE coalesce(btrim(x->>'base'), '') ~* '[0-9]+.*(cm|mm)' AND _variant LIKE '%' || btrim(x->>'base') || '%'
  );

  resolved_dims := coalesce(nullif(btrim(_item->>'dimensions'), ''), public._viewing_room_product_dimensions(t, _variant));
  SELECT coalesce(nullif(btrim(_item->>'glb_url'), ''), (SELECT c.glb_url_compressed FROM public.catalog_items c WHERE c.id = t.id), t.glb_url) INTO resolved_glb;

  hydrated := _item || jsonb_build_object(
    'product_name', coalesce(nullif(btrim(_item->>'product_name'), ''), t.product_name),
    'brand_name', coalesce(nullif(btrim(_item->>'brand_name'), ''), t.brand_name),
    'category', coalesce(nullif(btrim(_item->>'category'), ''), t.category),
    'subcategory', coalesce(nullif(btrim(_item->>'subcategory'), ''), t.subcategory),
    'image_url', coalesce(nullif(btrim(_item->>'image_url'), ''), t.image_url),
    'dimensions', resolved_dims,
    'width_mm', coalesce(round(nullif(_item->>'width_mm', '')::numeric)::int, t.width_mm, dcp_w),
    'depth_mm', coalesce(round(nullif(_item->>'depth_mm', '')::numeric)::int, t.depth_mm, dcp_d),
    'height_mm', coalesce(round(nullif(_item->>'height_mm', '')::numeric)::int, t.height_mm, dcp_h),
    'glb_url', resolved_glb,
    'lead_time', coalesce(nullif(btrim(_item->>'lead_time'), ''), t.lead_time)
  );

  WITH candidate_fabrics AS (
    SELECT f.id, f.name, f.category, f.supplier, f.image_url, 0 AS src_pri, coalesce(s.sort_order, 9999) AS ord_n
    FROM public.product_fabric_swatches_public s
    JOIN public.fabrics f ON f.id = s.fabric_id
    WHERE t.source_pick_id IS NOT NULL
      AND s.pick_id = t.source_pick_id
      AND s.is_active
      AND f.is_active
      AND f.image_url IS NOT NULL
    UNION ALL
    SELECT f.id, f.name, f.category, f.supplier, f.image_url, 1 AS src_pri, 9999 AS ord_n
    FROM public.fabrics f
    WHERE t.brand_name IS NOT NULL
      AND lower(f.supplier) = lower(t.brand_name)
      AND f.is_active
      AND f.image_url IS NOT NULL
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'key', v.ordinality::text,
    'label', concat_ws(' / ', nullif(btrim(v.value->>'top'), ''), nullif(btrim(v.value->>'base'), '')),
    'retail_price', round((v.value->>'price_cents')::numeric * rate) / 100,
    'image_url', hydrated->'image_url',
    'lead_time', coalesce(nullif(btrim(v.value->>'lead_time'), ''), t.lead_time),
    'materials', CASE
      WHEN (mat.m ? 'top') AND NOT (mat.m ? 'base') AND coalesce(btrim(v.value->>'base'), '') = '' AND coalesce(mat.m->'top'->>'category', '') !~* 'fabric|leather|upholster'
        THEN mat.m || jsonb_build_object('base', mat.m->'top')
      WHEN (mat.m ? 'base') AND NOT (mat.m ? 'top') AND coalesce(btrim(v.value->>'top'), '') = '' AND coalesce(mat.m->'base'->>'category', '') !~* 'fabric|leather|upholster'
        THEN mat.m || jsonb_build_object('top', mat.m->'base')
      ELSE mat.m
    END
  ) ORDER BY v.ordinality), '[]'::jsonb) INTO options
  FROM jsonb_array_elements(variants) WITH ORDINALITY v
  CROSS JOIN LATERAL (
    SELECT coalesce(jsonb_object_agg(
      CASE WHEN axis.role = 'top' AND f.category ~* 'fabric|leather|upholster' THEN 'upholstery' ELSE axis.role END,
      jsonb_build_object('id', f.id, 'name', f.name, 'category', f.category, 'brand_name', f.supplier, 'image_url', f.image_url, 'material_type', NULL, 'color_family', NULL)
    ), '{}'::jsonb) AS m
    FROM (VALUES ('top', btrim(coalesce(v.value->>'top', ''))), ('base', btrim(coalesce(v.value->>'base', '')))) axis(role, name)
    JOIN LATERAL (
      SELECT cf.*
      FROM candidate_fabrics cf
      WHERE axis.name <> ''
        AND (
          lower(btrim(cf.name)) = lower(axis.name)
          OR (
            cf.category !~* 'fabric|leather|upholster'
            AND (
              lower(btrim(cf.name)) LIKE lower(axis.name) || '-%'
              OR lower(btrim(cf.name)) LIKE lower(axis.name) || ' %'
              OR lower(btrim(cf.name)) LIKE '%' || lower(axis.name) || '%'
            )
          )
        )
      ORDER BY cf.src_pri, cf.ord_n, (lower(btrim(cf.name)) = lower(axis.name)) DESC, cf.name, cf.id
      LIMIT 1
    ) f ON true
  ) mat
  WHERE rate > 0
    AND v.value->>'price_cents' ~ '^[0-9]+$'
    AND (v.value->>'price_cents')::numeric > 0
    AND (nullif(btrim(v.value->>'top'), '') IS NOT NULL OR nullif(btrim(v.value->>'base'), '') IS NOT NULL)
    AND (coalesce(btrim(v.value->>'label'), '') = '' OR NOT has_label_match OR _variant LIKE '%' || btrim(v.value->>'label') || '%')
    AND (coalesce(btrim(v.value->>'base'), '') !~* '[0-9]+.*(cm|mm)' OR NOT has_base_size_match OR _variant LIKE '%' || btrim(v.value->>'base') || '%');

  RETURN hydrated || jsonb_build_object(
    'retail_price', CASE WHEN rate > 0 AND (retail->>'cents') IS NOT NULL THEN round((retail->>'cents')::numeric * rate) / 100 ELSE NULL END,
    'retail_price_from', coalesce((retail->>'from')::boolean, false),
    'finish_options', options
  );
END $function$;

CREATE OR REPLACE FUNCTION public._viewing_room_editorial_product_without_axes(_item jsonb, _product uuid, _currency text, _variant text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result jsonb;
  options jsonb;
  roles jsonb;
  t record;
  is_single_axis_upholstery boolean := false;
BEGIN
  result := public._viewing_room_editorial_product_without_colourways(_item, _product, _currency, _variant);
  SELECT v.material_roles INTO roles
  FROM public.trade_product_glb_variants v
  WHERE v.product_id = _product AND v.material_roles IS NOT NULL AND v.material_roles <> '{}'::jsonb
  ORDER BY (v.glb_url = result->>'glb_url') DESC, v.is_default DESC NULLS LAST
  LIMIT 1;
  IF roles IS NOT NULL THEN
    result := result || jsonb_build_object('material_roles', roles);
  END IF;
  IF jsonb_typeof(result->'finish_options') IS DISTINCT FROM 'array' THEN
    RETURN result;
  END IF;

  SELECT brand_name, source_pick_id, base_axis_label, top_axis_label
  INTO t
  FROM public.trade_products
  WHERE id = _product;

  is_single_axis_upholstery :=
    t.source_pick_id IS NOT NULL
    AND coalesce(t.top_axis_label, '') ~* 'upholst|fabric|leather'
    AND coalesce(btrim(t.base_axis_label), '') = '';

  SELECT coalesce(jsonb_agg(
    CASE
      WHEN jsonb_array_length(c.list) > 0 THEN
        o || jsonb_build_object('colourways', c.list, 'materials', coalesce(o->'materials', '{}'::jsonb) || CASE WHEN o->'materials' ? 'upholstery' THEN '{}'::jsonb ELSE jsonb_build_object('upholstery', c.list->0) END)
      WHEN jsonb_array_length(u.list) > 0 THEN
        o || jsonb_build_object('colourways', u.list, 'materials', coalesce(o->'materials', '{}'::jsonb) || CASE WHEN o->'materials' ? 'upholstery' THEN '{}'::jsonb ELSE jsonb_build_object('upholstery', u.list->0) END)
      WHEN jsonb_array_length(w.list) > 0 THEN
        o || jsonb_build_object('colourways', w.list)
      ELSE o
    END ORDER BY ord
  ), '[]'::jsonb) INTO options
  FROM jsonb_array_elements(result->'finish_options') WITH ORDINALITY x(o, ord)
  CROSS JOIN LATERAL (SELECT btrim((regexp_match(o->>'label', 'Fabric\s+Cat\.?\s*([^/·]+)', 'i'))[1]) AS family) fam
  CROSS JOIN LATERAL (
    SELECT coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'category', f.category, 'brand_name', f.supplier, 'image_url', f.image_url, 'material_type', NULL, 'color_family', NULL) ORDER BY f.name), '[]'::jsonb) AS list
    FROM (
      SELECT * FROM public.fabrics f
      WHERE fam.family IS NOT NULL
        AND f.is_active AND f.image_url IS NOT NULL
        AND f.category ~* 'fabric|leather|upholster'
        AND (lower(btrim(f.name)) = lower(fam.family) OR lower(btrim(f.name)) LIKE lower(fam.family) || ' %')
      ORDER BY f.name LIMIT 24
    ) f
  ) c
  CROSS JOIN LATERAL (
    SELECT CASE
      WHEN is_single_axis_upholstery
        AND fam.family IS NULL
        AND coalesce(o->>'label', '') <> ''
        AND position('/' in coalesce(o->>'label', '')) = 0
        THEN public._viewing_room_axis_colours_for_pick(t.source_pick_id, t.brand_name, o->>'label', true)
      ELSE '[]'::jsonb
    END AS list
  ) u
  CROSS JOIN LATERAL (
    WITH linked AS (
      SELECT f.id, f.name, f.category, f.supplier, f.image_url, coalesce(s.sort_order, 9999) AS ord_n
      FROM public.product_fabric_swatches_public s
      JOIN public.fabrics f ON f.id = s.fabric_id
      WHERE fam.family IS NULL
        AND jsonb_array_length(u.list) = 0
        AND t.source_pick_id IS NOT NULL AND s.pick_id = t.source_pick_id AND s.is_active
        AND coalesce(o->>'label', '') <> '' AND position('/' in coalesce(o->>'label', '')) = 0
        AND NOT (coalesce(o->'materials', '{}'::jsonb) ? 'upholstery')
        AND (coalesce(o->'materials', '{}'::jsonb) ? 'top' OR coalesce(o->'materials', '{}'::jsonb) ? 'base')
        AND f.is_active AND f.image_url IS NOT NULL AND f.category !~* 'fabric|leather|upholster'
        AND (lower(btrim(f.name)) = lower(btrim(o->>'label')) OR lower(btrim(f.name)) LIKE lower(btrim(o->>'label')) || '-%' OR lower(btrim(f.name)) LIKE lower(btrim(o->>'label')) || ' %')
      ORDER BY s.sort_order NULLS LAST, f.name LIMIT 24
    ),
    fallback AS (
      SELECT f.id, f.name, f.category, f.supplier, f.image_url, 9999 AS ord_n
      FROM public.fabrics f
      WHERE NOT EXISTS (SELECT 1 FROM linked)
        AND fam.family IS NULL
        AND jsonb_array_length(u.list) = 0
        AND t.brand_name IS NOT NULL
        AND coalesce(o->>'label', '') <> '' AND position('/' in coalesce(o->>'label', '')) = 0
        AND NOT (coalesce(o->'materials', '{}'::jsonb) ? 'upholstery')
        AND (coalesce(o->'materials', '{}'::jsonb) ? 'top' OR coalesce(o->'materials', '{}'::jsonb) ? 'base')
        AND f.is_active AND f.image_url IS NOT NULL AND lower(f.supplier) = lower(t.brand_name) AND f.category !~* 'fabric|leather|upholster'
        AND (lower(btrim(f.name)) = lower(btrim(o->>'label')) OR lower(btrim(f.name)) LIKE lower(btrim(o->>'label')) || '-%' OR lower(btrim(f.name)) LIKE lower(btrim(o->>'label')) || ' %')
      ORDER BY f.name LIMIT 24
    )
    SELECT coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'category', f.category, 'brand_name', f.supplier, 'image_url', f.image_url, 'material_type', NULL, 'color_family', NULL) ORDER BY f.ord_n, f.name), '[]'::jsonb) AS list
    FROM (SELECT * FROM linked UNION ALL SELECT * FROM fallback) f
  ) w;

  RETURN result || jsonb_build_object('finish_options', options);
END $function$;

CREATE OR REPLACE FUNCTION public._viewing_room_footprint_alternatives(_package_id uuid, _slot_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  p public.furniture_packages;
  r public.hotspot_slot_rules;
  source_id uuid;
  role text;
  w numeric;
  d numeric;
  result jsonb;
BEGIN
  SELECT * INTO p FROM public.furniture_packages WHERE id = _package_id;
  SELECT * INTO r FROM public.hotspot_slot_rules WHERE furniture_package_id = p.id AND board_item_id = _slot_id;
  IF r.id IS NULL OR NOT coalesce(r.is_swappable, false) OR NOT coalesce(p.allow_alternatives, false) THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT coalesce(psi.catalog_item_id, i.product_id) INTO source_id
  FROM public.client_board_items i
  JOIN public.residence_layouts l ON l.id = p.residence_layout_id
  JOIN public.developer_projects dev ON dev.id = l.developer_project_id
  LEFT JOIN public.project_studio_items psi ON psi.board_item_id = i.id AND psi.project_id = dev.project_id
  WHERE i.id = _slot_id AND i.board_id = p.moodboard_id;

  SELECT coalesce(r.category_role_override, c.category_role), coalesce(r.width_m_override, c.width_m), coalesce(r.depth_m_override, c.depth_m)
  INTO role, w, d
  FROM (SELECT 1) s
  LEFT JOIN public.catalog_items c ON c.id = source_id;

  IF role IS NULL OR w IS NULL OR d IS NULL OR w <= 0 OR d <= 0 THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT coalesce(jsonb_agg(x.item ORDER BY x.pin_order NULLS LAST, x.distance, x.name), '[]'::jsonb) INTO result
  FROM (
    SELECT
      c.id,
      c.name,
      array_position(r.pinned_alternative_ids, c.id) AS pin_order,
      abs(c.width_m / w - 1) + abs(c.depth_m / d - 1) AS distance,
      jsonb_build_object(
        'id', c.id,
        'product_name', coalesce(t.product_name, c.name),
        'brand_name', t.brand_name,
        'category', coalesce(t.category, c.category_role),
        'subcategory', t.subcategory,
        'image_url', t.image_url,
        'dimensions', coalesce(
          CASE WHEN t.id IS NOT NULL THEN public._viewing_room_product_dimensions(t, NULL) END,
          concat(c.width_m, ' × ', c.depth_m, ' × ', c.height_m, ' m')
        ),
        'width_mm', coalesce(t.width_mm, dcp.width_mm, round(c.width_m * 1000)::int),
        'depth_mm', coalesce(t.depth_mm, dcp.depth_mm, round(c.depth_m * 1000)::int),
        'height_mm', coalesce(t.height_mm, dcp.height_mm, round(c.height_m * 1000)::int),
        'glb_url', coalesce(c.glb_url_compressed, c.glb_url_proxy, t.glb_url),
        'lead_time', coalesce(t.lead_time, CASE WHEN c.base_lead_time_weeks > 0 THEN c.base_lead_time_weeks::text || ' weeks' END),
        'materials', '{}'::jsonb,
        'retail_price', coalesce(
          CASE WHEN tp_fx.rate > 0 AND (tp_rp.raw->>'cents') IS NOT NULL THEN round((tp_rp.raw->>'cents')::numeric * tp_fx.rate) / 100 END,
          CASE WHEN p.currency = 'SGD' THEN NULLIF(c.base_price_sgd, 0)
               ELSE NULLIF(c.base_price_sgd, 0) * (SELECT cr.rate FROM public.currency_rates cr WHERE cr.base_currency = 'SGD' AND cr.target_currency = p.currency ORDER BY cr.rate_date DESC LIMIT 1) END
        ),
        'retail_price_from', coalesce((tp_rp.raw->>'from')::boolean, false),
        'finish_options', '[]'::jsonb,
        'size_options', '[]'::jsonb
      ) AS item
    FROM public.catalog_items c
    LEFT JOIN public.trade_products t ON t.id = c.id
    LEFT JOIN public.designer_curator_picks dcp ON dcp.id = t.source_pick_id
    CROSS JOIN LATERAL (
      SELECT CASE
        WHEN t.id IS NULL THEN NULL::numeric
        WHEN coalesce(t.currency, 'EUR') = p.currency THEN 1::numeric
        ELSE (SELECT cr.rate FROM public.currency_rates cr WHERE cr.base_currency = coalesce(t.currency, 'EUR') AND cr.target_currency = p.currency ORDER BY cr.rate_date DESC LIMIT 1)
      END AS rate
    ) tp_fx
    CROSS JOIN LATERAL (
      SELECT CASE
        WHEN t.id IS NOT NULL THEN public._shared_board_retail_price(t.rrp_price_cents, t.size_variants, NULL)
        ELSE '{}'::jsonb
      END AS raw
    ) tp_rp
    WHERE c.id <> source_id
      AND c.category_role = role
      AND c.width_m BETWEEN w * 0.80 AND w * 1.20
      AND c.depth_m BETWEEN d * 0.80 AND d * 1.20
      AND coalesce(c.glb_url_compressed, c.glb_url_proxy) ~* '^https://[^[:space:]]+\.(glb|gltf|obj)([?#].*)?$'
      AND (t.id IS NULL OR (t.is_active AND NOT coalesce(t.is_hidden, false)))
      AND (coalesce(cardinality(r.pinned_alternative_ids), 0) = 0 OR c.id = ANY(r.pinned_alternative_ids))
    ORDER BY array_position(r.pinned_alternative_ids, c.id), abs(c.width_m / w - 1) + abs(c.depth_m / d - 1), c.name, c.id
    LIMIT 4
  ) x;

  RETURN result;
END $function$;

CREATE OR REPLACE FUNCTION public.get_viewing_room_personalization(_token text, _package_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  p public.furniture_packages;
  source_project_id uuid;
  items jsonb;
BEGIN
  IF _token IS NULL OR length(_token) > 128 THEN
    RETURN NULL;
  END IF;

  SELECT fp.* INTO p
  FROM public.furniture_packages fp
  JOIN public.residence_layouts rl ON rl.id = fp.residence_layout_id
  JOIN public.developer_projects dp ON dp.id = rl.developer_project_id
  JOIN public.client_boards cb ON cb.id = fp.moodboard_id AND cb.project_id = dp.project_id
  WHERE fp.id = _package_id
    AND dp.access_token = _token
    AND dp.access_revoked_at IS NULL
    AND (dp.access_expires_at IS NULL OR dp.access_expires_at > now());

  IF p.id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT dp.project_id INTO source_project_id
  FROM public.residence_layouts rl
  JOIN public.developer_projects dp ON dp.id = rl.developer_project_id
  WHERE rl.id = p.residence_layout_id;

  SELECT coalesce(jsonb_agg(
    public._viewing_room_proposal_metadata(
      public._viewing_room_editorial_product(base_row.item, base_row.product_id, p.currency, base_row.variant_label),
      base_row.product_id
    )
    || jsonb_build_object(
      'is_swappable', coalesce(r.is_swappable, true) AND p.allow_alternatives,
      'allow_finish_customization', coalesce(r.allow_finish_customization, true),
      'alternatives', public._viewing_room_footprint_alternatives(p.id, base_row.id)
    )
    ORDER BY base_row.sort_order, base_row.id
  ), '[]'::jsonb) INTO items
  FROM (
    SELECT
      i.id,
      i.product_id,
      i.variant_label,
      i.sort_order,
      jsonb_build_object(
        'id', i.id,
        'product_name', t.product_name,
        'brand_name', t.brand_name,
        'category', t.category,
        'subcategory', t.subcategory,
        'image_url', t.image_url,
        'dimensions', t.dimensions,
        'width_mm', t.width_mm,
        'depth_mm', t.depth_mm,
        'height_mm', t.height_mm,
        'glb_url', coalesce((SELECT c.glb_url_compressed FROM public.catalog_items c WHERE c.id = t.id), t.glb_url),
        'lead_time', t.lead_time,
        'materials', coalesce((
          SELECT jsonb_object_agg(m.slot, m.swatch)
          FROM (
            SELECT f.key AS slot,
                   jsonb_build_object('id', fab.id, 'name', fab.name, 'category', fab.category, 'brand_name', '', 'image_url', fab.image_url, 'material_type', fab.category, 'color_family', NULL) AS swatch
            FROM public.project_studio_finishes s
            CROSS JOIN LATERAL jsonb_each_text(s.selection->'ids') f
            JOIN public.fabrics fab ON f.value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' AND fab.id = f.value::uuid
            WHERE s.project_id = source_project_id AND s.item_key = i.id::text
          ) m
        ), '{}'::jsonb)
      ) AS item
    FROM (
      SELECT * FROM public.client_board_items
      WHERE board_id = p.moodboard_id
      ORDER BY sort_order
      LIMIT 50
    ) i
    JOIN public.trade_products t ON t.id = i.product_id
    WHERE NOT EXISTS (
      SELECT 1 FROM public.project_studio_finishes s
      WHERE s.project_id = source_project_id
        AND s.item_key = i.id::text
        AND s.selection->>'excluded' = 'true'
    )
  ) base_row
  LEFT JOIN public.hotspot_slot_rules r
    ON r.furniture_package_id = p.id AND r.board_item_id = base_row.id;

  RETURN jsonb_build_object('items', items, 'allow_alternatives', p.allow_alternatives);
END $function$;

CREATE OR REPLACE FUNCTION public.lock_viewing_room_proposal(_token text, _package_id uuid, _choices jsonb, _request_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  data jsonb;
  p public.furniture_packages;
  slot jsonb;
  choice jsonb;
  selected jsonb;
  finish jsonb;
  colourway jsonb;
  axis_pick record;
  lines jsonb := '[]';
  total numeric;
  result jsonb;
  existing_row public.viewing_room_proposal_requests;
BEGIN
  data := public.get_viewing_room_personalization(_token, _package_id);
  IF data IS NULL THEN RAISE EXCEPTION 'Viewing room unavailable'; END IF;
  SELECT * INTO p FROM public.furniture_packages WHERE id = _package_id;
  IF jsonb_typeof(_choices) IS DISTINCT FROM 'array' OR jsonb_array_length(_choices) <> jsonb_array_length(data->'items') THEN
    RAISE EXCEPTION 'Choose every slot';
  END IF;

  SELECT * INTO existing_row
  FROM public.viewing_room_proposal_requests
  WHERE request_key = _request_key AND package_id = p.id;
  IF FOUND THEN
    RETURN existing_row.snapshot || jsonb_build_object(
      'proposal_id', existing_row.id,
      'share_token', existing_row.share_token,
      'axonometric_render_url', existing_row.axonometric_render_url,
      'walkthrough_url', existing_row.walkthrough_url
    );
  END IF;

  total := p.package_price;
  FOR slot IN SELECT value FROM jsonb_array_elements(data->'items') LOOP
    IF (SELECT count(*) FROM jsonb_array_elements(_choices) c WHERE c->>'slot_id' = slot->>'id') <> 1 THEN
      RAISE EXCEPTION 'Invalid slot';
    END IF;
    SELECT c INTO choice FROM jsonb_array_elements(_choices) c WHERE c->>'slot_id' = slot->>'id';
    selected := slot;
    IF choice->>'product_id' IS DISTINCT FROM slot->>'id' THEN
      IF NOT (slot->>'is_swappable')::boolean THEN RAISE EXCEPTION 'Selection fixed'; END IF;
      SELECT a INTO selected FROM jsonb_array_elements(slot->'alternatives') a WHERE a->>'id' = choice->>'product_id';
      IF selected IS NULL OR (choice->>'finish_key' IS NOT NULL AND jsonb_array_length(coalesce(selected->'finish_options', '[]'::jsonb)) = 0) THEN
        selected := public.get_viewing_room_product_details(_token, _package_id, (slot->>'id')::uuid, (choice->>'product_id')::uuid, NULL);
      END IF;
      IF selected IS NULL OR selected->>'retail_price' IS NULL OR slot->>'retail_price' IS NULL THEN
        RAISE EXCEPTION 'Unapproved choice';
      END IF;
    END IF;
    IF choice->>'finish_key' IS NOT NULL THEN
      IF NOT (slot->>'allow_finish_customization')::boolean THEN RAISE EXCEPTION 'Finish fixed'; END IF;
      SELECT f INTO finish FROM jsonb_array_elements(selected->'finish_options') f WHERE f->>'key' = choice->>'finish_key';
      IF finish IS NULL OR slot->>'retail_price' IS NULL THEN RAISE EXCEPTION 'Unapproved finish'; END IF;
      IF finish->>'size_key' IS DISTINCT FROM choice->>'size_key' THEN RAISE EXCEPTION 'Unapproved size'; END IF;
      IF choice->>'colourway_id' IS NOT NULL THEN
        SELECT w INTO colourway FROM jsonb_array_elements(coalesce(finish->'colourways', '[]'::jsonb)) w WHERE w->>'id' = choice->>'colourway_id';
        IF colourway IS NULL THEN RAISE EXCEPTION 'Unapproved colourway'; END IF;
        finish := finish || jsonb_build_object('materials', coalesce(finish->'materials', '{}'::jsonb) || CASE
          WHEN coalesce(colourway->>'category', '') !~* 'fabric|leather|upholster' AND NOT (coalesce(finish->'materials', '{}'::jsonb) ? 'upholstery') AND (coalesce(finish->'materials', '{}'::jsonb) ? 'top' OR coalesce(finish->'materials', '{}'::jsonb) ? 'base')
            THEN CASE WHEN (finish->'materials' ? 'top') AND (finish->'materials' ? 'base') THEN jsonb_build_object('top', colourway, 'base', colourway)
                      WHEN finish->'materials' ? 'top' THEN jsonb_build_object('top', colourway)
                      ELSE jsonb_build_object('base', colourway) END
          ELSE jsonb_build_object('upholstery', colourway)
        END);
      END IF;
      IF jsonb_typeof(choice->'axis_colours') = 'object' THEN
        FOR axis_pick IN SELECT key, value FROM jsonb_each_text(choice->'axis_colours') LOOP
          SELECT w INTO colourway FROM jsonb_array_elements(coalesce(finish->'axes', '[]'::jsonb)) a, jsonb_array_elements(a->'colours') w WHERE a->>'role' = axis_pick.key AND w->>'id' = axis_pick.value;
          IF colourway IS NULL THEN RAISE EXCEPTION 'Unapproved colourway'; END IF;
          finish := finish || jsonb_build_object('materials', coalesce(finish->'materials', '{}'::jsonb) || jsonb_build_object(CASE axis_pick.key WHEN 'seat' THEN 'upholstery' WHEN 'frame' THEN 'base' ELSE 'backrest' END, colourway));
        END LOOP;
      END IF;
      selected := selected || (finish - 'colourways' - 'axes') || jsonb_build_object('finish_key', finish->>'key', 'retail_price_from', false);
    ELSIF choice->>'size_key' IS NOT NULL OR choice->>'colourway_id' IS NOT NULL OR choice ? 'axis_colours' THEN
      RAISE EXCEPTION 'Choose size finish';
    END IF;
    total := total + coalesce((selected->>'retail_price')::numeric - (slot->>'retail_price')::numeric, 0);
    lines := lines || jsonb_build_array((selected - 'alternatives' - 'finish_options' - 'size_options') || jsonb_build_object('slot_id', slot->>'id'));
  END LOOP;

  result := jsonb_build_object('package', p.tier_name, 'currency', p.currency, 'total', total, 'items', lines, 'status', 'requested');
  INSERT INTO public.viewing_room_proposal_requests(package_id, request_key, snapshot)
  VALUES (p.id, _request_key, result)
  ON CONFLICT (request_key) DO NOTHING
  RETURNING * INTO existing_row;

  IF NOT FOUND THEN
    SELECT * INTO existing_row
    FROM public.viewing_room_proposal_requests
    WHERE request_key = _request_key AND package_id = p.id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Request unavailable'; END IF;
  END IF;

  RETURN existing_row.snapshot || jsonb_build_object(
    'proposal_id', existing_row.id,
    'share_token', existing_row.share_token,
    'axonometric_render_url', existing_row.axonometric_render_url,
    'walkthrough_url', existing_row.walkthrough_url
  );
END $function$;

REVOKE ALL ON FUNCTION public._viewing_room_proposal_metadata(jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._viewing_room_proposal_metadata(jsonb, uuid) TO service_role;

REVOKE ALL ON FUNCTION public._viewing_room_editorial_product_without_sizes(jsonb, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._viewing_room_editorial_product_without_sizes(jsonb, uuid, text, text) TO service_role;

REVOKE ALL ON FUNCTION public._viewing_room_editorial_product_without_axes(jsonb, uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._viewing_room_editorial_product_without_axes(jsonb, uuid, text, text) TO service_role;

REVOKE ALL ON FUNCTION public._viewing_room_footprint_alternatives(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._viewing_room_footprint_alternatives(uuid, uuid) TO service_role;

GRANT EXECUTE ON FUNCTION public.get_viewing_room_personalization(text, uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.lock_viewing_room_proposal(text, uuid, jsonb, uuid) TO anon, authenticated, service_role;