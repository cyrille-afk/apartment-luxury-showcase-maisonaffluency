import { createContext, createElement, useContext, type ReactNode } from "react";
import type { PublicLanguage } from "@/lib/publicLanguage";

export type PublicLanguageContextValue = {
  language: PublicLanguage;
  homePath: "/" | "/zh" | "/id";
  setLanguage: (language: PublicLanguage) => void;
  t: (text: string) => string;
};

export const PublicLanguageContext = createContext<PublicLanguageContextValue>({
  language: "en", homePath: "/", setLanguage: () => undefined, t: (text) => text,
});

/** Small context-only entry: interface controls need no router/provider imports. */
export function usePublicLanguage(): PublicLanguageContextValue {
  return useContext(PublicLanguageContext);
}

const ENGLISH_ONLY: PublicLanguageContextValue = { language: "en", homePath: "/", setLanguage: () => undefined, t: (text) => text };
/** Admin-only UI inside shared screens (e.g. the sidebar admin section) always renders in English. */
export function EnglishOnly({ children }: { children: ReactNode }) {
  return createElement(PublicLanguageContext.Provider, { value: ENGLISH_ONLY }, children);
}
