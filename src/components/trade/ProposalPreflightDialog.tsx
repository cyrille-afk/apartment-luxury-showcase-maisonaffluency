import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useState, type CSSProperties } from "react";
import { ArrowLeft, Camera, Crosshair, RefreshCw, RotateCcw, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cropRoomPlan, roomCropCamera, validRoomZone, type RoomZone } from "@/lib/roomZone";
import { DEFAULT_EYE_LEVEL_FLOORING, EYE_LEVEL_FLOORING_OPTIONS, formatPinDimensions, formatPinProductLabel, type EyeLevelCamera, type EyeLevelFlooringMaterial, type EyeLevelSightlineCues, type ProposalProduct } from "@/lib/proposalRenderDraft";
import { EYE_LEVEL_HEIGHT_M, EYE_LEVEL_LENS_MM } from "../../../supabase/functions/_shared/eyeLevelCamera";
import { renderFilterKey, renderFilterStyle, type RenderImageFilters } from "@/lib/renderImageFilters";
import PrivateTradeImage from "./PrivateTradeImage";

type Props = {
  mode: "shell" | "reverse_shell" | "proposal";
  eyeLevel: boolean;
  planUrl: string;
  shellUrl: string | null;
  suppliedShell: boolean;
  reverseMasterUrl?: string | null | undefined;
  reverseMasterFurnished?: boolean | undefined;
  zone: RoomZone | null;
  camera: EyeLevelCamera | null;
  sightlineCues?: EyeLevelSightlineCues | null | undefined;
  onSightlineCuesChange?: ((cues: EyeLevelSightlineCues) => void) | undefined;
  flooringMaterial?: EyeLevelFlooringMaterial | undefined;
  materialReferenceUrl?: string | null | undefined;
  products: ProposalProduct[];
  activeProducts: ProposalProduct[];
  quality: string;
  warning: string | null;
  planFilters?: RenderImageFilters | undefined;
  shellStyle?: CSSProperties | undefined;
  onClose: () => void;
  onConfirm: () => void;
};

