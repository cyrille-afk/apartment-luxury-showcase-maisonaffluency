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
  staged,
  onRerenderPiece,
  rerenderingPinId = null,
  disabled = false,
  compact = false,
}: {
  pins: ResidenceRoomPin[];
  activePin: string | null;
  onSelectPin: (id: string | null) => void;
  staged: boolean;
  onRerenderPiece?: (pin: ResidenceRoomPin) => Promise<void> | void;
  rerenderingPinId?: string | null;
  disabled?: boolean;
  compact?: boolean;
}) {
  const busy = Boolean(rerenderingPinId);
  return <>
    {pins.map((pin, index) => {
      const isSelected = activePin === pin.id;
      const isRerendering = rerenderingPinId === pin.id;
      const pinAbove = pins.some(other => other.id !== pin.id && Math.abs(other.x - pin.x) < 18 && other.y < pin.y && pin.y - other.y < 26);
      const alignX = pin.x > 65 ? "right-0" : pin.x < 35 ? "left-0" : "left-1/2 -translate-x-1/2";
      const alignY = pin.y < 36 || (pinAbove && pin.y < 84) ? "top-full mt-2" : "bottom-full mb-2";
      return <div key={pin.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${pin.x}%`, top: `${pin.y}%`, zIndex: isSelected ? 30 : 10 }}>
        <Button
          type="button"
          variant="default"
          size="icon"
          aria-label={`View ${pin.productName} details`}
          aria-pressed={isSelected}
          className={`${compact ? "size-7 text-[11px]" : "size-8 text-xs"} rounded-full border border-background shadow-lg`}
          onPointerDown={event => event.stopPropagation()}
          onClick={event => { event.stopPropagation(); onSelectPin(isSelected ? null : pin.id); }}
        >{index + 1}</Button>
        {isSelected && <div
          role="region"
          aria-label={`${pin.productName} actions`}
          className={`absolute ${alignX} ${alignY} w-56 max-w-[75vw] space-y-2 border border-border bg-background/95 p-3 text-left text-foreground shadow-xl backdrop-blur-sm`}
          onPointerDown={event => event.stopPropagation()}
          onClick={event => event.stopPropagation()}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-0.5">
              <p className="font-display text-sm leading-snug">{index + 1}. {pin.productName}</p>
              <p className="text-[11px] leading-snug text-muted-foreground">{[pin.brandName, pin.dimensions].filter(Boolean).join(" · ") || "Collection piece"}</p>
            </div>
            <Button type="button" variant="ghost" size="icon" aria-label={`Close ${pin.productName} tooltip`} className="size-6 shrink-0" onClick={() => onSelectPin(null)}><X className="size-3.5" /></Button>
          </div>
          {staged && onRerenderPiece && <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy || disabled}
            className="h-8 w-full justify-center gap-1.5 text-xs"
            onClick={() => void onRerenderPiece(pin)}
          ><RefreshCw className={`size-3.5 shrink-0 ${isRerendering ? "animate-spin" : ""}`} />{isRerendering ? "Re-rendering…" : "Re-render Exact Piece"}</Button>}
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
  const [activePin, setActivePin] = useState<string | null>(null);
  const selected = pins.find(pin => pin.id === activePin) ?? null;
  const busy = Boolean(rerenderingPinId);
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="viewing-room flex h-[100dvh] w-screen max-w-none flex-col gap-3 overflow-hidden rounded-none border-0 bg-background p-3 pt-12 text-foreground sm:p-5 sm:pt-12">
      <div>
        <DialogTitle className="pl-9 font-display text-xl sm:pl-0">{roomName}</DialogTitle>
        <DialogDescription>{staged ? "Your selected furniture" : "Empty residence"} · Pinch or scroll to zoom · drag to pan</DialogDescription>
      </div>
      <TransformWrapper key={imageUrl} minScale={1} maxScale={8} centerOnInit wheel={{ step: 0.1 }} pinch={{ step: 5 }} doubleClick={{ mode: "toggle", step: 1.2 }}>
        {({ zoomIn, zoomOut, resetTransform }) => <>
          <div className="flex shrink-0 items-center justify-end gap-1">
            <Button type="button" variant="ghost" size="icon" aria-label="Zoom out room view" onClick={() => zoomOut(0.4)}><Minus className="size-4" /></Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Zoom in room view" onClick={() => zoomIn(0.4)}><Plus className="size-4" /></Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => resetTransform()}><Scan className="size-4" />Fit</Button>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden bg-muted/20">
            <TransformComponent wrapperClass="!h-full !w-full touch-none" contentClass="!flex !h-full !w-full !items-center !justify-center">
              <div className="relative aspect-video w-full max-w-[calc((100dvh-11rem)*16/9)]">
                <img src={imageUrl} alt={`${roomName}${staged ? " — your selected furniture" : " — empty residence"}`} draggable={false} className="absolute inset-0 h-full w-full select-none object-contain" />
                <RoomPinOverlay pins={pins} activePin={activePin} onSelectPin={setActivePin} staged={staged} onRerenderPiece={onRerenderPiece} rerenderingPinId={rerenderingPinId} disabled={disabled} />
              </div>
            </TransformComponent>
          </div>
        </>}
      </TransformWrapper>
      <div className="min-h-14 shrink-0 border-t border-border pt-3" aria-live="polite">
        {selected ? <div className="space-y-1"><p className="font-display text-lg">{selected.productName}</p><p className="text-xs text-muted-foreground">{[selected.brandName, selected.dimensions].filter(Boolean).join(" · ") || "Collection piece"}</p></div> : <p className="text-sm text-muted-foreground">{pins.length ? "Tap a numbered pin to identify a piece." : "Use the controls or pinch to inspect the room."}</p>}
        {busy && <p role="status" className="mt-1 text-xs text-muted-foreground">Re-rendering exact catalog piece while keeping the rest of the room untouched…</p>}
        {rerenderError && !busy && <p role="alert" className="mt-1 text-xs text-destructive">{rerenderError}</p>}
      </div>
    </DialogContent>
  </Dialog>;
}

export function RoomExpandButton({ onClick, label = "Expand room view" }: { onClick: () => void; label?: string }) {
  return <Button type="button" variant="outline" size="icon" aria-label={label} title={label} className="absolute right-3 top-3 z-20 bg-background/85 backdrop-blur-sm" onClick={onClick}><Maximize2 className="size-4" /></Button>;
}
