import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import RecentEyeLevelShellsPicker from "./RecentEyeLevelShellsPicker";
import type { RecentEyeLevelShell } from "@/lib/recentEyeLevelShells";

afterEach(cleanup);

const shells: RecentEyeLevelShell[] = [
  { url: "https://example.com/shell-newest.png", createdAt: "2026-11-30T00:05:11Z", direction: "original" },
  { url: "https://example.com/shell-reverse.png", createdAt: "2026-11-29T23:49:08Z", direction: "reverse" },
];

describe("RecentEyeLevelShellsPicker", () => {
  it("shows recent shells newest-first, marks the active shell, and lets the user apply another shell", () => {
    const onSelect = vi.fn();
    render(
      <RecentEyeLevelShellsPicker
        localShells={shells}
        activeShellUrl="https://example.com/shell-newest.png?token=signed"
        canListStored={false}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByText("Recent generated shells (2)")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button").filter(b => b.querySelector("img"));
    expect(buttons).toHaveLength(2);
    expect(buttons[0]).toBeDisabled();
    expect(buttons[1]).toBeEnabled();
    expect(screen.getByText("180°")).toBeInTheDocument();

    fireEvent.click(buttons[1]!);
    expect(onSelect).toHaveBeenCalledOnce();
    expect(onSelect).toHaveBeenCalledWith(shells[1]);
  });
});