CREATE OR REPLACE FUNCTION public.publish_complete_residence_architecture(_layout_id uuid, _room_name text, _room_type text, _shell_url text, _schematic_url text, _floorplan_url text) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE saved_id uuid;
BEGIN
 IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 IF _floorplan_url NOT LIKE 'https://%' OR _schematic_url NOT LIKE 'https://%' OR _shell_url NOT LIKE 'https://%' OR _floorplan_url IS NULL OR _schematic_url IS NULL OR _shell_url IS NULL THEN RAISE EXCEPTION 'All three visuals are required'; END IF;
 UPDATE public.residence_layouts SET rendered_floorplan_url = _floorplan_url WHERE id = _layout_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Residence unavailable'; END IF;
 INSERT INTO public.residence_room_shells (residence_layout_id, room_name, room_type, shell_url, camera_schematic_url, updated_at) VALUES (_layout_id, _room_name, _room_type, _shell_url, _schematic_url, now()) ON CONFLICT (residence_layout_id, room_name) DO UPDATE SET room_type=EXCLUDED.room_type,shell_url=EXCLUDED.shell_url,camera_schematic_url=EXCLUDED.camera_schematic_url,updated_at=EXCLUDED.updated_at RETURNING id INTO saved_id;
 RETURN saved_id;
END; $$;
REVOKE ALL ON FUNCTION public.publish_complete_residence_architecture(uuid,text,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_complete_residence_architecture(uuid,text,text,text,text,text) TO authenticated, service_role;