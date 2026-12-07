import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PublicLanguageContext } from "@/contexts/PublicLanguageValue";
import { productDescriptionSourceHash } from "@/lib/productDescriptionTranslation";
import LightboxDescriptionDropdown from "@/components/ui/LightboxDescriptionDropdown";

const en = "Akar Dining Chair by District Eight. Available in 2 sizes.";
const fr = "Akar Dining Chair par District Eight. Disponible en 2 tailles.";
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ limit: () => ({ maybeSingle: async () => ({ data: { source_hash: productDescriptionSourceHash(en), description_fr: fr, approved: true }, error: null }) }) }) }) }) }) } }));
afterEach(cleanup);
function display(language: "fr" | "en") {
  return render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><PublicLanguageContext.Provider value={{language, homePath:"/", setLanguage:()=>{}, t:s=>s}}><LightboxDescriptionDropdown description={en}/></PublicLanguageContext.Provider></QueryClientProvider>);
}
describe("French description display", () => {
  it("opens the French description while preserving names and quantity", async () => {
    display("fr");
    fireEvent.click(screen.getByRole("button", { name: "Lire la description du produit" }));
    expect(await screen.findByText(fr)).toBeTruthy();
  });
  it("keeps the English description for English visitors", async () => {
    display("en");
    fireEvent.click(screen.getByRole("button", { name: "Read product description" }));
    expect(await screen.findByText(en)).toBeTruthy();
  });
});