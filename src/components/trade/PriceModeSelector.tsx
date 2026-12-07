import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useState } from "react";
import { useTradeDiscount } from "@/hooks/useTradeDiscount";
import { useTradePriceMode } from "@/components/trade/TradePriceToggle";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/**
 * Unified top-bar control: combines tier badge + RRP ⇄ Trade price toggle
 * into a single segmented selector. The active "Trade" pill is tinted by tier
 * and carries the discount label, removing the prior duplication between the
 * standalone TierBadge and TradePriceToggle.
 */

interface PriceModeSelectorProps {
  className?: string;
}

export default function PriceModeSelector({ className = "" }: PriceModeSelectorProps) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const { showTradePrice, setShowTradePrice } = useTradePriceMode();
  const { tierLabel, discountLabel } = useTradeDiscount();
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    const pct = discountLabel.replace("%", " percent");
    setAnnouncement(
      showTradePrice
        ? `Showing ${tierLabel} trade price, ${pct} off retail.`
        : "Client View active. Showing client prices only.",
    );
  }, [showTradePrice, tierLabel, discountLabel]);

  return (
    <div
      className={cn(
        "inline-flex items-center gap-3 bg-background",
        className,
      )}
      role="group"
      aria-label={showTradePrice
        ? frenchTemplate("Price view — __MA_VALUE_0__ tier, __MA_VALUE_1__ trade discount", [tierLabel, discountLabel])
        : frenchCopy("Price view — Client View active")}
    >
      <Button
        type="button"
        variant="ghost"
        role="switch"
        aria-checked={!showTradePrice}
        onClick={() => setShowTradePrice(!showTradePrice)}
        className={cn(
          "p-0 text-[10px] font-body uppercase tracking-[0.15em] transition-colors focus-visible:outline-hidden focus-visible:underline",
          !showTradePrice
            ? "text-foreground underline underline-offset-4"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <FrenchText text={"Client View"} /></Button>
       {showTradePrice && (
         <span data-trade-sensitive className="inline-flex items-center gap-3">
          <span className="h-3 w-px bg-border" aria-hidden="true" />
          <span className="font-body text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
            <FrenchText text={"Account: Preferred Trade"} /></span>
         </span>
      )}

       <span data-trade-sensitive={showTradePrice ? "" : undefined} role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}
