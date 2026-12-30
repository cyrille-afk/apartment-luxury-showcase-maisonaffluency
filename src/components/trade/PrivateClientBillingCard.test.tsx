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
  expect(screen.getByLabelText("Client name (for billing)")).toHaveValue("");
  expect(screen.getByRole("button", { name: "Save end-client details" })).toBeDisabled();
  expect(update).not.toHaveBeenCalled();
});

it("preserves saved billing names and emails, including an explicitly blank email", async () => {
  read.mockResolvedValue({ data: { end_client_billing: { name: "Confirmed client", email: "" }, ship_to_email: "sean@example.com" }, error: null });
  render(<PrivateClientBillingCard quoteId="quote" isEditable />);
  expect(await screen.findByLabelText("Client name (for billing)")).toHaveValue("Confirmed client");
  expect(screen.getByLabelText("Client email (invoice goes here)")).toHaveValue("");
});

it("saves provisional billing details and preserves other saved billing fields", async () => {
  render(<PrivateClientBillingCard quoteId="quote" isEditable />);
  fireEvent.change(await screen.findByLabelText("Client name (for billing)"), { target: { value: "Confirmed client" } });
  read.mockResolvedValue({ data: { end_client_billing: { tax_id: "retained" } }, error: null });
  fireEvent.click(screen.getByRole("button", { name: "Save end-client details" }));
  await screen.findByText("End-client billing saved.");
  expect(update).toHaveBeenCalledWith({ end_client_billing: { name: "Confirmed client", email: "sean@example.com", address: "", tax_id: "retained", name_confirmation: "to_confirm" } });
});

it("does not claim success when a save is refused", async () => {
  finish.mockResolvedValue({ data: null, error: { message: "refused" } });
  render(<PrivateClientBillingCard quoteId="quote" isEditable />);
  fireEvent.change(await screen.findByLabelText("Client name (for billing)"), { target: { value: "Confirmed client" } });
  fireEvent.click(screen.getByRole("button", { name: "Save end-client details" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("not saved"));
  expect(screen.queryByText("End-client billing saved.")).not.toBeInTheDocument();
});
it("requires explicit confirmation and clears confirmation when the name changes", async () => {
  read.mockResolvedValue({ data: { end_client_billing: { name: "Lee Kian Lian", email: "client@example.com", name_confirmation: "confirmed" } }, error: null });
  render(<PrivateClientBillingCard quoteId="quote" isEditable />);
  expect(await screen.findByLabelText("Client name (for billing)")).toHaveValue("Lee Kian Lian");
  expect(screen.getByRole("checkbox", { name: "Client has confirmed this billing name" })).toBeChecked();
  fireEvent.change(screen.getByLabelText("Client name (for billing)"), { target: { value: "Lee Kian Lian revised" } });
  expect(screen.getByRole("checkbox", { name: "Client has confirmed this billing name" })).not.toBeChecked();
  expect(screen.getByText("Billing name to confirm")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Save end-client details" }));
  await screen.findByText("End-client billing saved.");
  expect(update).toHaveBeenCalledWith({ end_client_billing: { name: "Lee Kian Lian revised", email: "client@example.com", address: "", name_confirmation: "to_confirm" } });
});

it("saves an explicitly confirmed name without a provisional status", async () => {
  render(<PrivateClientBillingCard quoteId="quote" isEditable />);
  fireEvent.change(await screen.findByLabelText("Client name (for billing)"), { target: { value: "Confirmed client" } });
  fireEvent.click(screen.getByRole("checkbox", { name: "Client has confirmed this billing name" }));
  fireEvent.click(screen.getByRole("button", { name: "Save end-client details" }));
  await screen.findByText("End-client billing saved.");
  expect(update).toHaveBeenCalledWith({ end_client_billing: { name: "Confirmed client", email: "sean@example.com", address: "", name_confirmation: "confirmed" } });
});
