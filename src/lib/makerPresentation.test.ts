import { describe, expect, it } from "vitest";
import { makerPresentationGaps, makerPresentationRefusal } from "../../supabase/functions/send-transactional-email/makerPresentation";

describe("three-link maker presentation email", () => {
  it("is allowed only when the recipient can open all three links", () => {
    expect(makerPresentationRefusal(makerPresentationGaps({ makerPreview: true, presentation: true, example: true }))).toBeNull();
  });
  it("is refused, naming each link the recipient cannot open", () => {
    const gaps = makerPresentationGaps({ makerPreview: true, presentation: false, example: false });
    expect(gaps).toEqual(["the gallery presentation", "the 3D example presentation"]);
    expect(makerPresentationRefusal(gaps)).toBe("This address has not been invited to the gallery presentation, the 3D example presentation.");
    expect(makerPresentationGaps({ makerPreview: false, presentation: true, example: true })).toEqual(["the private maker preview"]);
  });
});
