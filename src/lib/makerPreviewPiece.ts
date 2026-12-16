/**
 * Finish choices for a piece in a private maker preview. Built only from the
 * names the preview projection carries (never prices), with the same titles
 * the Trade piece page uses for each axis.
 */
import { getBasePlaceholder, getTopPlaceholder, isDimensionAxisLabel } from "@/lib/variantPlaceholders";
import { buildProductFinishMap, resolveFinishImageIndex, resolveVariantImageIndex } from "@/lib/variantImageMap";
import { isStoneFinishPalette, stoneFinishFamily } from "@/lib/finishDuplication";

export type PreviewVariant = { label: string | null; base: string | null; top: string | null };
export type PreviewSwatch = { name: string; image_url: string | null; category: string | null; image_indices: number[] };
export type PreviewAxisKey = "base" | "top" | "size";
/** `values` maps a listed option to the recorded variant value when they differ (a stone finish to its stone family). */
export type PreviewAxis = { key: PreviewAxisKey; title: string; name: string; options: string[]; values?: Record<string, string> };
export type PreviewSelection = Partial<Record<PreviewAxisKey, string>>;

const distinct = (values: (string | null | undefined)[]) =>
  Array.from(new Set(values.map(value => value?.trim() ?? "").filter(Boolean)));
const fold = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** "Select Your Structure Finish" → "Structure Finish", for the line that names the choice. */
const axisName = (title: string) => title.replace(/^select your\s+/i, "");

export function pieceFinishAxes(piece: { base_axis_label?: string | null; top_axis_label?: string | null; variants: PreviewVariant[]; swatches?: PreviewSwatch[] }): PreviewAxis[] {
  const axes: PreviewAxis[] = [];
  const bases = distinct(piece.variants.map(v => v.base));
  const tops = distinct(piece.variants.map(v => v.top));
  const samples = distinct((piece.swatches ?? []).map(swatch => swatch.name));
  // One stone for the whole piece: a single list of the actual finishes, never a separate family list.
  if (!tops.length && bases.length && samples.length && isStoneFinishPalette(bases)) {
    const values: Record<string, string> = {};
    for (const sample of samples) { const family = stoneFinishFamily(sample, bases); if (family) values[sample] = family; }
    const options = samples.filter(sample => values[sample]);
    if (options.length) {
      axes.push({ key: "base", title: "Select Your Stone Finish", name: "Stone Finish", options, values });
      const sizes = distinct(piece.variants.map(v => v.label));
      if (sizes.length > 1) axes.push({ key: "size", title: "Select Your Size", name: "Size", options: sizes });
      return axes;
    }
  }
  const add = (key: "base" | "top", label: string | null | undefined, options: string[], title: string) => {
    if (!options.length) return;
    // An axis labelled as a size is a size list, not a finish.
    if (isDimensionAxisLabel(label)) axes.push({ key, title: "Select Your Size", name: "Size", options });
    else axes.push({ key, title, name: axisName(title), options });
  };
  // The Trade page lists the top axis first (e.g. Upholstery, then Structure Finish).
  add("top", piece.top_axis_label, tops, getTopPlaceholder({ top_axis_label: piece.top_axis_label }));
  add("base", piece.base_axis_label, bases, getBasePlaceholder({ base_axis_label: piece.base_axis_label }));
  const sizes = distinct(piece.variants.map(v => v.label));
  if (sizes.length > 1) axes.push({ key: "size", title: "Select Your Size", name: "Size", options: sizes });
  return axes;
}

/** Axes with a single value are already decided; the rest start unselected. */
export function initialSelection(axes: PreviewAxis[]): PreviewSelection {
  const selection: PreviewSelection = {};
  for (const axis of axes) if (axis.options.length === 1) selection[axis.key] = axis.options[0];
  return selection;
}

const field: Record<PreviewAxisKey, keyof PreviewVariant> = { base: "base", top: "top", size: "label" };

/** The choices as recorded on the variants (a listed stone finish becomes its stone family). */
export function variantChoice(axes: PreviewAxis[], selection: PreviewSelection): PreviewSelection {
  const choice: PreviewSelection = {};
  for (const axis of axes) { const picked = selection[axis.key]; if (picked) choice[axis.key] = axis.values?.[picked] ?? picked; }
  return choice;
}

/** Options of one axis that no recorded variant combines with the other current choices (`selection` as recorded, see variantChoice). */
export function unavailableOptions(axis: PreviewAxis, variants: PreviewVariant[], selection: PreviewSelection): string[] {
  const others = (Object.keys(selection) as PreviewAxisKey[]).filter(key => key !== axis.key && selection[key]);
  return axis.options.filter(option => !variants.some(variant =>
    (variant[field[axis.key]]?.trim() ?? "") === (axis.values?.[option] ?? option)
    && others.every(key => {
      const value = variant[field[key]]?.trim() ?? "";
      // A variant row with an empty size applies to every size.
      return value === selection[key] || (key === "size" && !value);
    })));
}

/** The recorded size for the current choices, falling back to the piece's own dimensions. */
export function selectedDimensions(piece: { dimensions?: string | null; variants: PreviewVariant[] }, selection: PreviewSelection): string | null {
  if (selection.size) return selection.size;
  const match = piece.variants.find(variant =>
    (!selection.base || variant.base?.trim() === selection.base) && (!selection.top || variant.top?.trim() === selection.top) && variant.label?.trim());
  return match?.label?.trim() || piece.dimensions?.trim() || distinct(piece.variants.map(v => v.label))[0] || null;
}

/** Finish sample whose name matches an option, so the option can show its photo. */
export function swatchForOption(swatches: PreviewSwatch[], option: string): PreviewSwatch | undefined {
  const key = fold(option);
  if (!key) return undefined;
  return swatches.find(swatch => fold(swatch.name) === key)
    ?? swatches.find(swatch => { const name = fold(swatch.name); return !!name && (key.includes(name) || name.includes(key)); });
}

/** Photo (0-based) that shows the chosen finish, when one is recorded; undefined keeps the current photo. */
export function photoForSelection(
  piece: { variant_image_map?: unknown; variants: PreviewVariant[]; swatches?: PreviewSwatch[] },
  selection: PreviewSelection, changed: PreviewAxisKey, photoCount: number, axes: PreviewAxis[] = [],
): number | undefined {
  const picked = selection[changed];
  if (!picked) return undefined;
  const value = picked;
  selection = variantChoice(axes.length ? axes : (Object.keys(selection) as PreviewAxisKey[]).map(key => ({ key, title: "", name: "", options: [] })), selection);
  const swatch = changed === "size" ? undefined : swatchForOption(piece.swatches ?? [], value);
  const mapped = swatch?.image_indices.map(index => index - 1).find(index => index >= 0 && index < photoCount);
  if (mapped !== undefined) return mapped;
  const map = buildProductFinishMap(piece.variant_image_map);
  if (!map) return undefined;
  const hasBase = piece.variants.some(v => v.base?.trim());
  const hasTop = piece.variants.some(v => v.top?.trim());
  return resolveVariantImageIndex(map, {
    base: selection.base, top: selection.top, size: selection.size, label: selection[changed] ?? value,
    variants: piece.variants, imageCount: photoCount, requireCompletePair: hasBase && hasTop,
  }) ?? resolveFinishImageIndex(map, selection[changed] ?? value, photoCount);
}
