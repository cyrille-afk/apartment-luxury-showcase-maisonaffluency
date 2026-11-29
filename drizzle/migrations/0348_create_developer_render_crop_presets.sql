CREATE TABLE public.developer_render_crop_presets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid(),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  aspect TEXT NOT NULL CHECK (aspect IN ('original', '16:9', '4:3', '3:2')),
  zoom DOUBLE PRECISION NOT NULL CHECK (zoom >= 1 AND zoom <= 4),
  center_x DOUBLE PRECISION NOT NULL CHECK (center_x >= 0 AND center_x <= 1),
  center_y DOUBLE PRECISION NOT NULL CHECK (center_y >= 0 AND center_y <= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX developer_render_crop_presets_user_name_idx
  ON public.developer_render_crop_presets (user_id, lower(btrim(name)));

CREATE INDEX developer_render_crop_presets_user_updated_idx
  ON public.developer_render_crop_presets (user_id, updated_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.developer_render_crop_presets TO authenticated;
GRANT ALL ON public.developer_render_crop_presets TO service_role;

ALTER TABLE public.developer_render_crop_presets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own developer render crop presets"
  ON public.developer_render_crop_presets
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users insert own developer render crop presets"
  ON public.developer_render_crop_presets
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users update own developer render crop presets"
  ON public.developer_render_crop_presets
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users delete own developer render crop presets"
  ON public.developer_render_crop_presets
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());