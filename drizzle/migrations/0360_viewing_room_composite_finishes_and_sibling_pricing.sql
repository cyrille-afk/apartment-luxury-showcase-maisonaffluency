CREATE OR REPLACE FUNCTION public._viewing_room_effective_product(_product uuid)
 RETURNS public.trade_products
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  t public.trade_products;
  s public.trade_products;
  upick record;
  has_price boolean := false;
  has_swatches boolean := false;
BEGIN
  SELECT * INTO t
  FROM public.trade_products
  WHERE id = _product AND is_active AND NOT coalesce(is_hidden, false);

  IF t.id IS NULL THEN
    RETURN t;
  END IF;

  has_price := coalesce(t.rrp_price_cents, 0) > 0
    OR (
      jsonb_typeof(t.size_variants) = 'array'
      AND EXISTS (
        SELECT 1
        FROM jsonb_array_elements(t.size_variants) v
        WHERE v->>'price_cents' ~ '^[0-9]+$' AND (v->>'price_cents')::numeric > 0
      )
    );

  IF has_price OR t.source_pick_id IS NULL THEN
    RETURN t;
  END IF;

  SELECT id, slug, title, subtitle INTO upick
  FROM public.designer_curator_picks
  WHERE id = t.source_pick_id;

  IF upick.id IS NULL OR nullif(btrim(upick.slug), '') IS NULL THEN
    RETURN t;
  END IF;

  SELECT tp.* INTO s
  FROM public.designer_curator_picks spick
  JOIN public.trade_products tp ON tp.source_pick_id = spick.id
  WHERE spick.id <> upick.id
    AND NOT coalesce(spick.is_hidden, false)
    AND tp.id <> t.id
    AND tp.is_active
    AND NOT coalesce(tp.is_hidden, false)
    AND spick.slug = upick.slug
    AND (
      lower(btrim(spick.title)) = lower(btrim(upick.title) || ' by ' || btrim(coalesce(t.brand_name, '')))
      OR (
        lower(btrim(coalesce(upick.subtitle, ''))) = lower('for ' || btrim(coalesce(tp.brand_name, '')))
        AND (
          lower(btrim(spick.title)) = lower(btrim(upick.title))
          OR lower(btrim(spick.title)) LIKE lower(btrim(upick.title)) || ' by %'
        )
      )
    )
    AND (
      coalesce(tp.rrp_price_cents, 0) > 0
      OR (
        jsonb_typeof(tp.size_variants) = 'array'
        AND EXISTS (
          SELECT 1
          FROM jsonb_array_elements(tp.size_variants) v
          WHERE v->>'price_cents' ~ '^[0-9]+$' AND (v->>'price_cents')::numeric > 0
        )
      )
    )
  ORDER BY
    (coalesce(tp.rrp_price_cents, 0) > 0) DESC,
    (jsonb_typeof(tp.size_variants) = 'array' AND jsonb_array_length(tp.size_variants) > 0) DESC,
    tp.id
  LIMIT 1;

  IF s.id IS NULL THEN
    RETURN t;
  END IF;

  t.rrp_price_cents := s.rrp_price_cents;
  t.currency := coalesce(nullif(btrim(s.currency), ''), t.currency);
  t.lead_time := coalesce(nullif(btrim(t.lead_time), ''), s.lead_time);
  t.base_axis_label := coalesce(nullif(btrim(t.base_axis_label), ''), s.base_axis_label);
  t.top_axis_label := coalesce(nullif(btrim(t.top_axis_label), ''), s.top_axis_label);
  IF jsonb_typeof(t.size_variants) IS DISTINCT FROM 'array'
     OR NOT EXISTS (
       SELECT 1 FROM jsonb_array_elements(t.size_variants) v
       WHERE v->>'price_cents' ~ '^[0-9]+$' AND (v->>'price_cents')::numeric > 0
     ) THEN
    t.size_variants := s.size_variants;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.product_fabric_swatches_public sw
    WHERE sw.pick_id = t.source_pick_id AND sw.is_active
  ) INTO has_swatches;
  IF NOT has_swatches AND s.source_pick_id IS NOT NULL THEN
    t.source_pick_id := s.source_pick_id;
  END IF;

  RETURN t;
