CREATE TABLE public.board_recommendation_cache (
  user_id uuid NOT NULL,
  cache_key text NOT NULL,
  recommendations jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, cache_key)
);
GRANT ALL ON public.board_recommendation_cache TO service_role;
ALTER TABLE public.board_recommendation_cache ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Server manages recommendation cache" ON public.board_recommendation_cache FOR ALL TO service_role USING (true) WITH CHECK (true);
COMMENT ON TABLE public.board_recommendation_cache IS 'Private account-scoped product-set recommendations; live catalogue validation is required on every read.';