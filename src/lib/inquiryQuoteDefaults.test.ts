import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { toIsoCountry } from "./perLineShipping";
import {
  INQUIRY_COUNTRIES,
  countryFromDialCode,
  inferInquiryCountry,
  requestedFinishSizeOptions,
} from "./inquiryQuoteDefaults";

const ANGELO = [130, 160, 180].flatMap((d, i) => [
  { base: `Ø ${d} × H 75 cm`, top: "Kynos", price_cents: [1211600, 1325100, 1405900][i] },
  { base: `Ø ${d} × H 75 cm`, top: "Port Saint Laurent / Travertino Silver / Rosso Lepanto", price_cents: [1682900, 1870300, 2048400][i] },
  { base: `Ø ${d} × H 75 cm`, top: "Bianco Statuarietto", price_cents: [2099800, 2358600, 2523800][i] },
]);

describe("delivery country for a request without an address", () => {
  it("reads Malaysia from a +60 number", () => {
    expect(inferInquiryCountry({
      message: "Project location: Johor Bahru\nPhone: +60 137881188",
      phone: "+60 137881188",
    })).toEqual({ iso: "MY", name: "Malaysia", source: "phone dialing code" });
  });
  it("prefers a country named in the project location", () => {
    expect(inferInquiryCountry({ message: "Project location: Sentosa, Singapore", phone: "+60 137881188" }))
      .toEqual({ iso: "SG", name: "Singapore", source: "project location" });
  });
  it("never guesses from a shared or local number", () => {
    expect(countryFromDialCode("+1 415 555 0100")).toBeNull();
    expect(countryFromDialCode("+7 495 123 4567")).toBeNull();
    expect(countryFromDialCode("0137881188")).toBeNull();
    expect(inferInquiryCountry({ message: "Hello", phone: null })).toBeNull();
  });
  it("uses the longest matching code", () => {
    expect(countryFromDialCode("+852 9123 4567")?.iso).toBe("HK");
    expect(countryFromDialCode("0033 6 16 23 74 80")?.iso).toBe("FR");
  });
  it("names only countries the freight calculation recognises", () => {
    for (const c of INQUIRY_COUNTRIES) expect(toIsoCountry(c.name, "")).toBe(c.iso);
  });
});

describe("sizes for a requested finish with no size", () => {
  it("offers each size at that finish's own price, not the piece's starting price", () => {
    expect(requestedFinishSizeOptions(ANGELO, "Bianco Statuarietto")).toEqual([
      { label: "Ø 130 × H 75 cm · Bianco Statuarietto", size: "Ø 130 × H 75 cm", priceCents: 2099800 },
      { label: "Ø 160 × H 75 cm · Bianco Statuarietto", size: "Ø 160 × H 75 cm", priceCents: 2358600 },
      { label: "Ø 180 × H 75 cm · Bianco Statuarietto", size: "Ø 180 × H 75 cm", priceCents: 2523800 },
    ]);
  });
  it("matches a stone listed inside a shared price group", () => {
    const options = requestedFinishSizeOptions(ANGELO, "Travertino Silver");
    expect(options.map((o) => o.priceCents)).toEqual([1682900, 1870300, 2048400]);
    expect(options[0]?.label).toBe("Ø 130 × H 75 cm · Travertino Silver");
  });
  it("offers nothing once a size is on the line or the finish is unknown", () => {
    expect(requestedFinishSizeOptions(ANGELO, "Ø 160 × H 75 cm · Bianco Statuarietto")).toEqual([]);
    expect(requestedFinishSizeOptions(ANGELO, "Walnut")).toEqual([]);
    expect(requestedFinishSizeOptions([{ label: "Bianco Statuarietto", price_cents: 100 }], "Bianco Statuarietto")).toEqual([]);
  });
});
