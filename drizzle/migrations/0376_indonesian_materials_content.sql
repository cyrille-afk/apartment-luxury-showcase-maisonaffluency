CREATE TABLE public.product_materials_content_id (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL,
  source_hash text NOT NULL,
  source_materials_description text NOT NULL,
  materials_description_id text NOT NULL,
  submitted_by uuid NOT NULL DEFAULT auth.uid(),
  approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, source_hash)
);
GRANT SELECT ON public.product_materials_content_id TO anon;
GRANT SELECT, INSERT ON public.product_materials_content_id TO authenticated;
GRANT ALL ON public.product_materials_content_id TO service_role;
ALTER TABLE public.product_materials_content_id ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visible public Indonesian materials" ON public.product_materials_content_id FOR SELECT TO anon, authenticated
  USING (approved AND public.indonesian_product_content_is_public(product_id));
CREATE POLICY "Trade Indonesian materials" ON public.product_materials_content_id FOR SELECT TO authenticated
  USING (approved AND public.is_approved_trade_user(auth.uid()));
CREATE POLICY "Own Indonesian materials drafts" ON public.product_materials_content_id FOR SELECT TO authenticated
  USING (submitted_by = auth.uid());
CREATE POLICY "Submit private Indonesian materials drafts" ON public.product_materials_content_id FOR INSERT TO authenticated
  WITH CHECK (submitted_by = auth.uid() AND approved = false);