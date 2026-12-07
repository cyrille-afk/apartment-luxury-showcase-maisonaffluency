import { useFrenchCopy, useFrenchTemplate } from "@/components/FrenchText";
import { useMemo, useState } from "react";
import { ArrowLeftRight, Box, RefreshCw, X } from "lucide-react";
import { rotateResidenceAlternatives } from "./residenceAlternativeRotation";
import { Button } from "@/components/ui/button";
import { formatPdfMoney } from "@/lib/pdfFormatting";
import type { ViewingRoomChoice, ViewingRoomSlot } from "@/lib/viewingRoom";
import type { ResidenceRoomPin } from "./ResidenceRoomLightbox";

type Props = {
  slot: ViewingRoomSlot;
  selectedPiece: ViewingRoomChoice;
  alternatives: ViewingRoomChoice[];
  activationRevision?: number;
  currency: string;
  loading?: boolean;
  recommendationsUnavailable?: boolean;
  disabled?: boolean;
  pin?: ResidenceRoomPin | null;
  staged?: boolean;
  rerendering?: boolean;
  onRerenderPiece?: (pin: ResidenceRoomPin) => Promise<void> | void;
  onSwapPiece?: (slot: ViewingRoomSlot, option: ViewingRoomChoice) => void;
  onInspectPiece?: (slot: ViewingRoomSlot, option: ViewingRoomChoice) => void;
  onClose: () => void;
  className?: string;
};

