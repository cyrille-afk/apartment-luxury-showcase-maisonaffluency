import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState } from "react";
import { Link } from "@/lib/router-compat";
import { useTradeCopilot } from "@/contexts/TradeCopilotContext";
import { saveName } from "@/components/trade/conciergeGreeting";
import { useTradeDisplayCurrency } from "@/hooks/useTradeDisplayCurrency";
import type { DisplayCurrency } from "@/components/trade/CurrencyToggle";

const SUGGESTIONS = ["DESIGN CONCIERGE", "STUDIO ASSISTANT", "HEAD ARCHIVIST"];

const CURRENCY_OPTIONS: { value: DisplayCurrency; label: string }[] = [
  { value: "SGD", label: "SGD — SINGAPORE DOLLAR" },
  { value: "USD", label: "USD — US DOLLAR" },
  { value: "EUR", label: "EUR — EURO" },
  { value: "GBP", label: "GBP — POUND STERLING" },
  { value: "CHF", label: "CHF — SWISS FRANC" },
  { value: "AED", label: "AED — UAE DIRHAM" },
  { value: "HKD", label: "HKD — HONG KONG DOLLAR" },
  { value: "AUD", label: "AUD — AUSTRALIAN DOLLAR" },
];

// "STUDIO ASSISTANT" / "FELIX" -> "Studio Assistant" / "Felix"
const toCleanCase = (raw: string) =>
  raw
    .toLowerCase()
    .split(" ")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");

const instrumentSerif = { fontFamily: "'Instrument Serif', serif" };

export default function TradeOnboarding() {
  const frenchCopy = useFrenchCopy();
  const [step, setStep] = useState<1 | 2>(1);
  const [inputValue, setInputValue] = useState("");
  const [initialized, setInitialized] = useState(false);
  const { copilotName, setCopilotName } = useTradeCopilot();
  const [currency, setCurrency] = useTradeDisplayCurrency();
  const [baseCurrency, setBaseCurrency] = useState<DisplayCurrency>(
    currency !== "original" ? currency : "SGD",
  );

  const selectSuggestion = (name: string) => setInputValue(name);

  const handleInitialize = () => {
    const name = toCleanCase(inputValue.trim() || SUGGESTIONS[0]);
    setCopilotName(name);
    // Bridge into the global concierge identity so the dashboard header pill,
    // chat greeting, and system prompts all pick up the chosen name.
    saveName(name);
    window.dispatchEvent(new CustomEvent("concierge:name-changed", { detail: name }));
    setInitialized(true);
  };

  return (
    <main
      className="min-h-[100lvh] w-full flex items-center justify-center px-6"
      style={{ backgroundColor: "#F5F5F3" }}
    >
      <div className="relative w-full max-w-4xl min-h-[520px] flex items-center justify-center">
        {/* Step 1 — Cannes Onboarding Container */}
        <section
          className={`absolute inset-0 flex flex-col items-center justify-center text-center transition-opacity duration-700 ease-in-out ${
            step === 1
              ? "opacity-100 z-10 pointer-events-auto"
              : "opacity-0 z-0 pointer-events-none"
          }`}
          style={instrumentSerif}
        >
          <div className="space-y-4 mb-16">
            <p className="text-4xl md:text-6xl lg:text-7xl text-black leading-tight">
              <FrenchText text={"Welcome to the Maison."} /></p>
            <p className="text-lg md:text-2xl text-black/70 leading-relaxed">
              <FrenchText text={"To help you manage your architectural projects,"} /></p>
            <p className="text-lg md:text-2xl text-black/70 leading-relaxed">
              <FrenchText text={"your digital curation concierge is ready."} /></p>
          </div>

          <button
            type="button"
            onClick={() => setStep(2)}
            className="rounded-none bg-black text-white px-10 py-4 text-xs md:text-sm uppercase tracking-[0.25em] font-sans hover:bg-neutral-800 transition-colors duration-300"
          >
            <FrenchText text={"Meet Your Concierge"} /></button>
        </section>

        {/* Step 2 — Copilot Personalization Engine */}
        <section
          className={`absolute inset-0 flex flex-col items-center justify-center text-center transition-opacity duration-700 ease-in-out ${
            step === 2
              ? "opacity-100 z-10 pointer-events-auto"
              : "opacity-0 z-0 pointer-events-none"
          }`}
        >
          <div className="max-w-2xl w-full flex flex-col items-center">
            {!initialized && (
              <h1
                className="text-2xl md:text-4xl text-black leading-snug mb-10"
                style={instrumentSerif}
              >
                <FrenchText text={"Every great design studio operates differently. What would you like to call your AI curation copilot?"} /></h1>
            )}

            {!initialized ? (
              <>
                <div className="flex flex-wrap justify-center gap-3 mb-8">
                  {SUGGESTIONS.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => selectSuggestion(name)}
                      className="rounded-none bg-[#E8E8E6] text-black px-5 py-2.5 text-[10px] md:text-xs uppercase tracking-[0.2em] font-sans hover:bg-[#DCDCDA] transition-colors duration-300"
                    >
                      {name}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={frenchCopy("Or enter a custom name... (e.g., Felix, Pierre)")}
                  className="w-full max-w-md rounded-none border border-black bg-transparent px-4 py-3 text-black placeholder:text-black/40 focus:outline-hidden focus:ring-1 focus:ring-black font-sans text-sm mb-8"
                />

                <button
                  type="button"
                  onClick={handleInitialize}
                  className="rounded-none bg-[#C5A86E] text-black px-10 py-4 text-xs md:text-sm uppercase tracking-[0.25em] font-sans hover:bg-[#B49A63] transition-colors duration-300"
                >
                  <FrenchText text={"Initialize Portal"} /></button>
              </>
            ) : (
              <div className="w-full max-w-md">
                <div style={instrumentSerif}>
                  <p className="text-2xl md:text-3xl text-black mb-3"><FrenchText text={"Portal initialized."} /></p>
                  <p className="text-lg text-black/70 mb-12">
                    <FrenchText text={"Welcome, "} /><span className="text-black">{copilotName}</span>.
                  </p>
                </div>

                {/* Procurement configuration — single-field currency lock */}
                <div className="text-left border-t border-black/15 pt-6 mb-12">
                  <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-black/50 mb-6">
                    <FrenchText text={"Procurement Configuration"} /></p>
                  <label
                    htmlFor="base-currency"
                    className="block font-mono text-[10px] uppercase tracking-[0.22em] text-black/60 mb-2"
                  >
                    <FrenchText text={"Default Base Preference Currency"} /></label>
                  <select
                    id="base-currency"
                    value={baseCurrency}
                    onChange={(e) => setBaseCurrency(e.target.value as DisplayCurrency)}
                    className="w-full rounded-none border-0 border-b border-black/25 bg-transparent px-0 py-2 font-mono text-[12px] uppercase tracking-[0.18em] text-black focus:outline-hidden focus:border-black appearance-none"
                  >
                    {CURRENCY_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-black/35 mt-3">
                    <FrenchText text={"All trade pricing renders in this currency"} /></p>
                </div>

                <Link
                  to="/trade?onboarded=1"
                  onClick={() => setCurrency(baseCurrency)}
                  className="inline-block rounded-none bg-black text-white px-10 py-4 text-xs md:text-sm uppercase tracking-[0.25em] font-sans hover:bg-neutral-800 transition-colors duration-300"
                >
                  <FrenchText text={"Enter Workspace"} /></Link>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
