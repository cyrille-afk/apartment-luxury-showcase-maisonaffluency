import { describe, it, expect } from 'vitest';
import { pdfCopy, pdfTemplate, setPdfLanguage } from './frenchDocumentCopy';
import { buildPricedQuoteEmail } from '../../supabase/functions/_shared/pricedQuoteEmail';

describe('French document value isolation', () => {
  it('owns language per document without changing another document or opaque values', () => {
    const french = {}, english = {}, omitted = {};
    setPdfLanguage(french, 'fr'); setPdfLanguage(english, 'en'); setPdfLanguage(omitted);
    const source = 'Quote valid until __MA_VALUE_0__. Pricing in __MA_VALUE_1__ unless otherwise stated.';
    const values = ['5 October 2026', 'EUR'];
    expect(pdfTemplate(french, source, values)).toContain(values[0]);
    expect(pdfTemplate(french, source, values)).toContain(values[1]);
    expect(pdfCopy(french, 'PURCHASE ORDER')).not.toEqual(pdfCopy(english, 'PURCHASE ORDER'));
    expect(pdfCopy(english, 'PURCHASE ORDER')).toEqual(pdfCopy(omitted, 'PURCHASE ORDER'));
    expect(pdfCopy(french, 'Akar by Anthony Guerrée')).toEqual('Akar by Anthony Guerrée');
  });
  it('preserves priced email rows, names, numbers and escaped notes in both languages', () => {
    const input = { quoteNumber: 'QU-123ABC', userName: 'Cyrille & Elsa', currency: 'EUR', adminNotes: '<script>unsafe</script>', itemRows: '<tr><td>Akar by Anthony Guerrée</td><td>6</td><td>EUR 1234.56</td></tr>', subtotalStr: 'EUR 7407.36' };
    const en = buildPricedQuoteEmail(input); const fr = buildPricedQuoteEmail({ ...input, language: 'fr' });
    for (const output of [en, fr]) {
      expect(output.subject).toContain(input.quoteNumber);
      expect(output.html).toContain(input.itemRows);
      expect(output.html).toContain(input.subtotalStr);
      expect(output.html).toContain('Cyrille &amp; Elsa');
      expect(output.html).toContain('&lt;script&gt;unsafe&lt;/script&gt;');
      expect(output.html).not.toContain('<script>unsafe');
    }
    expect(fr.html).not.toEqual(en.html);
    expect(buildPricedQuoteEmail({ ...input, language: 'en' })).toEqual(en);
  });
});
