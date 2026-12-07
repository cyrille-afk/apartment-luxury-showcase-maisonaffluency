import { useFrenchCopy, useFrenchTemplate } from "@/components/FrenchText";
import { usePublicLanguage } from "@/contexts/PublicLanguageValue";
import { translatePublicDimensionText } from "@/lib/publicLanguage";
import { useState } from "react";
import { Maximize2, Minus, Plus, RefreshCw, Scan, X } from "lucide-react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { ResidenceRoomPin } from "@/lib/residenceRoomPins";
export type { ResidenceRoomPin };

export function RoomPinOverlay({
  pins,
  activePin,
  onSelectPin,
  onHoverPin,
  staged,
  onRerenderPiece,
  rerenderingPinId = null,
  disabled = false,
  compact = false,
  showPopover = true,
}: {
  pins: ResidenceRoomPin[];
  activePin: string | null;
  onSelectPin: (id: string | null) => void;
  onHoverPin?: (id: string) => void;
  staged: boolean;
  onRerenderPiece?: (pin: ResidenceRoomPin) => Promise<void> | void;
  rerenderingPinId?: string | null;
  disabled?: boolean;
  compact?: boolean;
  showPopover?: boolean;
}) {
  const { language } = usePublicLanguage();
  const frenchCopy = useFrenchCopy();
  const frenchTemplate = useFrenchTemplate();
  const busy = Boolean(rerenderingPinId);
  return <>
    {pins.map(pin => {
      const isSelected = activePin === pin.id;
      const isRerendering = rerenderingPinId === pin.id;
      const pinAbove = pins.some(other => other.id !== pin.id && Math.abs(other.x - pin.x) < 18 && other.y < pin.y && pin.y - other.y < 26);
      const alignX = pin.x > 65 ? "right-0" : pin.x < 35 ? "left-0" : "left-1/2 -translate-x-1/2";
      const alignY = pin.y < 36 || (pinAbove && pin.y < 84) ? "top-full mt-2" : "bottom-full mb-2";
      const flipHoverLabel = pin.x > 70;
      return <div key={pin.id} className="group absolute -translate-x-1/2 -translate-y-1/2 hover:z-40" style={{ left: `${pin.x}%`, top: `${pin.y}%`, zIndex: isSelected ? 30 : 10 }}>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={frenchTemplate("View __MA_VALUE_0__ details", [pin.productName])}
          aria-pressed={isSelected}
          data-hotspot-state={isSelected ? "active" : "inactive"}
          className={`flex size-6 min-h-0 min-w-0 items-center justify-center rounded-full border p-0 transition-all duration-200 ease-out ${isSelected
            ? "scale-110 border-[var(--viewing-room-hotspot-active-bg)] bg-[var(--viewing-room-hotspot-active-bg)] text-[var(--viewing-room-hotspot-active-fg)] shadow-md hover:bg-[var(--viewing-room-hotspot-active-bg)] hover:text-[var(--viewing-room-hotspot-active-fg)]"
            : "border-[var(--viewing-room-hotspot-border)] bg-[var(--viewing-room-hotspot-bg)] text-[var(--viewing-room-hotspot-fg)] backdrop-blur-[2px] hover:scale-110 hover:bg-[var(--viewing-room-hotspot-bg)] hover:text-[var(--viewing-room-hotspot-fg)]"}`}
          onPointerDown={event => event.stopPropagation()}
          onMouseEnter={() => onHoverPin?.(pin.id)}
          onClick={event => { event.stopPropagation(); onSelectPin(pin.id); }}
        ><Plus className={compact ? "size-3" : "size-3.5"} strokeWidth={2} aria-hidden="true" /></Button>
        {(!isSelected || !showPopover) && <span aria-hidden="true" className={`pointer-events-none absolute top-1/2 z-30 hidden -translate-y-1/2 flex-col items-start whitespace-nowrap rounded-sm border border-border/60 bg-background/95 px-3 py-1.5 opacity-0 shadow-lg backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100 md:flex ${flipHoverLabel ? "right-full mr-2.5" : "left-full ml-2.5"}`}>
          <span className="font-display text-xs leading-snug text-foreground">{pin.productName}</span>
          {pin.brandName && <span className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground">{pin.brandName}</span>}
        </span>}
        {showPopover && isSelected && <div
          role="region"
          aria-label={frenchTemplate("__MA_VALUE_0__ actions", [pin.productName])}
          className={`absolute ${alignX} ${alignY} w-56 max-w-[75vw] space-y-2 border border-border bg-background/95 p-3 text-left text-foreground shadow-xl backdrop-blur-sm`}
          onPointerDown={event => event.stopPropagation()}
          onClick={event => event.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-0.5">
              <p className="font-display text-sm leading-snug">{pin.productName}</p>
              <p className="text-[11px] leading-snug text-muted-foreground">{[pin.brandName, pin.dimensions ? translatePublicDimensionText(language, pin.dimensions) : null].filter(Boolean).join(" · ") || frenchCopy("Collection piece")}</p>
            </div>
            <Button type="button" variant="ghost" size="icon" aria-label={frenchTemplate("Close __MA_VALUE_0__ tooltip", [pin.productName])} className="size-6 shrink-0" onClick={() => onSelectPin(null)}><X className="size-3.5" /></Button>
          </div>
          {staged && onRerenderPiece && <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy || disabled}
            className="h-8 w-full justify-center gap-1.5 text-xs"
            onClick={() => void onRerenderPiece(pin)}
          ><RefreshCw className={`size-3.5 shrink-0 ${isRerendering ? "animate-spin" : ""}`} />{isRerendering ? frenchCopy("Re-rendering…") : frenchCopy("Re-render Exact Piece")}</Button>}
        </div>}
      </div>;
    })}
  </>;
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  imageUrl: string;
  roomName: string;
  staged: boolean;
  pins: ResidenceRoomPin[];
  onRerenderPiece?: (pin: ResidenceRoomPin) => Promise<void> | void;
  rerenderingPinId?: string | null;
  rerenderError?: string;
  disabled?: boolean;
};

export default function ResidenceRoomLightbox({ open, onOpenChange, imageUrl, roomName, staged, pins, onRerenderPiece, rerenderingPinId = null, rerenderError = "", disabled = false }: Props) {
  const { language } = usePublicLanguage();
  const frenchCopy = useFrenchCopy();
  const frenchTemplate = useFrenchTemplate();
  const [activePin, setActivePin] = useState<string | null>(null);
  const selected = pins.find(pin => pin.id === activePin) ?? null;
  const busy = Boolean(rerenderingPinId);
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="viewing-room flex h-[100dvh] w-screen max-w-none flex-col gap-3 overflow-hidden rounded-none border-0 bg-background p-3 pt-12 text-foreground sm:p-5 sm:pt-12">
      <div>
        <DialogTitle className="pl-9 font-display text-xl sm:pl-0">{roomName}</DialogTitle>
        <DialogDescription>{frenchTemplate("__MA_VALUE_0__ · Pinch or scroll to zoom · drag to pan", [staged ? frenchCopy("Your selected furniture") : frenchCopy("Empty residence")])}</DialogDescription>
      </div>
      <TransformWrapper key={imageUrl} minScale={1} maxScale={8} centerOnInit wheel={{ step: 0.1 }} pinch={{ step: 5 }} doubleClick={{ mode: "toggle", step: 1.2 }}>
        {({ zoomIn, zoomOut, resetTransform }) => <>
          <div className="flex shrink-0 items-center justify-end gap-1">
            <Button type="button" variant="ghost" size="icon" aria-label={frenchCopy("Zoom out room view")} onClick={() => zoomOut(0.4)}><Minus className="size-4" /></Button>
            <Button type="button" variant="ghost" size="icon" aria-label={frenchCopy("Zoom in room view")} onClick={() => zoomIn(0.4)}><Plus className="size-4" /></Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => resetTransform()}><Scan className="size-4" />{frenchCopy("Fit")}</Button>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden bg-muted/20">
            <TransformComponent wrapperClass="!h-full !w-full touch-none" contentClass="!flex !h-full !w-full !items-center !justify-center">
              <div className="relative aspect-video w-full max-w-[calc((100dvh-11rem)*16/9)]">
                <img src={imageUrl} alt={frenchTemplate(staged ? "__MA_VALUE_0__ — your selected furniture" : "__MA_VALUE_0__ — empty residence", [roomName])} draggable={false} className="absolute inset-0 h-full w-full select-none object-contain" />
                <RoomPinOverlay pins={pins} activePin={activePin} onSelectPin={setActivePin} staged={staged} onRerenderPiece={onRerenderPiece} rerenderingPinId={rerenderingPinId} disabled={disabled} />
              </div>
            </TransformComponent>
          </div>
        </>}
      </TransformWrapper>
      <div className="min-h-14 shrink-0 border-t border-border pt-3" aria-live="polite">
        {selected ? <div className="space-y-1"><p className="font-display text-lg">{selected.productName}</p><p className="text-xs text-muted-foreground">{[selected.brandName, selected.dimensions ? translatePublicDimensionText(language, selected.dimensions) : null].filter(Boolean).join(" · ") || frenchCopy("Collection piece")}</p></div> : <p className="text-sm text-muted-foreground">{pins.length ? frenchCopy("Tap a + pin to identify a piece.") : frenchCopy("Use the controls or pinch to inspect the room.")}</p>}
        {busy && <p role="status" className="mt-1 text-xs text-muted-foreground">{frenchCopy("Re-rendering exact catalog piece while keeping the rest of the room untouched…")}</p>}
        {rerenderError && !busy && <p role="alert" className="mt-1 text-xs text-destructive">{rerenderError}</p>}
      </div>
    </DialogContent>
  </Dialog>;
}

export function RoomExpandButton({ onClick, label }: { onClick: () => void; label?: string }) {
  const frenchCopy = useFrenchCopy();
  const text = label ? frenchCopy(label) : frenchCopy("Expand room view");
  return <Button type="button" variant="outline" size="icon" aria-label={text} title={text} className="absolute right-3 top-3 z-20 bg-background/85 backdrop-blur-sm" onClick={onClick}><Maximize2 className="size-4" /></Button>;
}
