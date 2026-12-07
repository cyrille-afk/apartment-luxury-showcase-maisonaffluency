import { FRENCH_REMAINING_TEXT } from './frenchRemainingTranslations';
import { FRENCH_TRADE_TEXT } from './frenchTradeTranslations';
import { FRENCH_VIEWING_ROOM_TEXT } from './frenchViewingRoomTranslations';
import { CHINESE_DOCUMENT_TEXT } from './chineseDocumentTranslations';
import { translatePublicText } from './publicLanguage';
import { interpolateFrenchTemplate } from './frenchTemplate';

export type DocumentLanguage = 'en' | 'fr' | 'zh-CN';
const languages = new WeakMap<object, DocumentLanguage>();
/** Each generated document owns its language; never read browser preferences here. */
export function setPdfLanguage(document: object, language?: string) {
  languages.set(document, language === 'fr' ? 'fr' : language === 'zh-CN' ? 'zh-CN' : 'en');
}
/** Only generator-owned static copy is passed here, never names or saved values. */
export function pdfCopy(document: object, source: string): string {
  const language = languages.get(document);
  if (language === 'fr') return FRENCH_VIEWING_ROOM_TEXT[source] ?? FRENCH_REMAINING_TEXT[source] ?? FRENCH_TRADE_TEXT[source] ?? source;
  if (language === 'zh-CN') return CHINESE_DOCUMENT_TEXT[source] ?? translatePublicText('zh-CN', source);
  return source;
}
export function pdfTemplate(document: object, source: string, values: unknown[]): string {
  return interpolateFrenchTemplate(pdfCopy(document, source), values);
}
