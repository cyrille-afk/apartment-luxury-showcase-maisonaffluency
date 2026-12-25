import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { parseWorkerProbe, workerProbeReadings, probeStatusLabel } from './workerProbe.ts';

const healthy = { healthy: true, boot: { stripe: true, error: null }, database: { ok: true, error: null }, pending: 0, oldest_pending_age_seconds: 0 };

Deno.test('connection timeout cannot establish successful startup, database or empty queue', () => {
  assertEquals(workerProbeReadings(null, 'HTTP 503: connection timeout'), {
    checkFailed: true, bootOk: null, databaseOk: null, pending: null, oldestPendingMinutes: null,
  });
  assertEquals(probeStatusLabel(null), 'Unconfirmed');
});
Deno.test('a failed check discards even supplied optimistic readings', () => {
  assertEquals(workerProbeReadings(healthy, 'connection timeout').pending, null);
  assertEquals(workerProbeReadings(healthy, 'connection timeout').bootOk, null);
});
Deno.test('gateway and incomplete responses are not health measurements', () => {
  for (const response of [null, {}, { error: 'timeout' }, { healthy: true }, { ...healthy, pending: -1 }, { ...healthy, pending: NaN }]) {
    assertEquals(parseWorkerProbe(response), null);
  }
});
Deno.test('a completed check preserves a verified empty queue', () => {
  assertEquals(workerProbeReadings(parseWorkerProbe(healthy), null), {
    checkFailed: false, bootOk: true, databaseOk: true, pending: 0, oldestPendingMinutes: 0,
  });
});
Deno.test('database failure cannot establish an empty queue', () => {
  assertEquals(workerProbeReadings({ ...healthy, healthy: false, database: { ok: false, error: 'unreachable' } }, null), {
    checkFailed: false, bootOk: true, databaseOk: false, pending: null, oldestPendingMinutes: null,
  });
});