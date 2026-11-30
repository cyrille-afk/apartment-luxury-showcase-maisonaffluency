import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ViewingRoomAlternativeRequest, { alternativeCollectionUrl } from "./ViewingRoomAlternativeRequest";
import type { ViewingRoomChoice } from "@/lib/viewingRoom";
const mocks = vi.hoisted(() => ({ submit: vi.fn() }));
vi.mock("@/lib/viewingRoomInquiry.functions", () => ({ submitViewingRoomAlternativeRequest: mocks.submit }));
vi.mock("@/components/Turnstile", () => ({ default: ({ onVerify }: { onVerify: (token: string) => void }) => <input aria-label="Verification" onChange={event => onVerify(event.target.value)} /> }));
const piece: ViewingRoomChoice = { id: "chair", product_name: "Amboseli Armchair", category: "Seating", subcategory: "Armchairs", image_url: null, dimensions: null, width_mm: null, depth_mm: null, height_mm: null, glb_url: null, lead_time: null, materials: {}, retail_price: null, retail_price_from: false, finish_options: [], size_options: [] };
const props = { token: "cipriani-residences-miami", packageId: "package-1", piece, residence: "Canaletto Penthouse", developer: "Cipriani" };
afterEach(() => { cleanup(); vi.resetAllMocks(); });
it("links an unpriced non-3D armchair to the public armchairs collection", () => {
  expect(alternativeCollectionUrl(piece)).toBe("https://www.maisonaffluency.com/products-category/seating/armchairs");
});
it("falls back to the correct category for a custom console without taxonomy", () => {
  expect(alternativeCollectionUrl({ product_name: "Yoma Console", category: null, subcategory: null })).toBe("https://www.maisonaffluency.com/products-category/tables");
});
function fill() {
  render(<ViewingRoomAlternativeRequest {...props} />);
  fireEvent.change(screen.getByLabelText("Request Alternative / Price Quote"), { target: { value: "Please confirm the price and suggest an alternative." } });
  fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Test Buyer" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "buyer@example.com" } });
}
it("requires bot verification before sending an advisor request", () => {
  fill(); fireEvent.click(screen.getByRole("button", { name: "Send Request" }));
  expect(mocks.submit).not.toHaveBeenCalled();
});
it("submits the selected piece through verified room access and confirms the advisor notification", async () => {
  mocks.submit.mockResolvedValue({ success: true, advisorNotified: true });
  fill(); fireEvent.change(screen.getByLabelText("Verification"), { target: { value: "verified-token" } });
  fireEvent.click(screen.getByRole("button", { name: "Send Request" }));
  await waitFor(() => expect(mocks.submit).toHaveBeenCalledWith({ data: {
    token: "cipriani-residences-miami", packageId: "package-1", pieceId: "chair",
    name: "Test Buyer", email: "buyer@example.com", message: "Please confirm the price and suggest an alternative.", turnstileToken: "verified-token",
  } }));
  const confirmation = await screen.findByRole("status", { name: "Request confirmation" });
  expect(confirmation).toHaveTextContent("Request sent");
  expect(confirmation).toHaveTextContent("Your advisor has been notified with the selected piece and your request details.");
  expect(confirmation).toHaveTextContent("Amboseli Armchair");
  expect(confirmation).toHaveTextContent("Canaletto Penthouse");
  expect(confirmation).toHaveTextContent("Please confirm the price and suggest an alternative.");
  expect(screen.queryByRole("button", { name: "Send Request" })).not.toBeInTheDocument();
});
it("confirms the saved request without falsely claiming a delayed advisor email was sent", async () => {
  mocks.submit.mockResolvedValue({ success: true, advisorNotified: false });
  fill(); fireEvent.change(screen.getByLabelText("Verification"), { target: { value: "verified-token" } });
  fireEvent.click(screen.getByRole("button", { name: "Send Request" }));
  const confirmation = await screen.findByRole("status", { name: "Request confirmation" });
  expect(confirmation).toHaveTextContent("direct advisor notification is delayed");
  expect(confirmation).toHaveTextContent("concierge team has received it");
  expect(confirmation).not.toHaveTextContent("Your advisor has been notified");
});
it("retains the request for retry when delivery fails", async () => {
  mocks.submit.mockRejectedValue(new Error("offline"));
  fill(); fireEvent.change(screen.getByLabelText("Verification"), { target: { value: "verified-token" } });
  fireEvent.click(screen.getByRole("button", { name: "Send Request" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("couldn’t be sent"));
  expect(screen.getByLabelText("Request Alternative / Price Quote")).toHaveValue("Please confirm the price and suggest an alternative.");
  expect(screen.getByRole("button", { name: "Send Request" })).toBeEnabled();
});
