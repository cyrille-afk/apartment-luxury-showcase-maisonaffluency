import { describe, expect, it } from "vitest";
import { boardSessionCookie } from "./boardGuestSession";

describe("private presentation visit", () => {
  it("is forgotten when the browser closes, so every visit needs a new code", () => {
    const cookie = boardSessionCookie("kerstens-gallery-presentation/kerstens-3d-pieces", "a".repeat(48), true);
    expect(cookie).not.toMatch(/max-age|expires/i);
    expect(cookie).toContain("ma_bs_kerstens_gallery_presentation_kerstens_3d_pieces=");
    expect(cookie).toContain("Secure");
  });
});
