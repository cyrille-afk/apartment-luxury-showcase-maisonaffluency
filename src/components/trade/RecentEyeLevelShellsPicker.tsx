import { useFrenchTemplate } from "@/components/FrenchText";
import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, History, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  filterUnrecordedStorageShells,
  formatShellTimestamp,
  mergeRecentShells,
  normalizeShellUrl,
  type RecentEyeLevelShell,
} from "@/lib/recentEyeLevelShells";

type Props = {
  localShells: readonly RecentEyeLevelShell[];
  activeShellUrl: string | null;
  canListStored: boolean;
  disabled?: boolean;
  onSelect: (shell: RecentEyeLevelShell) => void;
};

export default function RecentEyeLevelShellsPicker({ localShells, activeShellUrl, canListStored, disabled, onSelect }: Props) {
  const frenchTemplate = useFrenchTemplate();
  const frenchCopy = useFrenchCopy();
  const [storedShells, setStoredShells] = useState<RecentEyeLevelShell[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(true);

  const loadStoredShells = useCallback(async () => {
    if (!canListStored) return;
    setLoading(true);
    try {
      const [historyRes, storageRes] = await Promise.all([
        supabase.from("ai_render_history").select("result_image_url, mode, prompt_note, created_at").order("created_at", { ascending: false }).limit(80),
        supabase.storage.from("assets").list("axonometric", { limit: 24, sortBy: { column: "created_at", order: "desc" } }),
      ]);
      const historyRows = historyRes.data ?? [];
      const recordedShells: RecentEyeLevelShell[] = [];
      const nonShellUrls: string[] = [];
      for (const row of historyRows) {
        if (!row.result_image_url) continue;
        if (row.mode === "eye_level_shell") {
          const note = row.prompt_note ?? "";
          recordedShells.push({
            url: row.result_image_url,
            createdAt: row.created_at,
            ...(note.includes("180°") ? { direction: "reverse" as const } : {}),
            ...(note ? { label: note } : {}),
          });
        } else {
          nonShellUrls.push(row.result_image_url);
        }
      }
      const unrecorded = filterUnrecordedStorageShells(
        storageRes.data ?? [],
        nonShellUrls,
        path => supabase.storage.from("assets").getPublicUrl(path).data.publicUrl,
      );
      setStoredShells(mergeRecentShells(recordedShells, unrecorded));
    } catch {
      // Keep local shells available even if storage listing is temporarily unavailable.
    } finally {
      setLoading(false);
    }
  }, [canListStored]);

  useEffect(() => { void loadStoredShells(); }, [loadStoredShells]);

  const shells = useMemo(() => mergeRecentShells(localShells, storedShells), [localShells, storedShells]);
  const activeKey = activeShellUrl ? normalizeShellUrl(activeShellUrl) : null;

  if (!loading && shells.length === 0) return null;

  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/10 p-3">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => setOpen(v => !v)} className="flex min-w-0 items-center gap-1.5 text-left text-xs font-medium text-foreground">
          <History className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate"><FrenchText text={"Recent generated shells ("} />{shells.length})</span>
          {open ? <ChevronUp className="size-3.5 shrink-0 text-muted-foreground" /> : <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />}
        </button>
        {canListStored && (
          <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" disabled={loading || disabled} onClick={() => void loadStoredShells()}>
            <RefreshCw className={`size-3 ${loading ? "animate-spin" : ""}`} /><FrenchText text={"Refresh"} /></Button>
        )}
      </div>

      {open && (
        <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-3">
          {shells.map(shell => {
            const isActive = activeKey !== null && normalizeShellUrl(shell.url) === activeKey;
            return (
              <button
                key={normalizeShellUrl(shell.url)}
                type="button"
                disabled={disabled || isActive}
                onClick={() => onSelect(shell)}
                className={`group relative overflow-hidden rounded-md border text-left transition ${isActive ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-primary/60"} disabled:cursor-default`}
              >
                <div className="aspect-[4/3] w-full bg-muted/20">
                  <img src={shell.url} alt={frenchTemplate("Generated shell from __MA_VALUE_0__", [formatShellTimestamp(shell.createdAt)])} loading="lazy" className="h-full w-full object-cover" />
                </div>
                <div className="flex items-center justify-between gap-1 bg-background/95 px-2 py-1 text-[10px] text-muted-foreground">
                  <span className="truncate">{formatShellTimestamp(shell.createdAt)}</span>
                  {isActive ? (
                    <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-foreground"><Check className="size-2.5" /><FrenchText text={"Active"} /></span>
                  ) : shell.direction === "reverse" ? (
                    <span className="shrink-0 font-medium text-foreground">180°</span>
                  ) : (
                    <span className="shrink-0 font-medium text-foreground opacity-0 transition-opacity group-hover:opacity-100"><FrenchText text={"Use"} /></span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}