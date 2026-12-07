import { translateViewingRoomFinishLabel, translateViewingRoomSpecs } from "@/lib/frenchViewingRoomTranslations";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PublicLanguageContext } from "@/contexts/PublicLanguageValue";
import { translatePublicText, type PublicLanguage } from "@/lib/publicLanguage";
import ViewingRoomExperience from "@/components/trade/visualiser/ViewingRoomExperience";
import ViewingRoomProposalPreview from "@/components/trade/visualiser/ViewingRoomProposalPreview";
import ViewingRoomAlternativeRequest from "@/components/trade/visualiser/ViewingRoomAlternativeRequest";
import ViewingRoomAxisFinishes from "@/components/trade/visualiser/ViewingRoomAxisFinishes";
import ViewingRoomSwapNotice from "@/components/trade/visualiser/ViewingRoomSwapNotice";
import ResidenceCuratedAlternativesDock from "@/components/trade/visualiser/ResidenceCuratedAlternativesDock";
import ViewingRoomCollectionCard from "@/components/trade/ViewingRoomCollectionCard";
import { ViewingRoomAccessGate } from "@/components/trade/ViewingRoomAccessGate";
import { viewingRoomProposalHtml } from "@/lib/viewingRoomProposal";
import type { ViewingRoomChoice, ViewingRoomSlot } from "@/lib/viewingRoom";

vi.mock("@/components/Turnstile", () => ({
  default: ({ onVerify, language }: { onVerify: (token: string) => void; language?: string }) => (
    <button type="button" data-turnstile-lang={language ?? "default"} onClick={() => onVerify("ok-token")}>
      verify
    </button>
  ),
}));

vi.mock("@/lib/viewingRoomInquiry.functions", () => ({
  submitViewingRoomAlternativeRequest: vi.fn(async () => ({ advisorNotified: true })),
}));

vi.mock("@/lib/viewingRoom.functions", () => ({
  getViewingRoomPackage: vi.fn(async () => ({
    items: [{ id: "s1", product_name: "OUM Armchair", image_url: null, materials: {}, lead_time: "14 weeks" }],
  })),
  getViewingRoomChoices: vi.fn(async () => ({ allow_alternatives: true, items: [slot] })),
  getResidenceRoomRenders: vi.fn(async () => []),
  getViewingRoomSubcategoryAlternatives: vi.fn(async () => [alternative]),
  getViewingRoomProductDetails: vi.fn(async () => null),
  lockViewingRoomProposal: vi.fn(async () => ({ package: "Bespoke", currency: "USD", total: 8400, items: [slot] })),
  redeemViewingRoomAccess: vi.fn(async () => null),
  requestViewingRoomEmailCode: vi.fn(async () => ({ ok: false, reason: "cooldown" })),
  verifyViewingRoomEmailCode: vi.fn(async () => null),
}));

vi.mock("@/lib/viewingRoomBlenderScene.functions", () => ({
  exportViewingRoomBlenderScene: vi.fn(),
}));

vi.mock("@tanstack/react-start", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-start")>();
  return { ...actual, useServerFn: (fn: unknown) => fn };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderWithLanguage(language: PublicLanguage, child: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PublicLanguageContext.Provider
        value={{
          language,
          homePath: "/",
          setLanguage: () => {},
          t: source => translatePublicText(language, source),
        }}
      >
        {child}
      </PublicLanguageContext.Provider>
    </QueryClientProvider>,
  );
}

const slot: ViewingRoomSlot = {
  id: "slot-1",
  product_name: "OUM Armchair",
  brand_name: "Christophe Delcourt",
  category: "Seating",
  subcategory: "Armchairs",
  dimensions: "W 85 × D 90 × H 74 cm",
  width_mm: 850,
  depth_mm: 900,
  height_mm: 740,
  image_url: null,
  glb_url: null,
  lead_time: "14 weeks",
  quantity: 2,
  retail_price: 4200,
  retail_price_from: false,
  materials: {
    upholstery: { id: "m1", name: "Bouclé Écru", category: "Fabric", brand_name: "Dedar", image_url: null, material_type: "Fabric", color_family: "Ivory" },
    base: { id: "m2", name: "Brushed Oak", category: "Wood", brand_name: "Maison", image_url: null, material_type: "Wood", color_family: "Oak" },
  },
  finish_options: [
    {
      key: "f1",
      label: "Bouclé / Brushed Oak",
      retail_price: 4200,
      materials: {},
      image_url: null,
      lead_time: "14 weeks",
      colourways: [],
      axes: [
        { role: "seat", label: "Seat Upholstery", value: "COM Fabric", colours: [] },
        { role: "backrest", label: "Backrest Upholstery", value: "Tundra Leather", colours: [] },
        { role: "frame", label: "Frame Finish", value: "Brushed Oak", colours: [] },
      ],
    },
  ],
  size_options: [],
  alternatives: [],
  is_swappable: true,
  allow_finish_customization: true,
};

