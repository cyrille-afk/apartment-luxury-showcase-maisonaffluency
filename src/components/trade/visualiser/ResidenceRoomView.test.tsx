import { cleanup,fireEvent,render,screen,waitFor } from "@testing-library/react";
import { afterEach,expect,it,vi } from "vitest";
import ResidenceRoomView from "./ResidenceRoomView";
import { roomSelectionKey,type ResidenceRoom } from "@/lib/residenceRooms";
import type { ViewingRoomSlot } from "@/lib/viewingRoom";
const mocks = vi.hoisted(() => ({ generate: vi.fn(), prepare: vi.fn() }));
vi.mock("@/lib/viewingRoom.functions",() => ({ generateResidenceVisualization: mocks.generate }));
vi.mock("@/lib/productReferenceImages",() => ({ prepareProductReferenceImages: mocks.prepare }));
vi.mock("@tanstack/react-start",() => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));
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
it("prepares base64 studio references for active room pieces and sends them on Update Room View",async () => {
  const dataUrl = "data:image/jpeg;base64,AAAA";
  mocks.prepare.mockResolvedValue({ pieces: [{ slotId: "living",id: "living",product_name: "Rift CTS",image_url: "https://example.com/rift.jpg",reference_image_data: dataUrl }],inputs: [] });
  mocks.generate.mockResolvedValue({ id: "job",url: "https://example.com/new.jpg" });
  render(<ResidenceRoomView {...props} />);
  fireEvent.click(screen.getByRole("button",{ name: "Visualize My Selection" }));
  await waitFor(() => expect(mocks.generate).toHaveBeenCalledWith({ data: { token: "private-room",packageId: "package",shellUrl: room.shell_url,roomRenderId: room.id,choices,referenceImages: { living: dataUrl } } }));
  expect(mocks.prepare).toHaveBeenCalledWith([{ slotId: "living",id: "living",product_name: "Rift CTS",image_url: "https://example.com/rift.jpg" }]);
  expect(screen.getByRole("img", { name: "Living Room — your selected furniture" })).toHaveAttribute("src", "https://example.com/new.jpg");
});
it("stops Update Room View before calling the server if a product studio photo fails to encode",async () => {
  mocks.prepare.mockRejectedValue(new Error("Rift CTS: the product photo could not be loaded, so nothing was generated."));
  render(<ResidenceRoomView {...props} />);
  fireEvent.click(screen.getByRole("button",{ name: "Visualize My Selection" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Rift CTS: the product photo could not be loaded"));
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
it("keeps shell-only room assignments read-only until package placement pins exist",() => {  render(<ResidenceRoomView {...props} rooms={[{ ...room,slot_ids: [] }]} />);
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