export default function ResidenceCuratedAlternativesDock({
  slot,
  selectedPiece,
  alternatives,
  activationRevision = 1,
  currency,
  loading = false,
  recommendationsUnavailable = false,
  disabled = false,
  pin = null,
  staged = false,
  rerendering = false,
  onRerenderPiece,
  onSwapPiece,
  onInspectPiece,
  onClose,
  className = "",
}: Props) {
  const frenchCopy = useFrenchCopy();
  const frenchTemplate = useFrenchTemplate();
  const [rotationSeed] = useState(() => Math.random());
  const picks = useMemo(() => rotateResidenceAlternatives(alternatives, slot, activationRevision, rotationSeed), [alternatives, slot.id, slot.subcategory, activationRevision, rotationSeed]);
  const money = (value: number) => formatPdfMoney(Math.round(value * 100), currency);
  const items: Array<{ piece: ViewingRoomChoice; isOriginal: boolean }> = [
    { piece: slot, isOriginal: true },
    ...picks.map(piece => ({ piece, isOriginal: false })),
  ];
  return (
    <aside
      aria-label={frenchTemplate("Curated alternatives for __MA_VALUE_0__", [selectedPiece.product_name])}
      className={`flex min-w-0 flex-col overflow-hidden rounded-sm border border-[var(--viewing-room-dock-border)] bg-[var(--viewing-room-dock-bg)] text-[var(--viewing-room-dock-card)] animate-fade-in ${className}`}
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--viewing-room-dock-card-border)] bg-[var(--viewing-room-dock-card)] px-3.5 py-2.5 text-[var(--viewing-room-dock-ink)]">
        <h3 className="min-w-0 truncate font-body text-[10px] font-semibold uppercase tracking-[0.14em]">
          {frenchTemplate("CURATED ALTERNATIVES · __MA_VALUE_0__", [selectedPiece.product_name])}
        </h3>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={frenchCopy("Close curated alternatives")}
          onClick={onClose}
          className="size-7 shrink-0 rounded-none p-0 text-[var(--viewing-room-dock-ink)] hover:bg-muted/60 hover:text-[var(--viewing-room-dock-ink)]"
        >
          <X className="size-4" />
        </Button>
      </div>
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
        {recommendationsUnavailable && (
          <p className="rounded-sm border border-[var(--viewing-room-dock-card-border)] bg-[var(--viewing-room-dock-card)] p-3 text-xs text-[var(--viewing-room-dock-muted)]">
            {frenchCopy("Alternatives are temporarily unavailable. Your current selection is unchanged.")}
          </p>
        )}
        {!recommendationsUnavailable && loading && (
          <p role="status" className="text-[11px] uppercase tracking-wider text-[var(--viewing-room-dock-card)]/75">
            {frenchTemplate("Loading __MA_VALUE_0__ alternatives…", [slot.subcategory ? frenchCopy(slot.subcategory) : frenchCopy("compatible")])}
          </p>
        )}
        {!recommendationsUnavailable && items.map(({ piece: option, isOriginal }) => {
          const isSelected = selectedPiece.id === option.id;
          const delta = option.retail_price != null && selectedPiece.retail_price != null ? option.retail_price - selectedPiece.retail_price : null;
          const deltaLabel = delta == null ? null : delta === 0 ? frenchCopy("Same price") : `${delta > 0 ? "+" : "−"}${money(Math.abs(delta))}`;
          const canSwap = Boolean(onSwapPiece) && !disabled && slot.is_swappable && slot.retail_price != null && option.retail_price != null && !isSelected;
          return (
            <article
              key={option.id}
              className="flex flex-col gap-2 rounded-sm border border-[var(--viewing-room-dock-card-border)] bg-[var(--viewing-room-dock-card)] p-2.5 text-[var(--viewing-room-dock-ink)]"
            >
              <div className="flex items-center gap-3">
                <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden bg-[var(--viewing-room-card-surface)] p-1.5">
                  {option.image_url ? (
                    <img src={option.image_url} alt={option.product_name} loading="lazy" className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-[10px] text-[var(--viewing-room-dock-muted)]">{frenchCopy("Image")}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-body text-[9px] font-semibold uppercase tracking-wider text-[var(--viewing-room-dock-ink)]">
                      {option.brand_name || "Maison Affluency"}
                    </p>
                    {deltaLabel ? (
                      <span aria-label={frenchCopy("Price difference")} className="shrink-0 font-body text-[10px] font-semibold text-[var(--viewing-room-dock-ink)]">
                        {deltaLabel}
                      </span>
                    ) : (
                      <span className="shrink-0 font-body text-[9px] text-[var(--viewing-room-dock-muted)]">{frenchCopy("Price TBC")}</span>
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-2 font-display text-sm italic leading-snug text-[var(--viewing-room-dock-muted)]">
                    {option.product_name}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--viewing-room-dock-muted)]">
                    <span>{option.retail_price == null ? frenchCopy("Price to be confirmed") : `${option.retail_price_from ? frenchCopy("From ") : ""}${money(option.retail_price)}`}</span>
                    {isOriginal && <span className="border border-border px-1 py-0.5 text-[9px] uppercase">{frenchCopy("Original")}</span>}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5 border-t border-[var(--viewing-room-dock-card-border)] pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!onInspectPiece}
                  onClick={() => onInspectPiece?.(slot, option)}
                  className="h-7 rounded-none border-[var(--viewing-room-dock-card-border)] bg-transparent px-2 text-[10px] font-medium text-[var(--viewing-room-dock-ink)] hover:bg-muted/50"
                >
                  <Box className="size-3 shrink-0" aria-hidden="true" />
                  {frenchCopy("3D & Finishes")}
                </Button>
                <Button
                  type="button"
                  variant={isSelected ? "secondary" : "default"}
                  size="sm"
                  disabled={!canSwap}
                  onClick={() => onSwapPiece?.(slot, option)}
                  className="h-auto min-h-7 whitespace-normal rounded-none px-2 py-1 text-center text-[10px] font-medium"
                >
                  <ArrowLeftRight className="size-3 shrink-0" aria-hidden="true" />
                  {isSelected ? frenchCopy("Selected") : frenchCopy("Swap Piece")}
                </Button>
              </div>
            </article>
          );
        })}
      </div>
      {staged && pin && onRerenderPiece && (
        <div className="shrink-0 border-t border-[var(--viewing-room-dock-border)] px-3 py-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled || rerendering}
            onClick={() => void onRerenderPiece(pin)}
            className="h-7 w-full justify-center gap-1.5 rounded-none border-[var(--viewing-room-dock-card)]/30 bg-transparent text-[10px] text-[var(--viewing-room-dock-card)] hover:bg-[var(--viewing-room-dock-card)]/10 hover:text-[var(--viewing-room-dock-card)]"
          >
            <RefreshCw className={`size-3 shrink-0 ${rerendering ? "animate-spin" : ""}`} aria-hidden="true" />
            {rerendering ? frenchCopy("Re-rendering…") : frenchCopy("Re-render Exact Piece")}
          </Button>
        </div>
      )}
    </aside>
  );
}