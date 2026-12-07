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
export function purchaseOrderCopy(source: string, language?: string): string {
  return language === 'fr' ? FRENCH[source] ?? source : source;
}
