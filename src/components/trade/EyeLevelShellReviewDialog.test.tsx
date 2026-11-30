import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import EyeLevelShellReviewDialog, { canApproveShellCandidate, type EyeLevelShellCandidate } from "./EyeLevelShellReviewDialog";

const passedCandidate: EyeLevelShellCandidate = {
  url: "https://example.com/first-shell.png",
  shellKey: "crop-and-camera",
  attempt: 1,
  retryFeedback: null,
  sightlineCues: {
    left: "Curved floor-to-ceiling terrace glass windows",
    ahead: "Open dining zone & solid far plaster wall",
    right: "Open-plan Italian kitchen island and cabinetry",
  },
  check: {
    passed: true,
    violations: [],
    report: {
      architectureMatchesCrop: true,
      cameraDirectionMatches: true,
      leftSideMatches: true,
      aheadMatches: true,
      rightSideMatches: true,
      onlyDrawnOpenings: true,
      noInventedColumns: true,
      curvedGlazingMatches: true,
      fixedKitchenMatchesPlan: true,
      emptyOfMovableFurniture: true,
      observedLayout: "Curved terrace glazing left, solid plaster wall ahead, kitchen island right, bare oak floor.",
      summary: "Empty room matches the cropped plan and sightlines.",
    },
  },
};

const failedCandidate: EyeLevelShellCandidate = {
  ...passedCandidate,
  retryFeedback: "Correct the architecture.",
  check: {
    passed: false,
    violations: [
      { code: "wrong_sightline", message: "The left, ahead, or right architecture does not match the marked sightline." },
      { code: "invented_openings", message: "The render adds or moves windows, doors, doorways, corridors, balcony openings, or glazing not supported by the crop and sightline inputs." },
      { code: "invented_columns", message: "The render adds freestanding columns, pillars, or posts not present in the cropped room plan." },
      { code: "straightened_curve", message: "The interior bay window is straight, jogged, or curves the wrong way instead of matching the curved glazing bay in the plan and sightlines." },
      { code: "kitchen_mismatch", message: "Fixed kitchen cabinetry or the island is missing, moved, or invented." },
    ],
    report: {
      architectureMatchesCrop: true,
      cameraDirectionMatches: true,
      leftSideMatches: false,
      aheadMatches: true,
      rightSideMatches: true,
      onlyDrawnOpenings: false,
      noInventedColumns: false,
      curvedGlazingMatches: false,
      fixedKitchenMatchesPlan: false,
      emptyOfMovableFurniture: true,
      observedLayout: "Straight windows on the left, dark doorway at the far end, no kitchen island on the right.",
      summary: "Glazing is flattened, an end-wall corridor was invented, and the kitchen island is missing.",
    },
  },
};

afterEach(cleanup);

function renderDialog(overrides: Partial<Parameters<typeof EyeLevelShellReviewDialog>[0]> = {}) {
  const props = {
    candidate: passedCandidate,
    generating: false,
    error: null,
    onApprove: vi.fn(),
    onRetry: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<EyeLevelShellReviewDialog {...props} />);
  return props;
}

describe("Eye-level shell candidate review", () => {
  it("approves a passing shell only on explicit confirmation", () => {
    const props = renderDialog();
    expect(canApproveShellCandidate(passedCandidate)).toBe(true);
    expect(screen.getByRole("img", { name: "Generated eye-level shell, attempt 1" })).toHaveAttribute("src", passedCandidate.url);
    expect(props.onApprove).not.toHaveBeenCalled();
    const approveButton = screen.getByRole("button", { name: "Use This Shell" });
    expect(approveButton).toBeEnabled();
    fireEvent.click(approveButton);
    expect(props.onApprove).toHaveBeenCalledOnce();
    expect(props.onRetry).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Discard Preview" }));
    expect(props.onClose).toHaveBeenCalledOnce();
  });

  it("labels a reverse candidate without weakening its approval gate", () => {
    const candidate = { ...passedCandidate, direction: "reverse" as const, camera: { position: { x: 50, y: 70 }, target: { x: 50, y: 30 } } };
    renderDialog({ candidate });
    expect(screen.getByText("Review 180° reverse shell · Attempt 1")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Reverse eye-level shell, attempt 1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use This Shell" })).toBeEnabled();
  });

  it("blocks using a failed shell and lists only the layout details that need another attempt", () => {
    const props = renderDialog({ candidate: failedCandidate });
    expect(canApproveShellCandidate(failedCandidate)).toBe(false);
    const approveButton = screen.getByRole("button", { name: "Use This Shell" });
    expect(approveButton).toBeDisabled();
    fireEvent.click(approveButton);
    expect(props.onApprove).not.toHaveBeenCalled();

    expect(screen.getByText("Layout details that need another attempt")).toBeInTheDocument();
    expect(screen.getByText("Left of camera:")).toBeInTheDocument();
    expect(screen.getByText(/Curved floor-to-ceiling terrace glass windows/)).toBeInTheDocument();
    expect(screen.getByText("Windows, doors & openings:")).toBeInTheDocument();
    expect(screen.getByText("Columns & pillars:")).toBeInTheDocument();
    expect(screen.getByText("Curved bay window:")).toBeInTheDocument();
    expect(screen.getByText("Fixed kitchen cabinetry & island:")).toBeInTheDocument();
    expect(screen.queryByText("Right of camera:")).not.toBeInTheDocument();
    expect(screen.queryByText("Empty room:")).not.toBeInTheDocument();
    expect(screen.getByText(/Straight windows on the left, dark doorway at the far end/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Request Another Attempt" }));
    expect(props.onRetry).toHaveBeenCalledOnce();
    expect(props.onApprove).not.toHaveBeenCalled();
  });

  it("blocks using a shell when the automatic room-match check is missing or could not run", () => {
    const missingCheck: EyeLevelShellCandidate = { ...passedCandidate, check: null };
    expect(canApproveShellCandidate(missingCheck)).toBe(false);
    renderDialog({ candidate: missingCheck });
    expect(screen.getByRole("button", { name: "Use This Shell" })).toBeDisabled();
    expect(screen.getByText(/No room-match result was returned/)).toBeInTheDocument();

    cleanup();
    const inspectionError: EyeLevelShellCandidate = {
      ...passedCandidate,
      check: {
        passed: false,
        report: null,
        violations: [{ code: "inspection_failed", message: "Automated architecture checks could not confirm this shell." }],
      },
    };
    renderDialog({ candidate: inspectionError });
    expect(screen.getByRole("button", { name: "Use This Shell" })).toBeDisabled();
    expect(screen.getByText("Automated architecture checks could not confirm this shell.")).toBeInTheDocument();
  });
});
