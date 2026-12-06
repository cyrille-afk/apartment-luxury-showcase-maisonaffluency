import { describe, expect, it } from 'vitest';
import { ordersPaidMonthly, stage3DailySeries, stage3Totals, type Stage3Day } from './stage3Analytics';
import { stage3Snapshot } from './stage3AnalyticsSnapshot.server';

describe('Stage 3 analytics', () => {
  it('keeps the three requested published totals exact', () => {
    expect(stage3Snapshot.totals).toMatchObject({
      hotspotActivations: 7,
      alternativeSelections: 2,
      completedSwaps: 2,
    });
  });

  it('keeps hover, touch and restores distinct from new selections and swaps', () => {
    expect(stage3Snapshot.totals).toMatchObject({
      hoverActivations: 5,
      touchActivations: 2,
      alternativeInspections: 0,
      originalRestores: 0,
      completedRestores: 0,
    });
  });

  it('sums action counts without double-counting visits or identities', () => {
    const days: Stage3Day[] = [
      { day: '2026-12-01', hotspotActivations: 2, hoverActivations: 1, touchActivations: 1, alternativeInspections: 1, alternativeSelections: 1, originalRestores: 1, completedSwaps: 1, completedRestores: 1 },
      { day: '2026-12-02', hotspotActivations: 3, hoverActivations: 2, touchActivations: 1, alternativeInspections: 0, alternativeSelections: 2, originalRestores: 0, completedSwaps: 2, completedRestores: 0 },
    ];
    expect(stage3Totals(days)).toEqual({ hotspotActivations: 5, hoverActivations: 3, touchActivations: 2, alternativeInspections: 1, alternativeSelections: 3, originalRestores: 1, completedSwaps: 3, completedRestores: 1 });
  });

  it('aggregates paid-order counts across payment sources and currencies without mixing amounts', () => {
    const series = ordersPaidMonthly([
      { month: '2026-12-01', order_count: 2 },
      { month: '2026-12-01', order_count: 1 },
      { month: '2026-11-01', order_count: 4 },
    ], new Date('2026-12-06T06:00:00Z'));
    expect(series).toHaveLength(12);
    expect(series[0]).toMatchObject({ month: '2026-01-01', label: 'Jan 26', orders: 0 });
    expect(series.find(row => row.month === '2026-11-01')).toMatchObject({ label: 'Nov 26', orders: 4 });
    expect(series.at(-1)).toMatchObject({ month: '2026-12-01', label: 'Dec 26', orders: 3 });
  });

  it('zero-fills every month without inventing paid orders', () => {
    const series = ordersPaidMonthly([], new Date('2026-12-06T06:00:00Z'));
    expect(series).toHaveLength(12);
    expect(series.every(row => row.orders === 0)).toBe(true);
  });

  it('fills every Singapore calendar day and preserves zero-activity days', () => {
    const series = stage3DailySeries(stage3Snapshot);
    expect(series).toHaveLength(8);
    expect(series[0]).toMatchObject({ day: '2026-11-29', hotspotActivations: 0, alternativeSelections: 0, completedSwaps: 0 });
    expect(series.find(row => row.day === '2026-12-01')).toMatchObject({ hotspotActivations: 7, alternativeSelections: 2, completedSwaps: 2 });
    expect(series.at(-1)).toMatchObject({ day: '2026-12-06', hotspotActivations: 0, alternativeSelections: 0, completedSwaps: 0 });
  });
});
