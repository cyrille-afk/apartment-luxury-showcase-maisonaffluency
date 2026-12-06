export interface Stage3Counts {
  hotspotActivations: number;
  hoverActivations: number;
  touchActivations: number;
  alternativeInspections: number;
  alternativeSelections: number;
  originalRestores: number;
  completedSwaps: number;
  completedRestores: number;
}

export interface Stage3Day extends Stage3Counts { day: string }
export interface Stage3Snapshot {
  from: string;
  to: string;
  totals: Stage3Counts;
  days: Stage3Day[];
}

export interface OrdersPaidMonth { month: string; label: string; orders: number }
export interface OrdersPaidSourceRow { month: string; order_count: number }

// The existing admin RPC returns one row per month/source/currency. Only its
// counts cross the server boundary; amounts and customer data never do.
export function ordersPaidMonthly(rows: OrdersPaidSourceRow[], now = new Date()): OrdersPaidMonth[] {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const count = Number(row.order_count);
    if (Number.isFinite(count) && count >= 0) totals.set(row.month, (totals.get(row.month) ?? 0) + count);
  }
  const current = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(current);
    date.setUTCMonth(current.getUTCMonth() - (11 - index));
    const month = date.toISOString().slice(0, 10);
    return {
      month,
      label: new Intl.DateTimeFormat('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(date),
      orders: totals.get(month) ?? 0,
    };
  });
}

const zero: Stage3Counts = {
  hotspotActivations: 0,
  hoverActivations: 0,
  touchActivations: 0,
  alternativeInspections: 0,
  alternativeSelections: 0,
  originalRestores: 0,
  completedSwaps: 0,
  completedRestores: 0,
};

// Event counts are additive across days. Restores stay separate so they are
// never presented as new alternative selections or completed swaps.
export function stage3Totals(days: Stage3Day[]): Stage3Counts {
  return days.reduce((totals, row) => ({
    hotspotActivations: totals.hotspotActivations + row.hotspotActivations,
    hoverActivations: totals.hoverActivations + row.hoverActivations,
    touchActivations: totals.touchActivations + row.touchActivations,
    alternativeInspections: totals.alternativeInspections + row.alternativeInspections,
    alternativeSelections: totals.alternativeSelections + row.alternativeSelections,
    originalRestores: totals.originalRestores + row.originalRestores,
    completedSwaps: totals.completedSwaps + row.completedSwaps,
    completedRestores: totals.completedRestores + row.completedRestores,
  }), { ...zero });
}

export function stage3DailySeries(snapshot: Stage3Snapshot) {
  const first = new Date(snapshot.from);
  const last = new Date(snapshot.to);
  const dayKey = (date: Date) => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Singapore', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date);
  const endKey = dayKey(last);
  const series = [];
  for (let cursor = first; dayKey(cursor) <= endKey; cursor = new Date(cursor.getTime() + 86400000)) {
    const day = dayKey(cursor);
    const row = snapshot.days.find(item => item.day === day);
    const { day: _day, ...counts } = row ?? { day, ...zero };
    series.push({ day, label: day.slice(5), ...counts });
  }
  return series;
}
