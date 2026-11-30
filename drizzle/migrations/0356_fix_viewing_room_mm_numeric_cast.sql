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
    'width_mm', coalesce(round(nullif(_item->>'width_mm', '')::numeric)::int, t.width_mm, dcp.width_mm),
    'depth_mm', coalesce(round(nullif(_item->>'depth_mm', '')::numeric)::int, t.depth_mm, dcp.depth_mm),
    'height_mm', coalesce(round(nullif(_item->>'height_mm', '')::numeric)::int, t.height_mm, dcp.height_mm),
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