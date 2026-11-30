export type RecentEyeLevelShell = {
  url: string;
  createdAt: string;
  direction?: "original" | "reverse";
  label?: string;
};

export const MAX_RECENT_SHELLS = 12;

const IMAGE_FILE_RE = /\.(png|jpe?g|webp)$/i;

export function isDurableShellUrl(value: unknown): value is string {
  return typeof value === "string" && /^(https?:\/\/|\/)/.test(value);
}

export function normalizeShellUrl(url: string): string {
  const trimmed = url.trim();
  const cut = trimmed.search(/[?#]/);
  return cut >= 0 ? trimmed.slice(0, cut) : trimmed;
}

export function sanitizeRecentShells(raw: unknown): RecentEyeLevelShell[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: RecentEyeLevelShell[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (!isDurableShellUrl(record["url"])) continue;
    const createdAt = typeof record["createdAt"] === "string" && record["createdAt"].trim() ? record["createdAt"] : "";
    const direction = record["direction"] === "reverse" ? "reverse" : record["direction"] === "original" ? "original" : undefined;
    const label = typeof record["label"] === "string" && record["label"].trim() ? record["label"].trim().slice(0, 80) : undefined;
    cleaned.push({
      url: record["url"],
      createdAt,
      ...(direction ? { direction } : {}),
      ...(label ? { label } : {}),
    });
  }
  return mergeRecentShells(cleaned);
}

export function mergeRecentShells(...lists: (readonly RecentEyeLevelShell[])[]): RecentEyeLevelShell[] {
  const byKey = new Map<string, RecentEyeLevelShell>();
  for (const list of lists) {
    for (const entry of list) {
      if (!isDurableShellUrl(entry.url)) continue;
      const key = normalizeShellUrl(entry.url);
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, entry);
        continue;
      }
      const existingTime = Date.parse(existing.createdAt) || 0;
      const nextTime = Date.parse(entry.createdAt) || 0;
      const newer = nextTime > existingTime ? entry : existing;
      const older = nextTime > existingTime ? existing : entry;
      byKey.set(key, {
        url: newer.url,
        createdAt: newer.createdAt || older.createdAt,
        ...(newer.direction || older.direction ? { direction: newer.direction ?? older.direction } : {}),
        ...(newer.label || older.label ? { label: newer.label ?? older.label } : {}),
      });
    }
  }
  return Array.from(byKey.values())
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
    .slice(0, MAX_RECENT_SHELLS);
}

export type StorageShellObject = {
  name: string;
  created_at?: string | null;
  updated_at?: string | null;
};

export function filterUnrecordedStorageShells(
  files: readonly StorageShellObject[],
  excludedUrls: readonly string[],
  toPublicUrl: (path: string) => string,
): RecentEyeLevelShell[] {
  const excluded = new Set(excludedUrls.filter(isDurableShellUrl).map(normalizeShellUrl));
  const results: RecentEyeLevelShell[] = [];
  for (const file of files) {
    if (!file.name || !IMAGE_FILE_RE.test(file.name)) continue;
    const path = file.name.startsWith("axonometric/") ? file.name : `axonometric/${file.name}`;
    const url = toPublicUrl(path);
    if (!isDurableShellUrl(url) || excluded.has(normalizeShellUrl(url))) continue;
    results.push({
      url,
      createdAt: file.created_at || file.updated_at || "",
    });
  }
  return mergeRecentShells(results);
}

export function formatShellTimestamp(iso: string): string {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return "Saved shell";
  return new Date(time).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
}