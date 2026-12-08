CREATE TABLE public.product_description_content_id (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_table text NOT NULL CHECK (source_table IN ('designer_curator_picks','trade_products')),
  product_id uuid NOT NULL,
  source_hash text NOT NULL DEFAULT '',
  source_description text,
  description_id text,
  source_meta_hash text NOT NULL DEFAULT '',
  source_meta_description text,
  meta_description_id text,
  submitted_by uuid NOT NULL DEFAULT auth.uid(),
  approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_table,product_id,source_hash,source_meta_hash,submitted_by),
  CHECK (
    (description_id IS NOT NULL AND source_hash <> '' AND source_description IS NOT NULL AND btrim(description_id) <> '')
    OR
    (meta_description_id IS NOT NULL AND source_meta_hash <> '' AND source_meta_description IS NOT NULL AND btrim(meta_description_id) <> '')
  )
);
CREATE UNIQUE INDEX product_description_id_published_key ON public.product_description_content_id(source_table,product_id) WHERE approved;
CREATE INDEX product_description_id_hash_idx ON public.product_description_content_id(source_hash) WHERE approved AND source_hash <> '';
CREATE INDEX product_description_id_meta_hash_idx ON public.product_description_content_id(source_meta_hash) WHERE approved AND source_meta_hash <> '';
CREATE INDEX product_description_id_owner_idx ON public.product_description_content_id(submitted_by);
GRANT SELECT (source_table,product_id,source_hash,description_id,source_meta_hash,meta_description_id,approved) ON public.product_description_content_id TO anon,authenticated;
GRANT INSERT (source_table,product_id,source_hash,source_description,description_id,source_meta_hash,source_meta_description,meta_description_id) ON public.product_description_content_id TO authenticated;
GRANT ALL ON public.product_description_content_id TO service_role;
ALTER TABLE public.product_description_content_id ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.indonesian_product_content_is_public(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.designer_curator_picks p JOIN public.designers d ON d.id=p.designer_id WHERE p.id=p_id AND p.is_hidden IS NOT TRUE AND p.trade_only IS NOT TRUE AND d.is_published IS TRUE)
$$;
REVOKE ALL ON FUNCTION public.indonesian_product_content_is_public(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.indonesian_product_content_is_public(uuid) TO anon,authenticated,service_role;
CREATE POLICY "Visible public Indonesian product content" ON public.product_description_content_id FOR SELECT TO anon,authenticated USING (approved AND source_table='designer_curator_picks' AND public.indonesian_product_content_is_public(product_id));
CREATE POLICY "Trade Indonesian product content" ON public.product_description_content_id FOR SELECT TO authenticated USING (approved AND public.is_approved_trade_user(auth.uid()));
CREATE POLICY "Own Indonesian translation drafts" ON public.product_description_content_id FOR SELECT TO authenticated USING (submitted_by=auth.uid());
CREATE POLICY "Submit private Indonesian translation drafts" ON public.product_description_content_id FOR INSERT TO authenticated WITH CHECK (submitted_by=auth.uid() AND approved=false);
COMMENT ON TABLE public.product_description_content_id IS 'Indonesian display projections for product descriptions and search summaries: source catalogue rows remain unchanged. Imports are private drafts until reviewed service approval; authenticated clients cannot approve or edit translations.';