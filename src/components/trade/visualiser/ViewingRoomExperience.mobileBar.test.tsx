import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ViewingRoomExperience from "./ViewingRoomExperience";
import type { ViewingRoomSlot } from "@/lib/viewingRoom";

const fetchChoices = vi.fn();
const fetchRooms = vi.fn();
vi.mock("@/lib/viewingRoom.functions", () => ({
  getViewingRoomChoices: (...args: unknown[]) => fetchChoices(...args),
  getViewingRoomSubcategoryAlternatives: async () => [],
  getViewingRoomProductDetails: async () => null,
  lockViewingRoomProposal: vi.fn(),
  getResidenceRoomRenders: (...args: unknown[]) => fetchRooms(...args), getResidenceVisualizationShells: vi.fn(), generateResidenceVisualization: vi.fn(), rerenderResidencePiece: vi.fn(), updateResidenceRoomSurgicalDiff: vi.fn(),
}));
vi.mock("@/lib/viewingRoomBlenderScene.functions", () => ({ exportViewingRoomBlenderScene: vi.fn() }));
vi.mock("@tanstack/react-start", () => { const chain: any = () => chain; chain.inputValidator = () => chain; chain.middleware = () => chain; chain.handler = () => chain; return { useServerFn: (fn: unknown) => fn, createServerFn: () => chain }; });
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("../Product3DViewer", () => ({ default: () => <div data-testid="viewer-3d" /> }));
vi.mock("@/lib/viewingRoomProposal", () => ({ downloadViewingRoomProposal: vi.fn() }));

const slot: ViewingRoomSlot = {
  id: "11111111-1111-4111-8111-111111111111", product_name: "IBO low table", brand_name: "Delcourt Collection",
  category: "Tables", subcategory: "Coffee Tables", image_url: null, dimensions: "Low table 120 Ø 120 x H 41 cm",
  width_mm: null, depth_mm: null, height_mm: null, glb_url: null, lead_time: "16 weeks", materials: {},
  retail_price: 10000, retail_price_from: false, is_swappable: true, allow_finish_customization: true,
  size_options: [], finish_options: [],
  alternatives: [{ id: "22222222-2222-4222-8222-222222222222", product_name: "Rift CTS", brand_name: "Kerstens", category: "Tables", subcategory: null, image_url: null, dimensions: null, width_mm: null, depth_mm: null, height_mm: null, glb_url: null, lead_time: "16 weeks", materials: {}, retail_price: 11000, retail_price_from: false, size_options: [], finish_options: [] }],
};

afterEach(() => { cleanup(); fetchChoices.mockReset(); fetchRooms.mockReset(); });

const scrollTo = (y: number) => {
  Object.defineProperty(window, "scrollY", { value: y, configurable: true, writable: true });
  act(() => { fireEvent.scroll(window); });
};

describe("Stage 3 mobile sticky bottom bar", () => {
  it("stays hidden on initial load, then reveals on scroll or customization", async () => {
    scrollTo(0);
    fetchRooms.mockResolvedValue([]);
    fetchChoices.mockResolvedValue({ items: [slot], allow_alternatives: true });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={client}>
        <ViewingRoomExperience token="cipriani" packageId="pkg-1" baseTotal={350000} currency="USD" residence="Canaletto Penthouse" developer="Cipriani Residences Miami" onTotal={() => {}} />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getByRole("button", { name: "Swap piece — IBO low table" })).toBeInTheDocument());
    expect(screen.queryByLabelText("Budget Allocation")).not.toBeInTheDocument();
    const bar = container.querySelector("[data-mobile-bar-visible]") as HTMLElement;
    expect(bar.getAttribute("data-mobile-bar-visible")).toBe("false");
    scrollTo(120);
    expect(bar.getAttribute("data-mobile-bar-visible")).toBe("true");
    scrollTo(0);
    expect(bar.getAttribute("data-mobile-bar-visible")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Swap piece — IBO low table" }));
    fireEvent.click(screen.getByRole("button", { name: "Select Alternative" }));
    expect(bar.getAttribute("data-mobile-bar-visible")).toBe("true");
  });
  it("displays all folder items including non-3D pieces, hides 3D View on cards without a glb, and omits Visualize in Your Residence", async () => {
    const with3d: ViewingRoomSlot = { ...slot, id: "33333333-3333-4333-8333-333333333333", product_name: "Rift CTS", glb_url: "https://example.com/rift.glb" };
    const without3d: ViewingRoomSlot = { ...slot, id: "44444444-4444-4444-8444-444444444444", product_name: "Amboseli Armchair", glb_url: null };
    fetchChoices.mockResolvedValue({ items: [with3d, without3d], allow_alternatives: true });
    fetchRooms.mockResolvedValue([{ id: "room-1", room_name: "Living Room", room_type: "living_room", shell_url: "https://example.com/shell.jpg", render_url: "https://example.com/render.jpg", slot_ids: [with3d.id], selection_signature: "sig" }]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <ViewingRoomExperience token="cipriani" packageId="pkg-1" baseTotal={700000} currency="USD" residence="Canaletto Penthouse" developer="Cipriani Residences Miami" onTotal={() => {}} />
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getByRole("article", { name: "Rift CTS" })).toBeInTheDocument());
    expect(screen.getByRole("article", { name: "Amboseli Armchair" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "3D View — materials and finishes for Rift CTS" })).toBeInTheDocument();
    expect(screen.queryByLabelText(/3D.*Amboseli Armchair/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/3D Unavailable/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Visualize in Your Residence/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Review & Lock Proposal/i })).toBeInTheDocument();
  });
});
