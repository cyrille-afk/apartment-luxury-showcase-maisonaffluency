import { StrictMode } from "react";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CookieConsent from "./CookieConsent";
import {
  ALLOW_ALL, DENY_ALL, CONSENT_POLICY_VERSION, CONSENT_STORAGE_KEY,
  needsConsentPrompt, type ConsentRecord,
} from "@/lib/consent/consentStore";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: vi.fn().mockResolvedValue({ data: null, error: null }) } },
}));

beforeEach(() => {
  localStorage.clear();
  for (const cookie of document.cookie.split(";")) {
    document.cookie = `${cookie.split("=")[0]?.trim()}=; Max-Age=0; Path=/`;
  }
  window.history.replaceState(null, "", "/");
});
afterEach(cleanup);

const savedChoice = (scopes: ConsentRecord["scopes"], method: ConsentRecord["method"], decidedAt = new Date().toISOString()) => {
  localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify({
    scopes, method, decidedAt, subjectId: "test", policyVersion: CONSENT_POLICY_VERSION,
  }));
};

describe("initial cookie consent", () => {
  it("shows immediately through StrictMode replay on a fresh visit", () => {
    render(<StrictMode><CookieConsent /></StrictMode>);
    expect(screen.getByRole("dialog", { name: "Cookie preferences" })).toBeInTheDocument();
  });

  it("keeps unanswered eligibility true on repeated reads and ignores legacy preview suppression", () => {
    localStorage.setItem("ma_consent_prompt_suppress_until", String(Date.now() + 604800000));
    expect(needsConsentPrompt()).toBe(true);
    expect(needsConsentPrompt()).toBe(true);
    expect(localStorage.getItem(CONSENT_STORAGE_KEY)).toBeNull();
  });

  it.each([
    [ALLOW_ALL, "accept_all"], [DENY_ALL, "reject_all"],
  ] as const)("preserves a valid %s choice without prompting", (scopes, method) => {
    savedChoice(scopes, method);
    render(<StrictMode><CookieConsent /></StrictMode>);
    expect(screen.queryByRole("dialog", { name: "Cookie preferences" })).not.toBeInTheDocument();
    expect(needsConsentPrompt()).toBe(false);
  });

  it("asks again after a choice expires", () => {
    savedChoice(ALLOW_ALL, "accept_all", new Date(Date.now() - 181 * 86400000).toISOString());
    render(<CookieConsent />);
    expect(screen.getByRole("dialog", { name: "Cookie preferences" })).toBeInTheDocument();
  });

  it("does not defer a fresh mobile designer visit behind the hero", () => {
    window.history.replaceState(null, "", "/designers");
    render(<StrictMode><CookieConsent /></StrictMode>);
    expect(screen.getByRole("dialog", { name: "Cookie preferences" })).toBeInTheDocument();
  });

  it("allows saved choices to be reviewed without clearing them", () => {
    savedChoice(DENY_ALL, "reject_all");
    render(<CookieConsent />);
    fireEvent(window, new Event("ma-open-consent"));
    expect(screen.getByRole("dialog", { name: "Cookie preferences" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save choices" })).toBeInTheDocument();
    expect(needsConsentPrompt()).toBe(false);
  });

  it("does not render a floating reopen control with a saved choice", () => {
    window.history.replaceState(null, "", "/trade/gallery/achille-salvagni-atelier");
    savedChoice(DENY_ALL, "reject_all");
    render(<CookieConsent />);
    expect(screen.queryByRole("button", { name: "Cookie Settings" })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Cookie preferences" })).not.toBeInTheDocument();
    expect(needsConsentPrompt()).toBe(false);
  });

  it.each([
    ["Reject all", "reject_all", DENY_ALL],
    ["Accept all", "accept_all", ALLOW_ALL],
    ["Save choices", "custom", { ...DENY_ALL, functional: true }],
  ] as const)("saves %s immediately and stays dismissed after remount", (action, method, scopes) => {
    const mounted = render(<CookieConsent />);
    if (action === "Save choices") {
      fireEvent.click(screen.getByRole("button", { name: "Manage preferences" }));
      fireEvent.click(screen.getByRole("checkbox", { name: /Functional/ }));
    }
    fireEvent.click(screen.getByRole("button", { name: action }));
    expect(JSON.parse(localStorage.getItem(CONSENT_STORAGE_KEY)!)).toMatchObject({ method, scopes });
    expect(screen.queryByRole("dialog", { name: "Cookie preferences" })).not.toBeInTheDocument();
    mounted.unmount();
    render(<StrictMode><CookieConsent /></StrictMode>);
    expect(screen.queryByRole("dialog", { name: "Cookie preferences" })).not.toBeInTheDocument();
    expect(needsConsentPrompt()).toBe(false);
  });

  it("reveals unanswered consent when leaving the mobile preview overlay", () => {
    document.documentElement.dataset.mobilePreviewOpen = "1";
    render(<CookieConsent />);
    expect(screen.queryByRole("dialog", { name: "Cookie preferences" })).not.toBeInTheDocument();
    delete document.documentElement.dataset.mobilePreviewOpen;
    fireEvent(window, new Event("mobile-preview-open-change"));
    expect(screen.getByRole("dialog", { name: "Cookie preferences" })).toBeInTheDocument();
  });
});