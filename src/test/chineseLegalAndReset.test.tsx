import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PublicLanguageContext } from "@/contexts/PublicLanguageValue";
import { translatePublicText } from "@/lib/publicLanguage";
import type { PublicLanguage } from "@/lib/publicLanguage";
import TermsOfService from "@/pages/TermsOfService";
import PrivacyPolicy from "@/pages/PrivacyPolicy";
import ResetPassword from "@/pages/ResetPassword";

vi.mock("react-helmet-async", () => ({ Helmet: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/lib/router-compat", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
  useNavigate: () => vi.fn(),
  useSearchParams: () => [new URLSearchParams(), vi.fn()],
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { onAuthStateChange: (callback: (event: string) => void) => {
      callback("SIGNED_IN");
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    } },
    functions: { invoke: vi.fn() },
  },
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

afterEach(cleanup);

function renderLanguage(child: React.ReactNode, language: PublicLanguage) {
  return render(
    <PublicLanguageContext.Provider value={{ language, homePath: language === "zh-CN" ? "/zh" : "/", setLanguage: () => {}, t: (source) => translatePublicText(language, source) }}>
      {child}
    </PublicLanguageContext.Provider>,
  );
}

describe("Chinese legal and password-reset coverage", () => {
  it("renders the complete Chinese Terms page while preserving the English original", () => {
    const { unmount } = renderLanguage(<TermsOfService />, "zh-CN");
    expect(screen.getByRole("heading", { name: "服务条款" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "9. 适用法律" })).toBeTruthy();
    expect(screen.getByText(/新加坡共和国法律/)).toBeTruthy();
    unmount();
    renderLanguage(<TermsOfService />, "en");
    expect(screen.getByRole("heading", { name: "Terms of Service" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "9. Governing Law" })).toBeTruthy();
  });

  it("renders Chinese privacy disclosures and the embedded data-rights form", () => {
    renderLanguage(<PrivacyPolicy />, "zh-CN");
    expect(screen.getByRole("heading", { name: "Maison Affluency — 隐私与 Cookie 政策" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "2. 精细化 Cookie 与跟踪机制" })).toBeTruthy();
    expect(screen.getByText("Lovable 分析")).toBeTruthy();
    expect(screen.getByText("行使您的数据权利")).toBeTruthy();
    expect(screen.getByLabelText("您的电子邮箱地址")).toBeTruthy();
    expect(screen.getByRole("button", { name: "提交请求" })).toBeTruthy();
  });

  it("renders Chinese invalid-link recovery and translates every reset validation message", async () => {
    renderLanguage(<ResetPassword />, "zh-CN");
    expect(await screen.findByRole("heading", { name: "链接无效或已过期" })).toBeTruthy();
    expect(screen.getByText("此密码重置链接已失效。请申请新的重置链接。")).toBeTruthy();
    const messages = [
      "Passwords don't match", "Password must be at least 8 characters", "Reset Failed",
      "Please request a new password reset link and try again.", "Password updated",
      "You can now sign in with your new password.", "Updating...", "Update Password",
    ];
    for (const message of messages) expect(translatePublicText("zh-CN", message)).not.toBe(message);
    expect(translatePublicText("en", "Password updated")).toBe("Password updated");
  });
});
