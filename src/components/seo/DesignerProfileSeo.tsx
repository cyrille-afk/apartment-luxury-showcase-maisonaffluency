import { Helmet } from "react-helmet-async";
import { getDesignerOpenGraph, type DesignerOpenGraphInput } from "@/lib/designerOpenGraph";
import { usePublicLanguage } from "@/contexts/PublicLanguageContext";
import { designerChineseSeo } from "@/lib/publicSeoLanguage";
import { useLocation } from "@/lib/router-compat";
import { absoluteUrl } from "@/config/site";

/** React head tags; non-JS messaging crawlers use the matching static OG bridge. */
export default function DesignerProfileSeo({ designer }: { designer: DesignerOpenGraphInput }) {
  const meta = getDesignerOpenGraph(designer);
  const { language } = usePublicLanguage();
  const location = useLocation();
  const localized = language === "zh-CN" ? designerChineseSeo(designer.name) : meta;
  return (
    <Helmet>
      <meta property="og:type" content={meta.type} />
      <meta property="og:site_name" content="Maison Affluency" />
      <meta data-public-localized="true" property="og:title" content={localized.title} />
      <meta data-public-localized="true" property="og:description" content={language === "zh-CN" ? designer.description : meta.description} />
      <meta property="og:url" content={absoluteUrl(location.pathname)} />
      <meta property="og:image" content={meta.image} />
      <meta property="og:image:secure_url" content={meta.image} />
      {meta.imageType && <meta property="og:image:type" content={meta.imageType} />}
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={meta.imageAlt} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta data-public-localized="true" name="twitter:title" content={localized.title} />
      <meta data-public-localized="true" name="twitter:description" content={language === "zh-CN" ? designer.description : meta.description} />
      <meta name="twitter:image" content={meta.image} />
    </Helmet>
  );
}