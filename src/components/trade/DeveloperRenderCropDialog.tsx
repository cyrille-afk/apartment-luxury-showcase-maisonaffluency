import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Crop, Maximize2, Move, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  centerCropOffset,
  clampCropOffset,
  cropCoverScale,
  cropOutputSize,
  cropSourceRect,
  type CropOffset,
  type CropSize,
} from "@/lib/developerRenderCrop";

const ASPECTS = [
  { key: "original", label: "Original" },
  { key: "16:9", label: "16:9" },
  { key: "4:3", label: "4:3" },
  { key: "3:2", label: "3:2" },
] as const;

type AspectKey = (typeof ASPECTS)[number]["key"];
type PreparedPreview = { file: File; url: string; width: number; height: number };

type Props = {
  file: File;
  uploading: boolean;
  replacesExisting: boolean;
  onCancel: () => void;
  onUse: (file: File) => Promise<void>;
};

const aspectValue = (key: AspectKey, image: CropSize | null): number => {
  if (key === "original") return image ? image.width / image.height : 16 / 9;
  const [width, height] = key.split(":").map(Number);
  return (width ?? 16) / (height ?? 9);
};

export default function DeveloperRenderCropDialog({ file, uploading, replacesExisting, onCancel, onUse }: Props) {
  const imageRef = useRef<HTMLImageElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const cropIdentityRef = useRef<string | null>(null);
  const zoomRef = useRef(1);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [imageSize, setImageSize] = useState<CropSize | null>(null);
  const [frameSize, setFrameSize] = useState<CropSize>({ width: 0, height: 0 });
  const [aspect, setAspect] = useState<AspectKey>("original");
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<CropOffset>({ x: 0, y: 0 });
  const [step, setStep] = useState<"crop" | "preview">("crop");
  const [preview, setPreview] = useState<PreparedPreview | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = uploading || preparing;
  const ratio = aspectValue(aspect, imageSize);
  const ready = Boolean(imageSize && frameSize.width > 0 && frameSize.height > 0);
  const baseScale = ready && imageSize ? cropCoverScale(imageSize, frameSize) : 1;
  const scale = baseScale * zoom;
  zoomRef.current = zoom;

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSourceUrl(url);
    cropIdentityRef.current = null;
    setImageSize(null);
    setAspect("original");
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setStep("crop");
    setPreview(null);
    setError(null);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.url);
  }, [preview]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || step !== "crop") return;
    const measure = () => {
      const rect = frame.getBoundingClientRect();
      const next = { width: rect.width, height: rect.height };
      setFrameSize(previous => previous.width === next.width && previous.height === next.height ? previous : next);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [ratio, step, sourceUrl]);

  useEffect(() => {
    if (!imageSize || frameSize.width <= 0 || frameSize.height <= 0) return;
    const nextScale = cropCoverScale(imageSize, frameSize);
    const identity = `${aspect}:${imageSize.width}x${imageSize.height}`;
    if (cropIdentityRef.current === identity) {
      setOffset(previous => clampCropOffset(previous, imageSize, frameSize, nextScale * zoomRef.current));
      return;
    }
    cropIdentityRef.current = identity;
    setZoom(1);
    setOffset(centerCropOffset(imageSize, frameSize, nextScale));
  }, [aspect, imageSize, frameSize]);

  const displaySize = useMemo(() => imageSize ? {
    width: imageSize.width * scale,
    height: imageSize.height * scale,
  } : null, [imageSize, scale]);

  const changeZoom = (nextValue: number) => {
    if (!ready || !imageSize) return;
    const nextZoom = Math.round(Math.min(4, Math.max(1, nextValue)) * 100) / 100;
    const nextScale = baseScale * nextZoom;
    setOffset(previous => clampCropOffset({
      x: frameSize.width / 2 - ((frameSize.width / 2 - previous.x) / scale) * nextScale,
      y: frameSize.height / 2 - ((frameSize.height / 2 - previous.y) / scale) * nextScale,
    }, imageSize, frameSize, nextScale));
    setZoom(nextZoom);
  };

  const pan = (dx: number, dy: number) => {
    if (!imageSize || !ready) return;
    setOffset(previous => clampCropOffset({ x: previous.x + dx, y: previous.y + dy }, imageSize, frameSize, scale));
  };

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (busy || !ready || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  };

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    pan(event.clientX - drag.x, event.clientY - drag.y);
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  };

  const endDrag = () => { dragRef.current = null; };

  const handleKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (busy) return;
    const distance = event.shiftKey ? 40 : 10;
    const movements: Record<string, [number, number]> = {
      ArrowLeft: [-distance, 0],
      ArrowRight: [distance, 0],
      ArrowUp: [0, -distance],
      ArrowDown: [0, distance],
    };
    const movement = movements[event.key];
    if (movement) {
      event.preventDefault();
      pan(...movement);
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      changeZoom(zoom + 0.1);
    } else if (event.key === "-") {
      event.preventDefault();
      changeZoom(zoom - 0.1);
    }
  };

  const preparePreview = async () => {
    const image = imageRef.current;
    if (!image || !imageSize || !ready) return;
    setPreparing(true);
    setError(null);
    try {
      const source = cropSourceRect(offset, imageSize, frameSize, scale);
      const output = cropOutputSize(source);
      const canvas = document.createElement("canvas");
      canvas.width = output.width;
      canvas.height = output.height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image cropping is unavailable in this browser.");
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, output.width, output.height);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(result => result ? resolve(result) : reject(new Error("The cropped preview couldn’t be prepared.")), "image/jpeg", 0.95);
      });
      if (blob.size > 20 * 1024 * 1024) throw new Error("The cropped image is over 20 MB. Choose a tighter crop and try again.");
      const baseName = file.name.replace(/\.[^.]+$/, "") || "developer-render";
      const croppedFile = new File([blob], `${baseName}-room-shell.jpg`, { type: "image/jpeg" });
      setPreview({ file: croppedFile, url: URL.createObjectURL(blob), width: output.width, height: output.height });
      setStep("preview");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The cropped preview couldn’t be prepared.");
    } finally {
      setPreparing(false);
    }
  };

  const useRoomShell = async () => {
    if (!preview || busy) return;
    setError(null);
    try {
      await onUse(preview.file);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The room image couldn’t be uploaded. Your current shell is unchanged.");
    }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onCancel(); }}>
      <DialogContent hideClose={busy} className="flex max-h-[94dvh] w-[calc(100%-1.5rem)] max-w-4xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-border p-5 pl-12 pr-12 text-left sm:p-6 sm:pl-6 sm:pr-12">
          <DialogTitle className="font-display text-xl">Prepare developer render</DialogTitle>
          <DialogDescription>Fit the room view, crop out unwanted edges, then approve the exact image before using it.</DialogDescription>
          <ol className="flex items-center gap-2 pt-2 text-xs" aria-label="Upload progress">
            <li className={step === "crop" ? "font-medium text-foreground" : "text-muted-foreground"}><span className="mr-1.5">1</span>Fit &amp; crop</li>
            <li aria-hidden="true" className="h-px w-6 bg-border" />
            <li className={step === "preview" ? "font-medium text-foreground" : "text-muted-foreground"}><span className="mr-1.5">2</span>Preview &amp; use</li>
          </ol>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {step === "crop" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <p className="text-xs text-muted-foreground">{imageSize ? `${imageSize.width} × ${imageSize.height} px original` : "Loading image…"}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="outline" disabled={busy || !ready} onClick={() => { setAspect("original"); setZoom(1); if (aspect === "original" && imageSize) setOffset(centerCropOffset(imageSize, frameSize, baseScale)); }}><Maximize2 />Fit whole image</Button>
                  <Button type="button" size="sm" variant="outline" disabled={busy || !ready || !imageSize} onClick={() => { if (imageSize) { setZoom(1); setOffset(centerCropOffset(imageSize, frameSize, baseScale)); } }}><Crop />Fill frame</Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs text-muted-foreground">Frame</span>
                <div className="flex flex-wrap gap-1" role="group" aria-label="Crop aspect ratio">
                  {ASPECTS.map(option => <Button key={option.key} type="button" size="sm" variant={aspect === option.key ? "default" : "outline"} aria-pressed={aspect === option.key} disabled={busy || !imageSize} onClick={() => setAspect(option.key)}>{option.label}</Button>)}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/20 p-2 sm:p-4">
                <div
                  ref={frameRef}
                  className="relative mx-auto touch-none select-none overflow-hidden rounded-md border border-border bg-muted shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  style={{ width: `min(100%, calc(52dvh * ${ratio}))`, aspectRatio: ratio }}
                  role="application"
                  aria-label="Developer render crop. Drag to reposition; use arrow keys for fine adjustment."
                  tabIndex={0}
                  onPointerDown={startDrag}
                  onPointerMove={moveDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  onKeyDown={handleKeys}
                >
                  {sourceUrl && (
                    <img
                      ref={imageRef}
                      src={sourceUrl}
                      alt="Developer render being cropped"
                      draggable={false}
                      className={`pointer-events-none absolute left-0 top-0 max-w-none ${displaySize ? "opacity-100" : "opacity-0"}`}
                      style={{ width: displaySize?.width, height: displaySize?.height, transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }}
                      onLoad={event => setImageSize({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })}
                      onError={() => setError("This image couldn’t be opened. Choose another developer render.")}
                    />
                  )}
                  {!imageSize && !error && <div className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">Loading preview…</div>}
                  {imageSize && <svg className="pointer-events-none absolute inset-0 h-full w-full text-foreground/20" viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true"><path d="M100 0V200M200 0V200M0 66.67H300M0 133.33H300" fill="none" stroke="currentColor" strokeWidth="0.45" /></svg>}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-[auto_1fr_auto] sm:items-center">
                <Label htmlFor="developer-render-zoom" className="flex items-center gap-2 text-xs"><ZoomIn className="size-4" />Zoom</Label>
                <div className="flex items-center gap-2">
                  <Button type="button" size="icon" variant="outline" aria-label="Zoom out" disabled={busy || zoom <= 1} onClick={() => changeZoom(zoom - 0.1)}><ZoomOut /></Button>
                  <input id="developer-render-zoom" type="range" min="1" max="4" step="0.01" value={zoom} disabled={busy || !ready} onChange={event => changeZoom(Number(event.target.value))} className="min-w-0 flex-1 accent-primary" />
                  <Button type="button" size="icon" variant="outline" aria-label="Zoom in" disabled={busy || zoom >= 4} onClick={() => changeZoom(zoom + 0.1)}><ZoomIn /></Button>
                </div>
                <output htmlFor="developer-render-zoom" className="w-12 text-right text-xs text-muted-foreground">{Math.round(zoom * 100)}%</output>
              </div>
              <p className="flex items-center gap-2 text-xs text-muted-foreground"><Move className="size-4 shrink-0" />Drag to reposition. Use arrow keys for fine adjustment and + / − to zoom.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base">Exact room-shell preview</h3>
                <p className="text-sm text-muted-foreground">This is the cropped image that will be uploaded and used for furniture placement.</p>
              </div>
              {preview && <div className="rounded-lg border border-border bg-muted/20 p-2 sm:p-4"><img src={preview.url} alt="Final cropped developer render preview" className="mx-auto max-h-[58dvh] w-auto max-w-full object-contain" /></div>}
              <p className="text-xs text-muted-foreground">{preview ? `${preview.width} × ${preview.height} px · ${(preview.file.size / 1024 / 1024).toFixed(2)} MB` : "Preparing preview…"}</p>
              {replacesExisting && <p className="rounded-md border border-border bg-muted/20 p-3 text-sm">Using this image replaces the current shell and clears its furniture pins and generated result. Your existing room remains unchanged until you confirm.</p>}
            </div>
          )}
          {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-4 sm:px-6">
          {step === "crop" ? (
            <>
              <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button>
              <Button type="button" disabled={busy || !ready || !imageSize} onClick={() => void preparePreview()}>{preparing ? "Preparing preview…" : "Continue to preview"}<ArrowRight /></Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" disabled={busy} onClick={() => { setStep("crop"); setError(null); }}><ArrowLeft />Back to crop</Button>
              <Button type="button" disabled={busy || !preview} onClick={() => void useRoomShell()}>{uploading ? "Uploading room shell…" : "Use as Room Shell"}{!uploading && <Check />}</Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
