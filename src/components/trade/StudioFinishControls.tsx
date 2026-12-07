import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState } from "react";
import { Lock, Unlock, X, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { studioFinishGroups, type StudioFinishProduct, type StudioFinishSelection, type StudioFinish } from "@/lib/studioFinishes";
import { StudioFinishMagnifier } from "./StudioFinishMagnifier";

export function StudioFinishControls({ product, selection, onChange, disabled = false, compact = false }: { product: StudioFinishProduct; selection: StudioFinishSelection; onChange: (selection: StudioFinishSelection) => void; disabled?: boolean; compact?: boolean }) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const [preview, setPreview] = useState<StudioFinish | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const groups = studioFinishGroups(product);
  const active = groups.flatMap(group => {
    const finish = group.options.find(f => f.id === selection.ids[group.key]);
    return finish ? [finish] : [];
  });
  const activeLabel = active.map(finish => finish.name).join(" · ") || product.materials || "Original catalogue materials · supplier finishes unconfirmed";
  const controls = <div className="min-w-0 space-y-3 text-left" onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
    <div className="flex items-center justify-between gap-2">
      <span className="font-body text-[10px] text-muted-foreground"><FrenchText text={"Material / Finish"} /></span>
      <Button variant="ghost" size="icon" disabled={disabled || !groups.length} className="h-8 w-8 shrink-0 cursor-pointer" aria-label={selection.locked ? frenchCopy("Unlock finish") : frenchCopy("Lock finish")} title={selection.locked ? frenchCopy("Unlock finish") : frenchCopy("Lock finish for 3D export")} aria-pressed={selection.locked} onClick={() => { onChange({ ...selection, locked: !selection.locked }); if (!selection.locked) setPickerOpen(false); }}>
        {selection.locked ? <Lock className="size-3.5" /> : <Unlock className="size-3.5 text-muted-foreground" />}
      </Button>
    </div>
    {groups.map(group => <div key={group.key} className="min-w-0">
      <p className="font-body text-[10px] leading-relaxed text-muted-foreground">{group.label}: <span className="text-foreground">{group.options.find(f => f.id === selection.ids[group.key])?.name}</span></p>
      <div className={`mt-1 flex max-w-full gap-2 p-1 ${compact ? "flex-wrap" : "overflow-x-auto"}`} role="group" aria-label={group.label}>
        {group.options.map(finish => <div key={finish.id} className="flex w-8 shrink-0 flex-col items-center gap-1">
          <Button variant="ghost" size="icon" aria-label={frenchTemplate("Select __MA_VALUE_0__", [finish.name])} title={finish.name} aria-pressed={selection.ids[group.key] === finish.id} disabled={disabled || selection.locked} className={`h-8 w-8 shrink-0 cursor-pointer overflow-hidden !rounded-full border p-0 ${selection.ids[group.key] === finish.id ? "border-foreground ring-1 ring-foreground ring-offset-2 ring-offset-background" : "border-border"}`} onClick={() => onChange({ ...selection, ids: { ...selection.ids, [group.key]: finish.id } })}>
          {finish.image_url ? <img src={finish.image_url} alt="" className="h-full w-full rounded-full object-cover" /> : <span className="font-body text-[9px] text-muted-foreground">{finish.name.slice(0, 2)}</span>}
          </Button>
          {finish.image_url && <Button variant="ghost" size="icon" aria-label={frenchTemplate("Inspect __MA_VALUE_0__ finish", [finish.name])} title={frenchTemplate("Magnify __MA_VALUE_0__", [finish.name])} className="size-7 cursor-zoom-in text-muted-foreground hover:text-foreground" onClick={() => { setPickerOpen(false); setPreview(finish); }}><ZoomIn className="size-3.5" /></Button>}
        </div>)}
      </div>
    </div>)}
    {!groups.length && <p className="font-body text-[10px] leading-relaxed text-muted-foreground">{product.materials || frenchCopy("Original catalogue materials · supplier finishes unconfirmed")}</p>}
  </div>;
  const magnifier = <StudioFinishMagnifier finish={preview} onClose={() => setPreview(null)} />;
  if (!compact) return <div className="mt-3">{controls}{magnifier}</div>;
  return <div className="mt-3 min-w-0" onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
    <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" disabled={!groups.length} aria-label={frenchTemplate("Edit finishes for __MA_VALUE_0__: __MA_VALUE_1__", [product.name, activeLabel])} title={activeLabel} className="h-9 w-full min-w-0 cursor-pointer justify-start gap-2 rounded-md px-2.5 font-body text-[11px] font-normal">
          <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
            {active.map(finish => <span key={finish.id} className="size-3 shrink-0 overflow-hidden !rounded-full border border-border bg-muted">{finish.image_url && <img src={finish.image_url} alt="" className="h-full w-full object-cover" />}</span>)}
          </span>
          <span className="min-w-0 flex-1 truncate text-left">{activeLabel}</span>
          {selection.locked ? <Lock className="!size-3 shrink-0" /> : <Unlock className="!size-3 shrink-0 text-muted-foreground" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={8} collisionPadding={16} sticky="always" aria-label={frenchTemplate("Material and finish options for __MA_VALUE_0__", [product.name])} className="flex max-h-[min(28rem,70dvh,var(--radix-popover-content-available-height))] w-80 max-w-[calc(100vw-2rem)] flex-col overflow-hidden p-0" onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
        <div className="flex shrink-0 items-center justify-between gap-2 p-4 pb-2">
          <p className="min-w-0 truncate font-body text-xs text-foreground">{product.name}</p>
          <Button variant="ghost" size="icon" className="size-8 shrink-0 cursor-pointer" aria-label={frenchCopy("Close finish options")} title={frenchCopy("Close finish options")} onClick={() => setPickerOpen(false)}><X className="size-4" /></Button>
        </div>
        <div className="min-h-0 overflow-y-auto p-4 pt-0">{controls}</div>
      </PopoverContent>
    </Popover>
    {magnifier}
  </div>;
}