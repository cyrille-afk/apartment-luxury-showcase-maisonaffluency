/** What quotes, carts and saved price snapshots record, whatever currency is on screen. */
export const TRADE_LEDGER_CURRENCY = "EUR";

/** Display policy only; never changes account or transaction data. */
export function productDisplayPolicy(presentation: boolean, destinationCurrency: string, studioCurrency: string = TRADE_LEDGER_CURRENCY) {
  return { showTradeTools: !presentation, showNetPrice: !presentation, currency: presentation ? destinationCurrency : studioCurrency };
}
