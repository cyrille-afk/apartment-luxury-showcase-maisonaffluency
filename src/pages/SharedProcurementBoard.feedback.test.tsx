import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn(), legacySlug: vi.fn(), params: { projectSlug: "project", boardSlug: "board", token: "" }, comments: [] as { id: string; comment: string; created_at: string }[], glbs: [] as { glb_url: string }[], variants: [{ top: "Marble", base: "Bronze" }] as { top: string; base: string }[] }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/privateBoardAccess.functions", () => ({ legacyBoardLinkSlug: mocks.legacySlug }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc, functions: { invoke: mocks.invoke } } }));
const navigateMock = vi.fn();
vi.mock("@/lib/router-compat", () => ({ useParams: () => mocks.params, useNavigate: () => navigateMock }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "client" } }) }));
vi.mock("react-helmet-async", () => ({ Helmet: () => null }));
vi.mock("@/hooks/use-toast", () => ({ toast: vi.fn() }));
vi.mock("@/components/trade/procurement/FinishesDrawer", () => ({ default: ({ open, productName }: { open: boolean; productName: string }) => open ? <div role="dialog" aria-label={productName} /> : null, resolveFinishFrom: vi.fn() }));
vi.mock("@/components/trade/procurement/ProcurementBoardPanel", () => ({ FinishChips: () => null }));
vi.mock("@/components/trade/visualiser/SharedVisualiserScene", () => ({ default: () => null }));
vi.mock("@/components/trade/visualiser/WorkspacePresentation", () => ({ default: () => null }));
import SharedProcurementBoard from "./SharedProcurementBoard";

async function verifyVisit() {
  await screen.findByRole("button", { name: "Send Code" });
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "client@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Send Code" }));
  await screen.findByRole("button", { name: "Open Board" });
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Open Board" }));
}

