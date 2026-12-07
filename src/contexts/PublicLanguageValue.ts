import { createContext, useContext } from "react";
import type { PublicLanguage } from "@/lib/publicLanguage";

export type PublicLanguageContextValue = {
  language: PublicLanguage;
  homePath: "/" | "/zh";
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
