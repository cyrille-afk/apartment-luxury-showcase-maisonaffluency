import { cleanup,fireEvent,render,screen,waitFor,within } from "@testing-library/react";
import { afterEach,beforeEach,expect,it,vi } from "vitest";
import ResidenceRoomView from "./ResidenceRoomView";
import { roomSelectionKey,type ResidenceRoom } from "@/lib/residenceRooms";
import type { ViewingRoomSlot } from "@/lib/viewingRoom";
const mocks = vi.hoisted(() => ({ generate: vi.fn(), rerender: vi.fn(), surgicalDiff: vi.fn(), prepare: vi.fn() }));
vi.mock("@/lib/viewingRoom.functions",() => ({ generateResidenceVisualization: mocks.generate, rerenderResidencePiece: mocks.rerender, updateResidenceRoomSurgicalDiff: mocks.surgicalDiff }));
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
const room: ResidenceRoom = { id: "room",room_name: "Living Room",room_type: "living_room",shell_url: "https://example.com/shell.jpg",render_url: null,slot_ids: ["living"],selection_signature: roomSelectionKey(choices,["living"]) };
const publishedRoom: ResidenceRoom = { ...room, render_url: "https://example.com/verified-render.jpg", hotspots: { living: { x: 44, y: 55, instruction: "" } } };
const props = { token: "private-room",packageId: "package",rooms: [room],roomId: "room",onRoom: vi.fn(),choices,slots,disabled: false };
it("opens the dock on hover, rotates five exact-subcategory picks, retains the original first and stays open for browsing until close", () => {
  const base = slots[0];
  if (!base) throw new Error("Missing coffee-table fixture");
  const alternatives = Array.from({ length: 8 }, (_, index) => ({ ...base, id: `alt-${index}`, product_name: `Coffee Table ${index}`, subcategory: "Coffee Tables" }));
  const slot = { ...base, subcategory: "Coffee Tables", is_swappable: true, alternatives: [...alternatives, { ...base, id: "wrong", product_name: "Side Table", subcategory: "Side Tables" }] };
  const onSwap = vi.fn();
  render(<ResidenceRoomView {...props} rooms={[publishedRoom]} slots={[slot]} onSwapPiece={onSwap} />);
  const pin = screen.getByRole("button", { name: "View Rift CTS details" });
  fireEvent.mouseEnter(pin);
  expect(pin).toHaveAttribute("aria-pressed", "true");
  const dock = screen.getByRole("complementary", { name: "Curated alternatives for Rift CTS" });
  const first = within(dock).getAllByRole("article");
  expect(first).toHaveLength(6);
  expect(first[0]).toHaveTextContent("Rift CTS");
  expect(within(dock).queryByText("Side Table")).not.toBeInTheDocument();
  const initialNames = first.map(card => card.textContent);
  fireEvent.mouseLeave(pin);
  fireEvent.mouseEnter(dock);
  expect(within(dock).getAllByRole("article").map(card => card.textContent)).toEqual(initialNames);
  const alternativeCard = first[1];
  if (!alternativeCard) throw new Error("Missing alternative card");
  fireEvent.click(within(alternativeCard).getByRole("button", { name: "Swap Piece" }));
  expect(onSwap).toHaveBeenCalledTimes(1);
  fireEvent.mouseEnter(pin);
  const refreshed = within(dock).getAllByRole("article");
  expect(refreshed[0]).toHaveTextContent("Rift CTS");
  expect(refreshed.map(card => card.textContent)).not.toEqual(initialNames);
  fireEvent.click(within(dock).getByRole("button", { name: "Close curated alternatives" }));
  expect(screen.queryByRole("complementary", { name: "Curated alternatives for Rift CTS" })).not.toBeInTheDocument();
  fireEvent.click(pin);
  expect(screen.getByRole("complementary", { name: "Curated alternatives for Rift CTS" })).toBeInTheDocument();
  expect(mocks.generate).not.toHaveBeenCalled();
});
it("displays the published verified furnished render immediately on load with Update Room View", () => {
  render(<ResidenceRoomView {...props} rooms={[publishedRoom]} />);
  expect(screen.getByRole("img", { name: "Living Room — your selected furniture" })).toHaveAttribute("src", publishedRoom.render_url);
  expect(screen.getByRole("button", { name: "Update Room View" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "View Rift CTS details" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "View Dining Table details" })).not.toBeInTheDocument();
  expect(mocks.generate).not.toHaveBeenCalled();
});
it("tracks hotspot hover and click activations without duplicate clicks, close events or private properties", () => {
  const track = vi.fn();
  Object.defineProperty(window, "__lovableEvents", { configurable: true, value: { track } });
  try {
    render(<ResidenceRoomView {...props} rooms={[publishedRoom]} />);
    expect(track).not.toHaveBeenCalled();
    const pin = screen.getByRole("button", { name: "View Rift CTS details" });
    fireEvent.mouseEnter(pin);
    fireEvent.click(pin);
    expect(track.mock.calls).toEqual([["project.viewing_room_hotspot_activated", { interaction: "hover" }]]);
    fireEvent.click(screen.getByRole("button", { name: "Close curated alternatives" }));
    fireEvent.click(pin);
    expect(track.mock.calls).toEqual([
      ["project.viewing_room_hotspot_activated", { interaction: "hover" }],
      ["project.viewing_room_hotspot_activated", { interaction: "click" }],
    ]);
  } finally { Reflect.deleteProperty(window, "__lovableEvents"); }
});
it("does not count a touch device's synthetic mouse-enter as a second hotspot activation", () => {
  const track = vi.fn();
  Object.defineProperty(window, "__lovableEvents", { configurable: true, value: { track } });
  vi.spyOn(window, "matchMedia").mockImplementation(query => ({ matches: query === "(hover: none)", media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() }));
  try {
    render(<ResidenceRoomView {...props} rooms={[publishedRoom]} />);
    const pin = screen.getByRole("button", { name: "View Rift CTS details" });
    fireEvent.mouseEnter(pin);
    fireEvent.click(pin);
    expect(track.mock.calls).toEqual([["project.viewing_room_hotspot_activated", { interaction: "click" }]]);
  } finally { Reflect.deleteProperty(window, "__lovableEvents"); }
});
it("starts with the assigned empty shell when no verified furnished render is published yet", () => {
  render(<ResidenceRoomView {...props} />);
  expect(screen.getByRole("img", { name: "Living Room — empty residence" })).toHaveAttribute("src", room.shell_url);
  expect(mocks.generate).not.toHaveBeenCalled();
});
it("runs surgical single-item diff on Update Room View when a buyer swaps an item, never full-room regeneration", async () => {
  const yoma: ViewingRoomSlot = { ...slots[0]!, id: "slot-yoma", product_name: "Yoma CLW Console", brand_name: "Kerstens", image_url: "https://example.com/yoma.jpg" };
  const rift: ViewingRoomSlot = { ...slots[0]!, id: "slot-rift", product_name: "Rift CTS", brand_name: "Kerstens", image_url: "https://example.com/rift.jpg" };
  const vence: ViewingRoomSlot = { ...slots[1]!, id: "slot-vence", product_name: "Vence Dining Table", brand_name: "Michel Amar Studio", image_url: "https://example.com/vence.jpg" };
  const chairSlot: ViewingRoomSlot = { ...slots[1]!, id: "slot-chair", product_name: "Jules & Jim Chair", brand_name: "Michel Amar Studio", image_url: "https://example.com/jules.jpg" };
  const swappedChair = { ...chairSlot, id: "alt-chair", product_name: "OUM armchair by Christophe Delcourt", brand_name: "Delcourt Collection", image_url: "https://example.com/oum.jpg" };
  const allSlots = [yoma, rift, vence, chairSlot];
  const dataUrl = "data:image/jpeg;base64,OUMPHOTO";
  mocks.prepare.mockResolvedValue({
    pieces: [{ slot_id: "slot-chair", product_id: "alt-chair", product_name: "OUM armchair by Christophe Delcourt", brand_name: "Delcourt Collection", category: "Tables", subcategory: null, studio_image_url: "https://example.com/oum.jpg", dimensions: null, selected_finishes: [], reference_image_data: dataUrl }],
    skipped: [],
  });
  mocks.surgicalDiff.mockResolvedValue({ id: "diff-job-1", url: "https://example.com/updated-render.jpg" });
  render(
    <ResidenceRoomView
      {...props}
      rooms={[publishedRoom]}
      slots={allSlots}
      selectedPieces={{ "slot-chair": swappedChair }}
    />,
  );
  // Verified render stays visible before clicking Update Room View (never snaps back to empty shell).
  expect(screen.getByRole("img", { name: "Living Room — your selected furniture" })).toHaveAttribute("src", publishedRoom.render_url);
  fireEvent.click(screen.getByRole("button", { name: "Update Room View" }));
  await waitFor(() => expect(mocks.surgicalDiff).toHaveBeenCalledTimes(1));
  expect(mocks.generate).not.toHaveBeenCalled();
  expect(mocks.prepare).toHaveBeenCalledWith([expect.objectContaining({ slot_id: "slot-chair", product_name: "OUM armchair by Christophe Delcourt" })]);
  expect(mocks.surgicalDiff).toHaveBeenCalledWith({
    data: expect.objectContaining({
      token: "private-room",
      packageId: "package",
      roomRenderId: publishedRoom.id,
      currentRenderUrl: publishedRoom.render_url,
      changes: [expect.objectContaining({
        previousProductName: "Jules & Jim Chair",
        changeKind: "swap",
        targetPiece: expect.objectContaining({ product_name: "OUM armchair by Christophe Delcourt", reference_image_data: dataUrl }),
      })],
      unchangedPieces: [
        expect.objectContaining({ product_name: "Yoma CLW Console" }),
        expect.objectContaining({ product_name: "Rift CTS" }),
        expect.objectContaining({ product_name: "Vence Dining Table" }),
      ],
    }),
  });
  expect(screen.getByRole("img", { name: "Living Room — your selected furniture" })).toHaveAttribute("src", "https://example.com/updated-render.jpg");
});
it("does not trigger any AI generation when clicking Update Room View without changes", () => {
  render(<ResidenceRoomView {...props} rooms={[publishedRoom]} />);
  fireEvent.click(screen.getByRole("button", { name: "Update Room View" }));
  expect(mocks.surgicalDiff).not.toHaveBeenCalled();
  expect(mocks.generate).not.toHaveBeenCalled();
  expect(screen.getByRole("status")).toHaveTextContent("Room view already matches your current selection");
});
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
        { slot_id: "living", product_id: "living", product_name: "Rift CTS", brand_name: "Kerstens", category: "Tables", subcategory: null, quantity: 1, studio_image_url: "https://example.com/rift.jpg", dimensions: "108 × 108 × 28 cm", selected_finishes: [], reference_image_data: dataUrl },
        { slot_id: "chair-non3d", product_id: "chair-non3d", product_name: "Amboseli Armchair", brand_name: "Achille Salvagni Atelier", category: "Seating", subcategory: "Armchairs", quantity: 1, studio_image_url: "https://example.com/amboseli.jpg", dimensions: "W 79 × D 77 × H 67 cm", selected_finishes: [{ axis: "Upholstery", name: "Boucle Ivory", image_url: "https://example.com/ivory.jpg" }], reference_image_data: dataUrl2 },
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
it("places minimalist + hotspots with no numbers, opens docked Curated Alternatives on click, swaps and inspects pieces, and closes back to Architectural Keyplan", () => {
  const altCoffee: ViewingRoomSlot = { ...slots[0]!, id: "alt-coffee", product_name: "Moco Coffee Table", brand_name: "Atelier Kerstens", category: "Tables", subcategory: "Coffee Tables", image_url: "https://example.com/moco.jpg", retail_price: 34462 };
  const swappableCoffee: ViewingRoomSlot = { ...slots[0]!, subcategory: "Coffee Tables", is_swappable: true, alternatives: [altCoffee] };
  const onSwapPiece = vi.fn();
  const onInspectPiece = vi.fn();
  render(
    <ResidenceRoomView
      {...props}
      rooms={[publishedRoom]}
      slots={[swappableCoffee, slots[1]!]}
      currency="USD"
      onSwapPiece={onSwapPiece}
      onInspectPiece={onInspectPiece}
    />,
  );
  // Default right-hand column displays Architectural Keyplan.
  expect(screen.getByRole("heading", { name: "Architectural Keyplan" })).toBeInTheDocument();
  const pinBtn = screen.getByRole("button", { name: "View Rift CTS details" });
  // No numbers ("1", "2"...) on the hotspot pin.
  expect(pinBtn.textContent?.trim()).toBe("");
  expect(pinBtn).toHaveAttribute("data-hotspot-state", "inactive");
  expect(pinBtn).toHaveAttribute("aria-pressed", "false");
  // Click + hotspot -> pin turns active and right-hand panel transitions to CURATED ALTERNATIVES.
  fireEvent.click(pinBtn);
  expect(pinBtn).toHaveAttribute("data-hotspot-state", "active");
  expect(pinBtn).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(pinBtn);
  expect(pinBtn).toHaveAttribute("data-hotspot-state", "active");
  expect(screen.queryByRole("heading", { name: "Architectural Keyplan" })).not.toBeInTheDocument();
  const dock = screen.getByRole("complementary", { name: "Curated alternatives for Rift CTS" });
  expect(within(dock).getByRole("heading", { name: "CURATED ALTERNATIVES · Rift CTS" })).toBeInTheDocument();
  expect(within(dock).getByText("Atelier Kerstens")).toBeInTheDocument();
  expect(within(dock).getByText("Moco Coffee Table")).toBeInTheDocument();
  expect(within(dock).getByText("+US$ 2,500.00")).toBeInTheDocument();
  // 3D & Finishes shortcut and 1-click Swap Piece both fire for the alternative.
  const altCard = within(dock).getByText("Moco Coffee Table").closest("article")!;
  fireEvent.click(within(altCard).getByRole("button", { name: "3D & Finishes" }));
  expect(onInspectPiece).toHaveBeenCalledWith(swappableCoffee, altCoffee);
  fireEvent.click(within(altCard).getByRole("button", { name: "Swap Piece" }));
  expect(onSwapPiece).toHaveBeenCalledWith(swappableCoffee, altCoffee);
  // Clicking × returns the right-hand column to Architectural Keyplan and resets the pin.
  fireEvent.click(within(dock).getByRole("button", { name: "Close curated alternatives" }));
  expect(screen.getByRole("heading", { name: "Architectural Keyplan" })).toBeInTheDocument();
  expect(pinBtn).toHaveAttribute("data-hotspot-state", "inactive");
});
it("places a clickable + hotspot on every active item including unpinned Vence Dining Table and triggers Re-render Exact Piece", async () => {
  const vence: ViewingRoomSlot = { ...slots[1]!, id: "vence-slot", product_name: "Vence Dining Table", brand_name: "Michel Amar Studio", category: "Tables", subcategory: "Dining Tables", image_url: "https://example.com/vence.png" };
  const chair: ViewingRoomSlot = { ...slots[1]!, id: "chair-slot", product_name: "Jules & Jim Chair", brand_name: "Michel Amar Studio", category: "Seating", subcategory: "Chairs", image_url: "https://example.com/chair.png" };
  const chandelier: ViewingRoomSlot = { ...slots[1]!, id: "eze-slot", product_name: "EZE Suspension", brand_name: "Michel Amar Studio", category: "Lighting", subcategory: "Ceiling Lights", image_url: "https://example.com/eze.png" };
  const allSlots = [slots[0]!, vence, chair, chandelier];
  const dataUrl = "data:image/jpeg;base64,VENCE";
  mocks.prepare.mockImplementation(async (cards: Array<Record<string, unknown>>) => ({
    pieces: cards.map(card => ({ ...card, reference_image_data: dataUrl })),
    skipped: [],
  }));
  const stagedHotspots = Object.fromEntries(allSlots.map((slot, index) => [slot.id, { x: 20 + index * 10, y: 55 + index * 5, instruction: "" }]));
  mocks.generate.mockResolvedValue({ id: "job-1", url: "https://example.com/staged-v1.jpg", hotspots: stagedHotspots });
  mocks.rerender.mockResolvedValue({ id: "job-2", url: "https://example.com/staged-v2.jpg", hotspots: { ...stagedHotspots, "vence-slot": { x: 51.25, y: 47.75, instruction: "" } } });
  render(<ResidenceRoomView {...props} rooms={[{ ...room, placement_targets: { living: { x: 45, y: 76, instruction: "" } } }]} slots={allSlots} />);
  fireEvent.click(screen.getByRole("button", { name: "Visualize My Selection" }));
  await waitFor(() => expect(screen.getByRole("img", { name: "Living Room — your selected furniture" })).toHaveAttribute("src", "https://example.com/staged-v1.jpg"));
  // Every active item gets a clickable + hotspot directly on the staged view.
  for (const [index, item] of allSlots.entries()) {
    const pin = screen.getByRole("button", { name: `View ${item.product_name} details` });
    expect(pin).toBeInTheDocument();
    expect(pin.parentElement).toHaveStyle({ left: `${20 + index * 10}%`, top: `${55 + index * 5}%` });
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
  const correctedPin = screen.getByRole("button", { name: "View Vence Dining Table details" }).parentElement!;
  expect(correctedPin).toHaveStyle({ left: "51.25%", top: "47.75%" });
  expect(screen.getByRole("status")).toHaveTextContent("Re-rendered Vence Dining Table");
});