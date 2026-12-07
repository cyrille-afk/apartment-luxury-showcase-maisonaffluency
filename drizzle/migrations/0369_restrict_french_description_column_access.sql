REVOKE ALL ON public.product_description_content_fr FROM PUBLIC,anon,authenticated;
GRANT SELECT (source_table,product_id,source_hash,description_fr,approved) ON public.product_description_content_fr TO anon,authenticated;
GRANT INSERT (source_table,product_id,source_hash,source_description,description_fr) ON public.product_description_content_fr TO authenticated;
GRANT ALL ON public.product_description_content_fr TO service_role;