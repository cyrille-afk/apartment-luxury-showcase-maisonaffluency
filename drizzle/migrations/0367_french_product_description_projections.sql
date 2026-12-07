CREATE TABLE public.product_description_content_fr (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 source_table text NOT NULL CHECK (source_table IN ('designer_curator_picks','trade_products')),
 product_id uuid NOT NULL,
 source_hash text NOT NULL,
 source_description text NOT NULL,
 description_fr text NOT NULL CHECK (btrim(description_fr) <> ''),
 submitted_by uuid NOT NULL DEFAULT auth.uid(),
 approved boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (source_table,product_id,source_hash,submitted_by)
);
CREATE UNIQUE INDEX product_description_fr_published_key ON public.product_description_content_fr(source_table,product_id,source_hash) WHERE approved;
CREATE INDEX product_description_fr_hash_idx ON public.product_description_content_fr(source_hash) WHERE approved;
CREATE INDEX product_description_fr_owner_idx ON public.product_description_content_fr(submitted_by);
GRANT SELECT (source_table,product_id,source_hash,description_fr) ON public.product_description_content_fr TO anon,authenticated;
GRANT INSERT (source_table,product_id,source_hash,source_description,description_fr) ON public.product_description_content_fr TO authenticated;
GRANT ALL ON public.product_description_content_fr TO service_role;
ALTER TABLE public.product_description_content_fr ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.french_product_description_is_public(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM public.designer_curator_picks p JOIN public.designers d ON d.id=p.designer_id WHERE p.id=p_id AND p.is_hidden IS NOT TRUE AND p.trade_only IS NOT TRUE AND d.is_published IS TRUE)
$$;
REVOKE ALL ON FUNCTION public.french_product_description_is_public(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.french_product_description_is_public(uuid) TO anon,authenticated,service_role;
CREATE POLICY "Visible public French product descriptions" ON public.product_description_content_fr FOR SELECT TO anon,authenticated USING (approved AND source_table='designer_curator_picks' AND public.french_product_description_is_public(product_id));
CREATE POLICY "Trade French product descriptions" ON public.product_description_content_fr FOR SELECT TO authenticated USING (approved AND public.is_approved_trade_user(auth.uid()));
CREATE POLICY "Own translation drafts" ON public.product_description_content_fr FOR SELECT TO authenticated USING (submitted_by=auth.uid());
CREATE POLICY "Submit private translation drafts" ON public.product_description_content_fr FOR INSERT TO authenticated WITH CHECK (submitted_by=auth.uid() AND approved=false);
COMMENT ON TABLE public.product_description_content_fr IS 'French display projections: source catalogue rows remain unchanged. Imports are private drafts until service approval; authenticated clients cannot set approval or edit translations.';