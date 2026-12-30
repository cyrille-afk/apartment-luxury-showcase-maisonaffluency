-- 1. Tax verification on trade_profiles is set only by admins or the backend.
CREATE OR REPLACE FUNCTION public.guard_trade_profile_tax_verification()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon')
     OR public.has_role(auth.uid(), 'admin'::public.app_role)
     OR public.has_role(auth.uid(), 'super_admin'::public.app_role) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.vat_valid_status := false;
    NEW.vat_last_checked_at := NULL;
    NEW.vat_company_name := NULL;
    RETURN NEW;
  END IF;

  IF NEW.vat_number IS DISTINCT FROM OLD.vat_number THEN
    NEW.vat_valid_status := false;
    NEW.vat_last_checked_at := NULL;
    NEW.vat_company_name := NULL;
  ELSE
    NEW.vat_valid_status := OLD.vat_valid_status;
    NEW.vat_last_checked_at := OLD.vat_last_checked_at;
    NEW.vat_company_name := OLD.vat_company_name;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_trade_profile_tax_verification ON public.trade_profiles;
CREATE TRIGGER guard_trade_profile_tax_verification
  BEFORE INSERT OR UPDATE ON public.trade_profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_trade_profile_tax_verification();

-- 2. Provenance: full certificates only for verified members.
DROP POLICY IF EXISTS "Anyone can view published certificates" ON public.provenance_certificates;
CREATE POLICY "Verified members can view published certificates"
  ON public.provenance_certificates
  FOR SELECT
  TO authenticated
  USING (is_published = true AND (SELECT public.has_verified_access((SELECT auth.uid()))));

DROP POLICY IF EXISTS "Anyone can view published certificate events" ON public.provenance_events;
CREATE POLICY "Verified members can view published certificate events"
  ON public.provenance_events
  FOR SELECT
  TO authenticated
  USING (
    (SELECT public.has_verified_access((SELECT auth.uid())))
    AND certificate_id IN (SELECT c.id FROM public.provenance_certificates c WHERE c.is_published = true)
  );

REVOKE SELECT ON public.provenance_certificates FROM anon;
REVOKE SELECT ON public.provenance_events FROM anon;

CREATE OR REPLACE FUNCTION public.has_published_provenance(_designer_id text, _piece_title text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.provenance_certificates
    WHERE designer_id = _designer_id
      AND piece_title = _piece_title
      AND is_published = true
  );
$$;
REVOKE ALL ON FUNCTION public.has_published_provenance(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_published_provenance(text, text) TO anon, authenticated, service_role;

-- 3. Bind each activation link to the mailbox it was sent to.
ALTER TABLE public.acquisition_leads ADD COLUMN IF NOT EXISTS activation_token_email text;
COMMENT ON COLUMN public.acquisition_leads.activation_token_email IS 'Mailbox the current activation link was emailed to; activation provisions only this address.';