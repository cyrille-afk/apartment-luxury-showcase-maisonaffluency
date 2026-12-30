import { describe, expect, it } from "vitest";
import {
  catalogueFreightFloor,
  smallestRecordedClass,
} from "../../supabase/functions/_shared/checkoutFreightFloor";
import {
  MIN_SHIPMENT_CBM,
  getEstimatedShipping,
  getRatePerCbm,
  getShippingZone,
} from "../../supabase/functions/_shared/shippingZones";

describe("checkout delivery floor", () => {
  it("prices delivery from the catalogue records, not one minimum shipment", () => {
    const zone = getShippingZone("SG")!;
    const floor = catalogueFreightFloor("SG", [
      { quantity: 1, texts: ["Angelo M/R Dining Table", "Tables"] },
      { quantity: 1, texts: ["Modular Sofa", null] },
    ])!;
    const minimumShipment = Math.round(getRatePerCbm(zone) * MIN_SHIPMENT_CBM * 100);
    expect(floor.currency).toBe(zone.currency);
    expect(floor.cents).toBeGreaterThan(minimumShipment);
    expect(floor.cents).toBe(
      getEstimatedShipping("SG", [{ title: "Angelo M/R Dining Table" }, { title: "Modular Sofa" }])! * 100,
    );
  });

  it("scales with quantity", () => {
    const one = catalogueFreightFloor("SG", [{ quantity: 1, texts: ["Lounge Sofa"] }])!;
    const three = catalogueFreightFloor("SG", [{ quantity: 3, texts: ["Lounge Sofa"] }])!;
    expect(three.cents).toBeGreaterThan(one.cents);
  });

  it("uses the smallest class the records support, so honest estimates are never refused", () => {
    expect(smallestRecordedClass(["Lantern Table Lamp", "Console Table"])).toBe("lighting");
    expect(smallestRecordedClass([null, undefined, "Untitled piece"])).toBeNull();
  });

  it("has no figure for a destination without a published zone", () => {
    expect(catalogueFreightFloor("ZZ", [{ quantity: 1, texts: ["Sofa"] }])).toBeNull();
  });
});
