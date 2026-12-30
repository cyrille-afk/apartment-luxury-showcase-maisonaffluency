// Smallest delivery estimate the checkout may collect before an advisor
// confirms freight, derived only from catalogue records the server looked up
// itself — never from text or figures supplied with the request.
import {
  ITEM_CLASS_CBM,
  getCartCbm,
  getRatePerCbm,
  getShippingZone,
  inferItemClass,
  type ShippingItemClass,
} from "./shippingZones.ts";

export interface CatalogueFreightLine {
  quantity: number;
  /** Catalogue names and categories recorded for the piece. */
  texts: (string | null | undefined)[];
}

/** The smallest crated class any recorded name or category supports. */
export function smallestRecordedClass(texts: (string | null | undefined)[]): ShippingItemClass | null {
  let best: ShippingItemClass | null = null;
  for (const text of texts) {
    const cls = inferItemClass(text);
    if (cls && (!best || ITEM_CLASS_CBM[cls] < ITEM_CLASS_CBM[best])) best = cls;
  }
  return best;
}

/**
 * Zone-rate freight for the catalogue lines, in the zone's currency (minor
 * units). Null when the destination has no published zone.
 */
export function catalogueFreightFloor(
  countryCode: string,
  lines: CatalogueFreightLine[],
): { cents: number; currency: string } | null {
  const zone = getShippingZone(countryCode);
  if (!zone) return null;
  const cbm = getCartCbm(
    lines.map((line) => ({ itemClass: smallestRecordedClass(line.texts), quantity: line.quantity })),
  );
  return { cents: Math.round(getRatePerCbm(zone) * cbm * 100), currency: zone.currency };
}
