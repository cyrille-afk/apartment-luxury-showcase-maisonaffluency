import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AppRecoveryBoundary, { RECOVERY_RETRY_DELAYS_MS } from "./AppRecoveryBoundary";

let failing = false;
const Page = () => {
  if (failing) throw new Error("collection unavailable");
  return <p>Collection ready</p>;
};

describe("AppRecoveryBoundary", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("shows a text-free loading state instead of an error message", () => {
    failing = true;
    const { container } = render(<AppRecoveryBoundary><Page /></AppRecoveryBoundary>);
    expect(container.textContent).toBe("");
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(container.querySelector("button")).toBeNull();
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toMatch(/noindex/);
  });

  it("retries by itself until the page renders", () => {
    failing = true;
    const { container } = render(<AppRecoveryBoundary><Page /></AppRecoveryBoundary>);
    expect(container.textContent).toBe("");
    act(() => { vi.advanceTimersByTime(RECOVERY_RETRY_DELAYS_MS[0]); });
    expect(container.textContent).toBe("");
    failing = false;
    act(() => { vi.advanceTimersByTime(RECOVERY_RETRY_DELAYS_MS[1]); });
    expect(screen.getByText("Collection ready")).toBeTruthy();
  });
});