END $function$;

REVOKE ALL ON FUNCTION public._viewing_room_effective_product(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._viewing_room_effective_product(uuid) TO service_role;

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
  t := public._viewing_room_effective_product(_product);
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
    FROM (
      SELECT role, raw_name AS name,
        btrim(regexp_replace(raw_name, '\s*(?:&|\+|with)\s*(?:com(?:\s+fabric)?|customer''?s?\s+own\s+material)\s*$', '', 'i')) AS norm_name
      FROM (VALUES ('top', btrim(coalesce(v.value->>'top', ''))), ('base', btrim(coalesce(v.value->>'base', '')))) raw(role, raw_name)
    ) axis
    JOIN LATERAL (
      SELECT cf.*
      FROM candidate_fabrics cf
      WHERE axis.name <> ''
        AND (
          lower(btrim(cf.name)) = lower(axis.name)
          OR (length(axis.norm_name) >= 3 AND lower(btrim(cf.name)) = lower(axis.norm_name))
          OR (
            cf.category !~* 'fabric|leather|upholster'
            AND (
              lower(btrim(cf.name)) LIKE lower(axis.name) || '-%'
              OR lower(btrim(cf.name)) LIKE lower(axis.name) || ' %'
              OR lower(btrim(cf.name)) LIKE '%' || lower(axis.name) || '%'
              OR (
                length(axis.norm_name) >= 3
                AND (
                  lower(btrim(cf.name)) LIKE lower(axis.norm_name) || '-%'
                  OR lower(btrim(cf.name)) LIKE lower(axis.norm_name) || ' %'
                  OR lower(btrim(cf.name)) LIKE '%' || lower(axis.norm_name) || '%'
                )
              )
            )
          )
        )
      ORDER BY
        cf.src_pri,
        (lower(btrim(cf.name)) = lower(axis.name) OR lower(btrim(cf.name)) = lower(axis.norm_name)) DESC,
        cf.ord_n,
        cf.name,
        cf.id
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

CREATE OR REPLACE FUNCTION public._viewing_room_editorial_product_without_colourways(_item jsonb, _product uuid, _currency text, _variant text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  t public.trade_products;
  result jsonb;
  variants jsonb;
  sizes jsonb;
  options jsonb;
  all_sizes text;
  multi_size_table boolean;
BEGIN
  t := public._viewing_room_effective_product(_product);
  variants := CASE WHEN jsonb_typeof(t.size_variants) = 'array' THEN t.size_variants ELSE '[]'::jsonb END;
  SELECT count(DISTINCT btrim(v->>'label')) > 1 INTO multi_size_table
  FROM jsonb_array_elements(variants) v
  WHERE coalesce(btrim(v->>'label'), '') ~* '[0-9]+.*(cm|mm)'
    AND (
      (coalesce(btrim(v->>'top'), '') <> '' AND coalesce(btrim(v->>'base'), '') = '')
      OR (coalesce(btrim(v->>'base'), '') <> '' AND coalesce(btrim(v->>'top'), '') = '')
    );
  IF coalesce(t.product_name, '') !~* 'sofa|settee' AND NOT coalesce(multi_size_table, false) THEN
    RETURN public._viewing_room_editorial_product_without_sizes(_item, _product, _currency, _variant);
  END IF;
  SELECT string_agg(concat_ws(' ', btrim(v->>'label'), btrim(v->>'base')), ' ') INTO all_sizes FROM jsonb_array_elements(variants) v;
  result := public._viewing_room_editorial_product_without_sizes(_item, _product, _currency, all_sizes);
  SELECT coalesce(jsonb_agg(f || jsonb_build_object(
    'size_key', s.size,
    'dimensions', s.size,
    'label', CASE WHEN btrim(v.value->>'base') = s.size THEN btrim(v.value->>'top') ELSE concat_ws(' / ', nullif(btrim(v.value->>'top'), ''), nullif(btrim(v.value->>'base'), '')) END
  ) ORDER BY (f->>'key')::integer), '[]'::jsonb) INTO options
  FROM jsonb_array_elements(result->'finish_options') f
  JOIN jsonb_array_elements(variants) WITH ORDINALITY v ON v.ordinality::text = f->>'key'
  CROSS JOIN LATERAL (
    SELECT CASE
      WHEN btrim(coalesce(v.value->>'base', '')) ~* '[0-9]+.*(cm|mm)' THEN btrim(v.value->>'base')
      WHEN btrim(coalesce(v.value->>'label', '')) ~* '[0-9]+.*(cm|mm)' THEN btrim(v.value->>'label')
    END AS size
  ) s
  WHERE s.size IS NOT NULL;
  SELECT coalesce(jsonb_agg(jsonb_build_object('key', size, 'label', size) ORDER BY first_key), '[]'::jsonb) INTO sizes
  FROM (SELECT f->>'size_key' AS size, min((f->>'key')::integer) AS first_key FROM jsonb_array_elements(options) f GROUP BY f->>'size_key') x;
  IF jsonb_array_length(sizes) = 0 THEN
    RETURN public._viewing_room_editorial_product_without_sizes(_item, _product, _currency, _variant);
  END IF;
  RETURN result || jsonb_build_object('finish_options', options, 'size_options', sizes)
    || CASE WHEN coalesce(btrim(result->>'dimensions'), '') = '' AND coalesce(_variant, '') ~* '[0-9]+.*(cm|mm)' THEN jsonb_build_object('dimensions', _variant) ELSE '{}'::jsonb END;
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
  t public.trade_products;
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

  t := public._viewing_room_effective_product(_product);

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
        o || jsonb_build_object(
          'colourways', w.list,
          'materials', CASE
            WHEN coalesce(o->'materials', '{}'::jsonb) ? 'top' OR coalesce(o->'materials', '{}'::jsonb) ? 'base' THEN o->'materials'
            ELSE coalesce(o->'materials', '{}'::jsonb) || jsonb_build_object('top', w.list->0, 'base', w.list->0)
          END
        )
      ELSE o
    END ORDER BY ord
  ), '[]'::jsonb) INTO options
  FROM jsonb_array_elements(result->'finish_options') WITH ORDINALITY x(o, ord)
  CROSS JOIN LATERAL (SELECT btrim((regexp_match(o->>'label', 'Fabric\s+Cat\.?\s*([^/·]+)', 'i'))[1]) AS family) fam
  CROSS JOIN LATERAL (
    SELECT btrim(regexp_replace(btrim(coalesce(o->>'label', '')), '\s*(?:&|\+|with)\s*(?:com(?:\s+fabric)?|customer''?s?\s+own\s+material)\s*$', '', 'i')) AS term
  ) lbl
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
        AND length(lbl.term) >= 3 AND position('/' in coalesce(o->>'label', '')) = 0
        AND NOT (coalesce(o->'materials', '{}'::jsonb) ? 'upholstery')
        AND (coalesce(o->'materials', '{}'::jsonb) ? 'top' OR coalesce(o->'materials', '{}'::jsonb) ? 'base' OR lbl.term <> btrim(coalesce(o->>'label', '')))
        AND f.is_active AND f.image_url IS NOT NULL AND f.category !~* 'fabric|leather|upholster'
        AND (
          lower(btrim(f.name)) = lower(lbl.term)
          OR lower(btrim(f.name)) LIKE lower(lbl.term) || '-%'
          OR lower(btrim(f.name)) LIKE lower(lbl.term) || ' %'
          OR lower(btrim(f.name)) LIKE '%' || lower(lbl.term) || '%'
        )
      ORDER BY (lower(btrim(f.name)) = lower(lbl.term)) DESC, s.sort_order NULLS LAST, f.name LIMIT 24
    ),
    fallback AS (
      SELECT f.id, f.name, f.category, f.supplier, f.image_url, 9999 AS ord_n
      FROM public.fabrics f
      WHERE NOT EXISTS (SELECT 1 FROM linked)
        AND fam.family IS NULL
        AND jsonb_array_length(u.list) = 0
        AND t.brand_name IS NOT NULL
        AND length(lbl.term) >= 3 AND position('/' in coalesce(o->>'label', '')) = 0
        AND NOT (coalesce(o->'materials', '{}'::jsonb) ? 'upholstery')
        AND (coalesce(o->'materials', '{}'::jsonb) ? 'top' OR coalesce(o->'materials', '{}'::jsonb) ? 'base' OR lbl.term <> btrim(coalesce(o->>'label', '')))
        AND f.is_active AND f.image_url IS NOT NULL AND lower(f.supplier) = lower(t.brand_name) AND f.category !~* 'fabric|leather|upholster'
        AND (
          lower(btrim(f.name)) = lower(lbl.term)
          OR lower(btrim(f.name)) LIKE lower(lbl.term) || '-%'
          OR lower(btrim(f.name)) LIKE lower(lbl.term) || ' %'
          OR lower(btrim(f.name)) LIKE '%' || lower(lbl.term) || '%'
        )
      ORDER BY (lower(btrim(f.name)) = lower(lbl.term)) DESC, f.name LIMIT 24
    )
    SELECT coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'category', f.category, 'brand_name', f.supplier, 'image_url', f.image_url, 'material_type', NULL, 'color_family', NULL) ORDER BY f.ord_n, f.name), '[]'::jsonb) AS list
    FROM (SELECT * FROM linked UNION ALL SELECT * FROM fallback) f
  ) w;

  RETURN result || jsonb_build_object('finish_options', options);
