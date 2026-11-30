ALTER TABLE public.residence_room_shells ADD COLUMN camera_schematic_data jsonb;
ALTER TABLE public.residence_room_renders ADD COLUMN camera_schematic_data jsonb;
CREATE OR REPLACE FUNCTION public.sync_residence_room_architecture() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
 UPDATE public.residence_room_renders SET shell_url=NEW.shell_url,camera_schematic_url=NEW.camera_schematic_url,camera_schematic_data=NEW.camera_schematic_data,render_url=NULL,gallery_views='[]'::jsonb,updated_at=now() WHERE residence_layout_id=NEW.residence_layout_id AND room_name=NEW.room_name;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.inherit_residence_room_architecture() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE assigned public.residence_room_shells;
BEGIN
 SELECT * INTO assigned FROM public.residence_room_shells WHERE residence_layout_id=NEW.residence_layout_id AND room_name=NEW.room_name;
 IF FOUND THEN NEW.shell_url=assigned.shell_url; NEW.camera_schematic_url=assigned.camera_schematic_url; NEW.camera_schematic_data=assigned.camera_schematic_data; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.publish_residence_architecture_with_camera(_layout_id uuid, _room_name text, _room_type text, _shell_url text, _schematic_url text, _floorplan_url text, _camera_schematic_data jsonb) RETURNS uuid LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE saved_id uuid;
BEGIN
 IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admin access required'; END IF;
 IF _camera_schematic_data IS NULL OR jsonb_typeof(_camera_schematic_data) <> 'object' OR NOT (_camera_schematic_data ?& ARRAY['cropBox','cameraPos','targetPos','floorplanUrl']) OR (_camera_schematic_data->>'floorplanUrl') NOT LIKE 'https://%' THEN RAISE EXCEPTION 'Camera and crop coordinates are required'; END IF;
 saved_id := public.publish_complete_residence_architecture(_layout_id,_room_name,_room_type,_shell_url,_schematic_url,_floorplan_url);
 UPDATE public.residence_room_shells SET camera_schematic_data=_camera_schematic_data WHERE id=saved_id;
 RETURN saved_id;
END $$;
REVOKE ALL ON FUNCTION public.publish_residence_architecture_with_camera(uuid,text,text,text,text,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.publish_residence_architecture_with_camera(uuid,text,text,text,text,text,jsonb) TO authenticated,service_role;