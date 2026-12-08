CREATE FUNCTION public.log_price_inspection_ai_usage(p_input_tokens integer, p_output_tokens integer, p_cached_tokens integer DEFAULT 0, p_cache_write_tokens integer DEFAULT 0, p_status text DEFAULT 'ok', p_error_code text DEFAULT NULL, p_latency_ms integer DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_input integer := greatest(0, coalesce(p_input_tokens,0)); v_output integer := greatest(0,coalesce(p_output_tokens,0)); v_cached integer; v_written integer; v_cost numeric;
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')) THEN RAISE EXCEPTION 'Administrator required'; END IF;
  IF p_status NOT IN ('ok','error') THEN RAISE EXCEPTION 'Invalid usage status'; END IF;
  v_cached := least(v_input,greatest(0,coalesce(p_cached_tokens,0)));
  v_written := least(v_input-v_cached,greatest(0,coalesce(p_cache_write_tokens,0)));
  v_cost := CASE WHEN v_input > 272000 THEN ((v_input-v_cached-v_written)*20+v_cached*2+v_written*25+v_output*75)/1000000.0 ELSE ((v_input-v_cached-v_written)*10+v_cached*1+v_written*12.5+v_output*50)/1000000.0 END;
  INSERT INTO public.ai_usage_events(feature,model,prompt_tokens,completion_tokens,total_tokens,estimated_cost_usd,user_id,status,error_code,latency_ms)
  VALUES('price-list-content','openai/gpt-6-astra',v_input,v_output,v_input+v_output,round(v_cost,6),auth.uid(),p_status,left(p_error_code,80),greatest(0,p_latency_ms));
END; $$;
REVOKE ALL ON FUNCTION public.log_price_inspection_ai_usage(integer,integer,integer,integer,text,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.log_price_inspection_ai_usage(integer,integer,integer,integer,text,text,integer) TO authenticated,service_role;