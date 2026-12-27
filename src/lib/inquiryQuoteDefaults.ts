/**
 * Defaults for quotes drafted from a public request (Inquiries inbox).
 * Pure helpers: the quote editor applies them, nothing here reads data.
 */

export interface InferredCountry {
  /** Full country name, as saved on the quote's ship-to. */
  name: string;
  iso: string;
  source: "project location" | "phone dialing code";
}

/**
 * Dialing codes that identify one country. Shared codes (+1 United States /
 * Canada / Caribbean, +7 Russia / Kazakhstan) are left out on purpose — a
 * shared code is never turned into a country.
 */
const DIAL_CODE_COUNTRIES: ReadonlyArray<readonly [string, string, string]> = [
  ["65", "SG", "Singapore"], ["60", "MY", "Malaysia"], ["62", "ID", "Indonesia"],
  ["66", "TH", "Thailand"], ["84", "VN", "Vietnam"], ["63", "PH", "Philippines"],
  ["852", "HK", "Hong Kong"], ["86", "CN", "China"], ["886", "TW", "Taiwan"],
  ["81", "JP", "Japan"], ["82", "KR", "South Korea"], ["91", "IN", "India"],
  ["61", "AU", "Australia"], ["64", "NZ", "New Zealand"],
  ["971", "AE", "United Arab Emirates"], ["966", "SA", "Saudi Arabia"], ["974", "QA", "Qatar"],
  ["965", "KW", "Kuwait"], ["973", "BH", "Bahrain"], ["968", "OM", "Oman"],
  ["33", "FR", "France"], ["49", "DE", "Germany"], ["39", "IT", "Italy"], ["34", "ES", "Spain"],
  ["351", "PT", "Portugal"], ["44", "GB", "United Kingdom"], ["32", "BE", "Belgium"],
  ["31", "NL", "Netherlands"], ["41", "CH", "Switzerland"], ["43", "AT", "Austria"],
  ["45", "DK", "Denmark"], ["46", "SE", "Sweden"], ["47", "NO", "Norway"], ["358", "FI", "Finland"],
  ["353", "IE", "Ireland"], ["352", "LU", "Luxembourg"], ["377", "MC", "Monaco"],
  ["30", "GR", "Greece"], ["48", "PL", "Poland"], ["420", "CZ", "Czech Republic"],
  ["90", "TR", "Turkey"], ["212", "MA", "Morocco"],
];

/** Countries recognised by name only (their dialing code is shared). */
const NAME_ONLY_COUNTRIES: ReadonlyArray<readonly [string, string]> = [
  ["US", "United States"], ["CA", "Canada"],
];

const NAME_ALIASES: ReadonlyArray<readonly [string, string]> = [
  ["uk", "GB"], ["great britain", "GB"], ["england", "GB"], ["usa", "US"], ["uae", "AE"], ["korea", "KR"],
];

/** Every country this module can name, for pickers and tests. */
export const INQUIRY_COUNTRIES: ReadonlyArray<{ iso: string; name: string }> = [
  ...DIAL_CODE_COUNTRIES.map(([, iso, name]) => ({ iso, name })),
  ...NAME_ONLY_COUNTRIES.map(([iso, name]) => ({ iso, name })),
];

const nameByIso = new Map(INQUIRY_COUNTRIES.map((c) => [c.iso, c.name]));

