import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RouteRecoverySkeleton from "./RouteRecoverySkeleton";

const { invalidate, router } = vi.hoisted(() => {
  const invalidate = vi.fn();
  return { invalidate, router: { invalidate } };
});
vi.mock("@tanstack/react-router", () => ({ useRouter: () => router }));

describe("route recovery", () => {
  beforeEach(() => { vi.useFakeTimers(); invalidate.mockReset().mockResolvedValue(undefined); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("keeps the page text-free and automatically reruns route reads before resetting", async () => {
    const reset = vi.fn();
    const { container, unmount } = render(<RouteRecoverySkeleton reset={reset} />);
    expect(container.textContent).toBe("");
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(container.querySelector("button, a")).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledTimes(1);
    expect(invalidate.mock.invocationCallOrder[0]).toBeLessThan(reset.mock.invocationCallOrder[0]!);
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
    expect(invalidate).toHaveBeenCalledTimes(2);
    unmount();
    await vi.advanceTimersByTimeAsync(30000);
    expect(invalidate).toHaveBeenCalledTimes(2);
  });

  it("retries after a failed read and immediately when the connection returns", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    invalidate.mockRejectedValueOnce(new Error("offline"));
    const reset = vi.fn();
    render(<RouteRecoverySkeleton reset={reset} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(1500); });
    expect(reset).not.toHaveBeenCalled();
    await act(async () => { window.dispatchEvent(new Event("online")); });
    expect(invalidate).toHaveBeenCalledTimes(2);
    expect(reset).toHaveBeenCalledTimes(1);
  });
});