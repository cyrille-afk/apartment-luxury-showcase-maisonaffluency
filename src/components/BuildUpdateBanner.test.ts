import React from "react";
import { render, act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hardReload } from "@/components/BuildUpdateBanner";
import { Toaster, toast } from "@/components/ui/sonner";

describe("BuildUpdateBanner hardReload", () => {
  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("navigates with a cache-busting query param even when a fabrics draft exists or SW hangs", async () => {
    vi.useFakeTimers();
    window.localStorage.setItem("trade-admin-fabrics:draft-v1", JSON.stringify({ adding: true }));

    const originalSW = Object.getOwnPropertyDescriptor(navigator, "serviceWorker");
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        getRegistrations: () => new Promise(() => {
          // Simulate a hung service-worker lookup that never resolves.
        }),
      },
    });

    const navigated: string[] = [];
    const reloadPromise = hardReload((url) => navigated.push(url));

    await vi.advanceTimersByTimeAsync(650);
    await reloadPromise;

    expect(navigated).toHaveLength(1);
    const parsed = new URL(navigated[0]!);
    expect(parsed.searchParams.get("v")).toMatch(/^\d+$/);

    // Release the re-entrancy guard timer before restoring descriptors.
    await vi.advanceTimersByTimeAsync(1600);
    if (originalSW) {
      Object.defineProperty(navigator, "serviceWorker", originalSW);
    } else {
      delete (navigator as { serviceWorker?: unknown }).serviceWorker;
    }
  });
});

describe("Sonner Toaster header clearance", () => {
  it("sets both desktop offset and mobileOffset below the fixed header", async () => {
    if (!window.matchMedia) {
      Object.defineProperty(window, "matchMedia", {
        writable: true,
        value: vi.fn().mockImplementation((query: string) => ({
          matches: false,
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        })),
      });
    }

    const { container, unmount } = render(React.createElement(Toaster));
    await act(async () => {
      toast("A new version is available", {
        description: "Refresh when you're ready.",
        position: "top-center",
      });
    });

    await waitFor(() => {
      const list = container.querySelector("[data-sonner-toaster]") as HTMLElement | null;
      expect(list).not.toBeNull();
      expect(list?.style.getPropertyValue("--offset-top")).toBe("calc(var(--header-h, 10.25rem) + 12px)");
      expect(list?.style.getPropertyValue("--mobile-offset-top")).toBe("calc(var(--mobile-nav-height, 6rem) + 12px)");
    });

    await act(async () => {
      toast.dismiss();
    });
    unmount();
  });
});