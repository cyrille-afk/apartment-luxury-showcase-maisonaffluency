import { supabase } from "@/integrations/supabase/client";
import { CROP_ASPECTS, clampCropZoom, type CropAspectKey } from "@/lib/developerRenderCrop";

export const MAX_CROP_PRESET_NAME_LENGTH = 80;

export type DeveloperRenderCropPreset = {
  id: string;
  name: string;
  aspect: CropAspectKey;
  zoom: number;
  centerX: number;
  centerY: number;
};

export type DeveloperRenderCropPresetInput = Omit<DeveloperRenderCropPreset, "id">;

type PresetRow = {
  id: string;
  name: string;
  aspect: string;
  zoom: number;
  center_x: number;
  center_y: number;
};

const VALID_ASPECTS = new Set<string>(CROP_ASPECTS.map(option => option.key));

const clampUnit = (value: number): number => {
  if (!Number.isFinite(value)) return 0.5;
  return Math.min(1, Math.max(0, value));
};

const toAspectKey = (value: string): CropAspectKey =>
  VALID_ASPECTS.has(value) ? (value as CropAspectKey) : "original";

const mapPresetRow = (row: PresetRow): DeveloperRenderCropPreset => ({
  id: row.id,
  name: row.name,
  aspect: toAspectKey(row.aspect),
  zoom: clampCropZoom(row.zoom),
  centerX: clampUnit(row.center_x),
  centerY: clampUnit(row.center_y),
});

export function normalizeCropPresetName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

export function validateCropPresetName(name: string): string | null {
  const cleaned = normalizeCropPresetName(name);
  if (!cleaned) return "Enter a name for this crop preset.";
  if (cleaned.length > MAX_CROP_PRESET_NAME_LENGTH) {
    return `Preset name must be ${MAX_CROP_PRESET_NAME_LENGTH} characters or fewer.`;
  }
  return null;
}

export function findCropPresetByName(
  presets: readonly DeveloperRenderCropPreset[],
  name: string,
): DeveloperRenderCropPreset | undefined {
  const target = normalizeCropPresetName(name).toLowerCase();
  if (!target) return undefined;
  return presets.find(preset => normalizeCropPresetName(preset.name).toLowerCase() === target);
}

export function formatCropPresetSummary(preset: Pick<DeveloperRenderCropPreset, "aspect" | "zoom">): string {
  const aspectLabel = CROP_ASPECTS.find(option => option.key === preset.aspect)?.label ?? preset.aspect;
  const zoomPercent = Math.round(clampCropZoom(preset.zoom) * 100);
  return zoomPercent > 100 ? `${aspectLabel} · ${zoomPercent}%` : aspectLabel;
}

export async function listDeveloperRenderCropPresets(): Promise<DeveloperRenderCropPreset[]> {
  const { data, error } = await supabase
    .from("developer_render_crop_presets")
    .select("id, name, aspect, zoom, center_x, center_y")
    .order("updated_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message || "Saved crop presets couldn’t be loaded.");
  return (data ?? []).map(mapPresetRow);
}

export async function saveDeveloperRenderCropPreset(
  input: DeveloperRenderCropPresetInput,
  existing?: DeveloperRenderCropPreset,
): Promise<DeveloperRenderCropPreset> {
  const validationError = validateCropPresetName(input.name);
  if (validationError) throw new Error(validationError);
  const payload = {
    name: normalizeCropPresetName(input.name),
    aspect: toAspectKey(input.aspect),
    zoom: clampCropZoom(input.zoom),
    center_x: clampUnit(input.centerX),
    center_y: clampUnit(input.centerY),
  };
  if (existing) {
    const { data, error } = await supabase
      .from("developer_render_crop_presets")
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq("id", existing.id)
      .select("id, name, aspect, zoom, center_x, center_y")
      .single();
    if (error || !data) throw new Error(error?.message || "The crop preset couldn’t be updated.");
    return mapPresetRow(data);
  }
  const { data, error } = await supabase
    .from("developer_render_crop_presets")
    .insert(payload)
    .select("id, name, aspect, zoom, center_x, center_y")
    .single();
  if (error || !data) {
    if (error?.code === "23505") {
      const latest = await listDeveloperRenderCropPresets();
      const conflict = findCropPresetByName(latest, payload.name);
      if (conflict) return saveDeveloperRenderCropPreset({ ...input, name: payload.name }, conflict);
    }
    throw new Error(error?.message || "The crop preset couldn’t be saved.");
  }
  return mapPresetRow(data);
}

export async function deleteDeveloperRenderCropPreset(id: string): Promise<void> {
  const { error } = await supabase
    .from("developer_render_crop_presets")
    .delete()
    .eq("id", id);
  if (error) throw new Error(error.message || "The crop preset couldn’t be deleted.");
}