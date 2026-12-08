import type { PublicLanguage } from "./publicLanguage";

export function publicLanguageMetadata(language: PublicLanguage) {
  return { language, locale: language === "zh-CN" ? "zh_CN" : language === "fr" ? "fr_FR" : language === "id" ? "id_ID" : "en_SG" };
}

export function designerChineseSeo(name: string, founder?: string | null) {
  const collaboration = founder && founder !== name ? `，与 ${founder} 合作的设计作品` : "";
  return {
    title: `${name} — 设计师与精选系列 | Maison Affluency`,
    description: `探索 ${name} 的设计理念、完整传记与精选系列${collaboration}。在 Maison Affluency 发现收藏级家具、灯具与手工艺作品。`,
  };
}

export function productChineseSeo(name: string, maker: string) {
  return {
    title: `${name} — ${maker} 设计作品 | Maison Affluency`,
    description: `探索 ${maker} 的 ${name}。在 Maison Affluency 查看作品详情、尺寸、材质与饰面选项，了解订购信息与精选设计系列。`,
  };
}