import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation } from "@/lib/router-compat";
import {
  PUBLIC_LANGUAGE_STORAGE_KEY,
  publicLanguageFromPath,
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
    return stored === "zh-CN" || stored === "en" ? stored : null;
  } catch {
    return null;
  }
}

export function PublicLanguageProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const routeLanguage = publicLanguageFromPath(location.pathname);
  const [language, setLanguageState] = useState<PublicLanguage>(routeLanguage ?? "en");

  useEffect(() => {
    const next = routeLanguage ?? readStoredLanguage() ?? "en";
    setLanguageState(next);
    if (routeLanguage) {
      try { window.localStorage.setItem(PUBLIC_LANGUAGE_STORAGE_KEY, routeLanguage); } catch { /* Storage is optional. */ }
    }
    document.documentElement.classList.toggle("zh-home", routeLanguage === "zh-CN");
    return () => {
      if (routeLanguage === "zh-CN") document.documentElement.classList.remove("zh-home");
    };
  }, [routeLanguage]);

  useEffect(() => {
    document.documentElement.dataset.publicLanguage = language;
    document.documentElement.lang = language === "zh-CN" ? "zh-CN" : "en";
    return () => { delete document.documentElement.dataset.publicLanguage; };
  }, [language]);

  const setLanguage = useCallback((next: PublicLanguage) => {
    setLanguageState(next);
    try { window.localStorage.setItem(PUBLIC_LANGUAGE_STORAGE_KEY, next); } catch { /* Storage is optional. */ }
  }, []);

  const value = useMemo<PublicLanguageContextValue>(() => ({
    language,
    homePath: language === "zh-CN" ? "/zh" : "/",
    setLanguage,
    t: (text: string) => translatePublicText(language, text),
  }), [language, setLanguage]);

  return <PublicLanguageContext.Provider value={value}>{children}</PublicLanguageContext.Provider>;
}

export function usePublicLanguage(): PublicLanguageContextValue {
  return useContext(PublicLanguageContext);
}
