import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ShippingDestinationSwitcher from "./ShippingDestinationSwitcher";
import { getCurrentDestination } from "@/lib/shippingDestination";

vi.mock("@/contexts/CheckoutFormContext", () => ({
  useCheckoutForm: () => ({ setProjectCountry: vi.fn() }),
}));

describe("ShippingDestinationSwitcher", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("reveals the destination and currency while the flag is hovered", async () => {
    const dest = getCurrentDestination();
    render(<ShippingDestinationSwitcher compact showIso hoverPreview />);

    const flag = screen.getByRole("button", { name: /Change shipping destination/ });
    expect(screen.queryByText("Currency")).not.toBeInTheDocument();

    fireEvent.pointerEnter(flag);

    await waitFor(() => expect(screen.getByText("Currency")).toBeInTheDocument());
    expect(screen.getByText("Shipping destination")).toBeInTheDocument();
    expect(screen.getByText(dest.name)).toBeInTheDocument();
    expect(screen.getByText(dest.currency)).toBeInTheDocument();
  });

  it("does not open the preview panel when hoverPreview is not requested", async () => {
    render(<ShippingDestinationSwitcher compact showIso />);

    const flag = screen.getByRole("button", { name: /Change shipping destination/ });
    fireEvent.pointerEnter(flag);
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(screen.queryByText("Currency")).not.toBeInTheDocument();
    expect(screen.queryByText("Shipping destination")).not.toBeInTheDocument();
  });
});
