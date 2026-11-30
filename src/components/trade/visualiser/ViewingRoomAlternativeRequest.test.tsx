import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ViewingRoomAlternativeRequest, { alternativeCollectionUrl } from "./ViewingRoomAlternativeRequest";
import type { ViewingRoomChoice } from "@/lib/viewingRoom";
const mocks = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: mocks.invoke } } }));
vi.mock("@/components/Turnstile", () => ({ default: ({ onVerify }: { onVerify: (token: string) => void }) => <input aria-label="Verification" onChange={event => onVerify(event.target.value)} /> }));
const piece: ViewingRoomChoice = { id: "chair", product_name: "Amboseli Armchair", category: "Seating", subcategory: "Armchairs", image_url: null, dimensions: null, width_mm: null, depth_mm: null, height_mm: null, glb_url: null, lead_time: null, materials: {}, retail_price: null, retail_price_from: false, finish_options: [], size_options: [] };
afterEach(() => { cleanup(); vi.resetAllMocks(); });
it("links an unpriced non-3D armchair to the public armchairs collection", () => {
  expect(alternativeCollectionUrl(piece)).toBe("https://www.maisonaffluency.com/products-category/seating/armchairs");
});
it("falls back to the correct category for a custom console without taxonomy", () => {
  expect(alternativeCollectionUrl({ product_name: "Yoma Console", category: null, subcategory: null })).toBe("https://www.maisonaffluency.com/products-category/tables");
});
function fill() {
  render(<ViewingRoomAlternativeRequest piece={piece} residence="Canaletto Penthouse" developer="Cipriani" />);
  fireEvent.change(screen.getByLabelText("Request Alternative / Price Quote"), { target: { value: "Please quote this armchair in leather." } });
  fireEvent.change(screen.getByLabelText("Your name"), { target: { value: "Test Buyer" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "buyer@example.com" } });
}
it("requires bot verification before sending an advisor request", () => {
  fill(); fireEvent.click(screen.getByRole("button", { name: "Send Request" }));
  expect(mocks.invoke).not.toHaveBeenCalled();
});
it("sends the exact piece and residence context through existing inquiry delivery", async () => {
  mocks.invoke.mockResolvedValue({ data: { success: true }, error: null });
  fill(); fireEvent.change(screen.getByLabelText("Verification"), { target: { value: "verified" } });
  fireEvent.click(screen.getByRole("button", { name: "Send Request" }));
  await waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith("send-inquiry", { body: {
    name: "Test Buyer", email: "buyer@example.com", firm: "", phone: "", profession: "Other", subject: "Alternative / Price Quote — Amboseli Armchair",
    message: "Private Viewing Room: Cipriani\nResidence: Canaletto Penthouse\nPiece: Amboseli Armchair\n\nPlease quote this armchair in leather.", productName: "Amboseli Armchair", source: "contact_form", turnstileToken: "verified",
  } }));
  expect(await screen.findByRole("button", { name: "Request Sent" })).toBeDisabled();
});
it("retains the request for retry when delivery fails", async () => {
  mocks.invoke.mockResolvedValue({ data: null, error: new Error("offline") });
  fill(); fireEvent.change(screen.getByLabelText("Verification"), { target: { value: "verified" } });
  fireEvent.click(screen.getByRole("button", { name: "Send Request" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("couldn’t be sent"));
  expect(screen.getByLabelText("Request Alternative / Price Quote")).toHaveValue("Please quote this armchair in leather.");
  expect(screen.getByRole("button", { name: "Send Request" })).toBeEnabled();
});