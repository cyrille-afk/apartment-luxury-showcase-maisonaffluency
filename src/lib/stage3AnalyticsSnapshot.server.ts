import { stage3Totals, type Stage3Day, type Stage3Snapshot } from './stage3Analytics';

// Tool-queried published-app aggregates only. No collector credential,
// per-visit identifiers, room names, product names, prices or access tokens
// are stored. Replace with a freshly queried snapshot when an update is
// requested; this is explicitly not a live feed.
const days: Stage3Day[] = [{
  day: '2026-12-01',
  hotspotActivations: 7,
  hoverActivations: 5,
  touchActivations: 2,
  alternativeInspections: 0,
  alternativeSelections: 2,
  originalRestores: 0,
  completedSwaps: 2,
  completedRestores: 0,
}];

export const stage3Snapshot: Stage3Snapshot = {
  from: '2026-11-29T06:00:26Z',
  to: '2026-12-06T06:00:26Z',
  totals: stage3Totals(days),
  days,
};
