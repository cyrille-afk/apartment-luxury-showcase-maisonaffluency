import React, { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import ContactInquiry from "@/components/ContactInquiry";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";

const ContactPage = () => {
  const { t } = usePublicLanguage();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, []);

  return (
    <>
      <Helmet>
        <title>{t("Contact — Maison Affluency")}</title>
        <meta
          name="description"
          content={t("Contact Maison Affluency by appointment in Singapore and Paris. Private concierge for bespoke inquiries, custom specifications, and designer collaborations.")}
        />
      </Helmet>

      <div className="min-h-screen bg-background text-foreground">
        <Navigation />
        <h1 className="sr-only">{t("Contact Maison Affluency")}</h1>

        <div className="pt-[var(--header-h)]">
          <ContactInquiry />
        </div>

        <Footer />
      </div>
    </>
  );
};

export default ContactPage;
