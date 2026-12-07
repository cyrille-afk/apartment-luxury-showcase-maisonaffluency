import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation } from "@/lib/router-compat";
import { Helmet } from "react-helmet-async";
import { publicLanguageMetadata } from "@/lib/publicSeoLanguage";
import { mirrorLocalizedHead } from "@/lib/localizedHeadMirror";
import {
  PUBLIC_LANGUAGE_STORAGE_KEY,
  publicLanguageFromPath,
  resolvePublicLanguage,
  translatePublicText,
  type PublicLanguage,
} from "@/lib/publicLanguage";

type PublicLanguageContextValue = {
  language: PublicLanguage;
  homePath: "/" | "/zh";
  setLanguage: (language: PublicLanguage) => void;
  t: (text: string) => string;
};

const defaultValue: PublicLanguageContextValue = {
  language: "en",
  homePath: "/",
  setLanguage: () => undefined,
  t: (text) => text,
};

const PublicLanguageContext = createContext<PublicLanguageContextValue>(defaultValue);

function readStoredLanguage(): PublicLanguage | null {
  try {
    const stored = window.localStorage.getItem(PUBLIC_LANGUAGE_STORAGE_KEY);
    return stored === "zh-CN" || stored === "en" || stored === "fr" ? stored : null;
  } catch {
    return null;
  }
}

export function PublicLanguageProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const routeLanguage = publicLanguageFromPath(location.pathname);
  const [language, setLanguageState] = useState<PublicLanguage>(routeLanguage ?? "en");

  useEffect(() => {
    const next = resolvePublicLanguage(routeLanguage, readStoredLanguage());
    setLanguageState(next);
    if (routeLanguage) {
      try { window.localStorage.setItem(PUBLIC_LANGUAGE_STORAGE_KEY, next); } catch { /* Storage is optional. */ }
    }
    document.documentElement.classList.toggle("zh-home", routeLanguage === "zh-CN");
    return () => {
      if (routeLanguage === "zh-CN") document.documentElement.classList.remove("zh-home");
    };
  }, [routeLanguage]);

  useEffect(() => {
    document.documentElement.dataset.publicLanguage = language;
    document.documentElement.lang = language;
    return () => { delete document.documentElement.dataset.publicLanguage; };
  }, [language]);

  const setLanguage = useCallback((next: PublicLanguage) => {
    setLanguageState(next);
    try { window.localStorage.setItem(PUBLIC_LANGUAGE_STORAGE_KEY, next); } catch { /* Storage is optional. */ }
  }, []);

  useEffect(() => {
    const sync = () => mirrorLocalizedHead(document.head);
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ["content"] });
    return () => observer.disconnect();
  }, []);

  const effectiveLanguage = routeLanguage === "zh-CN" ? "zh-CN" : language;
  const value = useMemo<PublicLanguageContextValue>(() => ({
    language: effectiveLanguage,
    homePath: effectiveLanguage === "zh-CN" ? "/zh" : "/",
    setLanguage,
    t: (text: string) => translatePublicText(effectiveLanguage, text),
  }), [effectiveLanguage, setLanguage]);

  const metadata = publicLanguageMetadata(effectiveLanguage);
  return <PublicLanguageContext.Provider value={value}>
    <Helmet>
      <meta data-public-localized="true" httpEquiv="Content-Language" content={metadata.language} />
      <meta data-public-localized="true" property="og:locale" content={metadata.locale} />
    </Helmet>
    {children}
  </PublicLanguageContext.Provider>;
}

export function usePublicLanguage(): PublicLanguageContextValue {
  return useContext(PublicLanguageContext);
}
