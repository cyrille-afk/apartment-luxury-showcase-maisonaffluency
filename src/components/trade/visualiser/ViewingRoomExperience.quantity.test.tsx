import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ViewingRoomExperience from "./ViewingRoomExperience";

const mocks = vi.hoisted(() => ({ readChoices: vi.fn(), lock: vi.fn(), download: vi.fn() }));
vi.mock("@/lib/viewingRoom.functions", () => ({
  getViewingRoomChoices: mocks.readChoices,
  getViewingRoomSubcategoryAlternatives: async () => [],
  getViewingRoomProductDetails: async () => null,
  lockViewingRoomProposal: mocks.lock,
  getResidenceRoomRenders: async () => [],
  generateResidenceVisualization: vi.fn(),
  rerenderResidencePiece: vi.fn(),
  updateResidenceRoomSurgicalDiff: vi.fn(),
}));
vi.mock("@/lib/viewingRoomBlenderScene.functions", () => ({ exportViewingRoomBlenderScene: vi.fn() }));
vi.mock("@tanstack/react-start", () => { const chain: any = () => chain; chain.inputValidator = () => chain; chain.middleware = () => chain; chain.handler = () => chain; return { useServerFn: (fn: unknown) => fn, createServerFn: () => chain }; });
vi.mock("../Product3DViewer", () => ({ default: () => null }));
vi.mock("@/lib/viewingRoomProposal", () => ({ downloadViewingRoomProposal: mocks.download }));

const base = { brand_name: "Michel Amar Studio", category: "Seating", image_url: null, dimensions: "W 50 × D 50 × H 80 cm", width_mm: 500, depth_mm: 500, height_mm: 800, glb_url: null, lead_time: "12 weeks", materials: {}, retail_price_from: false, finish_options: [], size_options: [], alternatives: [], is_swappable: true, allow_finish_customization: true };
const armchair = { ...base, id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", product_name: "OUM Armchair", subcategory: "Armchairs", quantity: 1, retail_price: 1000 };
const dining = { ...base, id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", product_name: "Jules & Jim Chair", subcategory: "Dining Chairs", quantity: 4, retail_price: 2500 };

afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("updates card prices, Collection Total, proposal quantities and locked choices immediately", async () => {
  mocks.readChoices.mockResolvedValue({ items: [armchair, dining], allow_alternatives: true });
  mocks.lock.mockImplementation(async ({ data }: { data: { choices: Array<{ quantity: number }> } }) => ({
    package: "Essential", currency: "USD", total: 153500, status: "requested",
    items: [{ ...armchair, quantity: data.choices[0]?.quantity }, { ...dining, quantity: data.choices[1]?.quantity }],
  }));
  mocks.download.mockResolvedValue(undefined);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><ViewingRoomExperience token="private-room" packageId="23ff0625-4e4f-4dbf-9724-3c2b6b7ce53e" baseTotal={150000} currency="USD" residence="Canaletto" developer="Cipriani" onTotal={() => {}} /></QueryClientProvider>);
  const diningCard = await screen.findByRole("article", { name: "Jules & Jim Chair" });
  const armchairCard = screen.getByRole("article", { name: "OUM Armchair" });
  expect(within(diningCard).getByLabelText("Item price")).toHaveTextContent("US$ 10,000.00");
  expect(screen.getByLabelText("Collection Total")).toHaveTextContent("US$ 150,000.00");
  expect(within(armchairCard).getByRole("button", { name: "Decrease quantity for OUM Armchair" })).toBeDisabled();

  fireEvent.click(within(diningCard).getByRole("button", { name: "Increase quantity for Jules & Jim Chair" }));
  expect(within(diningCard).getByLabelText("Item price")).toHaveTextContent("US$ 12,500.00");
  expect(screen.getByLabelText("Collection Total")).toHaveTextContent("US$ 152,500.00");
  fireEvent.click(within(armchairCard).getByRole("button", { name: "Increase quantity for OUM Armchair" }));
  expect(screen.getByLabelText("Collection Total")).toHaveTextContent("US$ 153,500.00");
  expect(screen.getByRole("heading", { name: "Curated Residence Collection · 7 Pieces" })).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Review & Lock Proposal" }));
  const preview = await screen.findByRole("dialog");
  expect(preview).toHaveTextContent("7 pieces");
  expect(preview).toHaveTextContent("Quantity · 5 · US$ 2,500.00 each");
  fireEvent.click(within(preview).getByRole("button", { name: "Lock & Download Proposal" }));
  await waitFor(() => expect(mocks.lock).toHaveBeenCalled());
  const payload = mocks.lock.mock.calls[0]?.[0] as { data: { choices: Array<{ slot_id: string; quantity: number }> } };
  expect(payload.data.choices.map(choice => choice.quantity)).toEqual([2, 5]);
  await waitFor(() => expect(mocks.download).toHaveBeenCalled());
  const snapshot = mocks.download.mock.calls[0]?.[0] as { items: Array<{ quantity: number }> };
  expect(snapshot.items.map(item => item.quantity)).toEqual([2, 5]);
});
