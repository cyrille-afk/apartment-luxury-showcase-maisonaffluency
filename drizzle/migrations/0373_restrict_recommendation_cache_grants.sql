REVOKE ALL ON TABLE public.board_recommendation_cache FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.board_recommendation_cache TO service_role;