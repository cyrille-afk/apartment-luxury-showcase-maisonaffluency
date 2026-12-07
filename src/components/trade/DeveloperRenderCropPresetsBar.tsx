import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState, type FormEvent } from "react";
import { BookmarkPlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MAX_CROP_PRESET_NAME_LENGTH,
  findCropPresetByName,
  formatCropPresetSummary,
  validateCropPresetName,
  type DeveloperRenderCropPreset,
} from "@/lib/developerRenderCropPresets";

type Props = {
  presets: readonly DeveloperRenderCropPreset[];
  loading: boolean;
  loadError: string | null;
  busy: boolean;
  ready: boolean;
  activePresetId: string | null;
  onApply: (preset: DeveloperRenderCropPreset) => void;
  onSave: (name: string, existing?: DeveloperRenderCropPreset) => Promise<void>;
  onDelete: (preset: DeveloperRenderCropPreset) => Promise<void>;
};

export default function DeveloperRenderCropPresetsBar({
  presets,
  loading,
  loadError,
  busy,
  ready,
  activePresetId,
  onApply,
  onSave,
  onDelete,
}: Props) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const matchingPreset = findCropPresetByName(presets, name);
  const disabled = busy || saving || deletingId !== null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (disabled || !ready) return;
    const validationError = validateCropPresetName(name);
    if (validationError) {
      setActionError(validationError);
      return;
    }
    setSaving(true);
    setActionError(null);
    try {
      await onSave(name, matchingPreset);
      setName("");
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "The crop preset couldn’t be saved.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (preset: DeveloperRenderCropPreset) => {
    if (disabled) return;
    setDeletingId(preset.id);
    setActionError(null);
    try {
      await onDelete(preset);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "The crop preset couldn’t be deleted.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-2 rounded-md border border-border bg-muted/20 p-3">
      <form onSubmit={event => void handleSubmit(event)} className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground"><FrenchText text={"Presets"} /></span>
        <Input
          type="text"
          value={name}
          onChange={event => {
            setName(event.target.value);
            if (actionError) setActionError(null);
          }}
          maxLength={MAX_CROP_PRESET_NAME_LENGTH}
          disabled={disabled || !ready}
          placeholder={frenchCopy("Name current framing (e.g. Living 16:9)")}
          aria-label={frenchCopy("Crop preset name")}
          className="h-8 min-w-[11rem] flex-1 bg-background text-xs"
        />
        <Button type="submit" size="sm" variant="outline" disabled={disabled || !ready}>
          <BookmarkPlus />
          {saving ? frenchCopy("Saving…") : matchingPreset ? frenchCopy("Update preset") : frenchCopy("Save preset")}
        </Button>
      </form>

      {loading ? (
        <p className="text-xs text-muted-foreground"><FrenchText text={"Loading saved presets…"} /></p>
      ) : presets.length > 0 ? (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={frenchCopy("Saved crop presets")}>
          {presets.map(preset => {
            const active = activePresetId === preset.id;
            const summary = formatCropPresetSummary(preset);
            return (
              <div
                key={preset.id}
                className={`inline-flex max-w-full items-center overflow-hidden rounded-md border text-xs ${
                  active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground"
                }`}
              >
                <button
                  type="button"
                  disabled={disabled || !ready}
                  aria-pressed={active}
                  title={`${preset.name} (${summary})`}
                  onClick={() => {
                    setActionError(null);
                    onApply(preset);
                  }}
                  className="flex min-w-0 items-center gap-1.5 px-2.5 py-1 text-left transition-colors hover:opacity-90 disabled:pointer-events-none disabled:opacity-50"
                >
                  <span className="max-w-[11rem] truncate font-medium">{preset.name}</span>
                  <span className={active ? "shrink-0 text-primary-foreground/80" : "shrink-0 text-muted-foreground"}>{summary}</span>
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={frenchTemplate("Delete preset __MA_VALUE_0__", [preset.name])}
                  onClick={() => void handleDelete(preset)}
                  className={`border-l px-1.5 py-1 transition-colors disabled:pointer-events-none disabled:opacity-50 ${
                    active
                      ? "border-primary-foreground/20 hover:bg-primary-foreground/15"
                      : "border-border text-muted-foreground hover:bg-muted hover:text-destructive"
                  }`}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        !loadError && <p className="text-xs text-muted-foreground"><FrenchText text={"Save a named framing to reuse it on future developer renders."} /></p>
      )}

      {(actionError || loadError) && <p role="alert" className="text-xs text-destructive">{actionError ?? loadError}</p>}
    </div>
  );
}