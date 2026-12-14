import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { useHydrated } from "@tanstack/react-router";
import {
  ALLOW_ALL,
  DENY_ALL,
  CONSENT_EVENT,
  type ConsentScopes,
  bootstrapConsent,
  getScopes,
  needsConsentPrompt,
  saveConsent,
} from "@/lib/consent/consentStore";

/**
 * GDPR / CNIL compliant consent layer.
 *
 * Layer 1 — three equally weighted actions: Accept All, Reject All,
 *           Manage Preferences. No dark patterns, no pre-ticked boxes.
 * Layer 2 — granular per-category toggles (necessary locked on).
 * Always  — a persistent shield trigger so consent can be withdrawn anytime.
 *
 * Runs on every surface: public routes, /trade/* and the installed PWA.
 */

const CATEGORIES: {
  key: keyof ConsentScopes;
  label: string;
  description: string;
  locked?: boolean;
}[] = [
  {
    key: "necessary",
    label: "Strictly necessary",
    description:
      "Sign-in, basket, security and fraud prevention. Required for the site to work.",
    locked: true,
  },
  {
    key: "functional",
    label: "Functional",
    description:
      "Remembers your currency, saved views and concierge conversation preferences.",
  },
  {
    key: "analytics",
    label: "Analytics",
    description:
      "Anonymous measurement of pages and journeys so we can improve the experience.",
  },
  {
    key: "marketing",
    label: "Marketing & targeting",
    description:
      "Advertising measurement and advanced fraud telemetry from our payment partner.",
  },
];

const CookieConsent = () => {
  const hydrated = useHydrated();
  const [previewHidden, setPreviewHidden] = useState(false);
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);
  const [managing, setManaging] = useState(false);
  const [draft, setDraft] = useState<ConsentScopes>(DENY_ALL);

  useEffect(() => {
    bootstrapConsent();
    const hidden = new URLSearchParams(window.location.search).get("mobile_preview") === "1" ||
      document.documentElement.dataset.mobilePreviewOpen === "1";
    setPreviewHidden(hidden);
    if (hidden) return;
    if (!needsConsentPrompt()) return;
    setDraft(getScopes());
    setVisible(true);
  }, []);

  useEffect(() => {
    const sync = () => {
      const hidden = new URLSearchParams(window.location.search).get("mobile_preview") === "1" ||
        document.documentElement.dataset.mobilePreviewOpen === "1";
      setPreviewHidden(hidden);
      if (hidden) setVisible(false);
      else if (needsConsentPrompt()) {
        setDraft(getScopes());
        setVisible(true);
      }
    };
    window.addEventListener("mobile-preview-open-change", sync);
    sync();
    return () => window.removeEventListener("mobile-preview-open-change", sync);
  }, []);

  const commit = useCallback(
    (scopes: ConsentScopes, method: "accept_all" | "reject_all" | "custom") => {
      setFading(true);
      window.setTimeout(() => {
        saveConsent(scopes, method);
        setVisible(false);
        setManaging(false);
        setFading(false);
      }, 250);
    },
    []
  );

  const reopen = () => {
    setDraft(getScopes());
    setManaging(true);
    setFading(false);
    setVisible(true);
  };

  useEffect(() => {
    const open = () => reopen();
    window.addEventListener("ma-open-consent", open);
    return () => window.removeEventListener("ma-open-consent", open);
  }, []);

  useEffect(() => {
    const onChange = () => setDraft(getScopes());
    window.addEventListener(CONSENT_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_EVENT, onChange);
  }, []);

  const neutralButton =
    "flex-1 min-w-[112px] px-4 py-2.5 text-[11px] uppercase tracking-[0.15em] font-medium transition-all duration-300 border border-neutral-700 bg-transparent text-neutral-300 hover:border-neutral-500 hover:text-white focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-neutral-500";

  const accentButton =
    "flex-1 min-w-[112px] px-4 py-2.5 text-[11px] uppercase tracking-[0.15em] font-medium transition-all duration-300 border border-[#C5A880]/40 bg-transparent text-[#C5A880] hover:border-[#C5A880] hover:text-[#DFD0B8] focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-[#C5A880]/50";

  return (
    <>
      {hydrated && !previewHidden && !visible && createPortal(
        <button
          type="button"
          onClick={reopen}
          aria-haspopup="dialog"
          className="fixed bottom-[calc(1rem+var(--mobile-commerce-dock-height,0px))] left-4 z-(--cookie-consent-layer) border border-border bg-background px-3 py-2 font-body text-[11px] text-foreground shadow-sm hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Cookie Settings
        </button>,
        document.body
      )}
      {hydrated && visible && createPortal(
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Cookie preferences"
          className={`fixed bottom-[calc(1rem+var(--mobile-commerce-dock-height,0px))] left-4 right-4 sm:bottom-4 sm:right-auto z-(--cookie-consent-layer) sm:max-w-[420px] transition-[opacity,bottom] duration-300 ease-in-out ${
            fading ? "opacity-0" : "opacity-100"
          }`}
        >
          <div className="bg-[#121212]/95 backdrop-blur-md border border-neutral-800 rounded-sm shadow-2xl p-6 space-y-5">
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.15em] text-neutral-200 font-light">
                Your privacy choices
              </p>
              <p className="text-xs text-neutral-400 font-light leading-relaxed">
                We use strictly necessary cookies to run this site. With your permission we
                also use functional, analytics and marketing cookies. You can change or
                withdraw your choice at any time.{" "}
                <a
                  href="/privacy"
                  className="underline underline-offset-2 text-neutral-300 hover:text-white transition-colors duration-300"
                >
                  Privacy policy
                </a>
              </p>
            </div>

            {managing && (
              <ul className="space-y-3 border-t border-neutral-800 pt-4">
                {CATEGORIES.map((c) => {
                  const checked = c.locked ? true : (draft[c.key] as boolean);
                  return (
                    <li key={c.key} className="flex items-start gap-3">
                      <input
                        id={`consent-${c.key}`}
                        type="checkbox"
                        checked={checked}
                        disabled={c.locked}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, [c.key]: e.target.checked }))
                        }
                        className="mt-0.5 h-4 w-4 accent-[#C5A880] disabled:opacity-60"
                      />
                      <label htmlFor={`consent-${c.key}`} className="flex-1 cursor-pointer">
                        <span className="block text-[11px] uppercase tracking-[0.14em] text-neutral-200 font-medium">
                          {c.label}
                          {c.locked && (
                            <span className="ml-2 normal-case tracking-normal text-neutral-500 font-light">
                              (always on)
                            </span>
                          )}
                        </span>
                        <span className="block text-xs text-neutral-500 leading-snug font-light">
                          {c.description}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={neutralButton}
                onClick={() => commit(DENY_ALL, "reject_all")}
              >
                Reject all
              </button>
              <button
                type="button"
                className={accentButton}
                onClick={() => commit(ALLOW_ALL, "accept_all")}
              >
                Accept all
              </button>
              {managing ? (
                <button
                  type="button"
                  className={neutralButton}
                  onClick={() => commit({ ...draft, necessary: true }, "custom")}
                >
                  Save choices
                </button>
              ) : (
                <button
                  type="button"
                  className={neutralButton}
                  onClick={() => setManaging(true)}
                >
                  Manage preferences
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

    </>
  );
};

export const hasCookieConsent = (): boolean => getScopes().analytics;

export default CookieConsent;
