CREATE TABLE public.designer_content_translations (
  designer_id UUID NOT NULL REFERENCES public.designers(id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale = 'zh-CN'),
  source_hash TEXT NOT NULL,
  biography TEXT,
  philosophy TEXT,
  notable_works TEXT,
  specialty TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (designer_id, locale)
);

GRANT SELECT ON public.designer_content_translations TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.designer_content_translations TO authenticated;
GRANT ALL ON public.designer_content_translations TO service_role;

ALTER TABLE public.designer_content_translations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public designer translations are readable"
ON public.designer_content_translations
FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.designers d
    WHERE d.id = designer_id
      AND d.is_published = true
      AND d.trade_only = false
  )
);

CREATE POLICY "Admins manage designer translations"
ON public.designer_content_translations
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));