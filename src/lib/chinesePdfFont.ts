import type jsPDF from "jspdf";
import { CHINESE_PDF_FONT_BASE64 } from "./chinesePdfFontData";

/** Register one static CJK subset under every family/style used by the existing document layout. */
export function registerChinesePdfFont(doc: jsPDF) {
  doc.addFileToVFS("MaisonSansSC-Regular.ttf", CHINESE_PDF_FONT_BASE64);
  for (const family of ["helvetica", "times"]) {
    for (const style of ["normal", "bold", "italic", "bolditalic"]) {
      doc.addFont("MaisonSansSC-Regular.ttf", family, style);
    }
  }
}

export function documentDateLocale(language?: string): string {
  return language === "fr" ? "fr-FR" : language === "zh-CN" ? "zh-CN" : "en-GB";
}
