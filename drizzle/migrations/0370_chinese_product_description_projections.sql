CREATE TABLE public.product_description_content_zh (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 source_table text NOT NULL CHECK (source_table IN ('designer_curator_picks','trade_products')),
 product_id uuid NOT NULL,
 source_hash text NOT NULL,
 source_description text NOT NULL,
 description_zh text NOT NULL CHECK (btrim(description_zh) <> ''),
 submitted_by uuid NOT NULL DEFAULT auth.uid(),
 approved boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (source_table,product_id,source_hash,submitted_by)
);
CREATE UNIQUE INDEX product_description_zh_published_key ON public.product_description_content_zh(source_table,product_id,source_hash) WHERE approved;
CREATE INDEX product_description_zh_hash_idx ON public.product_description_content_zh(source_hash) WHERE approved;
CREATE INDEX product_description_zh_owner_idx ON public.product_description_content_zh(submitted_by);
GRANT SELECT (source_table,product_id,source_hash,description_zh,approved) ON public.product_description_content_zh TO anon,authenticated;
GRANT INSERT (source_table,product_id,source_hash,source_description,description_zh) ON public.product_description_content_zh TO authenticated;
GRANT ALL ON public.product_description_content_zh TO service_role;
ALTER TABLE public.product_description_content_zh ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.chinese_product_description_is_public(p_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM public.designer_curator_picks p JOIN public.designers d ON d.id=p.designer_id WHERE p.id=p_id AND p.is_hidden IS NOT TRUE AND p.trade_only IS NOT TRUE AND d.is_published IS TRUE)
$$;
REVOKE ALL ON FUNCTION public.chinese_product_description_is_public(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.chinese_product_description_is_public(uuid) TO anon,authenticated,service_role;
CREATE POLICY "Visible public Chinese product descriptions" ON public.product_description_content_zh FOR SELECT TO anon,authenticated USING (approved AND source_table='designer_curator_picks' AND public.chinese_product_description_is_public(product_id));
CREATE POLICY "Trade Chinese product descriptions" ON public.product_description_content_zh FOR SELECT TO authenticated USING (approved AND public.is_approved_trade_user(auth.uid()));
CREATE POLICY "Own Chinese translation drafts" ON public.product_description_content_zh FOR SELECT TO authenticated USING (submitted_by=auth.uid());
CREATE POLICY "Submit private Chinese translation drafts" ON public.product_description_content_zh FOR INSERT TO authenticated WITH CHECK (submitted_by=auth.uid() AND approved=false);
COMMENT ON TABLE public.product_description_content_zh IS 'Simplified Chinese display projections: source catalogue rows remain unchanged. Imports are private drafts until reviewed service approval; authenticated clients cannot approve or edit translations.';