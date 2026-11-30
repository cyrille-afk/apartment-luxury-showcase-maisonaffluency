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
      'quantity', base_row.quantity,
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
      i.quantity,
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
  quantity integer;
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
    IF choice ? 'quantity' AND (
      jsonb_typeof(choice->'quantity') <> 'number'
      OR (choice->>'quantity')::numeric < 1
      OR (choice->>'quantity')::numeric > 99
      OR (choice->>'quantity')::numeric <> trunc((choice->>'quantity')::numeric)
    ) THEN
      RAISE EXCEPTION 'Quantity must be a whole number between 1 and 99';
    END IF;
    quantity := coalesce((choice->>'quantity')::integer, (slot->>'quantity')::integer, 1);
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
    total := total + coalesce((selected->>'retail_price')::numeric * quantity - (slot->>'retail_price')::numeric * coalesce((slot->>'quantity')::integer, 1), 0);
    lines := lines || jsonb_build_array((selected - 'alternatives' - 'finish_options' - 'size_options') || jsonb_build_object('slot_id', slot->>'id', 'quantity', quantity));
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

GRANT EXECUTE ON FUNCTION public.get_viewing_room_personalization(text, uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.lock_viewing_room_proposal(text, uuid, jsonb, uuid) TO anon, authenticated, service_role;