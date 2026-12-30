/** Private-client concessions apply to goods only, never freight or charges. */
export const PRIVATE_QUOTE_DISCOUNT_RATE = 0.05;
export function privateQuoteDiscountCents(goodsCents: number, enabled: boolean): number {
  return enabled ? Math.round(Math.max(0, goodsCents) * PRIVATE_QUOTE_DISCOUNT_RATE) : 0;
}
