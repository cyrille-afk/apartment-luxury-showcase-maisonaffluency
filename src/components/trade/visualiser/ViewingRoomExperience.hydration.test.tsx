import { render, screen, fireEvent, waitFor, cleanup, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import ViewingRoomExperience from "./ViewingRoomExperience";
import type { ViewingRoomChoice, ViewingRoomSlot } from "@/lib/viewingRoom";

const { readChoices, readSubcategory, readDetails } = vi.hoisted(() => ({
  readChoices: vi.fn(),
  readSubcategory: vi.fn(),
  readDetails: vi.fn(),
}));

vi.mock("@/lib/viewingRoom.functions", () => ({
  getViewingRoomChoices: readChoices,
  getViewingRoomSubcategoryAlternatives: readSubcategory,
  getViewingRoomProductDetails: readDetails,
  lockViewingRoomProposal: vi.fn(),
  getResidenceRoomRenders: async () => [],
  getResidenceVisualizationShells: vi.fn(),
  generateResidenceVisualization: vi.fn(),
  rerenderResidencePiece: vi.fn(),
  updateResidenceRoomSurgicalDiff: vi.fn(),
}));
vi.mock("@/lib/viewingRoomBlenderScene.functions", () => ({ exportViewingRoomBlenderScene: vi.fn() }));
vi.mock("@tanstack/react-start", () => {
  const chain: any = () => chain;
  chain.inputValidator = () => chain;
  chain.middleware = () => chain;
  chain.handler = () => chain;
  return { useServerFn: (fn: unknown) => fn, createServerFn: () => chain };
});
vi.mock("../Product3DViewer", () => ({ default: () => null }));
vi.mock("@/lib/viewingRoomProposal", () => ({ downloadViewingRoomProposal: vi.fn() }));

const fabricEcume = { id: "fab-ecume", name: "Karakorum 3007 Ecume", category: "Fabric & Leather", brand_name: "Dedar", image_url: "https://example.com/ecume.jpg", material_type: null, color_family: null };
const fabricIvory = { id: "fab-ivory", name: "Karakorum 3001 Ivory", category: "Fabric & Leather", brand_name: "Dedar", image_url: "https://example.com/ivory.jpg", material_type: null, color_family: null };
const darkOak = { id: "wood-dark", name: "Dark Solid Oak", category: "Wood", brand_name: "Michel Amar Studio", image_url: "https://example.com/dark-oak.jpg", material_type: null, color_family: null };
const lightOak = { id: "wood-light", name: "Light Solid Oak", category: "Wood", brand_name: "Michel Amar Studio", image_url: "https://example.com/light-oak.jpg", material_type: null, color_family: null };

const originalChair: ViewingRoomSlot = {
  id: "11111111-1111-4111-8111-111111111111",
  product_name: "Akar Dining Chair",
  brand_name: "Atelier Pendhapa",
  category: "Seating",
  subcategory: "Chairs",
  image_url: "https://example.com/akar.jpg",
  dimensions: "W52 x D49 × H85 cm",
  width_mm: 520,
  depth_mm: 490,
  height_mm: 850,
  glb_url: null,
  lead_time: "12-14 weeks",
  materials: {},
  retail_price: 2500,
  retail_price_from: false,
  size_options: [],
  finish_options: [],
  alternatives: [],
  is_swappable: true,
  allow_finish_customization: true,
};

const julesSummary: ViewingRoomChoice = {
  id: "13f64f0e-7288-4704-9251-83052dd64f1e",
  product_name: "Jules & Jim Chair",
  brand_name: "Michel Amar Studio",
  category: "Seating",
  subcategory: "Chairs",
  image_url: "https://example.com/jules.png",
  dimensions: "W46,5 x D52 x H96 cm",
  width_mm: null,
  depth_mm: null,
  height_mm: null,
  glb_url: null,
  lead_time: "14-16 weeks",
  materials: {},
  retail_price: 5457.64,
  retail_price_from: false,
  size_options: [],
  finish_options: [],
};

const julesHydrated: ViewingRoomChoice = {
  ...julesSummary,
  materials: { upholstery: fabricEcume, base: darkOak },
  finish_options: [
    {
      key: "1",
      label: "Upholstered Fabric / Dark Solid Oak",
      retail_price: 5457.64,
      image_url: "https://example.com/jules.png",
      lead_time: "14-16 weeks",
      materials: { upholstery: fabricEcume, base: darkOak },
      colourways: [],
      axes: [
        { role: "seat", label: "Select Your Upholstered Fabric", value: "Upholstered Fabric", colours: [fabricEcume, fabricIvory] },
        { role: "frame", label: "Select Your Frame Finish", value: "Dark Solid Oak", colours: [darkOak] },
      ],
    },
    {
      key: "2",
      label: "Upholstered Fabric / Light Solid Oak",
      retail_price: 5457.64,
      image_url: "https://example.com/jules.png",
      lead_time: "14-16 weeks",
      materials: { upholstery: fabricEcume, base: lightOak },
      colourways: [],
      axes: [
        { role: "seat", label: "Select Your Upholstered Fabric", value: "Upholstered Fabric", colours: [fabricEcume, fabricIvory] },
        { role: "frame", label: "Select Your Frame Finish", value: "Light Solid Oak", colours: [lightOak] },
      ],
    },
  ],
};

afterEach(() => { cleanup(); vi.resetAllMocks(); });

it("loads full subcategory alternatives pinned under Original Piece and hydrates swapped non-3D piece finishes and dimensions", async () => {
  readChoices.mockResolvedValue({ items: [originalChair], allow_alternatives: true });
  readSubcategory.mockResolvedValue([julesSummary]);
  readDetails.mockImplementation(async ({ data }: { data: { productId?: string } }) =>
    data.productId === julesSummary.id ? julesHydrated : null,
  );

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ViewingRoomExperience token="cipriani" packageId="pkg-1" baseTotal={100000} currency="USD" residence="Canaletto" developer="Cipriani" onTotal={() => {}} />
    </QueryClientProvider>,
  );

  fireEvent.click(await screen.findByRole("button", { name: "Swap piece — Akar Dining Chair" }));
  const dialog = screen.getByRole("dialog");
  await within(dialog).findByRole("heading", { name: "Jules & Jim Chair", level: 3 });
  const articles = within(dialog).getAllByRole("article");
  expect(within(articles[0]!).getByText("Original Piece")).toBeInTheDocument();
  expect(within(articles[0]!).getByRole("heading", { name: "Akar Dining Chair" })).toBeInTheDocument();
  expect(within(articles[1]!).getByRole("heading", { name: "Jules & Jim Chair" })).toBeInTheDocument();

  fireEvent.click(within(articles[1]!).getByRole("button", { name: "Select Alternative" }));

  await within(dialog).findByRole("combobox", { name: "Select Your Upholstered Fabric" });
  expect(within(dialog).getByText("W46,5 x D52 x H96 cm")).toBeInTheDocument();
  expect(within(dialog).getByRole("combobox", { name: "Select Your Frame Finish" })).toBeInTheDocument();
  expect(within(dialog).queryByText("This piece is presented in its selected finishes.")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Collection Total")).toHaveTextContent("102,957.64");
});

it("applies consistent square framing to Stage 3 product card image containers", async () => {
  readChoices.mockResolvedValue({ items: [originalChair], allow_alternatives: true });
  readSubcategory.mockResolvedValue([]);
  readDetails.mockResolvedValue(null);

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ViewingRoomExperience token="cipriani" packageId="pkg-1" baseTotal={100000} currency="USD" residence="Canaletto" developer="Cipriani" onTotal={() => {}} />
    </QueryClientProvider>,
  );

  const card = await screen.findByRole("article", { name: "Akar Dining Chair" });
  const imageButton = within(card).getByRole("button", { name: "Materials and finishes for Akar Dining Chair" });
  const frame = imageButton.parentElement!;
  expect(frame.className).toContain("aspect-square");
  expect(frame.className).toContain("w-full");
  expect(frame.className).toContain("bg-[var(--viewing-room-card-surface)]");
  const img = within(imageButton).getByRole("img", { name: "Akar Dining Chair" });
  expect(img.className).toContain("object-contain");
});

