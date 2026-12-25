export interface HealthProbe {
  healthy: boolean;
  boot: { stripe: boolean; error: string | null };
  database: { ok: boolean; error: string | null };
  pending: number;
  oldest_pending_age_seconds: number;
}

/** Only complete worker responses establish measurements; gateway errors do not. */
export function parseWorkerProbe(value: unknown): HealthProbe | null {
  if (!value || typeof value !== 'object') return null;
  const p = value as Partial<HealthProbe>;
  return typeof p.healthy === 'boolean' && typeof p.boot?.stripe === 'boolean'
    && typeof p.database?.ok === 'boolean' && typeof p.pending === 'number'
    && Number.isFinite(p.pending) && p.pending >= 0
    && typeof p.oldest_pending_age_seconds === 'number'
    && Number.isFinite(p.oldest_pending_age_seconds) && p.oldest_pending_age_seconds >= 0
    ? p as HealthProbe : null;
}

export function workerProbeReadings(probe: HealthProbe | null, error: string | null) {
  const verified = error ? null : probe;
  return {
    checkFailed: !verified,
    bootOk: verified?.boot.stripe ?? null,
    databaseOk: verified?.database.ok ?? null,
    pending: verified?.database.ok ? verified.pending : null,
    oldestPendingMinutes: verified?.database.ok
      ? Math.floor(verified.oldest_pending_age_seconds / 60) : null,
  };
}

export const probeStatusLabel = (value: boolean | null | undefined) =>
  value === true ? 'OK' : value === false ? 'FAILED' : 'Unconfirmed';