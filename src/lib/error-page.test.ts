import { describe, expect, it } from "vitest";
import { renderErrorPage } from "./error-page";

describe("server recovery page", () => {
  it("has no visible copy, uses the shared loading logo and retries without JavaScript", () => {
    const doc = new DOMParser().parseFromString(renderErrorPage(), "text/html");
    doc.querySelectorAll("script").forEach(node => node.remove());
    expect(doc.body.textContent?.trim()).toBe("");
    expect(doc.querySelector("img")?.getAttribute("width")).toBe("96");
    expect(doc.querySelector('meta[name="robots"]')?.getAttribute("content")).toContain("noindex");
    expect(doc.querySelector('meta[http-equiv="refresh"]')?.getAttribute("content")).toBe("30");
    expect(doc.querySelector("button, a, h1")).toBeNull();
  });
});