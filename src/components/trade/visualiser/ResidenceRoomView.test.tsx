import { cleanup,fireEvent,render,screen,waitFor,within } from "@testing-library/react";
import { afterEach,beforeEach,expect,it,vi } from "vitest";
import ResidenceRoomView from "./ResidenceRoomView";
import { roomSelectionKey,type ResidenceRoom } from "@/lib/residenceRooms";
import type { ViewingRoomSlot } from "@/lib/viewingRoom";
const mocks = vi.hoisted(() => ({ generate: vi.fn(), rerender: vi.fn(), prepare: vi.fn() }));
vi.mock("@/lib/viewingRoom.functions",() => ({ generateResidenceVisualization: mocks.generate, rerenderResidencePiece: mocks.rerender }));
vi.mock("@/lib/productReferenceImages",() => ({ prepareAvailableReferenceImages: mocks.prepare }));
vi.mock("@tanstack/react-start",() => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));
vi.mock("react-zoom-pan-pinch", () => ({
  TransformWrapper: ({ children }: { children: React.ReactNode | ((controls: { zoomIn: () => void; zoomOut: () => void; resetTransform: () => void }) => React.ReactNode) }) => <div>{typeof children === "function" ? children({ zoomIn: vi.fn(), zoomOut: vi.fn(), resetTransform: vi.fn() }) : children}</div>,
  TransformComponent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
afterEach(() => { cleanup();vi.restoreAllMocks();vi.resetAllMocks();window.localStorage.clear(); });
const choices = [{ slot_id: "living",product_id: "console" },{ slot_id: "dining",product_id: "table" }];
const slots: ViewingRoomSlot[] = [
  { id: "living",product_name: "Rift CTS",brand_name: "Kerstens",category: "Tables",subcategory: null,image_url: "https://example.com/rift.jpg",dimensions: "108 × 108 × 28 cm",width_mm: 1080,depth_mm: 1080,height_mm: 280,glb_url: null,lead_time: "16 weeks",materials: {},retail_price: 31962,retail_price_from: false,size_options: [],finish_options: [],alternatives: [],is_swappable: false,allow_finish_customization: true },
  { id: "dining",product_name: "Dining Table",brand_name: "Kerstens",category: "Tables",subcategory: null,image_url: "https://example.com/table.jpg",dimensions: null,width_mm: null,depth_mm: null,height_mm: null,glb_url: null,lead_time: null,materials: {},retail_price: 20000,retail_price_from: false,size_options: [],finish_options: [],alternatives: [],is_swappable: false,allow_finish_customization: true },
];
const room: ResidenceRoom = { id: "room",room_name: "Living Room",room_type: "living_room",shell_url: "https://example.com/shell.jpg",render_url: "https://example.com/render.jpg",slot_ids: ["living"],selection_signature: roomSelectionKey(choices,["living"]) };
const props = { token: "private-room",packageId: "package",rooms: [room],roomId: "room",onRoom: vi.fn(),choices,slots,disabled: false };
it("starts with the assigned empty shell even when a matching furnished render exists",() => { render(<ResidenceRoomView {...props} />);expect(screen.getByRole("img", { name: "Living Room — empty residence" })).toHaveAttribute("src",room.shell_url);expect(mocks.generate).not.toHaveBeenCalled(); });
it("switches between room and keyplan without generating or changing the shell", () => {
  render(<ResidenceRoomView {...props} />);
  const roomView = screen.getByRole("button", { name: /^Room View$/ });
  const keyplan = screen.getByRole("button", { name: /^Keyplan$/ });
  expect(roomView).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(keyplan);
  expect(keyplan).toHaveAttribute("aria-pressed", "true");
  expect(roomView).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(roomView);
  expect(roomView).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("img", { name: "Living Room — empty residence" })).toHaveAttribute("src", room.shell_url);
  expect(mocks.generate).not.toHaveBeenCalled();
});
it("restores the last explicitly selected mobile view on return", () => {
  for (const view of ["Keyplan", "Room View"]) {
    const first = render(<ResidenceRoomView {...props} />);
    fireEvent.click(screen.getByRole("button", { name: view }));
    first.unmount();
    const returned = render(<ResidenceRoomView {...props} />);
    expect(screen.getByRole("button", { name: view })).toHaveAttribute("aria-pressed", "true");
    expect(mocks.generate).not.toHaveBeenCalled();
    returned.unmount();
  }
});
it("does not share mobile view preferences across residence collections", () => {
  const first = render(<ResidenceRoomView {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Keyplan" }));
  first.unmount();
  render(<ResidenceRoomView {...props} packageId="other-package" />);
  expect(screen.getByRole("button", { name: /^Room View$/ })).toHaveAttribute("aria-pressed", "true");
});
it("keeps mobile switching usable when browser storage is unavailable", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
  render(<ResidenceRoomView {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Keyplan" }));
  expect(screen.getByRole("button", { name: "Keyplan" })).toHaveAttribute("aria-pressed", "true");
});
it("builds payload directly from displayed Stage 3 cards including non-3D items outside saved slot_ids",async () => {
  const dataUrl = "data:image/jpeg;base64,AAAA";
  const dataUrl2 = "data:image/jpeg;base64,BBBB";
  const chair: ViewingRoomSlot = { ...slots[1]!, id: "chair-non3d", product_name: "Amboseli Armchair", brand_name: "Achille Salvagni Atelier", category: "Seating", subcategory: "Armchairs", image_url: "https://example.com/amboseli.jpg", dimensions: null, width_mm: 790, depth_mm: 770, height_mm: 670, glb_url: null, materials: { upholstery: { id: "m1", name: "Boucle Ivory", category: "Fabric", brand_name: "Dedar", image_url: "https://example.com/ivory.jpg", material_type: null, color_family: null } } };
  mocks.prepare.mockImplementation(async (cards: Array<Record<string, unknown>>) => ({
    pieces: cards.map((card, i) => ({ ...card, reference_image_data: i === 0 ? dataUrl : dataUrl2 })),
    skipped: [],
  }));
  mocks.generate.mockResolvedValue({ id: "job",url: "https://example.com/new.jpg" });
  render(<ResidenceRoomView {...props} rooms={[{ ...room, slot_ids: ["stale-deleted-slot"] }]} slots={[slots[0]!, chair]} />);
  fireEvent.click(screen.getByRole("button",{ name: "Visualize My Selection" }));
  await waitFor(() => expect(mocks.generate).toHaveBeenCalledWith({
    data: {
      token: "private-room",
      packageId: "package",
      shellUrl: room.shell_url,
      roomRenderId: room.id,
      choices,
      activePieces: [
        { slot_id: "living", product_id: "living", product_name: "Rift CTS", brand_name: "Kerstens", category: "Tables", subcategory: null, studio_image_url: "https://example.com/rift.jpg", dimensions: "108 × 108 × 28 cm", selected_finishes: [], reference_image_data: dataUrl },
        { slot_id: "chair-non3d", product_id: "chair-non3d", product_name: "Amboseli Armchair", brand_name: "Achille Salvagni Atelier", category: "Seating", subcategory: "Armchairs", studio_image_url: "https://example.com/amboseli.jpg", dimensions: "W 79 × D 77 × H 67 cm", selected_finishes: [{ axis: "Upholstery", name: "Boucle Ivory", image_url: "https://example.com/ivory.jpg" }], reference_image_data: dataUrl2 },
      ],
    },
  }));
  expect(screen.getByRole("img", { name: "Living Room — your selected furniture" })).toHaveAttribute("src", "https://example.com/new.jpg");
});
it("skips a card with no photo URL gracefully and stages the remaining active pieces",async () => {
  const dataUrl = "data:image/jpeg;base64,AAAA";
  const noPhotoSlot: ViewingRoomSlot = { ...slots[1]!, image_url: null };
  mocks.prepare.mockImplementation(async (cards: Array<Record<string, unknown>>) => ({
    pieces: [{ ...cards[0]!, reference_image_data: dataUrl }],
    skipped: ["Dining Table"],
  }));
  mocks.generate.mockResolvedValue({ id: "job", url: "https://example.com/new.jpg" });
  render(<ResidenceRoomView {...props} slots={[slots[0]!, noPhotoSlot]} />);
  fireEvent.click(screen.getByRole("button",{ name: "Visualize My Selection" }));
  await waitFor(() => expect(mocks.generate).toHaveBeenCalledTimes(1));
  expect(screen.getByRole("status")).toHaveTextContent("Staged without Dining Table");
  expect(screen.getByRole("img", { name: "Living Room — your selected furniture" })).toHaveAttribute("src", "https://example.com/new.jpg");
});
it("keeps cards with HTTPS studio_image_url in activePieces for server-side base64 fallback when browser encoding skips them", async () => {
  const dataUrl = "data:image/jpeg;base64,AAAA";
  const vence: ViewingRoomSlot = { ...slots[1]!, id: "vence-slot", product_name: "Vence Dining Table", brand_name: "Michel Amar Studio", category: "Tables", subcategory: "Dining Tables", image_url: "https://res.cloudinary.com/dif1oamtj/image/upload/v1/vence.png" };
  mocks.prepare.mockImplementation(async (cards: Array<Record<string, unknown>>) => ({
    pieces: [{ ...cards[0]!, reference_image_data: dataUrl }],
    skipped: ["Vence Dining Table"],
  }));
  mocks.generate.mockResolvedValue({ id: "job", url: "https://example.com/new.jpg" });
  render(<ResidenceRoomView {...props} slots={[slots[0]!, vence]} />);
  fireEvent.click(screen.getByRole("button", { name: "Visualize My Selection" }));
  await waitFor(() => expect(mocks.generate).toHaveBeenCalledTimes(1));
  const sentPieces = mocks.generate.mock.calls[0]?.[0]?.data?.activePieces;
  expect(sentPieces).toHaveLength(2);
  expect(sentPieces[1]).toMatchObject({ product_name: "Vence Dining Table", studio_image_url: vence.image_url });
});
it("stops before calling the server only when none of the displayed cards have a loadable photo",async () => {
  const emptySlots = slots.map(slot => ({ ...slot, image_url: null }));
  mocks.prepare.mockResolvedValue({ pieces: [], skipped: ["Rift CTS", "Dining Table"] });
  render(<ResidenceRoomView {...props} slots={emptySlots} />);
  fireEvent.click(screen.getByRole("button",{ name: "Visualize My Selection" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("None of the active room pieces have a loadable studio photo"));
  expect(mocks.generate).not.toHaveBeenCalled();
});
it("locked collections cannot request new room staging",() => { render(<ResidenceRoomView {...props} disabled />);expect(screen.getByRole("button",{ name: "Visualize My Selection" })).toBeDisabled(); });
it("does not expose furnished saved gallery angles before buyer visualization",() => {
  const gallery_views = ["Front-Left","Front-Right","Back-Right","Back-Left"].map((label,i) => ({ label,url: `https://example.com/angle-${i}.png` }));
  render(<ResidenceRoomView {...props} rooms={[{ ...room,gallery_views }]} />);
  expect(screen.queryByRole("button",{ name: "Back-Left" })).not.toBeInTheDocument();
  expect(screen.getByRole("img")).toHaveAttribute("src",room.shell_url);
  expect(mocks.generate).not.toHaveBeenCalled();
});
it("enables Visualize My Selection for shell-only rooms when displayed collection cards exist, and disables when no cards exist",() => {
  const { rerender } = render(<ResidenceRoomView {...props} rooms={[{ ...room,slot_ids: [] }]} />);
  expect(screen.getByRole("button", { name: "Visualize My Selection" })).toBeEnabled();
  rerender(<ResidenceRoomView {...props} rooms={[{ ...room,slot_ids: [] }]} slots={[]} />);
  expect(screen.getByRole("button", { name: "Visualize My Selection" })).toBeDisabled();
});
it("does not present saved gallery angles as matching changed furniture",() => {
  render(<ResidenceRoomView {...props} choices={[{ slot_id: "living",product_id: "replacement" }]} rooms={[{ ...room,gallery_views: [{ label: "Front-Left",url: "https://example.com/old.png" }] }]} />);
  expect(screen.queryByRole("group",{ name: "Room camera angles" })).not.toBeInTheDocument();
  expect(screen.getByRole("img")).not.toHaveAttribute("src","https://example.com/old.png");
});
it("puts the keyplan tab left of room view and both above the collection actions",() => {
  render(<ResidenceRoomView {...props} onCustomize={vi.fn()} />);
  const order = screen.getAllByRole("button").map(button => button.textContent?.trim() ?? "");
  const at = (label: string) => order.indexOf(label);
  expect(at("Keyplan")).toBeGreaterThanOrEqual(0);
  expect(at("Keyplan")).toBeLessThan(at("Room View"));
  expect(at("Room View")).toBeLessThan(at("Customize Pieces"));
  expect(at("Customize Pieces")).toBeLessThan(at("Visualize My Selection"));
});
it("opens a fullscreen zoomable room with interactive saved furniture pins", () => {
  render(<ResidenceRoomView {...props} rooms={[{ ...room, placement_targets: { living: { x: 40, y: 70, instruction: "" } } }]} />);
  fireEvent.click(screen.getByRole("button", { name: "Expand room view" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByRole("button", { name: "Zoom in room view" })).toBeEnabled();
  expect(within(dialog).getByRole("button", { name: "Zoom out room view" })).toBeEnabled();
  fireEvent.click(within(dialog).getByRole("button", { name: "View Rift CTS details" }));
  expect(within(dialog).getAllByText("Kerstens · 108 × 108 × 28 cm").length).toBeGreaterThanOrEqual(1);
});
it("places a clickable numbered pin on every active item including unpinned Vence Dining Table and triggers Re-render Exact Piece", async () => {
  const vence: ViewingRoomSlot = { ...slots[1]!, id: "vence-slot", product_name: "Vence Dining Table", brand_name: "Michel Amar Studio", category: "Tables", subcategory: "Dining Tables", image_url: "https://example.com/vence.png" };
  const chair: ViewingRoomSlot = { ...slots[1]!, id: "chair-slot", product_name: "Jules & Jim Chair", brand_name: "Michel Amar Studio", category: "Seating", subcategory: "Chairs", image_url: "https://example.com/chair.png" };
  const chandelier: ViewingRoomSlot = { ...slots[1]!, id: "eze-slot", product_name: "EZE Suspension", brand_name: "Michel Amar Studio", category: "Lighting", subcategory: "Ceiling Lights", image_url: "https://example.com/eze.png" };
  const allSlots = [slots[0]!, vence, chair, chandelier];
  const dataUrl = "data:image/jpeg;base64,VENCE";
  mocks.prepare.mockImplementation(async (cards: Array<Record<string, unknown>>) => ({
    pieces: cards.map(card => ({ ...card, reference_image_data: dataUrl })),
    skipped: [],
  }));
  mocks.generate.mockResolvedValue({ id: "job-1", url: "https://example.com/staged-v1.jpg" });
  mocks.rerender.mockResolvedValue({ id: "job-2", url: "https://example.com/staged-v2.jpg" });
  render(<ResidenceRoomView {...props} rooms={[{ ...room, placement_targets: { living: { x: 45, y: 76, instruction: "" } } }]} slots={allSlots} />);
  fireEvent.click(screen.getByRole("button", { name: "Visualize My Selection" }));
  await waitFor(() => expect(screen.getByRole("img", { name: "Living Room — your selected furniture" })).toHaveAttribute("src", "https://example.com/staged-v1.jpg"));
  // Every active item gets a clickable numbered pin directly on the staged view.
  for (const item of allSlots) {
    expect(screen.getByRole("button", { name: `View ${item.product_name} details` })).toBeInTheDocument();
  }
  fireEvent.click(screen.getByRole("button", { name: "View Vence Dining Table details" }));
  const rerenderBtn = screen.getByRole("button", { name: "Re-render Exact Piece" });
  fireEvent.click(rerenderBtn);
  await waitFor(() => expect(mocks.rerender).toHaveBeenCalledWith({
    data: expect.objectContaining({
      token: "private-room",
      packageId: "package",
      roomRenderId: room.id,
      currentRenderUrl: "https://example.com/staged-v1.jpg",
      targetPiece: expect.objectContaining({
        slot_id: "vence-slot",
        product_name: "Vence Dining Table",
        reference_image_data: dataUrl,
      }),
    }),
  }));
  expect(screen.getByRole("img", { name: "Living Room — your selected furniture" })).toHaveAttribute("src", "https://example.com/staged-v2.jpg");
  expect(screen.getByRole("status")).toHaveTextContent("Re-rendered Vence Dining Table");
});