const alternative: ViewingRoomChoice = {
  ...slot,
  id: "alt-1",
  product_name: "LOU Armchair",
  retail_price: 4800,
  retail_price_from: true,
};

describe("Private Viewing Room French localization", () => {
  it("renders proposal confirmation preview in French while keeping names, finishes, and amounts intact", () => {
    renderWithLanguage(
      "fr",
      <ViewingRoomProposalPreview
        open
        onOpenChange={() => {}}
        tierName="Bespoke"
        residence="Canaletto Penthouse"
        developer="Cipriani Residences Miami"
        currency="USD"
        slots={[slot]}
        choices={{ [slot.id]: alternative }}
        total={9600}
        busy={false}
        locked={false}
        feedback=""
        clientName="M. Laurent"
        projectNotes="Livraison automne"
        onClientNameChange={() => {}}
        onProjectNotesChange={() => {}}
        onConfirm={() => {}}
      />,
    );

    expect(screen.getByText("Aperçu de la proposition")).toBeTruthy();
    expect(screen.getByText("Collection Bespoke")).toBeTruthy();
    expect(screen.getByText("Préparé pour M. Laurent")).toBeTruthy();
    expect(screen.getByLabelText("Nom du client (facultatif)")).toBeTruthy();
    expect(screen.getByLabelText("Notes du projet (facultatif)")).toBeTruthy();
    expect(screen.getByText("Remplacé depuis OUM Armchair")).toBeTruthy();
    expect(screen.getByText(/L 85 × P 90 × H 74 cm · Délai · 14 semaines/)).toBeTruthy();
    expect(screen.getByText("Revêtement:")).toBeTruthy();
    expect(screen.getByText("Structure / piètement:")).toBeTruthy();
    expect(screen.getByText(/Bouclé Écru/)).toBeTruthy();
    expect(screen.getByText(/Brushed Oak/)).toBeTruthy();
    expect(screen.getByText("Total actuel de la collection")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retour à la collection" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Verrouiller et télécharger la proposition" })).toBeTruthy();
    expect(screen.queryByText("Proposal Preview")).toBeNull();
    expect(screen.queryByText("Lock & Download Proposal")).toBeNull();
  });

  it("renders alternative request form and confirmation in French", async () => {
    renderWithLanguage(
      "fr",
      <ViewingRoomAlternativeRequest
        token="tok"
        packageId="pkg"
        piece={slot}
        residence="Canaletto Penthouse"
        developer="Cipriani Residences Miami"
      />,
    );

    expect(screen.getByText("Explorer la collection correspondante")).toBeTruthy();
    expect(screen.getByLabelText("Demander une alternative / un devis")).toBeTruthy();
    expect(screen.getByRole("button", { name: "verify" }).getAttribute("data-turnstile-lang")).toBe("fr");

    fireEvent.change(screen.getByLabelText("Demander une alternative / un devis"), { target: { value: "Version noyer" } });
    fireEvent.change(screen.getByLabelText("Votre nom"), { target: { value: "Claire" } });
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "claire@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "verify" }));
    fireEvent.click(screen.getByRole("button", { name: "Envoyer la demande" }));

    expect(await screen.findByText("Demande envoyée")).toBeTruthy();
    expect(screen.getByText("Votre conseiller a été informé avec la pièce sélectionnée et les détails de votre demande.")).toBeTruthy();
    expect(screen.getByText("OUM Armchair")).toBeTruthy();
    expect(screen.getByText("Canaletto Penthouse")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Envoyer une autre demande" })).toBeTruthy();
  });

  it("renders axis finish controls, curated alternatives dock, swap notice, access gate errors, and collection card in French", async () => {
    renderWithLanguage(
      "fr",
      <>
        <ViewingRoomAxisFinishes slot={slot} draft={slot} disabled={false} onChange={() => {}} />
        <ResidenceCuratedAlternativesDock
          slot={slot}
          selectedPiece={slot}
          alternatives={[alternative]}
          currency="USD"
          onSwapPiece={() => {}}
          onInspectPiece={() => {}}
          onClose={() => {}}
        />
        <ViewingRoomSwapNotice />
        <ViewingRoomCollectionCard
          token="tok"
          collection={{ id: "pkg-1", tier_name: "Bespoke", package_price: 240000, currency: "USD", description: "", lead_time_weeks: 16 }}
          onSelect={() => {}}
        />
        <ViewingRoomAccessGate locator="cipriani" returnTo={null} magicFailed={false} onUnlocked={async () => {}} />
      </>,
    );

    expect(screen.getByText("Revêtement d’assise")).toBeTruthy();
    expect(screen.getByText("Revêtement de dossier")).toBeTruthy();
    expect(screen.getByText("Finition de la structure")).toBeTruthy();
    expect(screen.getByText("ALTERNATIVES SÉLECTIONNÉES · OUM Armchair")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remplacer" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sélectionné" })).toBeTruthy();
    expect(screen.getByText("Les options de remplacement s’actualisent au chargement de la page")).toBeTruthy();
    expect(screen.getByText("Une expression singulière de la résidence, faisant dialoguer pièces de collection et finitions d’exception.")).toBeTruthy();
    expect(screen.getByText(/16 semaines/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Code d’accès privé"), { target: { value: "BAD-CODE" } });
    fireEvent.click(screen.getByRole("button", { name: "Entrer dans l’espace de présentation" }));
    expect(await screen.findByText("Ce code d’accès n’est pas valide pour ce salon de présentation. Vérifiez votre e-mail d’invitation ou demandez un nouveau code ci-dessous.")).toBeTruthy();
  });

  it("renders Stage 3 selection controls and proposal confirmation flow in French", async () => {
    renderWithLanguage(
      "fr",
      <ViewingRoomExperience
        token="tok"
        packageId="pkg-1"
        tierName="Bespoke"
        baseTotal={8400}
        currency="USD"
        residence="Canaletto Penthouse"
        developer="Cipriani Residences Miami"
        onTotal={() => {}}
      />,
    );

    expect(await screen.findByText("Collection Résidence sélectionnée · 2 pièces")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remplacer la pièce — OUM Armchair" })).toBeTruthy();
    expect(screen.getByLabelText("Diminuer la quantité pour OUM Armchair")).toBeTruthy();
    expect(screen.getByLabelText("Augmenter la quantité pour OUM Armchair")).toBeTruthy();
    expect(screen.getByText("2 × US$ 4,200.00 l’unité")).toBeTruthy();
    expect(screen.getByText("Délai · 14 semaines")).toBeTruthy();
    expect(screen.getByText("Total de la collection")).toBeTruthy();

    fireEvent.click(screen.getByLabelText("Matériaux et finitions pour OUM Armchair"));
    expect(await screen.findByText("Bibliothèque de matériaux et finitions")).toBeTruthy();
    expect(screen.getByRole("button", { name: "METTRE À JOUR LA SÉLECTION" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "METTRE À JOUR LA SÉLECTION" }));

    fireEvent.click(screen.getByRole("button", { name: "Vérifier et verrouiller la proposition" }));
    expect(await screen.findByText("Aperçu de la proposition")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Verrouiller et télécharger la proposition" })).toBeTruthy();
  });

  it("generates French proposal PDF HTML only when requested while keeping English default and preserving names/prices", async () => {
    class MockImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      naturalWidth = 100;
      naturalHeight = 100;
      crossOrigin = "";
      set src(_value: string) { queueMicrotask(() => this.onload?.()); }
    }
    vi.stubGlobal("Image", MockImage);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { status: 200 })));
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,AAAA");
    const snap = { package: "Bespoke", currency: "USD", total: 8400, items: [slot] };

    const frHtml = await viewingRoomProposalHtml(snap, "Canaletto Penthouse", "Cipriani Residences Miami", {
      language: "fr",
      specs: "3 Bed · 2,640 sq ft",
      clientName: "M. Laurent",
      projectNotes: "Livraison prévue en mai",
    });
    expect(frHtml).toContain('lang="fr"');
    expect(frHtml).toContain("PRÉSENTATION CLIENT PRIVÉE");
    expect(frHtml).toContain("TOTAL DE LA COLLECTION CONFIGURÉE");
    expect(frHtml).toContain("3 chambres · 2,640 sq ft");
    expect(frHtml).toContain("14 semaines");
    expect(frHtml).toContain("Quantité · 2 · US$ 4,200.00 l’unité");
    expect(frHtml).toContain("LIVRAISON ET INSTALLATION CLÉS EN MAIN");
    expect(frHtml).toContain("OUM Armchair");
    expect(frHtml).toContain("Christophe Delcourt");
    expect(frHtml).toContain("Bouclé Écru");
    expect(frHtml).toContain("US$ 8,400.00");
    expect(frHtml).not.toContain("PRIVATE CLIENT PRESENTATION");

    const enHtml = await viewingRoomProposalHtml(snap, "Canaletto Penthouse", "Cipriani Residences Miami", {
      specs: "3 Bed · 2,640 sq ft",
    });
    expect(enHtml).toContain('lang="en"');
    expect(enHtml).toContain("PRIVATE CLIENT PRESENTATION");
    expect(enHtml).toContain("14 weeks");
  });

  it("localizes Select Your finish labels and sample layout specs in French while keeping English unchanged", () => {
    expect(translateViewingRoomFinishLabel("fr", "Select Your Upholstery")).toBe("Revêtement");
    expect(translateViewingRoomFinishLabel("fr", "Select Your Base Finish")).toBe("Finition du piètement");
    expect(translateViewingRoomFinishLabel("en", "Select Your Base Finish")).toBe("Select Your Base Finish");
    expect(translateViewingRoomSpecs("fr", "Sample layout · Residence 03 reference plan")).toBe("Plan type · Plan de référence Résidence 03");
    expect(translateViewingRoomSpecs("en", "Sample layout · Residence 03 reference plan")).toBe("Sample layout · Residence 03 reference plan");
  });
});