END $function$;

CREATE OR REPLACE FUNCTION public._viewing_room_editorial_product(_item jsonb, _product uuid, _currency text, _variant text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result jsonb;
  options jsonb;
  t public.trade_products;
  m jsonb;
  linked_textiles jsonb;
  upholstery_label text;
  frame_label text;
  has_two_axis boolean := false;
BEGIN
  result := public._viewing_room_editorial_product_without_axes(_item, _product, _currency, _variant);
  IF jsonb_typeof(result->'finish_options') IS DISTINCT FROM 'array' THEN
    RETURN result;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(result->'finish_options') o WHERE coalesce(o->>'label', '') <> '') THEN
    m := public._viewing_room_swatch_matrix(_product, _currency);
    IF jsonb_array_length(m) > 0 THEN
      RETURN result || jsonb_build_object('finish_options', m);
    END IF;
    RETURN result;
  END IF;

  t := public._viewing_room_effective_product(_product);

  IF t.id IS NULL OR jsonb_typeof(t.size_variants) IS DISTINCT FROM 'array' THEN
    RETURN result;
  END IF;

  -- Branch 1: Three-axis upholstery (e.g. seat + backrest + frame like GUM)
  IF coalesce(t.base_axis_label, '') ~* 'upholst|fabric|leather|seat'
     AND coalesce(t.top_axis_label, '') ~* 'upholst|fabric|leather|back' THEN
    SELECT coalesce(jsonb_agg(CASE WHEN v IS NULL THEN o ELSE o || jsonb_build_object(
      'label', concat_ws(' / ', nullif(btrim(v->>'base'), ''), nullif(btrim(v->>'top'), ''), nullif(frame, '')),
      'axes', ax.axes,
      'materials', coalesce(o->'materials', '{}'::jsonb) - 'top'
        || CASE WHEN ax.axes->0->'colours'->0 IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('upholstery', ax.axes->0->'colours'->0) END
        || CASE WHEN ax.axes->1->'colours'->0 IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('backrest', ax.axes->1->'colours'->0) END
        || CASE WHEN ax.axes->2->'colours'->0 IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('base', ax.axes->2->'colours'->0) END
    ) END ORDER BY ord), '[]'::jsonb) INTO options
    FROM jsonb_array_elements(result->'finish_options') WITH ORDINALITY x(o, ord)
    CROSS JOIN LATERAL (SELECT t.size_variants->(((o->>'key')::int) - 1) AS v) vv
    CROSS JOIN LATERAL (SELECT CASE WHEN coalesce(v->>'label', '') ~* '[0-9]+.*(cm|mm)' THEN NULL ELSE nullif(btrim(v->>'label'), '') END AS frame) fr
    CROSS JOIN LATERAL (SELECT jsonb_build_array(
      jsonb_build_object('role', 'seat', 'label', t.base_axis_label, 'value', btrim(v->>'base'), 'colours', public._viewing_room_axis_colours_for_pick(t.source_pick_id, t.brand_name, v->>'base', true)),
      jsonb_build_object('role', 'backrest', 'label', t.top_axis_label, 'value', btrim(v->>'top'), 'colours', public._viewing_room_axis_colours_for_pick(t.source_pick_id, t.brand_name, v->>'top', true)),
      jsonb_build_object('role', 'frame', 'label', 'Frame Finish', 'value', frame, 'colours', public._viewing_room_axis_colours_for_pick(t.source_pick_id, t.brand_name, frame, false))
    ) AS axes) ax;
    RETURN result || jsonb_build_object('finish_options', options);
  END IF;

  -- Branch 2: Two-axis upholstery + frame/base (e.g. Jules & Jim Chair, Pia Armchair, Albori Chair, Flock Chair, Vega B Chair)
  linked_textiles := public._viewing_room_axis_colours_for_pick(t.source_pick_id, t.brand_name, '', true);
  has_two_axis := (
    (
      jsonb_array_length(linked_textiles) > 0
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(result->'finish_options') o
        CROSS JOIN LATERAL (SELECT t.size_variants->(((o->>'key')::int) - 1) AS v) vv
        WHERE nullif(btrim(v->>'base'), '') IS NOT NULL
          AND nullif(btrim(v->>'top'), '') IS NULL
      )
      AND (
        coalesce(t.top_axis_label, '') ~* 'upholst|fabric|leather'
        OR coalesce(t.base_axis_label, '') ~* 'frame|base|wood|leg|structure'
      )
    )
    OR
    (
      EXISTS (
        SELECT 1 FROM jsonb_array_elements(result->'finish_options') o
        CROSS JOIN LATERAL (SELECT t.size_variants->(((o->>'key')::int) - 1) AS v) vv
        WHERE nullif(btrim(v->>'top'), '') IS NOT NULL
          AND nullif(btrim(v->>'base'), '') IS NOT NULL
          AND (
            coalesce(t.top_axis_label, '') ~* 'upholst|fabric|leather'
            OR btrim(v->>'top') ~* 'fabric|leather|range|\ycom\y|velvet'
          )
      )
    )
  );

  IF has_two_axis THEN
    upholstery_label := CASE
      WHEN coalesce(btrim(t.top_axis_label), '') ~* '^select your ' THEN btrim(t.top_axis_label)
      ELSE 'Select Your ' || coalesce(nullif(btrim(t.top_axis_label), ''), 'Upholstered Fabric')
    END;
    frame_label := CASE
      WHEN coalesce(btrim(t.base_axis_label), '') ~* '^select your ' THEN btrim(t.base_axis_label)
      WHEN lower(coalesce(nullif(btrim(t.base_axis_label), ''), 'Frame')) LIKE '%finish%' THEN 'Select Your ' || btrim(t.base_axis_label)
      ELSE 'Select Your ' || coalesce(nullif(btrim(t.base_axis_label), ''), 'Frame') || ' Finish'
    END;

    SELECT coalesce(jsonb_agg(CASE WHEN v IS NULL THEN o ELSE o || jsonb_build_object(
      'label', concat_ws(' / ', seat_val, frame_val),
      'axes', ax.axes,
      'materials', (coalesce(o->'materials', '{}'::jsonb) - 'top')
        || CASE WHEN ax.axes->0->'colours'->0 IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('upholstery', ax.axes->0->'colours'->0) END
        || CASE WHEN ax.axes->1->'colours'->0 IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('base', ax.axes->1->'colours'->0) END
    ) END ORDER BY ord), '[]'::jsonb) INTO options
    FROM jsonb_array_elements(result->'finish_options') WITH ORDINALITY x(o, ord)
    CROSS JOIN LATERAL (SELECT t.size_variants->(((o->>'key')::int) - 1) AS v) vv
    CROSS JOIN LATERAL (
      SELECT
        coalesce(nullif(btrim(v->>'top'), ''), coalesce(nullif(btrim(t.top_axis_label), ''), 'Upholstered Fabric')) AS seat_val,
        nullif(btrim(v->>'base'), '') AS frame_val
    ) vals
    CROSS JOIN LATERAL (
      SELECT jsonb_build_array(
        jsonb_build_object(
          'role', 'seat',
          'label', upholstery_label,
          'value', vals.seat_val,
          'colours', CASE
            WHEN nullif(btrim(v->>'top'), '') IS NULL THEN linked_textiles
            ELSE public._viewing_room_axis_colours_for_pick(t.source_pick_id, t.brand_name, vals.seat_val, true)
          END
        ),
        jsonb_build_object(
          'role', 'frame',
          'label', frame_label,
          'value', vals.frame_val,
          'colours', public._viewing_room_axis_colours_for_pick(t.source_pick_id, t.brand_name, vals.frame_val, false)
        )
      ) AS axes
    ) ax;

    RETURN result || jsonb_build_object('finish_options', options);
  END IF;

  RETURN result;
