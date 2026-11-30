CREATE TABLE public.user_residence_view_preferences (
 user_id uuid NOT NULL,
 package_id uuid NOT NULL,
 mobile_view text NOT NULL CHECK (mobile_view IN ('room', 'keyplan')),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (user_id, package_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_residence_view_preferences TO authenticated;
GRANT ALL ON public.user_residence_view_preferences TO service_role;
ALTER TABLE public.user_residence_view_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Accounts manage only their own mobile view" ON public.user_residence_view_preferences FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));