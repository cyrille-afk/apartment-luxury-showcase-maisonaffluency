import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import ProposalPreflightDialog from "./ProposalPreflightDialog";

vi.mock("@/lib/roomZone", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/roomZone")>();
  return {
    ...actual,
    cropRoomPlan: vi.fn(async () => new Blob(["crop"], { type: "image/png" })),
  };
});

vi.mock("./PrivateTradeImage", () => ({
  default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => <img src={src} alt={alt} className={className} />,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ProposalPreflightDialog reverse shell mode", () => {
  it("locks the approved master room as IMAGE 1 and lets the user review and edit 180° sightlines before generating", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:reverse-crop");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const onSightlineCuesChange = vi.fn();
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <ProposalPreflightDialog
        mode="reverse_shell"
        eyeLevel
        planUrl="https://example.com/plan.png"
        shellUrl={null}
        suppliedShell={false}
        reverseMasterUrl="https://example.com/ref2-proposal.png"
        reverseMasterFurnished
        zone={{ x: 48, y: 60, width: 38, height: 38, room_name: "Living Room", room_type: "living_room" }}
        camera={{ position: { x: 67, y: 80 }, target: { x: 52, y: 80 } }}
        sightlineCues={{
          left: "Curved floor-to-ceiling terrace glass windows",
          ahead: "Open dining zone & solid far plaster wall",
          right: "Open-plan Italian kitchen island and cabinetry",
        }}
        onSightlineCuesChange={onSightlineCuesChange}
        products={[]}
        activeProducts={[]}
        quality="standard"
        warning={null}
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText(/180° Reverse Eye-Level Shell/)).toBeInTheDocument();
    expect(screen.getByText("Approved master room (locked as IMAGE 1)")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Approved master room being reversed 180 degrees" })).toHaveAttribute(
      "src",
      "https://example.com/ref2-proposal.png",
    );
    expect(screen.getByText(/Staged furniture in this image will be stripped/)).toBeInTheDocument();

    const aheadInput = screen.getByLabelText("Straight ahead");
    fireEvent.change(aheadInput, { target: { value: "Open dining zone & solid plaster end wall" } });
    expect(onSightlineCuesChange).toHaveBeenCalledWith({
      left: "Curved floor-to-ceiling terrace glass windows",
      ahead: "Open dining zone & solid plaster end wall",
      right: "Open-plan Italian kitchen island and cabinetry",
    });

    const confirmButton = await screen.findByRole("button", { name: "Generate 180° Reverse View" });
    expect(confirmButton).toBeEnabled();
    fireEvent.click(confirmButton);
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("shows the selected flooring material and 3D axonometric material reference in shell preflight", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:shell-crop");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});

    render(
      <ProposalPreflightDialog
        mode="shell"
        eyeLevel
        planUrl="https://example.com/plan.png"
        shellUrl={null}
        suppliedShell={false}
        zone={{ x: 48, y: 60, width: 38, height: 38, room_name: "Living Room", room_type: "living_room" }}
        camera={{ position: { x: 67, y: 80 }, target: { x: 52, y: 80 } }}
        sightlineCues={{
          left: "Curved floor-to-ceiling terrace glass windows",
          ahead: "Open dining zone & solid far plaster wall",
          right: "Open-plan Italian kitchen island and cabinetry",
        }}
        flooringMaterial="cream_marble_travertine"
        materialReferenceUrl="https://example.com/axo-3d.png"
        products={[]}
        activeProducts={[]}
        quality="standard"
        warning={null}
        onClose={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );

    expect(screen.getByText("Large-Format Cream Marble / Travertine Slabs")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "3D axonometric material reference" })).toHaveAttribute(
      "src",
      "https://example.com/axo-3d.png",
    );
    expect(await screen.findByRole("button", { name: "Generate Eye-Level Shell" })).toBeEnabled();
  });
});