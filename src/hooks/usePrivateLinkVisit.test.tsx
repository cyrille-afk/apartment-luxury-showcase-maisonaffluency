import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { usePrivateLinkVisit } from "./usePrivateLinkVisit";

afterEach(cleanup);
describe("private links require a new code on every reopening", () => {
  for (const slug of ["achille-salvagni-atelier", "achille-salvagni-gallery-presentation/achille-salvagni-all-pieces", "kerstens-gallery-presentation/kerstens-3d-pieces"]) {
    it(`does not restore verification when ${slug} reopens in the same browser`, () => {
      const first = renderHook(() => usePrivateLinkVisit(slug));
      act(() => first.result.current[1]("verified-token"));
      expect(first.result.current[0]).toBe("verified-token");
      first.unmount();
      const reopened = renderHook(() => usePrivateLinkVisit(slug));
      expect(reopened.result.current[0]).toBe("");
    });
  }
  it("requires verification after leaving and returning through browser history", () => {
    const view = renderHook(() => usePrivateLinkVisit("maker"));
    act(() => view.result.current[1]("verified-token"));
    act(() => window.dispatchEvent(new Event("pagehide")));
    expect(view.result.current[0]).toBe("");
    act(() => view.result.current[1]("verified-token"));
    const restored = new Event("pageshow");
    Object.defineProperty(restored, "persisted", { value: true });
    act(() => window.dispatchEvent(restored));
    expect(view.result.current[0]).toBe("");
  });
  it("never carries verification into another private link", () => {
    const view = renderHook(({ slug }) => usePrivateLinkVisit(slug), { initialProps: { slug: "first" } });
    act(() => view.result.current[1]("verified-token"));
    view.rerender({ slug: "second" });
    expect(view.result.current[0]).toBe("");
    view.rerender({ slug: "first" });
    expect(view.result.current[0]).toBe("");
  });
  it("keeps the current visit unlocked while checking email in another tab", () => {
    const view = renderHook(() => usePrivateLinkVisit("maker"));
    act(() => view.result.current[1]("verified-token"));
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(view.result.current[0]).toBe("verified-token");
  });
});