export default function ProposalPreflightDialog({ mode, eyeLevel, planUrl, shellUrl, suppliedShell, reverseMasterUrl, reverseMasterFurnished, zone, camera, sightlineCues, onSightlineCuesChange, flooringMaterial = DEFAULT_EYE_LEVEL_FLOORING, materialReferenceUrl, products, activeProducts, quality, warning, planFilters, shellStyle, onClose, onConfirm }: Props) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const [cropUrl, setCropUrl] = useState<string | null>(null);
  const [cropError, setCropError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const needsCrop = eyeLevel && validRoomZone(zone);
  const isReverse = mode === "reverse_shell";
  const planFilterKey = renderFilterKey(planFilters);
  let previewCamera = camera;
  if (camera && needsCrop && zone) {
    try { previewCamera = roomCropCamera(camera, zone); } catch { previewCamera = null; }
  }
  const bakeGuideInCrop = (mode === "shell" || isReverse) && Boolean(previewCamera);
  const cameraKey = previewCamera ? `${previewCamera.position.x.toFixed(2)},${previewCamera.position.y.toFixed(2)},${previewCamera.target.x.toFixed(2)},${previewCamera.target.y.toFixed(2)}` : "";
  useEffect(() => {
    if (!needsCrop || !zone) return;
    let cancelled = false;
    let url: string | null = null;
    setCropUrl(null); setCropError(null);
    void cropRoomPlan(planUrl, zone, bakeGuideInCrop && previewCamera ? previewCamera : undefined, planFilters).then(blob => {
      if (cancelled) return;
      url = URL.createObjectURL(blob); setCropUrl(url);
    }).catch(() => { if (!cancelled) setCropError("The room crop couldn’t load. Retry before generating."); });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [planUrl, zone, needsCrop, retry, planFilterKey, bakeGuideInCrop, cameraKey]);
  const activeIds = new Set(activeProducts.map(piece => piece.id));
  const image = needsCrop ? cropUrl : planUrl;
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="w-[calc(100%-2rem)] max-w-5xl max-h-[90dvh] flex flex-col p-0 gap-0 overflow-hidden">
      <DialogHeader className="p-5 pl-14 sm:pl-5 pr-10 border-b border-border text-left">
        <DialogTitle className="font-display"><FrenchText text={"Generation preflight"} /></DialogTitle>
        <DialogDescription>{isReverse ? frenchCopy("180° Reverse Eye-Level Shell") : mode === "shell" ? frenchCopy("Eye-Level Shell") : eyeLevel ? frenchCopy("Eye-Level Furniture Proposal") : frenchCopy("Axonometric Furniture Proposal")} · <span className="capitalize">{quality}</span></DialogDescription>
      </DialogHeader>
      <div className="overflow-y-auto min-h-0 p-5 grid gap-6 md:grid-cols-2">
        <section className="min-w-0 space-y-3">
          <h3 className="font-display text-sm">{isReverse ? frenchTemplate("__MA_VALUE_0__ · 180° Opposite Camera", [zone?.room_name ?? frenchCopy("Room")]) : needsCrop ? zone?.room_name : frenchCopy("Room plan")}</h3>
          <div className="relative border border-border rounded-md overflow-hidden bg-muted/10">
            {image ? <PrivateTradeImage src={image} alt={needsCrop ? frenchCopy("Preflight room crop") : frenchCopy("Preflight room plan")} className="block w-full" style={needsCrop ? undefined : renderFilterStyle(planFilters)} /> : <div className="min-h-48 grid place-items-center text-sm text-muted-foreground">{cropError ? frenchCopy("Crop unavailable") : frenchCopy("Preparing room crop…")}</div>}
            {eyeLevel && image && previewCamera && !bakeGuideInCrop && <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full text-primary" role="img" aria-label={frenchCopy("Preflight camera position and sightline")}>
              <defs><marker id="preflight-camera-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5" fill="currentColor" /></marker></defs>
              <line x1={previewCamera.position.x} y1={previewCamera.position.y} x2={previewCamera.target.x} y2={previewCamera.target.y} stroke="currentColor" strokeWidth="0.7" markerEnd="url(#preflight-camera-arrow)" />
              <circle cx={previewCamera.position.x} cy={previewCamera.position.y} r="2" fill="currentColor" stroke="var(--background)" strokeWidth="0.5" />
              <circle cx={previewCamera.target.x} cy={previewCamera.target.y} r="1.5" fill="currentColor" stroke="var(--background)" strokeWidth="0.5" />
            </svg>}
          </div>
          {cropError && <div className="space-y-2"><p role="alert" className="text-sm text-destructive">{cropError}</p><Button size="sm" variant="outline" onClick={() => setRetry(previous => previous + 1)}><RefreshCw /><FrenchText text={"Retry crop"} /></Button></div>}
          {needsCrop && zone && <p className="text-xs text-muted-foreground"><FrenchText text={"Crop: "} />{Math.round(zone.x)}%, {Math.round(zone.y)}% · {Math.round(zone.width)}% × {Math.round(zone.height)}<FrenchText text={"% of plan"} /></p>}
          {eyeLevel && <div className="space-y-2 text-xs text-muted-foreground">
            <p className="flex items-center gap-2"><Camera className="size-4 shrink-0" />{suppliedShell && mode === "proposal" ? frenchCopy("Uploaded / captured room perspective retained") : frenchTemplate("__MA_VALUE_0__ m · __MA_VALUE_1__ mm", [EYE_LEVEL_HEIGHT_M, EYE_LEVEL_LENS_MM])}</p>
            <p className="flex items-start gap-2"><Crosshair className="size-4 shrink-0" />{previewCamera ? frenchTemplate("Camera: __MA_VALUE_0__%, __MA_VALUE_1__% → Sightline: __MA_VALUE_2__%, __MA_VALUE_3__%__MA_VALUE_4__", [Math.round(previewCamera.position.x), Math.round(previewCamera.position.y), Math.round(previewCamera.target.x), Math.round(previewCamera.target.y), needsCrop ? frenchCopy(" within crop") : ""]) : frenchCopy("Camera not placed")}</p>
          </div>}
          {mode === "shell" && sightlineCues && <div className="space-y-1 rounded-md border border-border bg-muted/20 p-3 text-xs">
            <p><span className="font-medium text-foreground"><FrenchText text={"Left:"} /></span> <span className="text-muted-foreground">{sightlineCues.left || frenchCopy("From plan")}</span></p>
            <p><span className="font-medium text-foreground"><FrenchText text={"Ahead:"} /></span> <span className="text-muted-foreground">{sightlineCues.ahead || frenchCopy("From plan")}</span></p>
            <p><span className="font-medium text-foreground"><FrenchText text={"Right:"} /></span> <span className="text-muted-foreground">{sightlineCues.right || frenchCopy("From plan")}</span></p>
            <p><span className="font-medium text-foreground"><FrenchText text={"Flooring:"} /></span> <span className="text-muted-foreground">{EYE_LEVEL_FLOORING_OPTIONS[flooringMaterial]}</span></p>
          </div>}
          {mode === "shell" && materialReferenceUrl && <div className="space-y-1.5">
            <p className="text-xs font-medium text-foreground"><FrenchText text={"3D axonometric material reference (finishes only)"} /></p>
            <PrivateTradeImage src={materialReferenceUrl} alt={frenchCopy("3D axonometric material reference")} className="block max-h-36 w-full rounded-md border border-border object-contain bg-muted/10" style={renderFilterStyle(planFilters)} />
          </div>}
          {isReverse && sightlineCues && onSightlineCuesChange && <div className="space-y-2 rounded-md border border-border bg-muted/20 p-3">
            <p className="text-xs font-medium text-foreground"><FrenchText text={"180° reversed sightlines (edit if needed)"} /></p>
            <div className="space-y-1">
              <Label htmlFor="preflight-reverse-left" className="text-xs text-muted-foreground"><FrenchText text={"Left of camera"} /></Label>
              <Input id="preflight-reverse-left" value={sightlineCues.left} maxLength={240} onChange={e => onSightlineCuesChange({ ...sightlineCues, left: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="preflight-reverse-ahead" className="text-xs text-muted-foreground"><FrenchText text={"Straight ahead"} /></Label>
              <Input id="preflight-reverse-ahead" value={sightlineCues.ahead} maxLength={240} onChange={e => onSightlineCuesChange({ ...sightlineCues, ahead: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="preflight-reverse-right" className="text-xs text-muted-foreground"><FrenchText text={"Right of camera"} /></Label>
              <Input id="preflight-reverse-right" value={sightlineCues.right} maxLength={240} onChange={e => onSightlineCuesChange({ ...sightlineCues, right: e.target.value })} />
            </div>
          </div>}
          {mode === "proposal" && shellUrl && <div className="space-y-2"><h3 className="font-display text-sm">{eyeLevel ? frenchCopy("Staging room") : frenchCopy("Empty room")}</h3><PrivateTradeImage src={shellUrl} alt={frenchCopy("Preflight staging room")} className="block w-full rounded-md border border-border" style={shellStyle} /></div>}
        </section>
        {isReverse ? <section className="min-w-0 space-y-3">
          <h3 className="font-display text-sm"><FrenchText text={"Approved master room (locked as IMAGE 1)"} /></h3>
          {reverseMasterUrl ? <PrivateTradeImage src={reverseMasterUrl} alt={frenchCopy("Approved master room being reversed 180 degrees")} className="block w-full rounded-md border border-border" style={shellStyle} /> : <div className="min-h-48 grid place-items-center rounded-md border border-dashed border-border text-sm text-muted-foreground"><FrenchText text={"No approved room available"} /></div>}
          <p className="text-xs text-muted-foreground"><FrenchText text={"The camera stays in place and rotates 180° using this exact room for flooring, plaster walls, ceiling, glazing mullions and daylight."} />{reverseMasterFurnished ? frenchCopy(" Staged furniture in this image will be stripped so the reverse shell is empty.") : ""}</p>
        </section> : <section className="min-w-0 space-y-3">
          <h3 className="font-display text-sm"><FrenchText text={"Selected items ("} />{products.length}) · {activeProducts.length} <FrenchText text={" in this room"} /></h3>
          {mode === "shell" && <p className="text-xs text-muted-foreground"><FrenchText text={"This generation creates the empty room only. Furniture is staged in the proposal."} /></p>}
          <ul className="divide-y divide-border">
            {products.map((piece, index) => {
              const included = activeIds.has(piece.id);
              return <li key={piece.id} className="flex gap-3 py-3 min-w-0">
                <PrivateTradeImage src={piece.image_url} alt={piece.product_name} className="size-16 shrink-0 object-contain border border-border rounded-md bg-muted/10" />
                <div className="min-w-0 space-y-1 text-xs">
                  <p className="font-medium text-sm break-words">{index + 1}. {formatPinProductLabel(piece.product_name)}</p>
                  <p className="text-muted-foreground break-words">{piece.brand_name}</p>
                  <p className={included ? "text-foreground" : "text-muted-foreground"}>{included ? frenchCopy("Included in this room") : frenchTemplate("Excluded · __MA_VALUE_0__", [piece.room_section || frenchCopy("Other room")])}</p>
                  {piece.dimensions && <p className="break-words text-muted-foreground">{formatPinDimensions(piece.dimensions)}</p>}
                  {(piece.selected_finishes?.length ? piece.selected_finishes.map(finish => `${finish.axis}: ${finish.name}`).join(" · ") : piece.material_override || piece.materials) && <p className="break-words text-muted-foreground">{piece.selected_finishes?.length ? piece.selected_finishes.map(finish => `${finish.axis}: ${finish.name}`).join(" · ") : piece.material_override || piece.materials}</p>}
                  {eyeLevel && included && mode === "proposal" && <p className="text-muted-foreground">{piece.target ? frenchTemplate("Placement: __MA_VALUE_0__%, __MA_VALUE_1__%__MA_VALUE_2__", [Math.round(piece.target.x), Math.round(piece.target.y), piece.target.instruction ? ` · ${piece.target.instruction}` : ""]) : frenchCopy("Placement pin missing")}</p>}
                </div>
              </li>;
            })}
          </ul>
          {!products.length && <p className="text-sm text-muted-foreground"><FrenchText text={"No furniture selected."} /></p>}
        </section>}
      </div>
      <div className="border-t border-border p-4 space-y-3">
        {warning && <p role="alert" className="text-sm text-destructive">{warning}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose}><ArrowLeft /><FrenchText text={"Back to editing"} /></Button>
          <Button disabled={Boolean(warning || (needsCrop && !cropUrl))} onClick={onConfirm}>{isReverse ? <RotateCcw /> : <Wand2 />}{isReverse ? frenchCopy("Generate 180° Reverse View") : mode === "shell" ? frenchCopy("Generate Eye-Level Shell") : frenchTemplate("Generate Proposal (__MA_VALUE_0__)", [activeProducts.length])}</Button>
        </div>
      </div>
    </DialogContent>
  </Dialog>;
}