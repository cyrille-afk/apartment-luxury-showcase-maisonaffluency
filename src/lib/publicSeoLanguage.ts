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
export function designerIndonesianSeo(name: string, founder?: string | null) {
  const collaboration = founder && founder !== name ? `, karya bersama ${founder}` : "";
  return {
    title: `${name} — Desainer & Koleksi Pilihan | Maison Affluency`,
    description: `Jelajahi filosofi desain, biografi lengkap, dan koleksi pilihan ${name}${collaboration}. Temukan furnitur koleksi, pencahayaan, dan karya kriya di Maison Affluency.`,
  };
}

export function productIndonesianSeo(name: string, maker: string) {
  return {
    title: `${name} — Karya ${maker} | Maison Affluency`,
    description: `Jelajahi ${name} karya ${maker}. Lihat detail, dimensi, material, dan pilihan finishing di Maison Affluency, beserta informasi pemesanan dan koleksi pilihan.`,
  };
}
