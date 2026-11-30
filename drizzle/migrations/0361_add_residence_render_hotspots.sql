ALTER TABLE public.residence_room_renders
  ADD COLUMN hotspots jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.residence_room_renders.hotspots IS 'Vision-detected visible furniture center percentages keyed by package slot ID; placement_targets remains the original staging guide.';