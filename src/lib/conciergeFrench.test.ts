import { describe, expect, it } from "vitest";
import { normalizeLang, greetingForContext, toneSystemNote, tonesFor } from "@/components/trade/conciergeGreeting";
import { conciergeCopy, conciergeStatusCopy, localizeOnboardingActions, localizedWelcomeTemplate, tourChromeCopy } from "./conciergeI18n";

describe("French Trade concierge", () => {
  it("keeps French and French region codes instead of coercing them to English", () => {
    expect(normalizeLang("fr")).toBe("fr");
    expect(normalizeLang("fr-FR")).toBe("fr");
    expect(toneSystemNote("luxury", "fr")).toContain("Reply in French");
  });
  it("translates greeting prose before substituting the exact concierge name and tier", () => {
    const text = greetingForContext("Discover", "/trade", "luxury", "fr", { conciergeName: "Félix Maison", tradeTier: "Gold", tierDiscountText: "15%" });
    expect(text).toContain("Bienvenue");
    expect(text).toContain("Félix Maison");
    expect(text).toContain("Gold");
    expect(text).toContain("15%");
  });
  it("keeps action identities unchanged while translating labels", () => {
    expect(localizeOnboardingActions([{ label: "Start Quick Tour", prompt: "__concierge:start_tour__" }], "fr", "Felix")?.[0]).toMatchObject({ prompt: "__concierge:start_tour__" });
    expect(localizeOnboardingActions([{ label: "Rename Felix", prompt: "__concierge:rename__" }], "fr", "Felix")?.[0]?.label).toBe("Renommer Felix");
    expect(conciergeCopy("fr").save).toBe("Enregistrer");
    expect(localizedWelcomeTemplate("Welcome to Maison Affluency Atelier{first_name_comma} - I am {concierge_name}, a proprietary Gen-AI powered digital assistant", "fr")).toContain("Bienvenue à l’Atelier Maison Affluency{first_name_comma}");
    expect(conciergeStatusCopy("brief", "fr")).not.toContain("Let's");
    expect(tourChromeCopy("fr").stepOf(2,4)).toBe("Étape 2 sur 4");
    expect(tonesFor("fr").every(t => t.label && t.description)).toBe(true);
  });
});
