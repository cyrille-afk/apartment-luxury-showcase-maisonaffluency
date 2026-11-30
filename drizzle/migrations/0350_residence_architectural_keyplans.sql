ALTER TABLE public.residence_layouts ADD COLUMN rendered_floorplan_url text;
ALTER TABLE public.residence_room_renders ADD COLUMN camera_schematic_url text;
CREATE TABLE public.residence_room_shells (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 residence_layout_id uuid NOT NULL REFERENCES public.residence_layouts(id),
 room_name text NOT NULL CHECK (length(btrim(room_name)) BETWEEN 1 AND 120),
 room_type text NOT NULL,
 shell_url text NOT NULL CHECK (shell_url LIKE 'https://%' AND length(shell_url)<=4096),
 camera_schematic_url text CHECK (camera_schematic_url LIKE 'https://%' AND length(camera_schematic_url)<=4096),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(residence_layout_id,room_name)
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.residence_room_shells TO authenticated;
GRANT ALL ON public.residence_room_shells TO service_role;
ALTER TABLE public.residence_room_shells ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Administrators manage architectural room assignments" ON public.residence_room_shells FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE FUNCTION public.sync_residence_room_architecture() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 UPDATE public.residence_room_renders SET shell_url=NEW.shell_url,camera_schematic_url=NEW.camera_schematic_url,render_url=NULL,gallery_views='[]'::jsonb,updated_at=now() WHERE residence_layout_id=NEW.residence_layout_id AND room_name=NEW.room_name;
 RETURN NEW;
END $$;
CREATE TRIGGER sync_residence_room_architecture AFTER INSERT OR UPDATE ON public.residence_room_shells FOR EACH ROW EXECUTE FUNCTION public.sync_residence_room_architecture();
CREATE FUNCTION public.inherit_residence_room_architecture() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE assigned public.residence_room_shells;
BEGIN
 SELECT * INTO assigned FROM public.residence_room_shells WHERE residence_layout_id=NEW.residence_layout_id AND room_name=NEW.room_name;
 IF FOUND THEN
 NEW.shell_url=assigned.shell_url;
 NEW.camera_schematic_url=assigned.camera_schematic_url;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER inherit_residence_room_architecture BEFORE INSERT OR UPDATE OF shell_url ON public.residence_room_renders FOR EACH ROW EXECUTE FUNCTION public.inherit_residence_room_architecture();