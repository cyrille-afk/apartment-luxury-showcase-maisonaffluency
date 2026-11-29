import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import EyeLevelShellReviewDialog, { type EyeLevelShellCandidate } from "./EyeLevelShellReviewDialog";

const candidate: EyeLevelShellCandidate = {
  url: "https://example.com/first-shell.png",
  shellKey: "crop-and-camera",
  attempt: 1,
  retryFeedback: "Correct the architecture.",
  check: {
    passed: false,
    report: null,
    violations: [{ code: "wrong_room", message: "The generated room does not match the cropped plan’s architecture." }],
  },
};

afterEach(cleanup);

function renderDialog(overrides: Partial<Parameters<typeof EyeLevelShellReviewDialog>[0]> = {}) {
  const props = {
    candidate,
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
  it("shows the first generated image and approves it only on explicit confirmation", () => {
    const props = renderDialog();
    expect(screen.getByRole("img", { name: "Generated eye-level shell, attempt 1" })).toHaveAttribute("src", candidate.url);
    expect(props.onApprove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Use This Shell" }));
    expect(props.onApprove).toHaveBeenCalledOnce();
    expect(props.onRetry).not.toHaveBeenCalled();
  });

  it("requests another attempt without approving the displayed candidate", () => {
    const props = renderDialog();
    fireEvent.click(screen.getByRole("button", { name: "Request Another Attempt" }));
    expect(props.onRetry).toHaveBeenCalledOnce();
    expect(props.onApprove).not.toHaveBeenCalled();
  });

  it("keeps a failed automated review available for manual approval", () => {
    renderDialog();
    expect(screen.getByText("The generated room does not match the cropped plan’s architecture.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use This Shell" })).toBeEnabled();
  });
});
