import { Suspense } from 'react';
import { Link } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, Legend } from 'recharts';
import { ArrowLeft, MousePointerClick } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { Navigate } from '@/lib/router-compat';
import { getStage3Analytics } from '@/lib/stage3Analytics.functions';
import { stage3DailySeries } from '@/lib/stage3Analytics';

const stamp = (value: string) => new Date(value).toLocaleString('en-SG', {
  timeZone: 'Asia/Singapore', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export default function TradeAdminStage3Analytics() {
  const { rolesLoaded, isAdmin, lookupFailed } = useAuth();
  if (!rolesLoaded) return <p className="text-muted-foreground">{lookupFailed ? 'Access could not be confirmed. Use the connection notice to retry.' : 'Checking access…'}</p>;
  if (!isAdmin) return <Navigate to="/trade" replace />;
  return <Suspense fallback={<p className="text-muted-foreground">Loading Stage 3 activity…</p>}><Dashboard /></Suspense>;
}

function Dashboard() {
  const fetchActivity = useServerFn(getStage3Analytics);
  const { data } = useSuspenseQuery(queryOptions({
    queryKey: ['admin-stage-3-analytics'],
    queryFn: () => fetchActivity(),
    staleTime: Infinity,
  }));
  const { totals } = data;
  const series = stage3DailySeries(data);
  const hasActivity = totals.hotspotActivations + totals.alternativeSelections + totals.completedSwaps > 0;
  const paidOrdersTotal = data.ordersPaid.months.reduce((sum, month) => sum + month.orders, 0);
  const cards = [
    ['Hotspot activations', totals.hotspotActivations],
    ['Alternative selections', totals.alternativeSelections],
    ['Completed swaps', totals.completedSwaps],
  ] as const;

  return <main className="max-w-6xl space-y-8 pb-12">
    <Button variant="ghost" size="sm" asChild><Link to="/trade/admin-dashboard"><ArrowLeft className="h-4 w-4" />Admin dashboard</Link></Button>
    <header>
      <p className="text-xs uppercase text-muted-foreground">Maison Affluency · Private viewing rooms</p>
      <h1 className="font-display text-3xl mt-2">Stage 3 Engagement</h1>
      <p className="text-xs text-muted-foreground mt-3">Published activity · Singapore time (UTC+8)</p>
    </header>
    <div className="border-y border-border py-4 text-xs text-muted-foreground space-y-2">
      <p>Activity snapshot · {stamp(data.from)} — {stamp(data.to)}</p>
      <p>Captured {stamp(data.to)} · Not live; reload does not fetch newer activity.</p>
    </div>
    <div className="grid sm:grid-cols-3 gap-4">{cards.map(([label, value]) => <div key={label} className="border border-border rounded-md p-5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-display text-3xl mt-3">{value}</p>
    </div>)}</div>
    {!hasActivity && <div role="status" className="flex items-start gap-3 border-l-2 border-border pl-4">
      <MousePointerClick className="h-5 w-5 shrink-0 text-muted-foreground" />
      <div><h2 className="font-display text-lg">No recorded Stage 3 activity in this snapshot</h2><p className="text-sm text-muted-foreground mt-1">The events are registered, but none arrived from the published app during this period. Editor checks are not included.</p></div>
    </div>}
    <section className="space-y-4">
      <div><h2 className="font-display text-xl">Buyer discovery over time</h2><p className="text-xs text-muted-foreground mt-2">Daily action counts; days without activity remain at zero.</p></div>
      <div className="h-72 w-full" aria-label="Daily Stage 3 activity chart"><ResponsiveContainer><LineChart data={series}>
        <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
        <YAxis allowDecimals={false} />
        <Tooltip />
        <Legend />
        <Line type="monotone" dataKey="hotspotActivations" name="Hotspot activations" stroke="hsl(var(--foreground))" strokeWidth={2} />
        <Line type="monotone" dataKey="alternativeSelections" name="Alternative selections" stroke="hsl(var(--gold))" strokeWidth={2} />
        <Line type="monotone" dataKey="completedSwaps" name="Completed swaps" stroke="hsl(var(--primary))" strokeWidth={2} />
      </LineChart></ResponsiveContainer></div>
    </section>
    <section className="space-y-4 border-y border-border py-6" aria-labelledby="orders-paid-heading">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div><h2 id="orders-paid-heading" className="font-display text-xl">Orders paid each month</h2><p className="text-xs text-muted-foreground mt-2">Verified payment notices plus bank transfers marked paid · Live order records · UTC · Test payments excluded</p></div>
        {!data.ordersPaid.error && <div className="text-right"><p className="text-xs text-muted-foreground">12-month total</p><p className="font-display text-2xl mt-1">{paidOrdersTotal}</p></div>}
      </header>
      {data.ordersPaid.error ? <p role="alert" className="text-sm text-destructive">{data.ordersPaid.error}</p> : <>
        {!paidOrdersTotal && <p className="text-sm text-muted-foreground">No paid orders in the last 12 months.</p>}
        <div className="h-64 w-full" aria-label="Monthly paid orders chart"><ResponsiveContainer><BarChart data={data.ordersPaid.months}>
          <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} minTickGap={24} />
          <YAxis allowDecimals={false} />
          <Tooltip />
          <Bar dataKey="orders" name="Orders paid" fill="hsl(var(--gold))" />
        </BarChart></ResponsiveContainer></div>
      </>}
    </section>
    <section className="grid md:grid-cols-2 gap-8 border-y border-border py-6">
      <div>
        <h2 className="font-display text-lg">Hotspot activation method</h2>
        <dl className="grid grid-cols-2 gap-5 mt-4"><div><dt className="text-xs text-muted-foreground">Hover</dt><dd className="font-display text-2xl mt-2">{totals.hoverActivations}</dd></div><div><dt className="text-xs text-muted-foreground">Touch / click</dt><dd className="font-display text-2xl mt-2">{totals.touchActivations}</dd></div></dl>
      </div>
      <div>
        <h2 className="font-display text-lg">Other recorded actions</h2>
        <dl className="grid grid-cols-3 gap-5 mt-4"><div><dt className="text-xs text-muted-foreground">Finish inspections</dt><dd className="font-display text-2xl mt-2">{totals.alternativeInspections}</dd></div><div><dt className="text-xs text-muted-foreground">Original-piece restores</dt><dd className="font-display text-2xl mt-2">{totals.originalRestores}</dd></div><div><dt className="text-xs text-muted-foreground">Completed restores</dt><dd className="font-display text-2xl mt-2">{totals.completedRestores}</dd></div></dl>
      </div>
    </section>
    <footer className="text-xs text-muted-foreground space-y-2">
      <p>Only aggregate action counts and dates are shown. No visitor identities, room or product names, prices, access credentials or per-visit identifiers are stored in this dashboard.</p>
      <p>Original-piece restores are separate from new alternative selections and completed swaps. Counts measure actions, not people. Consent restrictions can reduce captured activity; known bots are excluded. First and last dates are partial days.</p>
    </footer>
  </main>;
}
