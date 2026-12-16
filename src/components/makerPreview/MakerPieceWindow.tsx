import { useMemo, useState, type ReactNode } from "react";
import { Check, ChevronRight, Layers, Maximize2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import ProductFullscreenGallery from "@/components/trade/ProductFullscreenGallery";
import { cn } from "@/lib/utils";
import { fixedMaterialRows } from "@/lib/fixedMaterialRows";
import { formatDimensionsMultiline, formatImperialDimensions } from "@/lib/formatDimensions";
import { formatHandcrafted } from "@/lib/formatHandcrafted";
import {
  initialSelection, photoForSelection, pieceFinishAxes, selectedDimensions, swatchForOption, unavailableOptions, variantChoice,
  type PreviewAxisKey, type PreviewSelection, type PreviewSwatch, type PreviewVariant,
} from "@/lib/makerPreviewPiece";

export type MakerPreviewPiece = {
  id: string; title: string; subtitle: string | null; category: string | null; subcategory: string | null;
  materials: string | null; materials_description: string | null; dimensions: string | null; description: string | null;
  edition: string | null; lead_time: string | null; origin: string | null;
  image_url: string | null; hover_image_url: string | null; gallery_images: string[]; variants: PreviewVariant[];
  base_axis_label?: string | null; top_axis_label?: string | null; variant_image_map?: unknown; swatches?: PreviewSwatch[];
};

const row = "border-t border-border";

/**
 * A maker's piece as the Trade piece page presents it (photo strip, counter, finish selectors,
 * dimensions, lead time), without prices or ordering. `children` is the comment thread.
 */
export default function MakerPieceWindow({ piece, designerName, onClose, children }: { piece: MakerPreviewPiece; designerName: string; onClose: () => void; children: ReactNode }) {
  // Same photo list and order as the Trade piece page: the gallery when there is one, else the cover photos.
  const photos = useMemo(() => Array.from(new Set((piece.gallery_images.length ? piece.gallery_images : [piece.image_url, piece.hover_image_url]).filter((url): url is string => !!url))), [piece]);
  const swatches = piece.swatches ?? [];
  const axes = useMemo(() => pieceFinishAxes(piece), [piece]);
  const [selection, setSelection] = useState<PreviewSelection>(() => initialSelection(axes));
  const [openAxis, setOpenAxis] = useState<PreviewAxisKey | "samples" | null>(null);
  const [photo, setPhoto] = useState(0);
  const [hoverPhoto, setHoverPhoto] = useState<number | null>(null);
  const [fullscreen, setFullscreen] = useState<number | null>(null);

  // The counter names the photo on the stage, so a hovered thumbnail and its number never disagree.
  const shown = hoverPhoto ?? photo;
  const choice = variantChoice(axes, selection);
  const dimensions = formatDimensionsMultiline(selectedDimensions(piece, choice));
  const imperial = formatImperialDimensions(dimensions);
  const handcrafted = formatHandcrafted(piece.origin, null);
  // Samples not already offered through a finish selector get their own list.
  const looseSamples = swatches.filter(swatch => !axes.some(axis => axis.key !== "size" && axis.options.some(option => swatchForOption([swatch], option))));

  const pick = (key: PreviewAxisKey, option: string) => {
    const next: PreviewSelection = { ...selection };
    if (next[key] === option && (axes.find(axis => axis.key === key)?.options.length ?? 0) > 1) delete next[key]; else next[key] = option;
    setSelection(next);
    const index = photoForSelection(piece, next, key, photos.length, axes);
    if (index !== undefined) { setHoverPhoto(null); setPhoto(index); }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open && fullscreen === null) onClose(); }}>
      <DialogContent
        className="max-h-[92vh] w-[calc(100vw-2rem)] max-w-6xl overflow-y-auto rounded-none p-5 md:p-8"
        onInteractOutside={event => { if (fullscreen !== null) event.preventDefault(); }}
        onEscapeKeyDown={event => { if (fullscreen !== null) event.preventDefault(); }}
      >
        {/* Phone order: photos, title and choices, then the description. Desktop: description sits under the photos. */}
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:gap-y-0">
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
            <div className="flex min-w-0 flex-col-reverse gap-3 md:flex-row md:items-stretch md:gap-4">
              {photos.length > 1 && <div className="md:relative md:w-20 md:shrink-0">
                <div aria-label="Piece photos" onMouseLeave={() => setHoverPhoto(null)}
                  className="flex gap-2 overflow-x-auto [scrollbar-width:none] md:absolute md:inset-0 md:flex-col md:overflow-y-auto md:overflow-x-hidden">
                  {photos.map((url, index) => <button key={url} type="button" aria-label={`Show photo ${index + 1}`} aria-pressed={index === photo}
                    onMouseEnter={() => setHoverPhoto(index)} onFocus={() => setHoverPhoto(index)} onBlur={() => setHoverPhoto(current => (current === index ? null : current))}
                    onClick={() => { setPhoto(index); setHoverPhoto(null); }}
                    className={cn("h-16 w-16 shrink-0 overflow-hidden border bg-muted/40 transition-colors md:h-20 md:w-20",
                      index === photo ? "border-foreground" : "border-border/60 hover:border-foreground/50", hoverPhoto === index && "border-accent")}>
                    <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
                  </button>)}
                </div>
              </div>}
              <div className="relative flex aspect-[4/3] min-w-0 flex-1 items-center justify-center overflow-hidden bg-muted/40">
                {photos[shown] && <img src={photos[shown]} alt={`${piece.title} — photo ${shown + 1}`} className="h-full w-full object-contain" />}
                {photos.length > 1 && <span data-testid="piece-photo-counter" className="pointer-events-none absolute bottom-4 left-4 bg-background/80 px-2.5 py-1 font-body text-[11px] font-light tabular-nums tracking-widest text-muted-foreground">
                  {shown + 1} / {photos.length}
                </span>}
                {photos.length > 0 && <button type="button" aria-label="Open full-screen gallery" title="Full screen" onClick={() => setFullscreen(shown)}
                  className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center bg-background/85 text-foreground transition-colors hover:bg-background">
                  <Maximize2 className="h-4 w-4" strokeWidth={1.5} />
                </button>}
              </div>
            </div>
          </div>
          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            {handcrafted && <p className={cn("flex lg:mt-6 items-center gap-3 py-4 font-body text-sm text-foreground/80", row)}><Layers className="h-4 w-4 text-accent" strokeWidth={1.5} />{handcrafted}</p>}
            {piece.description && <p className={cn("whitespace-pre-wrap pt-4 font-body text-sm leading-relaxed text-foreground/80", row, !handcrafted && "lg:mt-6")}>{piece.description.replace(/<[^>]*>/g, "")}</p>}
          </div>

          <div className="row-start-2 min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <p className="font-body text-[11px] uppercase tracking-[0.22em] text-accent">{designerName}</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-2 pr-8">
              <DialogTitle className="font-display text-[1.5rem] font-normal leading-tight md:text-[1.85rem]">{piece.title}</DialogTitle>
              {piece.edition && <span className="inline-block rounded-[1px] bg-muted px-2.5 py-1 font-body text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{piece.edition}</span>}
            </div>
            <DialogDescription className="mt-1 font-body text-xs text-muted-foreground">{[piece.subtitle, piece.category, piece.subcategory].filter(Boolean).join(" · ") || designerName}</DialogDescription>

            <div className="mt-6">
              {axes.map(axis => {
                const open = openAxis === axis.key;
                const blocked = unavailableOptions(axis, piece.variants, choice);
                return <div key={axis.key} className={row}>
                  <button type="button" aria-expanded={open} onClick={() => setOpenAxis(open ? null : axis.key)}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left font-body text-[15px] text-foreground/80 hover:text-foreground">
                    {axis.title}<ChevronRight className={cn("h-4 w-4 shrink-0 transition-transform", open && "rotate-90")} strokeWidth={1.5} />
                  </button>
                  {open && <ul role="listbox" aria-label={axis.title} className="space-y-1 pb-4">
                    {axis.options.map(option => {
                      const sample = axis.key === "size" ? undefined : swatchForOption(swatches, option);
                      const active = selection[axis.key] === option;
                      const off = blocked.includes(option);
                      return <li key={option}>
                        <button type="button" role="option" aria-selected={active} disabled={off} onClick={() => pick(axis.key, option)}
                          title={off ? "Not available with the other choices" : undefined}
                          className={cn("flex w-full items-center gap-3 border px-3 py-2 text-left font-body text-sm transition-colors",
                            active ? "border-foreground text-foreground" : "border-transparent text-foreground/80 hover:border-border", off && "cursor-not-allowed opacity-40")}>
                          {sample?.image_url && <img src={sample.image_url} alt="" loading="lazy" className="h-10 w-10 shrink-0 object-cover" />}
                          <span className="min-w-0 flex-1">{option}</span>
                          {active && <Check className="h-4 w-4 shrink-0" strokeWidth={1.5} />}
                        </button>
                      </li>;
                    })}
                  </ul>}
                </div>;
              })}
              {looseSamples.length > 0 && <div className={row}>
                <button type="button" aria-expanded={openAxis === "samples"} onClick={() => setOpenAxis(openAxis === "samples" ? null : "samples")}
                  className="flex w-full items-center justify-between gap-4 py-4 text-left font-body text-[15px] text-foreground/80 hover:text-foreground">
                  Material Samples<ChevronRight className={cn("h-4 w-4 shrink-0 transition-transform", openAxis === "samples" && "rotate-90")} strokeWidth={1.5} />
                </button>
                {openAxis === "samples" && <ul className="grid grid-cols-4 gap-3 pb-4 sm:grid-cols-5">
                  {looseSamples.map(sample => {
                    const index = sample.image_indices.map(value => value - 1).find(value => value >= 0 && value < photos.length);
                    return <li key={sample.name}>
                      <button type="button" disabled={index === undefined} onClick={() => { if (index !== undefined) { setHoverPhoto(null); setPhoto(index); } }} className="block w-full text-center disabled:cursor-default">
                        <span className="mx-auto block h-14 w-14 overflow-hidden border border-border bg-muted">{sample.image_url && <img src={sample.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />}</span>
                        <span className="mt-1 block font-body text-[10px] leading-tight text-muted-foreground">{sample.name}</span>
                      </button>
                    </li>;
                  })}
                </ul>}
              </div>}
              {axes.filter(axis => axis.key !== "size" && selection[axis.key]).map(axis =>
                <p key={axis.key} className={cn("py-4 font-body text-[15px] text-foreground", row)}>{axis.name}: {selection[axis.key]}</p>)}
              {dimensions && <div className={cn("py-5", row)}>
                <p className="whitespace-pre-line font-body text-[15px] text-foreground/80">{dimensions}</p>
                {imperial && <p className="mt-1 whitespace-pre-line font-body text-xs text-muted-foreground">{imperial}</p>}
              </div>}
              {fixedMaterialRows(piece.materials)?.map(text => <p key={text} className={cn("py-4 font-body text-sm leading-relaxed text-foreground/80", row)}>{text}</p>) ?? ((piece.materials_description || piece.materials) && <p className={cn("py-4 font-body text-sm leading-relaxed text-foreground/80", row)}>{piece.materials_description || piece.materials}</p>)}
              {piece.lead_time && <p className={cn("py-4 font-mono text-[11px] uppercase tracking-[0.08em] text-muted-foreground", row)}>Production lead time: {piece.lead_time}</p>}
            </div>

            <div className={cn("pt-5", row)}>
              <p className="mb-3 font-body text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Comments on this piece</p>
              {children}
            </div>
          </div>
        </div>
        <ProductFullscreenGallery open={fullscreen !== null} onClose={() => setFullscreen(null)} startIndex={fullscreen ?? 0} images={photos} alt={piece.title} />
      </DialogContent>
    </Dialog>
  );
}
