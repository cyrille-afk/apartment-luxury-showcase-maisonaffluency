import { describe, expect, it } from "vitest";
import { biographyParagraphs, commentsFor, makerInviteState, openMakerComments, validMakerComment } from "./makerPreview";

describe("maker preview rules", () => {
  it("keeps piece notes and page notes apart, oldest first", () => {
    const comments = [
      { pick_id: "a", created_at: "2026-12-02" }, { pick_id: null, created_at: "2026-12-01" }, { pick_id: "a", created_at: "2026-12-01" },
    ];
    expect(commentsFor(comments, "a").map(c => c.created_at)).toEqual(["2026-12-01", "2026-12-02"]);
    expect(commentsFor(comments, null)).toHaveLength(1);
  });
  it("counts only guest notes that are not done as open", () => {
    expect(openMakerComments([
      { from_staff: false, resolved: false }, { from_staff: false, resolved: true }, { from_staff: true, resolved: false },
    ])).toBe(1);
  });
  it("treats ended and expired invitations as no longer active", () => {
    const now = Date.parse("2026-12-16T00:00:00Z");
    expect(makerInviteState({ status: "active", expires_at: "2027-01-10T00:00:00Z" }, now)).toBe("active");
    expect(makerInviteState({ status: "active", expires_at: "2026-12-15T00:00:00Z" }, now)).toBe("expired");
    expect(makerInviteState({ status: "revoked", expires_at: "2027-01-10T00:00:00Z" }, now)).toBe("ended");
  });
  it("shows biographies as plain paragraphs without markup", () => {
    expect(biographyParagraphs("<strong>'Quote'</strong> — A\n\nSecond <em>one</em>.")).toEqual(["'Quote' — A", "Second one."]);
  });
  it("keeps Achille Salvagni's photo and YouTube addresses out of the plain-text teaser", () => {
    expect(biographyParagraphs([
      "The atelier's story.",
      "https://ifdm.design/wp-content/uploads/2022/10/Achille-Salvagni.jpg | Achille Salvagni",
      "https://youtu.be/OaRgw7VoeY0?si=2TMVFBCk7obs8G-b | Achille Salvagni Portrait",
      "Crafted in Rome.",
    ].join("\n\n"))).toEqual(["The atelier's story.", "Crafted in Rome."]);
  });
  it("refuses empty and over-long comments", () => {
    expect(validMakerComment("  ")).toBe(false);
    expect(validMakerComment("Change the photo")).toBe(true);
    expect(validMakerComment("x".repeat(2001))).toBe(false);
  });
});
