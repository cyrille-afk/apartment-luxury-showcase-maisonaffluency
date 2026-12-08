import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PublicLanguageContext } from "@/contexts/PublicLanguageValue";
import { productDescriptionSourceHash } from "@/lib/productDescriptionTranslation";
import LightboxDescriptionDropdown from "@/components/ui/LightboxDescriptionDropdown";

const en = "Akar Dining Chair by District Eight. Available in 2 sizes.";
const fr = "Akar Dining Chair par District Eight. Disponible en 2 tailles.";
const id = "Akar Dining Chair karya District Eight. Tersedia dalam 2 ukuran.";
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => ({ select: () => ({ eq: () => ({ eq: () => ({ limit: () => ({ maybeSingle: async () => ({ data: table === "product_description_content_id"
  ? { source_hash: productDescriptionSourceHash(en), description_id: id, approved: true }
  : { source_hash: productDescriptionSourceHash(en), description_fr: fr, approved: true }, error: null }) }) }) }) }) }) } }));
afterEach(cleanup);
function display(language: "fr" | "en" | "id") {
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
  it("opens the approved Indonesian description without changing names or quantity", async () => {
    display("id");
    fireEvent.click(screen.getByRole("button", { name: "Read product description" }));
    expect(await screen.findByText(id)).toBeTruthy();
  });
});