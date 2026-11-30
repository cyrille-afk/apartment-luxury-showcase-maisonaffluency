ALTER TABLE public.viewing_room_visualizations ADD COLUMN allowance_consumed_at timestamptz;

CREATE INDEX viewing_room_visualizations_allowance_time ON public.viewing_room_visualizations(credential_hash, allowance_consumed_at);

CREATE OR REPLACE FUNCTION public.queue_viewing_room_visualization(_package_id uuid, _credential_hash text, _selection_signature text, _payload jsonb, _bypass_allowance boolean DEFAULT false)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE result uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(_credential_hash, 0));

  UPDATE public.viewing_room_visualizations
  SET status = 'failed'
  WHERE credential_hash = _credential_hash
    AND status IN ('pending', 'running')
    AND created_at <= now() - interval '5 minutes';

  IF EXISTS (
    SELECT 1 FROM public.viewing_room_visualizations
    WHERE credential_hash = _credential_hash
      AND status IN ('pending', 'running')
  ) THEN
    RAISE EXCEPTION 'Visualization already running';
  END IF;

  IF NOT COALESCE(_bypass_allowance, false)
    AND (SELECT count(*) FROM public.viewing_room_visualizations
      WHERE credential_hash = _credential_hash
        AND allowance_consumed_at > now() - interval '1 hour') >= 5
  THEN
    RAISE EXCEPTION 'Visualization limit reached';
  END IF;

  INSERT INTO public.viewing_room_visualizations(package_id, credential_hash, selection_signature, payload)
  VALUES (_package_id, _credential_hash, _selection_signature, _payload)
  RETURNING id INTO result;
  RETURN result;
END
$function$;

CREATE OR REPLACE FUNCTION public.queue_viewing_room_visualization(_package_id uuid, _credential_hash text, _selection_signature text, _payload jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  RETURN public.queue_viewing_room_visualization(_package_id, _credential_hash, _selection_signature, _payload, false);
END
$function$;

REVOKE ALL ON FUNCTION public.queue_viewing_room_visualization(uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.queue_viewing_room_visualization(uuid, text, text, jsonb, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.queue_viewing_room_visualization(uuid, text, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.queue_viewing_room_visualization(uuid, text, text, jsonb, boolean) TO service_role;

COMMENT ON COLUMN public.viewing_room_visualizations.allowance_consumed_at IS 'Set only when a generated image is completed and returned; failed jobs never consume hourly allowance.';