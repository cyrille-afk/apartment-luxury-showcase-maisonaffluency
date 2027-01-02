const currencies: Record<string, string> = {
  GB: 'GBP', US: 'USD', SG: 'SGD', HK: 'HKD', AU: 'AUD', CH: 'CHF', LI: 'CHF',
  AE: 'AED', SA: 'AED', QA: 'AED', KW: 'AED', BH: 'AED', OM: 'AED',
  AT: 'EUR', BE: 'EUR', CY: 'EUR', DE: 'EUR', EE: 'EUR', ES: 'EUR', FI: 'EUR',
  FR: 'EUR', GR: 'EUR', HR: 'EUR', IE: 'EUR', IT: 'EUR', LT: 'EUR', LU: 'EUR',
  LV: 'EUR', MC: 'EUR', MT: 'EUR', NL: 'EUR', PT: 'EUR', SI: 'EUR', SK: 'EUR',
  AD: 'EUR', SM: 'EUR', VA: 'EUR',
};

export function detectedLocation(country: unknown) {
  if (typeof country !== 'string') return null;
  const code = country.trim().toUpperCase();
  const currency = currencies[code];
  return currency ? { country: code, currency } : null;
}

const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
const IPV6 = /^(?=.*:.*:)[0-9a-f:]{2,39}$/i;

function publicIp(value: string) {
  if (IPV4.test(value)) {
    const [a, b] = value.split('.').map(Number);
    const reserved = a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
    return !reserved;
  }
  if (!IPV6.test(value)) return false;
  const lower = value.toLowerCase();
  return lower !== '::1' && lower !== '::' && !/^f[cde]/.test(lower);
}

/**
 * The visitor's address as recorded by the platform edge.
 *
 * `cf-connecting-ip` is written by the edge, and a request that tries to send
 * its own is refused before it reaches this function; the edge also discards
 * any caller-written `x-forwarded-for` and rewrites it starting with that same
 * address (checked live, January 2027). Both must be present and agree, so a
 * change in either behaviour yields "unavailable" instead of a caller-chosen
 * lookup. The caller-supplied `true-client-ip` / `x-real-ip` are never read.
 */
export function trustedClientIp(headers: { get(name: string): string | null }) {
  const edge = headers.get('cf-connecting-ip')?.trim().toLowerCase();
  const first = headers.get('x-forwarded-for')?.split(',')[0]?.trim().toLowerCase();
  if (!edge || !first || edge !== first || !publicIp(edge)) return null;
  return edge;
}
