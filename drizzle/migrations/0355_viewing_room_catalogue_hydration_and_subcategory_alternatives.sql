CREATE OR REPLACE FUNCTION public._viewing_room_subcategory_matches(_a text, _b text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN nullif(btrim(_a), '') IS NULL OR nullif(btrim(_b), '') IS NULL THEN false
    ELSE (
      SELECT coalesce(array_agg(tok) FILTER (WHERE tok <> ''), ARRAY[]::text[])
      FROM unnest(regexp_split_to_array(lower(btrim(_a)), '\s*/\s*')) AS tok
    ) && (
      SELECT coalesce(array_agg(tok) FILTER (WHERE tok <> ''), ARRAY[]::text[])
      FROM unnest(regexp_split_to_array(lower(btrim(_b)), '\s*/\s*')) AS tok
    )
  END
$function$;

CREATE OR REPLACE FUNCTION public._viewing_room_product_dimensions(_t public.trade_products, _variant text DEFAULT NULL)
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  dcp record;
  vdim text;
  w int;
  d int;
  h int;
  parts text[] := ARRAY[]::text[];
BEGIN
  IF nullif(btrim(_t.dimensions), '') IS NOT NULL THEN
    RETURN btrim(_t.dimensions);
  END IF;

  IF _t.source_pick_id IS NOT NULL THEN
    SELECT dimensions, width_mm, depth_mm, height_mm INTO dcp
    FROM public.designer_curator_picks
    WHERE id = _t.source_pick_id;
    IF nullif(btrim(dcp.dimensions), '') IS NOT NULL THEN
      RETURN btrim(dcp.dimensions);
    END IF;
  END IF;

  IF jsonb_typeof(_t.size_variants) = 'array' THEN
    SELECT btrim(v->>'label') INTO vdim
    FROM jsonb_array_elements(_t.size_variants) WITH ORDINALITY x(v, ord)
    WHERE nullif(btrim(v->>'label'), '') IS NOT NULL
      AND (btrim(v->>'label') ~* '[0-9]+.*(cm|mm|m|in)' OR btrim(v->>'label') ~* '(^|\s)[wdhlø∅]\s*[0-9]')
    ORDER BY
      (coalesce(btrim(_variant), '') <> '' AND _variant LIKE '%' || btrim(v->>'label') || '%') DESC,
      ord
    LIMIT 1;
    IF vdim IS NOT NULL THEN
      RETURN vdim;
    END IF;
  END IF;

  w := coalesce(_t.width_mm, dcp.width_mm);
  d := coalesce(_t.depth_mm, dcp.depth_mm);
  h := coalesce(_t.height_mm, dcp.height_mm);
  IF coalesce(w, 0) > 0 THEN parts := array_append(parts, 'W ' || regexp_replace(round(w::numeric / 10, 1)::text, '\.0$', '')); END IF;
  IF coalesce(d, 0) > 0 THEN parts := array_append(parts, 'D ' || regexp_replace(round(d::numeric / 10, 1)::text, '\.0$', '')); END IF;
  IF coalesce(h, 0) > 0 THEN parts := array_append(parts, 'H ' || regexp_replace(round(h::numeric / 10, 1)::text, '\.0$', '')); END IF;
  IF array_length(parts, 1) > 0 THEN
    RETURN array_to_string(parts, ' × ') || ' cm';
  END IF;

  RETURN NULL;
END $function$;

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
            lower(btrim(s.name)) = lower(fam)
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

CREATE OR REPLACE FUNCTION public._viewing_room_editorial_product_without_sizes(_item jsonb, _product uuid, _currency text, _variant text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  t public.trade_products;
  dcp record;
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
    SELECT width_mm, depth_mm, height_mm INTO dcp FROM public.designer_curator_picks WHERE id = t.source_pick_id;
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
    'width_mm', coalesce((_item->>'width_mm')::int, t.width_mm, dcp.width_mm),
    'depth_mm', coalesce((_item->>'depth_mm')::int, t.depth_mm, dcp.depth_mm),
    'height_mm', coalesce((_item->>'height_mm')::int, t.height_mm, dcp.height_mm),
    'glb_url', resolved_glb,
    'lead_time', coalesce(nullif(btrim(_item->>'lead_time'), ''), t.lead_time)
  );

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
      SELECT f.* FROM public.fabrics f
      LEFT JOIN public.product_fabric_swatches_public s
        ON s.pick_id = t.source_pick_id AND s.fabric_id = f.id AND s.is_active
      WHERE axis.name <> ''
        AND f.is_active AND f.image_url IS NOT NULL
        AND (s.fabric_id IS NOT NULL OR lower(f.supplier) = lower(t.brand_name))
        AND (
          lower(btrim(f.name)) = lower(axis.name)
          OR (
            f.category !~* 'fabric|leather|upholster'
            AND (
              lower(btrim(f.name)) LIKE lower(axis.name) || '-%'
              OR lower(btrim(f.name)) LIKE lower(axis.name) || ' %'
              OR lower(btrim(f.name)) LIKE '%' || lower(axis.name) || '%'
            )
          )
        )
      ORDER BY (s.fabric_id IS NOT NULL) DESC, coalesce(s.sort_order, 9999), (lower(btrim(f.name)) = lower(axis.name)) DESC, f.name, f.id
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
  SELECT * INTO t FROM public.trade_products WHERE id = _product AND is_active AND NOT coalesce(is_hidden, false);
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
  SELECT * INTO t FROM public.trade_products WHERE id = _product AND is_active AND NOT coalesce(is_hidden, false);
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

CREATE OR REPLACE FUNCTION public._viewing_room_editorial_product(_item jsonb, _product uuid, _currency text, _variant text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  result jsonb;
  options jsonb;
  t record;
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

  SELECT brand_name, source_pick_id, base_axis_label, top_axis_label, size_variants::jsonb AS variants
  INTO t
  FROM public.trade_products
  WHERE id = _product;

  IF t IS NULL OR jsonb_typeof(t.variants) IS DISTINCT FROM 'array' THEN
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
    CROSS JOIN LATERAL (SELECT t.variants->(((o->>'key')::int) - 1) AS v) vv
    CROSS JOIN LATERAL (SELECT CASE WHEN coalesce(v->>'label', '') ~* '[0-9]+.*(cm|mm)' THEN NULL ELSE nullif(btrim(v->>'label'), '') END AS frame) fr
    CROSS JOIN LATERAL (SELECT jsonb_build_array(
      jsonb_build_object('role', 'seat', 'label', t.base_axis_label, 'value', btrim(v->>'base'), 'colours', public._viewing_room_axis_colours_for_pick(t.source_pick_id, t.brand_name, v->>'base', true)),
      jsonb_build_object('role', 'backrest', 'label', t.top_axis_label, 'value', btrim(v->>'top'), 'colours', public._viewing_room_axis_colours_for_pick(t.source_pick_id, t.brand_name, v->>'top', true)),
      jsonb_build_object('role', 'frame', 'label', 'Frame Finish', 'value', frame, 'colours', public._viewing_room_axis_colours_for_pick(t.source_pick_id, t.brand_name, frame, false))
    ) AS axes) ax;
    RETURN result || jsonb_build_object('finish_options', options);
  END IF;

  -- Branch 2: Two-axis upholstery + frame/base (e.g. Jules & Jim Chair, Pia Armchair, Albori Chair, Flock Chair)
  linked_textiles := public._viewing_room_axis_colours_for_pick(t.source_pick_id, t.brand_name, '', true);
  has_two_axis := (
    -- Frame-only variants paired with linked upholstery swatches (e.g. Jules & Jim Chair)
    (
      jsonb_array_length(linked_textiles) > 0
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(result->'finish_options') o
        CROSS JOIN LATERAL (SELECT t.variants->(((o->>'key')::int) - 1) AS v) vv
        WHERE nullif(btrim(v->>'base'), '') IS NOT NULL
          AND nullif(btrim(v->>'top'), '') IS NULL
      )
      AND (
        coalesce(t.top_axis_label, '') ~* 'upholst|fabric|leather'
        OR coalesce(t.base_axis_label, '') ~* 'frame|base|wood|leg|structure'
      )
    )
    OR
    -- Explicit upholstery top + frame/base variants (e.g. Pia armchair, Albori Chair, Flock Chair)
    (
      EXISTS (
        SELECT 1 FROM jsonb_array_elements(result->'finish_options') o
        CROSS JOIN LATERAL (SELECT t.variants->(((o->>'key')::int) - 1) AS v) vv
        WHERE nullif(btrim(v->>'top'), '') IS NOT NULL
          AND nullif(btrim(v->>'base'), '') IS NOT NULL
          AND (
            coalesce(t.top_axis_label, '') ~* 'upholst|fabric|leather'
            OR btrim(v->>'top') ~* 'fabric|leather|range|\bcom\b|velvet'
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
    CROSS JOIN LATERAL (SELECT t.variants->(((o->>'key')::int) - 1) AS v) vv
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

CREATE OR REPLACE FUNCTION public.get_viewing_room_personalization(_token text, _package_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  data jsonb;
  items jsonb;
  p public.furniture_packages;
BEGIN
  data := public.get_viewing_room_choices(_token, _package_id);
  IF data IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO p FROM public.furniture_packages WHERE id = _package_id;
  SELECT coalesce(jsonb_agg(
    public._viewing_room_proposal_metadata(
      public._viewing_room_editorial_product(j, i.product_id, p.currency, i.variant_label),
      i.product_id
    )
    || jsonb_build_object(
      'is_swappable', coalesce(r.is_swappable, true) AND p.allow_alternatives,
      'allow_finish_customization', coalesce(r.allow_finish_customization, true),
      'alternatives', coalesce((
        SELECT jsonb_agg(public._viewing_room_proposal_metadata(a, (a->>'id')::uuid))
        FROM jsonb_array_elements(public._viewing_room_footprint_alternatives(p.id, i.id)) a
      ), '[]'::jsonb)
    )
    ORDER BY i.sort_order, i.id
  ), '[]'::jsonb) INTO items
  FROM jsonb_array_elements(data->'items') j
  JOIN public.client_board_items i ON i.id = (j->>'id')::uuid
  LEFT JOIN public.hotspot_slot_rules r ON r.furniture_package_id = p.id AND r.board_item_id = i.id;

  RETURN jsonb_build_object('items', items, 'allow_alternatives', p.allow_alternatives);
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
    SELECT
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
      AND CASE
        WHEN nullif(btrim(src.subcategory), '') IS NOT NULL THEN public._viewing_room_subcategory_matches(src.subcategory, t.subcategory)
        WHEN nullif(btrim(src.category), '') IS NOT NULL THEN public._viewing_room_subcategory_matches(src.category, t.category)
        ELSE false
      END
  ) rows;

  RETURN result;
END $function$;

CREATE OR REPLACE FUNCTION public.get_viewing_room_product_details(_token text, _package_id uuid, _slot_id uuid, _product_id uuid DEFAULT NULL, _product_name text DEFAULT NULL)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  p public.furniture_packages;
  r public.hotspot_slot_rules;
  i public.client_board_items;
  src public.trade_products;
  t public.trade_products;
  base_item jsonb;
  is_slot_self boolean := false;
  allowed boolean := false;
  resolved_id uuid;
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

  SELECT * INTO i FROM public.client_board_items WHERE id = _slot_id AND board_id = p.moodboard_id;
  IF i.id IS NULL THEN RETURN NULL; END IF;

  SELECT * INTO src FROM public.trade_products WHERE id = i.product_id;
  SELECT * INTO r FROM public.hotspot_slot_rules WHERE furniture_package_id = p.id AND board_item_id = i.id;

  IF _product_id IS NULL AND nullif(btrim(_product_name), '') IS NULL THEN
    is_slot_self := true;
    t := src;
  ELSIF _product_id = _slot_id OR _product_id = i.product_id THEN
    is_slot_self := true;
    t := src;
  ELSIF _product_id IS NOT NULL THEN
    SELECT * INTO t FROM public.trade_products WHERE id = _product_id AND is_active AND NOT coalesce(is_hidden, false);
  ELSE
    SELECT * INTO t FROM public.trade_products WHERE lower(btrim(product_name)) = lower(btrim(_product_name)) AND is_active AND NOT coalesce(is_hidden, false) ORDER BY id LIMIT 1;
    IF t.id = i.product_id THEN is_slot_self := true; END IF;
  END IF;

  IF t.id IS NULL THEN RETURN NULL; END IF;

  IF is_slot_self THEN
    allowed := true;
  ELSIF coalesce(p.allow_alternatives, false) AND coalesce(r.is_swappable, true) THEN
    allowed := (
      (nullif(btrim(src.subcategory), '') IS NOT NULL AND public._viewing_room_subcategory_matches(src.subcategory, t.subcategory))
      OR (nullif(btrim(src.subcategory), '') IS NULL AND nullif(btrim(src.category), '') IS NOT NULL AND public._viewing_room_subcategory_matches(src.category, t.category))
      OR (r.pinned_alternative_ids IS NOT NULL AND t.id = ANY(r.pinned_alternative_ids))
      OR EXISTS (SELECT 1 FROM public.viewing_room_slot_alternatives a WHERE a.package_id = p.id AND a.slot_id = i.id AND a.product_id = t.id)
      OR EXISTS (SELECT 1 FROM jsonb_array_elements(public._viewing_room_footprint_alternatives(p.id, i.id)) fa WHERE (fa->>'id')::uuid = t.id)
    );
  END IF;

  IF NOT allowed THEN RETURN NULL; END IF;

  resolved_id := CASE WHEN is_slot_self THEN i.id ELSE t.id END;
  base_item := jsonb_build_object(
    'id', resolved_id,
    'product_name', t.product_name,
    'brand_name', t.brand_name,
    'category', t.category,
    'subcategory', t.subcategory,
    'image_url', t.image_url,
    'dimensions', public._viewing_room_product_dimensions(t, CASE WHEN is_slot_self THEN i.variant_label ELSE NULL END),
    'width_mm', t.width_mm,
    'depth_mm', t.depth_mm,
    'height_mm', t.height_mm,
    'glb_url', coalesce((SELECT c.glb_url_compressed FROM public.catalog_items c WHERE c.id = t.id), t.glb_url),
    'lead_time', t.lead_time,
    'materials', '{}'::jsonb
  );

  RETURN public._viewing_room_proposal_metadata(
    public._viewing_room_editorial_product(base_item, t.id, p.currency, CASE WHEN is_slot_self THEN i.variant_label ELSE NULL END),
    t.id
  );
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
      IF selected IS NULL THEN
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

REVOKE ALL ON FUNCTION public._viewing_room_subcategory_matches(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._viewing_room_subcategory_matches(text, text) TO service_role;

REVOKE ALL ON FUNCTION public._viewing_room_product_dimensions(public.trade_products, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._viewing_room_product_dimensions(public.trade_products, text) TO service_role;

REVOKE ALL ON FUNCTION public._viewing_room_axis_colours_for_pick(uuid, text, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._viewing_room_axis_colours_for_pick(uuid, text, text, boolean) TO service_role;

REVOKE ALL ON FUNCTION public.get_viewing_room_subcategory_alternatives(text, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_viewing_room_subcategory_alternatives(text, uuid, uuid) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_viewing_room_product_details(text, uuid, uuid, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_viewing_room_product_details(text, uuid, uuid, uuid, text) TO anon, authenticated, service_role;