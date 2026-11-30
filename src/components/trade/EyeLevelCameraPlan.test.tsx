import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EyeLevelCameraPlan } from "./EyeLevelCameraPlan";

vi.mock("@/lib/roomZone", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/roomZone")>();
  return {
    ...actual,
    cropRoomPlan: vi.fn(async () => new Blob(["crop"], { type: "image/png" })),
  };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("EyeLevelCameraPlan flooring material selector", () => {
  it("defaults to Large-Format Cream Marble / Travertine Slabs and lets admins switch to Warm Oak Plank or Herringbone Parquet", async () => {
    const onFlooringMaterialChange = vi.fn();

    render(
      <EyeLevelCameraPlan
        imageUrl="https://example.com/plan.png"
        camera={{ position: { x: 67, y: 80 }, target: { x: 52, y: 80 } }}
        onChange={vi.fn()}
        disabled={false}
        sightlineCues={{
          left: "Curved floor-to-ceiling terrace glass windows",
          ahead: "Open dining zone & solid far plaster wall",
          right: "Open-plan Italian kitchen island and cabinetry",
        }}
        onSightlineCuesChange={vi.fn()}
        onFlooringMaterialChange={onFlooringMaterialChange}
      />,
    );

    const trigger = screen.getByLabelText("Flooring Material");
    expect(trigger).toHaveTextContent("Large-Format Cream Marble / Travertine Slabs");

    fireEvent.click(trigger);
    expect(await screen.findByRole("option", { name: "Large-Format Cream Marble / Travertine Slabs" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Warm Oak Plank" })).toBeInTheDocument();
    const herringbone = screen.getByRole("option", { name: "Herringbone Parquet" });
    fireEvent.click(herringbone);
    expect(onFlooringMaterialChange).toHaveBeenCalledWith("herringbone_parquet");
  });
});