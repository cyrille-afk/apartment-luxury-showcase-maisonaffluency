import { useState } from "react";
import { Maximize2, Minus, Plus, Scan } from "lucide-react";
import { TransformComponent, TransformWrapper } from "react-zoom-pan-pinch";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

export type ResidenceRoomPin = {
  id: string;
  x: number;
  y: number;
  productName: string;
  brandName?: string;
  dimensions?: string | null;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  imageUrl: string;
  roomName: string;
  staged: boolean;
  pins: ResidenceRoomPin[];
};

export default function ResidenceRoomLightbox({ open, onOpenChange, imageUrl, roomName, staged, pins }: Props) {
  const [activePin, setActivePin] = useState<string | null>(null);
  const selected = pins.find(pin => pin.id === activePin) ?? null;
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
                {pins.map((pin, index) => <Button
                  key={pin.id}
                  type="button"
                  variant="default"
                  size="icon"
                  aria-label={`View ${pin.productName} details`}
                  aria-pressed={activePin === pin.id}
                  className="absolute z-10 size-8 -translate-x-1/2 -translate-y-1/2 rounded-full border border-background text-xs shadow-lg"
                  style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                  onPointerDown={event => event.stopPropagation()}
                  onClick={event => { event.stopPropagation(); setActivePin(current => current === pin.id ? null : pin.id); }}
                >{index + 1}</Button>)}
              </div>
            </TransformComponent>
          </div>
        </>}
      </TransformWrapper>
      <div className="min-h-14 shrink-0 border-t border-border pt-3" aria-live="polite">
        {selected ? <div><p className="font-display text-lg">{selected.productName}</p><p className="text-xs text-muted-foreground">{[selected.brandName, selected.dimensions].filter(Boolean).join(" · ") || "Collection piece"}</p></div> : <p className="text-sm text-muted-foreground">{pins.length ? "Tap a numbered pin to identify a piece." : "Use the controls or pinch to inspect the room."}</p>}
      </div>
    </DialogContent>
  </Dialog>;
}

export function RoomExpandButton({ onClick, label = "Expand room view" }: { onClick: () => void; label?: string }) {
  return <Button type="button" variant="outline" size="icon" aria-label={label} title={label} className="absolute right-3 top-3 z-20 bg-background/85 backdrop-blur-sm" onClick={onClick}><Maximize2 className="size-4" /></Button>;
}
