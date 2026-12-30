import { describe, expect, it } from 'vitest';
import { privateQuoteDiscountCents } from './privateQuoteDiscount';
import { computeQuoteTotals, type QuotePdfArgs } from './quotePdf';
describe('private-client 5% discount', () => {
  it('keeps full prices when off', () => expect(privateQuoteDiscountCents(2773800, false)).toBe(0));
  it('discounts the original goods subtotal by exactly 5%', () => expect(privateQuoteDiscountCents(2773800, true)).toBe(138690));
  it('rounds once in cents across the quote', () => expect(privateQuoteDiscountCents(101, true)).toBe(5));
  it('leaves shipping and charges undiscounted in PDF totals', () => {
    const totals = computeQuoteTotals({ subtotalCents: 2773800, tradeDiscountApplied: true,
      tradeDiscountPct: 0.05, tradeDiscountCents: privateQuoteDiscountCents(2773800, true),
      extras: [{ label: 'Crating', amountCents: 10000 }], shippingEstimateCents: 20000,
      gstEnabled: false, gstRate: 0 } as QuotePdfArgs);
    expect(totals.afterDiscount).toBe(2635110);
    expect(totals.grand).toBe(2665110);
  });
});
