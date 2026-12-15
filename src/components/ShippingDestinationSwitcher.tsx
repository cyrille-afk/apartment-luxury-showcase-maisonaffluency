/**
 * Flag-button shipping-destination switcher (header).
 *
 * Click the country flag → opens a dialog inspired by Invisible Collection's
 * "Updating your shipping destination and currency" prompt. Currency is
 * derived automatically from the chosen country.
 */
import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  SHIPPING_COUNTRIES,
  isoToFlag,
  setDestination,
  useShippingDestination,
} from "@/lib/shippingDestination";
import { useCheckoutForm } from "@/contexts/CheckoutFormContext";

interface Props {
  className?: string;
  compact?: boolean;
  flagClassName?: string;
  /** Show the ISO country code next to the flag (compact mode). */
  showIso?: boolean;
  /** Reveal the destination + currency in a panel while the flag is hovered. */
  hoverPreview?: boolean;
}


export default function ShippingDestinationSwitcher({ className, compact, flagClassName, showIso, hoverPreview }: Props) {
  const current = useShippingDestination();
  const checkoutForm = useCheckoutForm();
  const [open, setOpen] = useState(false);
  const [pendingIso, setPendingIso] = useState(current.iso);

  const handleOpenChange = (next: boolean) => {
    if (next) setPendingIso(current.iso);
    setOpen(next);
  };

  const handleSave = () => {
    setDestination(pendingIso);
    // One location of record: the destination is also the project country used
    // by the checkout forms further down the funnel.
    checkoutForm.setProjectCountry(pendingIso);
    setOpen(false);
  };

  const flagButton = (
    <button
      type="button"
      onClick={() => handleOpenChange(true)}
      aria-label={`Change shipping destination. Currently shipping to ${current.name}`}
      className={cn(
        "flex items-center gap-1.5 transition-opacity hover:opacity-70 outline-hidden",
        compact && (showIso ? "min-h-11 px-1 justify-center" : "min-h-11 min-w-11 justify-center"),
        className
      )}
    >
      <span
        className={cn(
          compact ? "text-xl leading-none" : "text-2xl leading-none",
          flagClassName
        )}
        aria-hidden="true"
      >
        {isoToFlag(current.iso)}
      </span>
      {compact && showIso && (
        <span className="font-body text-[11px] uppercase tracking-[0.18em] text-foreground whitespace-nowrap max-[1149px]:hidden">
          {current.iso}
        </span>
      )}
      {!compact && (
        <span className="font-body text-[11px] uppercase tracking-[0.18em] text-foreground whitespace-nowrap">
          {current.iso} · {current.currency}
        </span>
      )}
    </button>
  );

  return (
    <>
      {hoverPreview ? (
        <HoverCard openDelay={120} closeDelay={160}>
          <HoverCardTrigger asChild>{flagButton}</HoverCardTrigger>
          <HoverCardContent
            align="start"
            sideOffset={10}
            className="w-[250px] rounded-none border-border bg-background p-4 font-body text-foreground shadow-lg"
          >
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Shipping destination
            </p>
            <p className="mt-1.5 flex items-center gap-2 font-brand text-sm tracking-wide">
              <span aria-hidden="true" className="text-lg leading-none">
                {isoToFlag(current.iso)}
              </span>
              {current.name}
            </p>
            <p className="mt-3 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Currency
            </p>
            <p className="mt-1.5 font-brand text-sm tracking-wide">{current.currency}</p>
            <p className="mt-3 border-t border-border/60 pt-2 text-[11px] italic text-muted-foreground">
              Click the flag to change destination &amp; currency
            </p>
          </HoverCardContent>
        </HoverCard>
      ) : (
        flagButton
      )}

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-brand text-xl text-center tracking-wide">
              Shipping destination &amp; currency
            </DialogTitle>
            <DialogDescription className="text-center font-body text-sm pt-2">
              You are currently shipping to
              <br />
              <span className="font-brand text-base text-foreground">
                {isoToFlag(current.iso)} {current.name}
              </span>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div>
              <label className="block font-body text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-1.5">
                Country
              </label>
              <Select value={pendingIso} onValueChange={setPendingIso}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-80">
                  {SHIPPING_COUNTRIES.map((c) => (
                    <SelectItem key={c.iso} value={c.iso}>
                      <span className="mr-2">{isoToFlag(c.iso)}</span>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block font-body text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-1.5">
                Currency
              </label>
              <div className="h-10 px-3 flex items-center border border-border rounded-md bg-muted/30 font-body text-sm">
                {findCurrency(pendingIso)}
                <span className="ml-auto text-xs text-muted-foreground">auto</span>
              </div>
            </div>

            <Button onClick={handleSave} className="w-full mt-2">
              Save settings
            </Button>

            <p className="text-center font-body text-[11px] text-muted-foreground italic">
              You can change the destination at any time by clicking the flag in the header.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

const findCurrency = (iso: string) =>
  SHIPPING_COUNTRIES.find((c) => c.iso === iso)?.currency ?? "EUR";
