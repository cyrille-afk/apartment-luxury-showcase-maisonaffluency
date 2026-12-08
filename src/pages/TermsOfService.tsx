import { Helmet } from "react-helmet-async";
import { Link } from "@/lib/router-compat";
import { ArrowLeft } from "lucide-react";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import ChineseTermsContent from "@/components/legal/ChineseTermsContent";
import IndonesianTermsContent from "@/components/legal/IndonesianTermsContent";
import { translatePublicText } from "@/lib/publicLanguage";

const TermsOfService = () => {
  const { language } = usePublicLanguage();
  const isFrench = language === "fr";
  const isChinese = language === "zh-CN";

  return (
    <>
      <Helmet>
        <title>{isFrench ? "Conditions d’utilisation | Maison Affluency" : isChinese ? "服务条款 | Maison Affluency" : translatePublicText(language, "Terms of Service | Maison Affluency")}</title>
        <meta
          name="description"
          content={isFrench
            ? "Conditions d’utilisation de Maison Affluency — les règles régissant l’utilisation de notre site et de notre portail professionnel."
            : isChinese
              ? "Maison Affluency 服务条款——规范使用我们的网站及专业贸易平台的条款。"
              : translatePublicText(language, "Terms of Service for Maison Affluency — the terms governing use of our website and trade portal.")}
        />
        <meta property="og:title" content={isFrench ? "Conditions d’utilisation — Maison Affluency" : isChinese ? "服务条款 — Maison Affluency" : translatePublicText(language, "Terms of Service — Maison Affluency")} />
        <meta
          property="og:description"
          content={isFrench
            ? "Les règles régissant l’utilisation du site et du portail professionnel Maison Affluency."
            : isChinese
              ? "规范使用 Maison Affluency 网站及专业贸易平台的条款。"
              : translatePublicText(language, "The terms governing use of the Maison Affluency website and trade portal.")}
        />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary" />
      </Helmet>

      <div className="min-h-screen bg-background text-foreground">
        <div className="max-w-3xl mx-auto px-6 py-16 md:py-24">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-12">
            <ArrowLeft className="w-4 h-4" />
            {isFrench ? "Retour à l’accueil" : isChinese ? "返回首页" : translatePublicText(language, "Back to Home")}
          </Link>

          <h1 className="font-display text-3xl md:text-4xl mb-2">{isFrench ? "Conditions d’utilisation" : isChinese ? "服务条款" : translatePublicText(language, "Terms of Service")}</h1>
          <p className="text-muted-foreground text-sm mb-12">{isFrench ? "Dernière mise à jour : 17 mars 2026" : isChinese ? "最后更新：2026 年 3 月 17 日" : translatePublicText(language, "Last updated: 17 March 2026")}</p>

          {language === "id" ? (
            <IndonesianTermsContent />
          ) : isFrench ? (
            <div className="space-y-8 font-body text-sm leading-relaxed text-muted-foreground">
              <section>
                <h2 className="font-display text-lg text-foreground mb-3">1. Acceptation des conditions</h2>
                <p>
                  En accédant au site Maison Affluency (maisonaffluency.com) et à son portail professionnel, ou en les utilisant, vous acceptez d’être lié par les présentes conditions d’utilisation. Si vous ne les acceptez pas, veuillez ne pas utiliser nos services.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">2. Description des services</h2>
                <p>
                  Maison Affluency propose une présentation sélectionnée de mobilier et de décoration intérieure de luxe, ainsi qu’un portail réservé aux professionnels du design qualifiés. Le portail professionnel donne accès à des catalogues de produits, à des tarifs professionnels, à des outils de devis et à des ressources de design.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">3. Accès au portail professionnel</h2>
                <ul className="list-disc pl-6 space-y-2">
                  <li>L’accès au portail professionnel nécessite une inscription et une approbation.</li>
                  <li>Vous devez fournir des informations exactes et complètes lors de votre inscription.</li>
                  <li>Nous nous réservons le droit d’approuver, de refuser ou de révoquer l’accès professionnel à notre discrétion.</li>
                  <li>Vous êtes responsable de la confidentialité des identifiants de votre compte.</li>
                </ul>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">4. Tarifs et devis professionnels</h2>
                <p>
                  Les tarifs professionnels affichés sur le portail sont confidentiels et exclusivement destinés aux professionnels agréés. Les prix sont indicatifs et susceptibles d’être modifiés. Les devis ne sont pas contraignants tant qu’ils n’ont pas été formellement confirmés par Maison Affluency.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">5. Propriété intellectuelle</h2>
                <p>
                  L’ensemble du contenu de ce site — notamment les images, les textes, les logos, les créations et les mises en page — appartient à Maison Affluency ou à ses concédants et est protégé par le droit de la propriété intellectuelle. Vous ne pouvez ni le reproduire, ni le distribuer, ni créer des œuvres dérivées sans autorisation écrite.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">6. Conduite de l’utilisateur</h2>
                <p>Vous acceptez de ne pas :</p>
                <ul className="list-disc pl-6 space-y-2 mt-2">
                  <li>Communiquer les tarifs professionnels ou des informations confidentielles à des tiers non autorisés</li>
                  <li>Utiliser le site à des fins illégales</li>
                  <li>Tenter d’obtenir un accès non autorisé à une partie quelconque du site</li>
                  <li>Perturber le fonctionnement ou la sécurité du site</li>
                </ul>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">7. Limitation de responsabilité</h2>
                <p>
                  Maison Affluency fournit ce site et ses services « en l’état ». Nous ne donnons aucune garantie, expresse ou implicite, quant à l’exactitude, à l’exhaustivité ou à la fiabilité de leur contenu. Dans toute la mesure permise par le droit applicable, nous ne saurions être tenus responsables des dommages indirects, accessoires ou consécutifs résultant de votre utilisation du site.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">8. Services tiers</h2>
                <p>
                  Notre site fait appel à des services tiers, notamment Google pour l’authentification. Votre utilisation de ces services est soumise à leurs conditions et politiques respectives.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">9. Droit applicable</h2>
                <p>
                  Les présentes conditions sont régies et interprétées conformément au droit de la République de Singapour, sans égard à ses règles de conflit de lois.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">10. Modifications des présentes conditions</h2>
                <p>
                  Nous nous réservons le droit de modifier les présentes conditions à tout moment. Les modifications seront publiées sur cette page avec une date de révision actualisée. La poursuite de l’utilisation du site vaut acceptation de ces modifications.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">11. Nous contacter</h2>
                <p>
                  Pour toute question concernant les présentes conditions, veuillez nous contacter à l’adresse suivante :{" "}
                  <a href="mailto:hello@maisonaffluency.com" className="text-primary hover:underline">
                    hello@maisonaffluency.com
                  </a>
                </p>
              </section>
            </div>
          ) : isChinese ? (
            <ChineseTermsContent />
          ) : (
            <div className="space-y-8 font-body text-sm leading-relaxed text-muted-foreground">
              <section>
                <h2 className="font-display text-lg text-foreground mb-3">1. Acceptance of Terms</h2>
                <p>
                  By accessing or using the Maison Affluency website (maisonaffluency.com) and trade portal, you agree to be bound by these Terms of Service. If you do not agree, please do not use our services.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">2. Description of Services</h2>
                <p>
                  Maison Affluency provides a curated showcase of luxury interior design and furnishings, along with a trade portal for qualified design professionals. The trade portal offers access to product catalogues, trade pricing, quotation tools, and design resources.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">3. Trade Portal Access</h2>
                <ul className="list-disc pl-6 space-y-2">
                  <li>Access to the trade portal requires registration and approval.</li>
                  <li>You must provide accurate and complete information during registration.</li>
                  <li>We reserve the right to approve, deny, or revoke trade access at our discretion.</li>
                  <li>You are responsible for maintaining the confidentiality of your account credentials.</li>
                </ul>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">4. Trade Pricing & Quotations</h2>
                <p>
                  Trade pricing displayed on the portal is confidential and intended solely for approved trade professionals. Prices are indicative and subject to change. Quotations are not binding until formally confirmed by Maison Affluency.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">5. Intellectual Property</h2>
                <p>
                  All content on this website — including images, text, logos, designs, and layouts — is the property of Maison Affluency or its licensors and is protected by intellectual property laws. You may not reproduce, distribute, or create derivative works without written permission.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">6. User Conduct</h2>
                <p>You agree not to:</p>
                <ul className="list-disc pl-6 space-y-2 mt-2">
                  <li>Share trade pricing or confidential information with unauthorised parties</li>
                  <li>Use the website for any unlawful purpose</li>
                  <li>Attempt to gain unauthorised access to any part of the website</li>
                  <li>Interfere with the website's functionality or security</li>
                </ul>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">7. Limitation of Liability</h2>
                <p>
                  Maison Affluency provides this website and its services on an "as is" basis. We make no warranties, express or implied, regarding the accuracy, completeness, or reliability of any content. To the fullest extent permitted by law, we shall not be liable for any indirect, incidental, or consequential damages arising from your use of the website.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">8. Third-Party Services</h2>
                <p>
                  Our website integrates with third-party services, including Google for authentication. Your use of these services is subject to their respective terms and policies.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">9. Governing Law</h2>
                <p>
                  These Terms shall be governed by and construed in accordance with the laws of the Republic of Singapore, without regard to its conflict of law provisions.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">10. Changes to These Terms</h2>
                <p>
                  We reserve the right to modify these Terms at any time. Changes will be posted on this page with an updated revision date. Continued use of the website constitutes acceptance of any changes.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">11. Contact Us</h2>
                <p>
                  For questions regarding these Terms, please contact us at:{" "}
                  <a href="mailto:hello@maisonaffluency.com" className="text-primary hover:underline">
                    hello@maisonaffluency.com
                  </a>
                </p>
              </section>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default TermsOfService;
