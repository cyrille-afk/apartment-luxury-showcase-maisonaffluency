import { Helmet } from "react-helmet-async";
import { Link } from "@/lib/router-compat";
import { ArrowLeft } from "lucide-react";
import DataRightsRequest from "@/components/privacy/DataRightsRequest";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import ChinesePrivacyContent from "@/components/legal/ChinesePrivacyContent";
import IndonesianPrivacyContent from "@/components/legal/IndonesianPrivacyContent";
import SearchAttributionPrivacy from "@/components/legal/SearchAttributionPrivacy";
import { translatePublicText } from "@/lib/publicLanguage";

const PrivacyPolicy = () => {
  const { language } = usePublicLanguage();
  const isFrench = language === "fr";
  const isChinese = language === "zh-CN";

  return (
    <>
      <Helmet>
        <title>{isFrench ? "Politique de confidentialité et de cookies | Maison Affluency" : isChinese ? "隐私与 Cookie 政策 | Maison Affluency" : translatePublicText(language, "Privacy & Cookie Policy | Maison Affluency")}</title>
        <meta
          name="description"
          content={isFrench
            ? "Politique de confidentialité et de cookies de Maison Affluency — comment nous collectons, utilisons et protégeons vos données personnelles et d’entreprise."
            : isChinese
              ? "Maison Affluency 隐私与 Cookie 政策——说明我们如何收集、使用和保护您的个人及企业数据。"
              : translatePublicText(language, "Privacy and Cookie Policy for Maison Affluency — how we collect, use, and protect your personal and corporate data.")}
        />
        <meta property="og:title" content={isFrench ? "Politique de confidentialité et de cookies — Maison Affluency" : isChinese ? "隐私与 Cookie 政策 — Maison Affluency" : translatePublicText(language, "Privacy & Cookie Policy — Maison Affluency")} />
        <meta
          property="og:description"
          content={isFrench
            ? "Comment Maison Affluency collecte, utilise et protège vos données personnelles et d’entreprise."
            : isChinese
              ? "Maison Affluency 如何收集、使用和保护您的个人及企业数据。"
              : translatePublicText(language, "How Maison Affluency collects, uses and protects your personal and corporate data.")}
        />
        <meta property="og:url" content="https://maisonaffluency.com/privacy" />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary" />
      </Helmet>

      <div className="min-h-screen bg-background text-foreground">
        <div className="max-w-3xl mx-auto px-6 py-16 md:py-24">
          <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors mb-12">
            <ArrowLeft className="w-4 h-4" />
            {isFrench ? "Retour à l’accueil" : isChinese ? "返回首页" : translatePublicText(language, "Back to Home")}
          </Link>

          <h1 className="font-display text-3xl md:text-4xl mb-2">{isFrench ? "Maison Affluency — Politique de confidentialité et de cookies" : isChinese ? "Maison Affluency — 隐私与 Cookie 政策" : translatePublicText(language, "Maison Affluency — Privacy & Cookie Policy")}</h1>
          <div className="text-muted-foreground text-sm mb-12 space-y-1">
            <p><span className="font-medium text-foreground">{isFrench ? "Dernière mise à jour :" : isChinese ? "最后更新：" : translatePublicText(language, "Last Updated:")}</span> {isFrench ? "25 décembre 2026" : isChinese ? "2026 年 12 月 25 日" : translatePublicText(language, "25 December 2026")}</p>
            <p><span className="font-medium text-foreground">{isFrench ? "Date d’entrée en vigueur :" : isChinese ? "生效日期：" : translatePublicText(language, "Effective Date:")}</span> {isFrench ? "25 décembre 2026" : isChinese ? "2026 年 12 月 25 日" : translatePublicText(language, "25 December 2026")}</p>
            <p><span className="font-medium text-foreground">{isFrench ? "Responsable du traitement des données :" : isChinese ? "数据控制方：" : translatePublicText(language, "Data Controller:")}</span> Maison Affluency Private Limited ({isFrench ? "UEN de Singapour" : isChinese ? "新加坡 UEN" : translatePublicText(language, "Singapore UEN")}: 201717288Z)</p>
            <p><span className="font-medium text-foreground">{isFrench ? "Contact :" : isChinese ? "联系方式：" : translatePublicText(language, "Contact:")}</span>{" "}
              <a href="mailto:privacy@maisonaffluency.com" className="text-primary hover:underline">privacy@maisonaffluency.com</a>
            </p>
          </div>

          <SearchAttributionPrivacy language={language} />

          {language === "id" ? (
            <IndonesianPrivacyContent />
          ) : isFrench ? (
            <div className="space-y-10 font-body text-sm leading-relaxed text-muted-foreground">
              <section>
                <h2 className="font-display text-lg text-foreground mb-3">1. Vue d’ensemble et architecture des données</h2>
                <p className="mb-3">
                  Chez Maison Affluency, nous nous engageons à traiter vos données personnelles et d’entreprise en toute transparence. La présente politique explique comment nous collectons, traitons et protégeons vos informations sur notre site public, nos applications PWA premium autonomes et nos espaces professionnels dédiés <code className="px-1.5 py-0.5 bg-muted rounded text-xs">/trade/*</code>.
                </p>
                <p>
                  En tant que société dont le siège est à Singapour et qui sert une clientèle internationale, nous appliquons un modèle strict de <strong className="text-foreground">consentement préalable</strong>. À l’exception des statistiques de visite de base sans cookies décrites ci-dessous, aucun pixel de suivi non essentiel, outil d’analyse ou script comportemental tiers ne se déclenche dans votre navigateur ou sur votre appareil avant que vous n’ayez donné votre consentement explicite et affirmatif dans notre centre de gestion des préférences.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">2. Infrastructure granulaire de cookies et de suivi</h2>
                <p className="mb-4">
                  Nous classons nos dispositifs automatisés de collecte de données en quatre catégories distinctes. Vous pouvez modifier ou retirer vos préférences à tout moment en ouvrant <strong className="text-foreground">Cookie Settings</strong> dans le pied de page principal.
                </p>

                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-4 py-3 font-display text-foreground font-medium">Catégorie de cookies</th>
                        <th className="px-4 py-3 font-display text-foreground font-medium">Fonction et description</th>
                        <th className="px-4 py-3 font-display text-foreground font-medium">Statut par défaut</th>
                        <th className="px-4 py-3 font-display text-foreground font-medium">Sous-traitants concernés</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      <tr>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Strictement nécessaires</td>
                        <td className="px-4 py-3 align-top">Indispensables à la sécurité de la plateforme, à l’authentification sécurisée des utilisateurs et à la conservation du panier.</td>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Toujours actifs</td>
                        <td className="px-4 py-3 align-top">Supabase Auth, Stripe (télémétrie avancée de lutte contre la fraude)</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Fonctionnels</td>
                        <td className="px-4 py-3 align-top">Mémorisent les devises d’affichage locales, les choix de langue et les préférences de base de l’interface.</td>
                        <td className="px-4 py-3 align-top italic">Désactivés jusqu’au consentement</td>
                        <td className="px-4 py-3 align-top">Stockage local du navigateur</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Statistiques</td>
                        <td className="px-4 py-3 align-top">Mesurent le volume de trafic, les parcours de navigation et la vitesse des pages afin d’améliorer l’expérience utilisateur.</td>
                        <td className="px-4 py-3 align-top italic">Désactivés jusqu’au consentement</td>
                        <td className="px-4 py-3 align-top">Google Analytics 4, Hotjar</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Marketing et ciblage</td>
                        <td className="px-4 py-3 align-top">Mesurent la performance des campagnes et contrôlent la diffusion de mises à jour et de communications relatives à une sélection de produits.</td>
                        <td className="px-4 py-3 align-top italic">Désactivés jusqu’au consentement</td>
                        <td className="px-4 py-3 align-top">Resend Tracking, Twilio, Meta Pixel</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p className="mt-4 italic">
                  Remarque : conformément à l’article 7(1) du RGPD européen, chaque modification de vos préférences de suivi est consignée de manière sécurisée dans un registre immuable côté serveur, avec une empreinte chiffrée de l’appareil, un horodatage et un code de version de la politique, afin de constituer notre piste d’audit juridiquement contraignante.
                </p>

                <div className="mt-6 space-y-3">
                  <h3 className="font-display text-base text-foreground">Statistiques Lovable</h3>
                  <p>
                    L’outil de statistiques de Lovable n’utilise aucun cookie, ne stocke rien sur votre appareil, ne conserve pas les adresses IP et ne permet pas de vous identifier. Lovable collecte ces données pour notre compte. La <a href="https://lovable.dev/privacy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">politique de confidentialité de Lovable</a> explique comment elle les traite.
                  </p>
                  <p>
                    Il enregistre les pages consultées, la provenance des visiteurs, leur pays, leur navigateur, leur système d’exploitation et leur type d’appareil, ainsi que la durée de leur visite, la vitesse de chargement des pages, les erreurs, les clics et les événements envoyés par notre site. Les données détaillées sont conservées pendant 90 jours et les synthèses quotidiennes pendant un an.
                  </p>
                  <p>
                    Lorsque nous demandons d’abord votre accord, nous enregistrons les clics et autres actions uniquement après votre acceptation. Ailleurs, nous les enregistrons jusqu’à ce que vous vous y opposiez. Si votre navigateur envoie un signal Global Privacy Control, nous ne les enregistrons jamais. Votre choix est enregistré dans votre navigateur pendant 180 jours.
                  </p>
                  <p>
                    Nous comptabilisons des statistiques de visite de base pour chaque visiteur, quel que soit votre choix sur notre bannière de cookies : pages consultées, temps passé sur la page, vitesse de chargement et erreurs. Cela n’utilise aucun cookie et ne permet pas de vous identifier.
                  </p>
                </div>

                <div className="mt-6 space-y-3">
                  <h3 className="font-display text-base text-foreground">Cookie d’hébergement</h3>
                  <p>
                    Notre prestataire d’hébergement dépose un cookie strictement nécessaire. Il garantit que chaque page que vous chargez provient de la même version du site. Il ne contient aucune information vous concernant et expire au plus tard dans les 7 jours.
                  </p>
                </div>

                <div className="mt-6 space-y-3">
                  <h3 className="font-display text-base text-foreground">Autres prestataires de services</h3>
                  <p>
                    Google Analytics 4 reçoit des données relatives aux pages et aux interactions uniquement après votre consentement aux statistiques. L’authentification Google reçoit les informations de compte nécessaires lorsque vous choisissez de vous connecter avec Google. Stripe traite les données de paiement, de facturation et de prévention de la fraude lors du règlement. Cloudinary héberge et diffuse les fichiers multimédias et traite les requêtes techniques nécessaires à leur récupération. Cloudflare Turnstile traite les données techniques des requêtes afin de protéger nos formulaires contre les abus automatisés.
                  </p>
                </div>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">3. Inscription professionnelle et contrôles antifraude</h2>
                <p className="mb-3">
                  Lorsqu’une entreprise demande un accès aux tarifs de gros au moyen de notre <strong className="text-foreground">formulaire d’inscription professionnelle</strong>, nous appliquons des protocoles stricts de vérification côté serveur afin de protéger l’intégrité de notre plateforme :
                </p>
                <ul className="list-disc pl-6 space-y-3">
                  <li>
                    <strong className="text-foreground">Données collectées :</strong> dénomination sociale enregistrée, adresse d’exploitation légale, numéros de TVA britannique ou européenne, immatriculations fiscales locales (par exemple, l’UEN de Singapour) et documents de vérification d’identité (par exemple, passeports et licences commerciales).
                  </li>
                  <li>
                    <strong className="text-foreground">Contrôle automatisé et vérification humaine :</strong> les fichiers téléversés font l’objet d’une vérification de leur signature binaire et d’une empreinte cryptographique SHA-256 afin de détecter les doublons ou les documents modifiés. Un sous-programme d’IA examine les métadonnées pour repérer les signes de manipulation ; toutefois, <strong className="text-foreground">aucune décision automatisée n’est prise</strong>. Tous les comptes sont conservés de manière sécurisée dans une file <code className="px-1.5 py-0.5 bg-muted rounded text-xs">Pending_Human_Review</code> jusqu’à leur approbation par un administrateur.
                  </li>
                  <li>
                    <strong className="text-foreground">Délais de suppression stricts :</strong> si une demande professionnelle est rejetée par notre équipe de conformité, tous les documents de vérification téléversés (passeports et licences) sont <strong className="text-foreground">définitivement et automatiquement supprimés de nos espaces de stockage cloud après exactement 14 jours</strong>. Seul un historique anonymisé de la décision est conservé.
                  </li>
                </ul>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">4. Transferts transfrontaliers internationaux et fiscalité</h2>
                <p className="mb-3">
                  Maison Affluency gérant sa logistique depuis sa plateforme de Singapour selon un <strong className="text-foreground">modèle de dédouanement rendu droits acquittés (DDP)</strong>, vos données de transaction et d’adresse sont traitées selon des règles opérationnelles spécifiques :
                </p>
                <ul className="list-disc pl-6 space-y-3">
                  <li>
                    <strong className="text-foreground">Traitement par des tiers :</strong> afin de calculer avec une précision décimale les taxes localisées au moment du règlement, les numéros de TVA ou d’immatriculation fiscale d’entreprise que vous saisissez sont vérifiés en temps réel au moyen d’agrégateurs sécurisés accédant aux réseaux <strong className="text-foreground">VIES de l’UE</strong> et à l’<strong className="text-foreground">API de HMRC au Royaume-Uni</strong>.
                  </li>
                  <li>
                    <strong className="text-foreground">Données relatives au coût rendu :</strong> les descriptions des articles et les <strong className="text-foreground">codes douaniers HS6</strong> correspondants sont transmis de manière sécurisée à nos transporteurs partenaires (notamment DHL Express, FedEx et UPS) afin d’effectuer en votre nom le dédouanement transfrontalier et d’établir les manifestes douaniers obligatoires.
                  </li>
                  <li>
                    <strong className="text-foreground">Hébergement des données :</strong> notre architecture de bases de données utilise des nœuds mondiaux sécurisés. Les transferts de données de citoyens européens vers des environnements cloud situés hors de l’UE sont protégés par des clauses contractuelles types (CCT) intégrées à nos contrats de niveau de service.
                  </li>
                </ul>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">5. Conservation des données et vos droits légaux</h2>
                <ul className="list-disc pl-6 space-y-3">
                  <li>
                    <strong className="text-foreground">Durées de conservation :</strong> les jetons de suivi du parcours marketing et les enregistrements de paniers abandonnés sont conservés pendant une durée maximale de <strong className="text-foreground">180 jours</strong> avant leur expiration automatique. Les données de facturation relatives aux transactions confirmées sont conservées pendant la période obligatoire de <strong className="text-foreground">7 ans</strong> afin de respecter les règles comptables et fiscales applicables aux sociétés à Singapour.
                  </li>
                  <li>
                    <strong className="text-foreground">Vos droits :</strong> quel que soit votre lieu de résidence, Maison Affluency accorde à tous les utilisateurs des droits fondamentaux en matière de vie privée. Vous avez le droit de demander un <strong className="text-foreground">export complet de votre profil de données</strong>, de demander la <strong className="text-foreground">rectification d’informations inexactes</strong> ou d’exercer votre <strong className="text-foreground">droit à l’effacement (« droit à l’oubli »)</strong> pour les données non fiscales.
                  </li>
                </ul>
                <p className="mt-3">
                  Vous pouvez présenter une demande formelle ci-dessous ou écrire à{" "}
                  <a href="mailto:privacy@maisonaffluency.com" className="text-primary hover:underline">privacy@maisonaffluency.com</a>. Chaque demande est enregistrée avec un délai légal de réponse de 30 jours et traitée par notre service de conformité.
                </p>
                <DataRightsRequest />
              </section>
            </div>
          ) : isChinese ? (
            <ChinesePrivacyContent />
          ) : (
            <div className="space-y-10 font-body text-sm leading-relaxed text-muted-foreground">
              <section>
                <h2 className="font-display text-lg text-foreground mb-3">1. Overview & Data Architecture</h2>
                <p className="mb-3">
                  At Maison Affluency, we are committed to handling your personal and corporate data with complete transparency. This policy outlines how we collect, process, and protect your information across our public website, our premium PWA standalone applications, and our dedicated <code className="px-1.5 py-0.5 bg-muted rounded text-xs">/trade/*</code> business workspaces.
                </p>
                <p>
                  As a Singapore-headquartered entity serving a global clientele, we operate under a strict <strong className="text-foreground">Zero-Pre-Consent model</strong>. Except for the cookie-free basic visit statistics described below, no non-essential tracking pixels, analytics, or third-party behavioral scripts will fire within your browser or device until you grant explicit, affirmative consent via our preference management center.
                </p>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">2. Granular Cookie & Tracking Infrastructure</h2>
                <p className="mb-4">
                  We classify our automated data collection tokens into four distinct tiers. You can modify or withdraw your preferences at any time by opening <strong className="text-foreground">Cookie Settings</strong> in the main footer.
                </p>

                <div className="overflow-x-auto rounded-lg border border-border">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-4 py-3 font-display text-foreground font-medium">Cookie Category</th>
                        <th className="px-4 py-3 font-display text-foreground font-medium">Function & Description</th>
                        <th className="px-4 py-3 font-display text-foreground font-medium">Default Status</th>
                        <th className="px-4 py-3 font-display text-foreground font-medium">Processors Involved</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      <tr>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Strictly Necessary</td>
                        <td className="px-4 py-3 align-top">Essential for core platform security, secure user authentication, and shopping cart persistence.</td>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Always Active</td>
                        <td className="px-4 py-3 align-top">Supabase Auth, Stripe (Advanced Fraud Telemetry)</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Functional</td>
                        <td className="px-4 py-3 align-top">Remembers local display currencies, localization selections, and basic UI system preferences.</td>
                        <td className="px-4 py-3 align-top italic">Disabled until consented</td>
                        <td className="px-4 py-3 align-top">Local Storage Framework</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Analytics</td>
                        <td className="px-4 py-3 align-top">Measures traffic volume, customer navigation journeys, and page speed diagnostics to improve our user experience.</td>
                        <td className="px-4 py-3 align-top italic">Disabled until consented</td>
                        <td className="px-4 py-3 align-top">Google Analytics 4, Hotjar</td>
                      </tr>
                      <tr>
                        <td className="px-4 py-3 align-top font-medium text-foreground">Marketing & Targeting</td>
                        <td className="px-4 py-3 align-top">Tracks campaign performance and controls the delivery of curated product updates and messaging.</td>
                        <td className="px-4 py-3 align-top italic">Disabled until consented</td>
                        <td className="px-4 py-3 align-top">Resend Tracking, Twilio, Meta Pixel</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p className="mt-4 italic">
                  Note: In compliance with EU GDPR Article 7(1), every modification of your tracking preferences is securely logged in an immutable, server-side ledger with an encrypted device fingerprint, timestamp, and policy version code to serve as our legally binding audit trail.
                </p>

                <div className="mt-6 space-y-3">
                  <h3 className="font-display text-base text-foreground">Lovable analytics</h3>
                  <p>
                    Lovable’s analytics uses no cookies, stores nothing on your device, doesn’t keep IP addresses and doesn’t identify you. Lovable collects this data for us. <a href="https://lovable.dev/privacy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Lovable’s privacy policy</a> explains how it handles it.
                  </p>
                  <p>
                    It records the pages visited, where visitors came from, their country, browser, operating system and device type, how long they stay, how fast pages load, errors, clicks, and events our site sends. Detailed data is kept for 90 days and daily summaries for a year.
                  </p>
                  <p>
                    Where we ask first, we record clicks and other actions only after you accept. Elsewhere, we record them until you say no. If your browser sends a Global Privacy Control signal, we never record them. Your choice is saved in your browser for 180 days.
                  </p>
                  <p>
                    We count basic visit statistics for every visitor, whatever you choose on our cookie banner: pages visited, time on page, page speed and errors. This uses no cookies and doesn’t identify you.
                  </p>
                </div>

                <div className="mt-6 space-y-3">
                  <h3 className="font-display text-base text-foreground">Hosting cookie</h3>
                  <p>
                    Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.
                  </p>
                </div>

                <div className="mt-6 space-y-3">
                  <h3 className="font-display text-base text-foreground">Other service providers</h3>
                  <p>
                    Google Analytics 4 receives page and interaction data only after analytics consent. Google authentication receives the account details needed when you choose Google sign-in. Stripe processes payment, billing and fraud-prevention data at checkout. Cloudinary hosts and delivers media files and processes the technical requests needed to retrieve them. Cloudflare Turnstile processes technical request data to protect forms from automated abuse.
                  </p>
                </div>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">3. Trade Registration & Anti-Fraud Gating</h2>
                <p className="mb-3">
                  When a corporate entity applies for wholesale access via our <strong className="text-foreground">Trade Registration Form</strong>, we enforce stringent server-side verification protocols to protect our platform integrity:
                </p>
                <ul className="list-disc pl-6 space-y-3">
                  <li>
                    <strong className="text-foreground">Data Collected:</strong> Registered Corporate Name, Legal Operating Address, UK/EU VAT numbers, local tax registrations (e.g., Singapore UEN), and identity verification documents (e.g., passports, trade licences).
                  </li>
                  <li>
                    <strong className="text-foreground">Automated Screening & Human Verification:</strong> Uploaded files undergo binary signature verification and cryptographic SHA-256 fingerprinting to detect duplicate or altered records. An AI sub-routine screens metadata for manipulation flags; however, <strong className="text-foreground">no automated decision-making occurs</strong>. All accounts are securely held in a <code className="px-1.5 py-0.5 bg-muted rounded text-xs">Pending_Human_Review</code> queue until approved by an administrator.
                  </li>
                  <li>
                    <strong className="text-foreground">Strict Deletion Windows:</strong> If a trade application is rejected by our compliance team, all uploaded verification documents (passports, licences) are <strong className="text-foreground">permanently and automatically deleted from our cloud storage arrays after exactly 14 days</strong>. Only an anonymised historical decision record is retained.
                  </li>
                </ul>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">4. International Cross-Border Transfers & Taxation</h2>
                <p className="mb-3">
                  Because Maison Affluency manages logistics from its Singapore hub using a <strong className="text-foreground">Delivered Duty Paid (DDP) clearance model</strong>, your transaction and address data are handled under specific operational guardrails:
                </p>
                <ul className="list-disc pl-6 space-y-3">
                  <li>
                    <strong className="text-foreground">Third-Party Processing:</strong> To calculate decimal-accurate localized checkout taxes, your input VAT or corporate tax numbers are verified in real-time using secure aggregators accessing the <strong className="text-foreground">EU VIES</strong> and <strong className="text-foreground">UK HMRC API</strong> networks.
                  </li>
                  <li>
                    <strong className="text-foreground">Landed Cost Data:</strong> Line-item descriptions and matched <strong className="text-foreground">HS6 Customs Codes</strong> are securely transmitted to our partner carriers (including DHL Express, FedEx, and UPS) to process cross-border clearance and statutory customs manifests on your behalf.
                  </li>
                  <li>
                    <strong className="text-foreground">Data Hosting:</strong> Our database architecture utilizes secure global nodes. Transfers of European citizen data to non-EU cloud environments are protected via Standard Contractual Clauses (SCCs) embedded within our service level contracts.
                  </li>
                </ul>
              </section>

              <section>
                <h2 className="font-display text-lg text-foreground mb-3">5. Data Retention & Your Legal Rights</h2>
                <ul className="list-disc pl-6 space-y-3">
                  <li>
                    <strong className="text-foreground">Retention Limits:</strong> Marketing funnel tokens and abandoned cart tracking records are retained for a maximum of <strong className="text-foreground">180 days</strong> before automatic expiration. Confirmed transactional invoice data is retained for a mandatory <strong className="text-foreground">7-year period</strong> to satisfy Singapore corporate accounting and tax law regulations.
                  </li>
                  <li>
                    <strong className="text-foreground">Your Rights:</strong> Regardless of your geographic location, Maison Affluency extends fundamental privacy rights to all users. You have the right to request a <strong className="text-foreground">complete export of your data profile</strong>, ask for the <strong className="text-foreground">rectification of inaccurate information</strong>, or invoke your <strong className="text-foreground">right to erasure ("Right to be Forgotten")</strong> for non-tax records.
                  </li>
                </ul>
                <p className="mt-3">
                  You can submit a formal request below, or write to{" "}
                  <a href="mailto:privacy@maisonaffluency.com" className="text-primary hover:underline">privacy@maisonaffluency.com</a>. Every request is logged with a statutory 30-day deadline and answered by our compliance desk.
                </p>
                <DataRightsRequest />
              </section>
            </div>
          )}

          <nav aria-label={isFrench ? "Liens du site" : isChinese ? "网站链接" : translatePublicText(language, "Site links")} className="mt-16 pt-10 border-t border-border">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-4">{isFrench ? "Découvrir Maison Affluency" : isChinese ? "探索 Maison Affluency" : translatePublicText(language, "Explore Maison Affluency")}</p>
            <ul className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-2 text-sm">
              <li><Link to="/" className="text-foreground hover:underline">{isFrench ? "Accueil" : isChinese ? "首页" : translatePublicText(language, "Home")}</Link></li>
              <li><Link to="/designers" className="text-foreground hover:underline">{isChinese ? "设计师" : translatePublicText(language, "Designers")}</Link></li>
              <li><Link to="/new-in" className="text-foreground hover:underline">{isFrench ? "Nouveautés" : isChinese ? "新品" : translatePublicText(language, "New arrivals")}</Link></li>
              <li><Link to="/gallery" className="text-foreground hover:underline">{isFrench ? "Galerie" : isChinese ? "画廊" : translatePublicText(language, "Gallery")}</Link></li>
              <li><Link to="/journal" className="text-foreground hover:underline">{isChinese ? "期刊" : translatePublicText(language, "Journal")}</Link></li>
              <li><Link to="/studios" className="text-foreground hover:underline">{isFrench ? "Annuaire des studios" : isChinese ? "工作室名录" : translatePublicText(language, "Studios directory")}</Link></li>
              <li><Link to="/trade-program" className="text-foreground hover:underline">{isFrench ? "Programme professionnel" : isChinese ? "贸易计划" : translatePublicText(language, "Trade programme")}</Link></li>
              <li><Link to="/contact" className="text-foreground hover:underline">{isChinese ? "联系我们" : translatePublicText(language, "Contact")}</Link></li>
              <li><Link to="/terms" className="text-foreground hover:underline">{isFrench ? "Conditions d’utilisation" : isChinese ? "服务条款" : translatePublicText(language, "Terms of service")}</Link></li>
            </ul>
          </nav>
        </div>
      </div>
    </>
  );
};

export default PrivacyPolicy;
