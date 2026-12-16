import { describe, expect, it } from "vitest";
import { captionFromUrl } from "./sanitizeFilenameCaption";

describe("biography photo captions", () => {
  it("removes scaled from the gallery photo title without changing its name", () => {
    expect(captionFromUrl("https://www.achillesalvagni.com/wp-content/uploads/2024/05/London-Spring-2023-scaled.jpg")).toBe("London Spring");
  });
  it("removes scaled from the cabinet photo title", () => {
    expect(captionFromUrl("https://www.achillesalvagni.com/wp-content/uploads/2024/05/Gio-cabinet-scaled.jpg")).toBe("Gio Cabinet");
  });
  it("preserves words that merely contain scaled", () => {
    expect(captionFromUrl("https://example.com/Scaledown-cabinet.jpg")).toBe("Scaledown Cabinet");
  });
});