it("shows composite wood and lacquer finish swatches and preserves non-COM finish labels on Akar Dining Chair", async () => {
  const naturalOak = { id: "wood-nat-oak", name: "Natural Oak Textured", category: "Wood", brand_name: "Atelier Pendhapa", image_url: "https://example.com/nat-oak.jpg", material_type: null, color_family: null };
  const blackLacquer = { id: "lac-black", name: "Black lacquer", category: "Lacquer", brand_name: "Atelier Pendhapa", image_url: "https://example.com/black-lac.jpg", material_type: null, color_family: null };
  const akarWithFinishes: ViewingRoomSlot = {
    ...originalChair,
    retail_price: 2504.61,
    finish_options: [
      { key: "1", label: "Teak & COM fabric", retail_price: 2504.61, image_url: originalChair.image_url, lead_time: "12-14 weeks", materials: {}, colourways: [], axes: [] },
      { key: "2", label: "Natural Oak & COM fabric", retail_price: 2548.36, image_url: originalChair.image_url, lead_time: "12-14 weeks", materials: { top: naturalOak, base: naturalOak }, colourways: [naturalOak], axes: [] },
      { key: "3", label: "Black Lacquer & COM fabric", retail_price: 3073.34, image_url: originalChair.image_url, lead_time: "12-14 weeks", materials: { top: blackLacquer, base: blackLacquer }, colourways: [blackLacquer], axes: [] },
    ],
  };
  readChoices.mockResolvedValue({ items: [akarWithFinishes], allow_alternatives: true });
  readSubcategory.mockResolvedValue([]);
  readDetails.mockResolvedValue(null);

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ViewingRoomExperience token="cipriani" packageId="pkg-1" baseTotal={100000} currency="USD" residence="Canaletto" developer="Cipriani" onTotal={() => {}} />
    </QueryClientProvider>,
  );

  const card = await screen.findByRole("article", { name: "Akar Dining Chair" });
  expect(within(card).getByRole("img", { name: "Natural Oak Textured" })).toBeInTheDocument();
  expect(within(card).getByRole("img", { name: "Black lacquer" })).toBeInTheDocument();
  expect(within(card).getByLabelText("Item price")).toHaveTextContent("US$ 2,504.61");

  fireEvent.click(within(card).getByRole("button", { name: "Materials and finishes for Akar Dining Chair" }));
  const dialog = screen.getByRole("dialog");
  const trigger = within(dialog).getByRole("combobox", { name: "Finish" });
  expect(trigger).toBeInTheDocument();
});