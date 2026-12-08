import { StrictMode, type ReactNode } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DataRightsRequest from "./DataRightsRequest";
import { PublicLanguageProvider } from "@/contexts/PublicLanguageContext";
import { PUBLIC_LANGUAGE_STORAGE_KEY } from "@/lib/publicLanguage";

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(), success: vi.fn(), error: vi.fn(), setParams: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: mocks.invoke } } }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));
vi.mock("react-helmet-async", () => ({ Helmet: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock("@/lib/localizedHeadMirror", () => ({ mirrorLocalizedHead: vi.fn() }));
vi.mock("@/lib/router-compat", () => ({
  useLocation: () => ({ pathname: "/privacy" }),
  useSearchParams: () => [new URLSearchParams("dsar=request-id&token=test-token&keep=yes"), mocks.setParams],
}));

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });
afterEach(cleanup);

describe("privacy confirmation is consumed once", () => {
  it.each([
    ["en", "Request confirmed. We will respond within 30 days.", "Your request is confirmed and recorded. Our compliance desk will respond within 30 days."],
    ["fr", "Demande confirmée. Nous vous répondrons dans un délai de 30 jours.", "Votre demande est confirmée et enregistrée. Notre service de conformité vous répondra dans un délai de 30 jours."],
    ["zh-CN", "请求已确认。我们将在 30 天内回复。", "您的请求已确认并记录。我们的合规团队将在 30 天内回复。"],
  ])("%s hydration and effect replay send one request and one localized confirmation", async (language, toast, message) => {
    let finish!: (value: unknown) => void;
    mocks.invoke.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    localStorage.setItem(PUBLIC_LANGUAGE_STORAGE_KEY, language);
    render(<StrictMode><PublicLanguageProvider><DataRightsRequest /></PublicLanguageProvider></StrictMode>);
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(mocks.invoke).toHaveBeenCalledWith("data-subject-request", { body: { action: "verify", id: "request-id", token: "test-token" } });
    await act(async () => { finish({ data: { status: "verified" }, error: null }); });
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith(toast);
    expect(mocks.error).not.toHaveBeenCalled();
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(mocks.setParams).toHaveBeenCalledTimes(1);
    expect(mocks.setParams.mock.calls[0]?.[0].toString()).toBe("keep=yes");
  });

  it("shows one localized rejection without retrying an invalid link", async () => {
    let finish!: (value: unknown) => void;
    mocks.invoke.mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    localStorage.setItem(PUBLIC_LANGUAGE_STORAGE_KEY, "fr");
    render(<StrictMode><PublicLanguageProvider><DataRightsRequest /></PublicLanguageProvider></StrictMode>);
    await act(async () => { finish({ data: { error: "Invalid link" }, error: null }); });
    expect(mocks.invoke).toHaveBeenCalledTimes(1);
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith("Ce lien de confirmation n’est plus valide.");
    expect(mocks.success).not.toHaveBeenCalled();
  });
});