import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Camera, Crosshair, Trash2 } from "lucide-react";
import { DEFAULT_EYE_LEVEL_FLOORING, defaultSightlineCues, EYE_LEVEL_FLOORING_OPTIONS, planPoint, type EyeLevelCamera, type EyeLevelFlooringMaterial, type EyeLevelSightlineCues, type PlanPoint } from "@/lib/proposalRenderDraft";
import { cropRoomPlan, roomCropCamera, validRoomZone, type RoomZone } from "@/lib/roomZone";
import { EYE_LEVEL_HEIGHT_M, EYE_LEVEL_LENS_MM } from "../../../supabase/functions/_shared/eyeLevelCamera";
import { renderFilterKey, renderFilterStyle, type RenderImageFilters } from "@/lib/renderImageFilters";

export function EyeLevelCameraPlan({ imageUrl, camera, onChange, disabled, zone, onZoneChange, filters, sightlineCues, onSightlineCuesChange, flooringMaterial = DEFAULT_EYE_LEVEL_FLOORING, onFlooringMaterialChange }: { imageUrl: string; camera: EyeLevelCamera | null; onChange: (camera: EyeLevelCamera | null) => void; disabled: boolean; zone?: RoomZone | null; onZoneChange?: (box: Pick<RoomZone,"x"|"y"|"width"|"height">) => void; filters?: RenderImageFilters | undefined; sightlineCues?: EyeLevelSightlineCues | null | undefined; onSightlineCuesChange?: ((cues: EyeLevelSightlineCues) => void) | undefined; flooringMaterial?: EyeLevelFlooringMaterial | undefined; onFlooringMaterialChange?: ((material: EyeLevelFlooringMaterial) => void) | undefined }) {
  const frenchCopy = useFrenchCopy();
  const sightlineId = useId();
  const [roomGuide, setRoomGuide] = useState<string | null>(null);
  const filterKey = renderFilterKey(filters);
  useEffect(() => {
    setRoomGuide(null);
    if (!zone || !validRoomZone(zone) || !camera) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const blob = await cropRoomPlan(imageUrl, zone, roomCropCamera(camera, zone), filters);
          if (cancelled) return;
          objectUrl = URL.createObjectURL(blob); setRoomGuide(objectUrl);
        } catch { /* The main plan remains editable when a crop cannot load. */ }
      })();
    }, 150);
    return () => { cancelled = true; window.clearTimeout(timer); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [imageUrl, camera, zone, filterKey]);
  const [mode,setMode] = useState<"camera"|"crop">("camera");
  const cropStart = useRef<PlanPoint | null>(null);
  const cropBox = useRef<Pick<RoomZone,"x"|"y"|"width"|"height"> | null>(null);
  const [cropPreview, setCropPreview] = useState<Pick<RoomZone,"x"|"y"|"width"|"height"> | null>(null);
  const drag = useRef<"position" | "target" | null>(null);
  const move = (point: PlanPoint, part: "position" | "target") => {
    if (camera) onChange({ ...camera, [part]: point });
    else onChange({ position: point, target: { x: point.x, y: Math.max(0, point.y - 20) } });
  };
  return <div className="space-y-2">
    {onZoneChange && <div role="group" aria-label={frenchCopy("Plan editing mode")} className="flex gap-2"><Button size="sm" variant={mode === "crop" ? "default" : "outline"} disabled={disabled} onClick={() => setMode("crop")}><FrenchText text={"Draw Room Crop"} /></Button><Button size="sm" variant={mode === "camera" ? "default" : "outline"} disabled={disabled} onClick={() => setMode("camera")}><FrenchText text={"Camera & Sightline"} /></Button></div>}
    <div className="relative overflow-hidden rounded-md border border-border bg-muted/10">
      <img src={imageUrl} alt={frenchCopy("Empty room camera plan")} className="block w-full" style={renderFilterStyle(filters)} draggable={false} />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full touch-none text-primary" aria-label={frenchCopy("Eye-level camera plan")}
        onPointerDown={e => { if (disabled) return; e.currentTarget.setPointerCapture(e.pointerId); const point = planPoint(e.clientX,e.clientY,e.currentTarget.getBoundingClientRect()); if (mode === "crop" && onZoneChange) { cropStart.current = point; cropBox.current = null; return; } const part = (e.target as Element).getAttribute("data-camera-part"); drag.current = part === "target" ? "target" : "position"; move(point, drag.current); }}
        onPointerMove={e => { if (disabled) return; const point = planPoint(e.clientX,e.clientY,e.currentTarget.getBoundingClientRect()); if (cropStart.current && onZoneChange) { const start = cropStart.current; const box = { x: Math.min(start.x,point.x),y: Math.min(start.y,point.y),width: Math.abs(point.x-start.x),height: Math.abs(point.y-start.y) }; cropBox.current = box; setCropPreview(box); } else if (drag.current) move(point, drag.current); }}
        onPointerUp={() => { const box = cropBox.current; if (!disabled && box && box.width >= 2 && box.height >= 2) { onZoneChange?.(box); setMode("camera"); } drag.current = null; cropStart.current = null; cropBox.current = null; setCropPreview(null); }} onPointerCancel={() => { drag.current = null; cropStart.current = null; cropBox.current = null; setCropPreview(null); }}>
        {(cropPreview ?? zone) && <rect x={(cropPreview ?? zone)?.x} y={(cropPreview ?? zone)?.y} width={(cropPreview ?? zone)?.width} height={(cropPreview ?? zone)?.height} fill="var(--primary)" fillOpacity="0.08" stroke="currentColor" strokeWidth="0.5" strokeDasharray="1 0.5" pointerEvents="none" />}
        <defs><marker id={sightlineId} markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5" fill="currentColor" /></marker></defs>
        {camera && <>
          <line x1={camera.position.x} y1={camera.position.y} x2={camera.target.x} y2={camera.target.y} stroke="currentColor" strokeWidth="0.6" markerEnd={`url(#${sightlineId})`} />
          {(["position", "target"] as const).map(part => <circle key={part} data-camera-part={part} cx={camera[part].x} cy={camera[part].y} r={part === "position" ? 2 : 1.6} fill="currentColor" stroke="var(--background)" strokeWidth="0.5" tabIndex={disabled ? -1 : 0} role="slider" aria-label={part === "position" ? frenchCopy("Camera position") : frenchCopy("Camera sightline target")} aria-valuetext={`${Math.round(camera[part].x)}%, ${Math.round(camera[part].y)}%`} className="cursor-move focus:outline-none"
            onKeyDown={e => { if (disabled || !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return; e.preventDefault(); const p = camera[part]; move({ x: Math.max(0, Math.min(100, p.x + (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0))), y: Math.max(0, Math.min(100, p.y + (e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0))) }, part); }} />)}
        </>}
      </svg>
    </div>
    {roomGuide && <div className="space-y-1"><p className="text-xs font-medium text-foreground"><FrenchText text={"Room crop · Camera direction"} /></p><img src={roomGuide} alt={frenchCopy("Selected room crop with camera position and viewing direction")} className="block w-full rounded-md border border-border" draggable={false} /></div>}
    {((camera && onSightlineCuesChange) || onFlooringMaterialChange) && <div className="space-y-2 rounded-md border border-border bg-muted/20 p-3">
      {camera && onSightlineCuesChange && (() => {
        const activeCues = sightlineCues ?? defaultSightlineCues(camera);
        const updateCue = (field: keyof EyeLevelSightlineCues, value: string) => onSightlineCuesChange({ ...activeCues, [field]: value });
        return <>
          <div className="space-y-1">
            <Label htmlFor="sightline-left" className="text-xs text-muted-foreground"><FrenchText text={"Left of camera"} /></Label>
            <Input id="sightline-left" value={activeCues.left} maxLength={240} disabled={disabled} onChange={e => updateCue("left", e.target.value)} placeholder={frenchCopy("e.g. Curved floor-to-ceiling terrace glass windows")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="sightline-ahead" className="text-xs text-muted-foreground"><FrenchText text={"Straight ahead"} /></Label>
            <Input id="sightline-ahead" value={activeCues.ahead} maxLength={240} disabled={disabled} onChange={e => updateCue("ahead", e.target.value)} placeholder={frenchCopy("e.g. Open dining zone & solid far plaster wall")} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="sightline-right" className="text-xs text-muted-foreground"><FrenchText text={"Right of camera"} /></Label>
            <Input id="sightline-right" value={activeCues.right} maxLength={240} disabled={disabled} onChange={e => updateCue("right", e.target.value)} placeholder={frenchCopy("e.g. Open-plan Italian kitchen island and cabinetry")} />
          </div>
        </>;
      })()}
      {onFlooringMaterialChange && <div className="space-y-1">
        <Label htmlFor="eye-level-flooring-material" className="text-xs text-muted-foreground"><FrenchText text={"Flooring Material"} /></Label>
        <Select value={flooringMaterial} disabled={disabled} onValueChange={value => onFlooringMaterialChange(value as EyeLevelFlooringMaterial)}>
          <SelectTrigger id="eye-level-flooring-material"><SelectValue /></SelectTrigger>
          <SelectContent>{(Object.entries(EYE_LEVEL_FLOORING_OPTIONS) as [EyeLevelFlooringMaterial, string][]).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent>
        </Select>
      </div>}
    </div>}
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1"><Camera className="size-3.5" />{EYE_LEVEL_HEIGHT_M} m · {EYE_LEVEL_LENS_MM} <FrenchText text={" mm"} /></span>
      <span className="inline-flex items-center gap-1"><Crosshair className="size-3.5" />{camera ? `${Math.round(camera.position.x)}%, ${Math.round(camera.position.y)}% → ${Math.round(camera.target.x)}%, ${Math.round(camera.target.y)}%` : frenchCopy("Camera not placed")}</span>
      {camera && <Button variant="ghost" size="icon" aria-label={frenchCopy("Remove camera pin")} title={frenchCopy("Remove camera pin")} disabled={disabled} onClick={() => onChange(null)}><Trash2 className="size-3.5" /></Button>}
    </div>
  </div>;
}