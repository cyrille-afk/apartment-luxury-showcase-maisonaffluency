ALTER TABLE public.designer_content_translations DROP CONSTRAINT designer_content_translations_locale_check;
ALTER TABLE public.designer_content_translations ADD CONSTRAINT designer_content_translations_locale_check CHECK (locale IN ('zh-CN','id'));

CREATE TABLE public.journal_content_id (
  article_id uuid PRIMARY KEY REFERENCES public.journal_articles(id) ON DELETE CASCADE,
  source_hash text NOT NULL,
  title text,
  excerpt text,
  content text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.journal_content_id TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.journal_content_id TO authenticated;
GRANT ALL ON public.journal_content_id TO service_role;
ALTER TABLE public.journal_content_id ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published Indonesian articles" ON public.journal_content_id FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.journal_articles a WHERE a.id = journal_content_id.article_id AND a.is_published = true));
CREATE POLICY "Admins manage Indonesian articles" ON public.journal_content_id FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));