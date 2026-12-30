import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import PrivateClientBillingCard from "./PrivateClientBillingCard";

const { read, update, finish } = vi.hoisted(() => ({ read: vi.fn(), update: vi.fn(), finish: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({
  select: () => ({ eq: () => ({ maybeSingle: read }) }),
  update: (patch: unknown) => { update(patch); return { eq: () => ({ eq: () => ({ in: () => ({ select: () => ({ maybeSingle: finish }) }) }) }) }; },
}) } }));
beforeEach(() => {
  vi.clearAllMocks();
  read.mockResolvedValue({ data: { end_client_billing: null, ship_to_email: "sean@example.com" }, error: null });
  finish.mockResolvedValue({ data: { id: "quote" }, error: null });
});
afterEach(cleanup);

it("prefills the known email, leaves the billing name unconfirmed, and makes no automatic writes", async () => {
  render(<PrivateClientBillingCard quoteId="quote" isEditable />);
  expect(await screen.findByLabelText("Client email (invoice goes here)")).toHaveValue("sean@example.com");
  expect(screen.getByLabelText("Client legal name")).toHaveValue("");
  expect(screen.getByRole("button", { name: "Save end-client details" })).toBeDisabled();
  expect(update).not.toHaveBeenCalled();
});

it("preserves saved billing names and emails, including an explicitly blank email", async () => {
  read.mockResolvedValue({ data: { end_client_billing: { name: "Confirmed client", email: "" }, ship_to_email: "sean@example.com" }, error: null });
  render(<PrivateClientBillingCard quoteId="quote" isEditable />);
  expect(await screen.findByLabelText("Client legal name")).toHaveValue("Confirmed client");
  expect(screen.getByLabelText("Client email (invoice goes here)")).toHaveValue("");
});

it("saves only confirmed billing details and preserves other saved billing fields", async () => {
  render(<PrivateClientBillingCard quoteId="quote" isEditable />);
  fireEvent.change(await screen.findByLabelText("Client legal name"), { target: { value: "Confirmed client" } });
  read.mockResolvedValue({ data: { end_client_billing: { tax_id: "retained" } }, error: null });
  fireEvent.click(screen.getByRole("button", { name: "Save end-client details" }));
  await screen.findByText("End-client billing saved.");
  expect(update).toHaveBeenCalledWith({ end_client_billing: { name: "Confirmed client", email: "sean@example.com", address: "", tax_id: "retained" } });
});

it("does not claim success when a save is refused", async () => {
  finish.mockResolvedValue({ data: null, error: { message: "refused" } });
  render(<PrivateClientBillingCard quoteId="quote" isEditable />);
  fireEvent.change(await screen.findByLabelText("Client legal name"), { target: { value: "Confirmed client" } });
  fireEvent.click(screen.getByRole("button", { name: "Save end-client details" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("not saved"));
  expect(screen.queryByText("End-client billing saved.")).not.toBeInTheDocument();
});