describe("saved client board feedback", () => {
  beforeEach(() => {
    mocks.params = { projectSlug: "project", boardSlug: "board", token: "" };
    navigateMock.mockReset();
    mocks.legacySlug.mockResolvedValue("project/board");
    mocks.invoke.mockImplementation(async (_name: string, options: { body: { action: string } }) => ({ data: options.body.action === "verify" ? { token: "a".repeat(48) } : { ok: true }, error: null }));
    mocks.comments = [];
    mocks.glbs = [];
    mocks.variants = [{ top: "Marble", base: "Bronze" }];
    mocks.rpc.mockReset();
    mocks.rpc.mockImplementation(async (name: string, args: { _comment?: string }) => {
      if (name === "submit_board_feedback") {
        if (args._comment) mocks.comments.push({ id: "saved-comment", comment: args._comment, created_at: "2026-11-10T04:19:53Z" });
        return { error: null };
      }
      if (name === "get_shared_board") return { data: {
        board_title: "Man of Parts", studio_name: "Studio", project_name: null, role: "client", claimed: true, hide_maison_branding: true,
        items: [{ id: "madison", product_id: "table", product_name: "Madison Avenue Side Table", currency: "EUR", approval_status: "approved", my_reaction: "up", my_comments: [...mocks.comments] }],
      } };
      if (name === "get_shared_board_finishes") return { data: { table: { variants: mocks.variants, glbs: mocks.glbs, swatches: [], gallery_images: [], variant_image_map: {}, currency: "EUR", lead: null } } };
      return { data: null };
    });
  });
  afterEach(cleanup);
  it("offers finish details without advertising 3D when no model is attached", async () => {
    render(<SharedProcurementBoard />);
    await verifyVisit();
    await screen.findByRole("button", { name: "Details & Finishes for Madison Avenue Side Table" });
    expect(screen.queryByRole("button", { name: "View in 3D for Madison Avenue Side Table" })).toBeNull();
  });
  it("offers 3D inspection for an attached model even without finish variants", async () => {
    mocks.glbs = [{ glb_url: "https://example.com/table.glb" }];
    mocks.variants = [];
    render(<SharedProcurementBoard />);
    await verifyVisit();
    await screen.findByRole("button", { name: "View in 3D for Madison Avenue Side Table" });
  });
  it("opens inspection for a fixed-finish piece without alternative finishes or a model", async () => {
    mocks.variants = [];
    render(<SharedProcurementBoard />);
    await verifyVisit();
    fireEvent.click(await screen.findByRole("button", { name: "Details & Finishes for Madison Avenue Side Table" }));
    await screen.findByRole("dialog", { name: "Madison Avenue Side Table" });
    expect(screen.queryByRole("button", { name: "View in 3D for Madison Avenue Side Table" })).toBeNull();
  });
  it("does not treat an empty model address as an attached model", async () => {
    mocks.glbs = [{ glb_url: " " }];
    render(<SharedProcurementBoard />);
    await verifyVisit();
    await screen.findByRole("button", { name: "Details & Finishes for Madison Avenue Side Table" });
    expect(screen.queryByRole("button", { name: "View in 3D for Madison Avenue Side Table" })).toBeNull();
  });
  it("reads submitted comments back and preserves them when the client reopens the board", async () => {
    const view = render(<SharedProcurementBoard />);
    await verifyVisit();
    await screen.findByRole("heading", { name: "Madison Avenue Side Table" });
    fireEvent.click(screen.getByRole("button", { name: /^Comment$/ }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Keep my selected finishes" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/ }));
    await waitFor(() => expect(mocks.comments[0]?.comment).toBe("Keep my selected finishes"));
    await screen.findByText("Keep my selected finishes");
    view.unmount();
    render(<SharedProcurementBoard />);
    await verifyVisit();
    await screen.findByText("Keep my selected finishes");
    expect(mocks.rpc).toHaveBeenCalledWith("submit_board_feedback", expect.objectContaining({ _item_id: "madison", _comment: "Keep my selected finishes" }));
  });
  it("restores the saved approval and reaction on reopening", async () => {
    render(<SharedProcurementBoard />);
    await verifyVisit();
    await screen.findByRole("heading", { name: "Madison Avenue Side Table" });
    expect(screen.getByRole("button", { name: "Like" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("status").textContent).toBe("Approved");
  });
  it("tidies a client link address through app navigation, never a raw history swap", async () => {
    mocks.params = { projectSlug: "", boardSlug: "", token: "a".repeat(48) };
    const raw = vi.spyOn(window.history, "replaceState");
    render(<SharedProcurementBoard />);
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith("/shared/board/project/board", { replace: true }));
    expect(mocks.rpc).not.toHaveBeenCalledWith("get_shared_board", expect.anything());
    expect(raw).not.toHaveBeenCalled();
    raw.mockRestore();
  });
  it("keeps React-owned metadata attached when a white-label board opens and updates", async () => {
    const meta = document.createElement("meta");
    meta.name = "description"; meta.content = "Maison Affluency private board";
    document.head.appendChild(meta);
    render(<SharedProcurementBoard />);
    await verifyVisit();
    await screen.findByRole("heading", { name: "Madison Avenue Side Table" });
    fireEvent.click(screen.getByRole("button", { name: "Like" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("submit_board_feedback", expect.anything()));
    expect(document.head.contains(meta)).toBe(true);
    meta.remove();
  });
  it("ignores a previous visit's cookie and requires a new code after reopening", async () => {
    document.cookie = `ma_bs_project_board=${"a".repeat(48)}; Path=/`;
    const view = render(<SharedProcurementBoard />);
    await screen.findByRole("button", { name: "Send Code" });
    expect(mocks.rpc).not.toHaveBeenCalledWith("get_shared_board", expect.anything());
    await verifyVisit();
    await screen.findByRole("heading", { name: "Madison Avenue Side Table" });
    view.unmount();
    render(<SharedProcurementBoard />);
    await screen.findByRole("button", { name: "Send Code" });
    expect(screen.queryByRole("heading", { name: "Madison Avenue Side Table" })).toBeNull();
    document.cookie = "ma_bs_project_board=; Path=/; Max-Age=0";
  });
});