/** Country for a phone number written with its international prefix. */
export function countryFromDialCode(phone: string | null | undefined): { iso: string; name: string } | null {
  const raw = String(phone || "").trim();
  if (!/^(\+|00)/.test(raw)) return null;
  const digits = raw.replace(/^00/, "+").replace(/[^\d]/g, "");
  if (digits.length < 7) return null;
  for (const length of [3, 2]) {
    const hit = DIAL_CODE_COUNTRIES.find(([code]) => code.length === length && digits.startsWith(code));
    if (hit) return { iso: hit[1], name: hit[2] };
  }
  return null;
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Country named in free text ("Johor Bahru, Malaysia"), longest name first. */
export function countryFromText(text: string | null | undefined): { iso: string; name: string } | null {
  const lower = String(text || "").toLowerCase();
  if (!lower.trim()) return null;
  const candidates: Array<[string, string]> = [
    ...INQUIRY_COUNTRIES.map((c): [string, string] => [c.name.toLowerCase(), c.iso]),
    ...NAME_ALIASES.map(([alias, iso]): [string, string] => [alias, iso]),
  ].sort((a, b) => b[0].length - a[0].length);
  for (const [name, iso] of candidates) {
    if (new RegExp(`(^|[^a-z])${escapeRegex(name)}([^a-z]|$)`).test(lower)) {
      return { iso, name: nameByIso.get(iso) ?? name };
    }
  }
  return null;
}

/** The "Project location: …" line a public request carries, if any. */
export function projectLocationFromMessage(message: string | null | undefined): string | null {
  const match = String(message || "").match(/^[ \t]*Project location:[ \t]*(.+)$/im);
  const value = match?.[1]?.trim();
  return value ? value : null;
}

/**
 * Delivery country for a request with no address: a country named in the
 * project location wins, otherwise the phone's dialing code. Returns null when
 * neither names exactly one country.
 */
export function inferInquiryCountry(input: { message?: string | null; phone?: string | null }): InferredCountry | null {
  const located = countryFromText(projectLocationFromMessage(input.message));
  if (located) return { ...located, source: "project location" };
  const dialled = countryFromDialCode(input.phone);
  if (dialled) return { ...dialled, source: "phone dialing code" };
  return null;
}

export interface CatalogueVariantRow {
  label?: string | null;
  base?: string | null;
  top?: string | null;
  size?: string | null;
  price_cents?: number | null;
}

export interface RequestedSizeOption {
  /** Line label once this size is chosen, e.g. "Ø 160 × H 75 cm · Bianco Statuarietto". */
  label: string;
  /** The size part alone. */
  size: string;
  priceCents: number | null;
}

const norm = (s: string | null | undefined) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");

const AXES = ["base", "top", "size", "label"] as const;

/** A row axis names the finish outright, or lists it among slash-separated stones. */
const axisNamesFinish = (axis: string, finish: string) => {
  const wanted = norm(finish);
  if (!wanted) return false;
  if (norm(axis) === wanted) return true;
  return axis.split("/").some((part) => norm(part) === wanted);
};

/**
 * Sizes available for a requested finish when the request named no size.
 * Returns an empty list when the label already carries a size, when the
 * finish is not in the catalogue rows, or when the piece has no size axis.
 */
export function requestedFinishSizeOptions(
  variants: CatalogueVariantRow[] | null | undefined,
  variantLabel: string | null | undefined,
): RequestedSizeOption[] {
  const finish = String(variantLabel || "").trim();
  if (!finish || !Array.isArray(variants) || variants.length === 0) return [];

  const options: RequestedSizeOption[] = [];
  const seen = new Set<string>();
  for (const row of variants) {
    const axes = AXES
      .map((key) => ({ key, value: String(row?.[key] || "").trim() }))
      .filter((axis) => axis.value);
    const finishAxis = axes.find((axis) => axisNamesFinish(axis.value, finish));
    if (!finishAxis) continue;
    const sizeParts = axes.filter((axis) => axis !== finishAxis).map((axis) => axis.value);
    if (sizeParts.length === 0) continue;
    const size = sizeParts.join(" · ");
    if (seen.has(norm(size))) continue;
    seen.add(norm(size));
    options.push({
      label: axes.map((axis) => (axis === finishAxis ? finish : axis.value)).join(" · "),
      size,
      priceCents: typeof row.price_cents === "number" && row.price_cents > 0 ? row.price_cents : null,
    });
  }
  return options;
}
