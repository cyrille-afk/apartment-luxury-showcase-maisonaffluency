import * as React from 'npm:react@18.3.1';
import { renderToStaticMarkup } from 'npm:react-dom@18.3.1/server';
import { assert, assertStringIncludes } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { template } from './webhook-worker-unhealthy.tsx';
import { workerProbeReadings } from '../workerProbe.ts';

Deno.test('timeout email clearly fails and shows no invented success or zero', () => {
  const html = renderToStaticMarkup(React.createElement(template.component, {
    ...workerProbeReadings(null, 'connection timeout'), errorMessage: 'connection timeout',
  }));
  assertStringIncludes(html, 'CHECK FAILED');
  assertStringIncludes(html, 'readings are unconfirmed');
  for (const label of ['Startup check', 'Database', 'Pending events', 'Oldest pending']) {
    assert(new RegExp(`${label}</span> Unconfirmed`).test(html), label);
  }
});
Deno.test('check-failed flag overrides legacy reassuring defaults', () => {
  const html = renderToStaticMarkup(React.createElement(template.component, {
    checkFailed: true, bootOk: true, databaseOk: true, pending: 0, oldestPendingMinutes: 0,
  }));
  assert(!html.includes('</span> OK'));
  assert(!html.includes('Pending events</span> 0'));
  assert(!html.includes('Oldest pending</span> 0'));
});
Deno.test('confirmed readings remain visible', () => {
  const html = renderToStaticMarkup(React.createElement(template.component, {
    bootOk: false, databaseOk: true, pending: 4, oldestPendingMinutes: 42,
  }));
  assertStringIncludes(html, 'Startup check</span> FAILED');
  assertStringIncludes(html, 'Database</span> OK');
  assertStringIncludes(html, 'Pending events</span> 4');
});