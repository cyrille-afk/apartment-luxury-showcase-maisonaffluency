import { describe, expect, it } from "vitest";
import { sharedStudioDisplayName } from "./sharedStudioBrand";

describe("shared studio branding", () => {
  it("shows Maison Affluency instead of its legal entity on shared links", () => {
    expect(sharedStudioDisplayName("Affluency ETC Pte Ltd")).toBe("Maison Affluency");
    expect(sharedStudioDisplayName("AFFLUENCY ETC PTE. LTD.")).toBe("Maison Affluency");
    expect(sharedStudioDisplayName("Maison Affluency")).toBe("Maison Affluency");
  });

  it("preserves every other studio's white-label name", () => {
    expect(sharedStudioDisplayName("Atelier Example")).toBe("Atelier Example");
  });
});