END $function$;

CREATE OR REPLACE FUNCTION public._viewing_room_swatch_matrix(_product uuid, _currency text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  t public.trade_products;
  rate numeric;
  out jsonb := '[]'::jsonb;
  retail jsonb;
  unit_price numeric;
  textiles jsonb;
  frames jsonb;
  upholstery_label text;
  frame_label text;
BEGIN
  t := public._viewing_room_effective_product(_product);
  IF t.id IS NULL OR t.source_pick_id IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;
  rate := CASE
    WHEN coalesce(t.currency, 'EUR') = _currency THEN 1
    ELSE (SELECT r.rate FROM public.currency_rates r WHERE r.base_currency = coalesce(t.currency, 'EUR') AND r.target_currency = _currency ORDER BY r.rate_date DESC LIMIT 1)
  END;
  IF coalesce(rate, 0) <= 0 THEN
    RETURN '[]'::jsonb;
  END IF;

  IF jsonb_typeof(t.size_variants) = 'array' AND NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(t.size_variants) v
    WHERE coalesce(btrim(v->>'top'), '') <> '' OR coalesce(btrim(v->>'base'), '') <> ''
  ) THEN
    WITH sw AS (SELECT s.fabric_id AS id, s.name, s.category, s.supplier, s.image_url, s.sort_order FROM public.product_fabric_swatches_public s WHERE s.pick_id = t.source_pick_id AND s.is_active),
    st AS (SELECT * FROM sw WHERE category ~* 'stone|marble'),
    wd AS (SELECT * FROM sw WHERE category ~* 'wood'),
    pairs AS (
      SELECT st, wd, row_number() OVER (ORDER BY wd.sort_order, wd.name, st.sort_order, st.name) AS n,
        (SELECT (v->>'price_cents')::numeric FROM jsonb_array_elements(t.size_variants) WITH ORDINALITY x(v, o) WHERE v->>'price_cents' ~ '^[0-9]+$' AND lower(v->>'label') LIKE '%' || lower(split_part(wd.name, ' ', 1)) || '%' ORDER BY o LIMIT 1) AS cents
      FROM st CROSS JOIN wd
    )
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'key', 'm' || n,
      'label', (st).name || ' / ' || (wd).name,
      'retail_price', round(cents * rate) / 100,
      'lead_time', t.lead_time,
      'image_url', NULL,
      'materials', jsonb_build_object(
        'top', jsonb_build_object('id', (st).id, 'name', (st).name, 'category', (st).category, 'brand_name', (st).supplier, 'image_url', (st).image_url, 'material_type', NULL, 'color_family', NULL),
        'base', jsonb_build_object('id', (wd).id, 'name', (wd).name, 'category', (wd).category, 'brand_name', (wd).supplier, 'image_url', (wd).image_url, 'material_type', NULL, 'color_family', NULL)
      )
    ) ORDER BY n), '[]'::jsonb) INTO out
    FROM pairs WHERE cents > 0;
    IF jsonb_array_length(out) > 0 THEN
      RETURN out;
    END IF;
  END IF;

  retail := public._shared_board_retail_price(t.rrp_price_cents, t.size_variants, NULL);
  IF (retail->>'cents') IS NULL OR (retail->>'cents')::numeric <= 0 THEN
    RETURN '[]'::jsonb;
  END IF;
  unit_price := round((retail->>'cents')::numeric * rate) / 100;

  textiles := public._viewing_room_axis_colours_for_pick(t.source_pick_id, t.brand_name, '', true);
  frames := public._viewing_room_axis_colours_for_pick(t.source_pick_id, t.brand_name, '', false);

  upholstery_label := CASE
    WHEN coalesce(btrim(t.top_axis_label), '') ~* '^select your ' THEN btrim(t.top_axis_label)
    ELSE 'Select Your ' || coalesce(nullif(btrim(t.top_axis_label), ''), 'Upholstered Fabric')
  END;
  frame_label := CASE
    WHEN coalesce(btrim(t.base_axis_label), '') ~* '^select your ' THEN btrim(t.base_axis_label)
    WHEN lower(coalesce(nullif(btrim(t.base_axis_label), ''), 'Frame')) LIKE '%finish%' THEN 'Select Your ' || btrim(t.base_axis_label)
    ELSE 'Select Your ' || coalesce(nullif(btrim(t.base_axis_label), ''), 'Frame') || ' Finish'
  END;

  IF jsonb_array_length(textiles) > 0 AND jsonb_array_length(frames) > 0 THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'key', 'f' || x.ord::text,
      'label', coalesce(nullif(btrim(t.top_axis_label), ''), 'Upholstered Fabric') || ' / ' || (x.fr->>'name'),
      'retail_price', unit_price,
      'lead_time', t.lead_time,
      'image_url', t.image_url,
      'materials', jsonb_build_object('upholstery', textiles->0, 'base', x.fr),
      'axes', jsonb_build_array(
        jsonb_build_object('role', 'seat', 'label', upholstery_label, 'value', coalesce(nullif(btrim(t.top_axis_label), ''), 'Upholstered Fabric'), 'colours', textiles),
        jsonb_build_object('role', 'frame', 'label', frame_label, 'value', x.fr->>'name', 'colours', jsonb_build_array(x.fr))
      )
    ) ORDER BY x.ord), '[]'::jsonb) INTO out
    FROM jsonb_array_elements(frames) WITH ORDINALITY x(fr, ord);
    RETURN out;
  ELSIF jsonb_array_length(textiles) > 0 THEN
    RETURN jsonb_build_array(jsonb_build_object(
      'key', 's1',
      'label', coalesce(nullif(btrim(t.top_axis_label), ''), 'Upholstery'),
      'retail_price', unit_price,
      'lead_time', t.lead_time,
      'image_url', t.image_url,
      'materials', jsonb_build_object('upholstery', textiles->0),
      'colourways', textiles
    ));
  ELSIF jsonb_array_length(frames) > 0 THEN
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'key', 's' || x.ord::text,
      'label', x.fr->>'name',
      'retail_price', unit_price,
      'lead_time', t.lead_time,
      'image_url', t.image_url,
      'materials', jsonb_build_object('top', x.fr, 'base', x.fr)
    ) ORDER BY x.ord), '[]'::jsonb) INTO out
    FROM jsonb_array_elements(frames) WITH ORDINALITY x(fr, ord);
    RETURN out;
  END IF;

  RETURN '[]'::jsonb;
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
  src_pick_slug text;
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

  IF src.source_pick_id IS NOT NULL THEN
    SELECT nullif(btrim(slug), '') INTO src_pick_slug
    FROM public.designer_curator_picks
    WHERE id = src.source_pick_id;
  END IF;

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
        'dimensions', public._viewing_room_product_dimensions(eff, NULL),
        'width_mm', coalesce(t.width_mm, dcp.width_mm),
        'depth_mm', coalesce(t.depth_mm, dcp.depth_mm),
        'height_mm', coalesce(t.height_mm, dcp.height_mm),
        'glb_url', coalesce((SELECT c.glb_url_compressed FROM public.catalog_items c WHERE c.id = t.id), t.glb_url),
        'lead_time', coalesce(nullif(btrim(t.lead_time), ''), eff.lead_time),
        'materials', '{}'::jsonb,
        'retail_price', pr.retail_price,
        'retail_price_from', pr.retail_price_from,
        'finish_options', '[]'::jsonb,
        'size_options', '[]'::jsonb
      ) AS item
    FROM public.trade_products t
    LEFT JOIN public.designer_curator_picks dcp ON dcp.id = t.source_pick_id
    CROSS JOIN LATERAL public._viewing_room_effective_product(t.id) eff
    CROSS JOIN LATERAL (
      SELECT CASE
        WHEN coalesce(eff.currency, 'EUR') = p.currency THEN 1::numeric
        ELSE (SELECT cr.rate FROM public.currency_rates cr WHERE cr.base_currency = coalesce(eff.currency, 'EUR') AND cr.target_currency = p.currency ORDER BY cr.rate_date DESC LIMIT 1)
      END AS rate
    ) fx
    CROSS JOIN LATERAL (
      SELECT public._shared_board_retail_price(eff.rrp_price_cents, eff.size_variants, NULL) AS raw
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
      -- Exclude co-credit sibling of the current slot itself
      AND NOT (
        src_pick_slug IS NOT NULL
        AND dcp.slug = src_pick_slug
        AND (
          lower(btrim(t.product_name)) = lower(btrim(src.product_name) || ' by ' || btrim(coalesce(src.brand_name, '')))
          OR lower(btrim(src.product_name)) = lower(btrim(t.product_name) || ' by ' || btrim(coalesce(t.brand_name, '')))
        )
      )
      -- Exclude unpriced co-credit duplicate when its canonical priced edition exists
      AND NOT (
        coalesce(t.rrp_price_cents, 0) = 0
        AND eff.rrp_price_cents > 0
      )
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

CREATE OR REPLACE FUNCTION public.get_viewing_room_package(_token text, _package_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE board uuid; project uuid;
BEGIN
 IF _token IS NULL OR length(_token)>128 THEN RETURN NULL; END IF;
 SELECT p.moodboard_id,d.project_id INTO board,project FROM public.furniture_packages p JOIN public.residence_layouts r ON r.id=p.residence_layout_id JOIN public.developer_projects d ON d.id=r.developer_project_id JOIN public.client_boards b ON b.id=p.moodboard_id AND b.project_id=d.project_id WHERE p.id=_package_id AND d.access_token=_token;
 IF board IS NULL THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('items',coalesce((SELECT jsonb_agg(jsonb_build_object('id',i.id,'product_name',t.product_name,'category',t.category,'subcategory',t.subcategory,'image_url',t.image_url,'dimensions',t.dimensions,'width_mm',t.width_mm,'depth_mm',t.depth_mm,'height_mm',t.height_mm,'glb_url',coalesce((SELECT c.glb_url_compressed FROM public.catalog_items c WHERE c.id=t.id),t.glb_url),'lead_time',coalesce(nullif(btrim(t.lead_time),''),eff.lead_time),'materials',coalesce((SELECT jsonb_object_agg(m.slot,m.swatch) FROM (SELECT f.key AS slot,jsonb_build_object('id',fab.id,'name',fab.name,'category',fab.category,'brand_name','','image_url',fab.image_url,'material_type',fab.category,'color_family',null) AS swatch FROM public.project_studio_finishes s CROSS JOIN LATERAL jsonb_each_text(s.selection->'ids') f JOIN public.fabrics fab ON fab.id::text=f.value WHERE s.project_id=project AND s.item_key=i.id::text) m),'{}'::jsonb) || coalesce((SELECT jsonb_object_agg(m.slot,m.swatch) FROM (SELECT 'default-'||fab.id::text AS slot,jsonb_build_object('id',fab.id,'name',fab.name,'category',fab.category,'brand_name',coalesce(fab.supplier,''),'image_url',fab.image_url,'material_type',fab.category,'color_family',null) AS swatch FROM public.fabrics fab WHERE lower(fab.supplier)=lower(t.brand_name) AND fab.is_active AND fab.image_url IS NOT NULL ORDER BY fab.sort_order NULLS LAST, fab.name LIMIT 4) m),'{}'::jsonb)) ORDER BY i.sort_order) FROM (SELECT * FROM public.client_board_items WHERE board_id=board ORDER BY sort_order LIMIT 50) i JOIN public.trade_products t ON t.id=i.product_id CROSS JOIN LATERAL public._viewing_room_effective_product(t.id) eff WHERE NOT EXISTS(SELECT 1 FROM public.project_studio_finishes s WHERE s.project_id=project AND s.item_key=i.id::text AND s.selection->>'excluded'='true')),'[]'::jsonb));
END; $function$;