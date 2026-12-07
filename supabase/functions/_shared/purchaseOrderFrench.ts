/** Fixed supplier-document copy; never translate catalogue or commercial values. */
const FRENCH: Record<string, string> = {
  'PURCHASE ORDER': 'BON DE COMMANDE',
  'Affluency Etc Pte Ltd · Trade Procurement': 'Affluency Etc Pte Ltd · Achats professionnels',
  'Supplier': 'Fournisseur', 'Issued': 'Émis le', 'Item': 'Article', 'Qty': 'Qté',
  'DISC.': 'REM.', 'WHOLESALE COST': 'COÛT FOURNISSEUR', 'Terms': 'Conditions',
  'Billed to: Maison Affluency (merchant of record)': 'Facturé à Maison Affluency (vendeur officiel)',
  'Total payable by Maison Affluency': 'Total dû par Maison Affluency',
  'Maison Affluency is the direct billing client for this transaction; the end buyer is not a party to it.': 'Maison Affluency est le client facturé directement pour cette transaction ; l’acheteur final n’en est pas partie.',
  'Wholesale cost is fixed at confirmation and is not affected by retail markdowns or trade discounts.': 'Le coût fournisseur est fixé à la confirmation et n’est pas affecté par les réductions de prix public ou les remises professionnelles.',
  'Please issue your invoice quoting this purchase order reference for settlement matching.': 'Veuillez émettre votre facture en indiquant la référence de ce bon de commande pour le rapprochement du règlement.',
};
const CHINESE: Record<string, string> = {
  'PURCHASE ORDER': '采购订单',
  'Affluency Etc Pte Ltd · Trade Procurement': 'Affluency Etc Pte Ltd · 贸易采购',
  'Supplier': '供应商', 'Issued': '签发日期', 'Item': '项目', 'Qty': '数量',
  'DISC.': '折扣', 'WHOLESALE COST': '批发成本', 'Terms': '条款',
  'Billed to: Maison Affluency (merchant of record)': '账单抬头：Maison Affluency（登记商户）',
  'Total payable by Maison Affluency': 'Maison Affluency 应付总额',
  'Maison Affluency is the direct billing client for this transaction; the end buyer is not a party to it.': 'Maison Affluency 是本交易的直接账单客户；最终买方并非本交易的一方。',
  'Wholesale cost is fixed at confirmation and is not affected by retail markdowns or trade discounts.': '批发成本在确认时即已固定，不受零售降价或贸易折扣影响。',
  'Please issue your invoice quoting this purchase order reference for settlement matching.': '请在开具发票时注明此采购订单编号，以便结算核对。',
};
export function purchaseOrderCopy(source: string, language?: string): string {
  if (language === 'fr') return FRENCH[source] ?? source;
  if (language === 'zh-CN') return CHINESE[source] ?? source;
  return source;
}
