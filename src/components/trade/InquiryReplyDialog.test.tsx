import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { InquiryReplyDialog } from "./InquiryReplyDialog";

vi.mock("@/components/FrenchText", () => ({ FrenchText: ({ text }: { text: string }) => text, useFrenchCopy: () => (text: string) => text }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "admin" } }) }));
vi.mock("@tanstack/react-query", () => ({ useQuery: () => ({ data: [] }), useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() } } }));

const inquiry = { id: "request-1", name: "Sean", email: "sean@example.com", subject: "Quote request", product_name: "Angelo M/R Dining Table" };
const storageKey = "ma-inquiry-reply:admin:request-1";
afterEach(() => { cleanup(); sessionStorage.clear(); });

it("starts with an editable product-specific suggestion and preserves edits on reopening", () => {
  const view = render(<InquiryReplyDialog inquiry={inquiry} onClose={vi.fn()} />);
  expect((screen.getByLabelText("Your reply") as HTMLTextAreaElement).value).toContain("Angelo M/R Dining Table");
  fireEvent.change(screen.getByLabelText("Your reply"), { target: { value: "My own response" } });
  view.unmount();
  render(<InquiryReplyDialog inquiry={inquiry} onClose={vi.fn()} />);
  expect(screen.getByLabelText("Your reply")).toHaveValue("My own response");
});

it("preserves an intentionally blank saved reply", () => {
  sessionStorage.setItem(storageKey, JSON.stringify({ body: "" }));
  render(<InquiryReplyDialog inquiry={inquiry} onClose={vi.fn()} />);
  expect(screen.getByLabelText("Your reply")).toHaveValue("");
  expect(screen.getByRole("button", { name: "Send reply" })).toBeDisabled();
});

it("uses a general suggestion when no product is recorded", () => {
  render(<InquiryReplyDialog inquiry={{ ...inquiry, product_name: null }} onClose={vi.fn()} />);
  expect((screen.getByLabelText("Your reply") as HTMLTextAreaElement).value).toContain("Could you share any further details");
});