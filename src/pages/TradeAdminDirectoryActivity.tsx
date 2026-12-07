import { FrenchText, useFrenchCopy } from "@/components/FrenchText";
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { Navigate } from '@/lib/router-compat';
import { supabase } from '@/integrations/supabase/client';
import { dismissalRate, designerViewRanking, searchOutcomes, refinementOutcomes, SEARCH_ATTRIBUTION_STARTED, type DirectoryRefinement, type DesignerView, type DirectoryActivity } from '@/lib/directoryActivity';
import DirectoryRefinementView from './DirectoryRefinementView';
import DesignerConversionView from './DesignerConversionView';

export default function TradeAdminDirectoryActivity() {
  const frenchCopy = useFrenchCopy();
  const { isAdmin, rolesLoaded, lookupFailed } = useAuth();
  const [days, setDays] = useState(30);
  const [environment, setEnvironment] = useState('production');
  const [surface, setSurface] = useState('all');
  const [selectedDesigner, setSelectedDesigner] = useState('all');
  const [view, setView] = useState('overview');
  const query = useQuery({
    queryKey: ['directory-activity', days, environment, surface], enabled: rolesLoaded && isAdmin,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_directory_activity', { _days: days, _environment: environment, _surface: surface });
      if (error) throw error;
      return data as unknown as DirectoryActivity;
    },
  });
  const designerQuery = useQuery({
    queryKey: ['directory-designer-views', days, environment, surface, query.data?.updated_at], enabled: rolesLoaded && isAdmin && !!query.data,
    queryFn: async () => {
      const firstDay = query.data?.days[0]?.day;
      if (!firstDay) return { ranking: [], views: [] as DesignerView[] };
      const since = `${firstDay}T00:00:00+08:00`;
      const views: DesignerView[] = [];
      for (let offset = 0; ; offset += 1000) {
        let request = supabase.from('directory_activity_events').select('id, designer_slug, occurred_at, modal_id').eq('kind', 'profile').eq('environment', environment).gte('occurred_at', since).order('occurred_at').order('id').range(offset, offset + 999);
        if (surface !== 'all') request = request.eq('surface', surface);
        const { data, error } = await request;
        if (error) throw error;
        for (const row of data ?? []) if (row.designer_slug) views.push({ designer_slug: row.designer_slug, occurred_at: row.occurred_at, modal_id: row.modal_id });
        if (!data || data.length < 1000) break;
      }
      const refinements: DirectoryRefinement[] = [];
      for (let offset = 0; ; offset += 1000) {
        let request = supabase.from('directory_activity_events').select('id, modal_id, occurred_at, search_details').eq('kind','refinement').eq('environment',environment).gte('occurred_at',since).order('occurred_at').order('id').range(offset,offset+999);
        if (surface !== 'all') request = request.eq('surface',surface);
        const { data, error } = await request;
        if (error) throw error;
        for (const row of data ?? []) if (row.search_details) refinements.push(row as unknown as DirectoryRefinement);
        if (!data || data.length < 1000) break;
      }
      const slugs = [...new Set([...views.map(row => row.designer_slug), ...refinements.flatMap(row => row.search_details.matched_designers)])];
      const names: Record<string, string> = {};
      for (let offset = 0; offset < slugs.length; offset += 100) {
        const { data, error } = await supabase.from('designers').select('slug, name').in('slug', slugs.slice(offset, offset + 100));
        if (error) throw error;
        for (const row of data ?? []) names[row.slug] = row.name;
      }
      const searches: { modal_id: string | null; occurred_at: string }[] = [];
      for (let offset = 0; ; offset += 1000) {
        let request = supabase.from('directory_activity_events').select('id, modal_id, occurred_at').eq('kind', 'search').eq('environment', environment).gte('occurred_at', since > SEARCH_ATTRIBUTION_STARTED ? since : SEARCH_ATTRIBUTION_STARTED).order('occurred_at').order('id').range(offset, offset + 999);
        if (surface !== 'all') request = request.eq('surface', surface);
        const { data, error } = await request;
        if (error) throw error;
        searches.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      const outcomes = searchOutcomes(searches, views);
      return { ranking: designerViewRanking(views, names), views, outcomes, destinations: designerViewRanking(outcomes.destinations, names), refinements: refinementOutcomes(refinements,views,names), names };
    },
  });
  if (!rolesLoaded) return <p className="text-muted-foreground">{lookupFailed ? frenchCopy("Access could not be confirmed. Retry from the connection notice.") : frenchCopy("Checking access…")}</p>;
  if (!isAdmin) return <Navigate to="/trade" replace />;
  const rows = query.data?.days ?? [];
  const totals = rows.reduce((sum, row) => ({ searches: sum.searches + row.searches, letters: sum.letters + row.letters, profiles: sum.profiles + row.profiles, opens: sum.opens + row.opens, dismissed: sum.dismissed + row.dismissed }), { searches: 0, letters: 0, profiles: 0, opens: 0, dismissed: 0 });
  const rate = dismissalRate(totals.opens, totals.dismissed);
  const chartRows = rows.map(row => ({ ...row, date: row.day.slice(5), rate: dismissalRate(row.opens, row.dismissed) }));
  const designerRows = designerQuery.data?.ranking ?? [];
  const designerDaily = rows.map(row => ({ date: row.day.slice(5), views: (designerQuery.data?.views ?? []).filter(view => (selectedDesigner === 'all' || view.designer_slug === selectedDesigner) && new Date(new Date(view.occurred_at).getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10) === row.day).length }));
  return <div className="max-w-6xl space-y-8 pb-12">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="font-display text-2xl text-foreground"><FrenchText text={"Directory Activity"} /></h1><p className="mt-2 text-xs text-muted-foreground"><FrenchText text={"Singapore time ·"} /> {query.data?.updated_at ? `Updated ${new Date(query.data.updated_at).toLocaleString('en-SG', { timeZone: 'Asia/Singapore' })}` : frenchCopy("Awaiting activity")}</p></div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-xs text-muted-foreground"><FrenchText text={"Period"} /> <select aria-label={frenchCopy("Period")} className="ml-2 bg-background text-foreground border border-border p-2" value={days} onChange={e => setDays(Number(e.target.value))}>{[7,30,90].map(n => <option key={n} value={n}>{n} <FrenchText text={"days"} /></option>)}</select></label>
        <label className="text-xs text-muted-foreground"><FrenchText text={"Traffic"} /> <select aria-label={frenchCopy("Traffic")} className="ml-2 bg-background text-foreground border border-border p-2" value={environment} onChange={e => setEnvironment(e.target.value)}><option value="production"><FrenchText text={"Published"} /></option><option value="preview"><FrenchText text={"Preview"} /></option></select></label>
        <select aria-label={frenchCopy("Device")} className="bg-background text-foreground border border-border p-2 text-xs" value={surface} onChange={e => setSurface(e.target.value)}><option value="all"><FrenchText text={"All devices"} /></option><option value="desktop"><FrenchText text={"Desktop"} /></option><option value="mobile"><FrenchText text={"Mobile"} /></option></select>
        <Button variant="ghost" size="icon" title={frenchCopy("Refresh activity")} aria-label={frenchCopy("Refresh activity")} disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw className="h-4 w-4" /></Button>
      </div>
    </header>
    <div role="group" aria-label={frenchCopy("Directory dashboard view")} className="flex flex-wrap gap-2 border-b border-border pb-3"><Button variant={view === 'overview' ? "secondary" : "ghost"} aria-pressed={view === 'overview'} onClick={() => setView('overview')}><FrenchText text={"Overview"} /></Button><Button variant={view === 'refinements' ? "secondary" : "ghost"} aria-pressed={view === 'refinements'} onClick={() => setView('refinements')}><FrenchText text={"Search refinements"} /></Button><Button variant={view === 'conversions' ? "secondary" : "ghost"} aria-pressed={view === 'conversions'} onClick={() => setView('conversions')}><FrenchText text={"Designer conversion"} /></Button></div>
    {view === 'conversions' ? <DesignerConversionView searches={designerQuery.data?.outcomes} refinements={designerQuery.data?.refinements} names={designerQuery.data?.names ?? {}} loading={query.isLoading || designerQuery.isLoading} failed={query.isError || designerQuery.isError} retry={() => { void query.refetch(); void designerQuery.refetch(); }} /> : view === 'refinements' ? <DirectoryRefinementView outcomes={designerQuery.data?.refinements} names={designerQuery.data?.names ?? {}} loading={query.isLoading || designerQuery.isLoading} failed={query.isError || designerQuery.isError} retry={() => { void query.refetch(); void designerQuery.refetch(); }} /> : query.isError ? <div className="text-destructive text-sm"><FrenchText text={"Activity could not be loaded."} /> <Button variant="link" onClick={() => void query.refetch()}><FrenchText text={"Try again"} /></Button></div> : query.isLoading ? <p className="text-muted-foreground"><FrenchText text={"Loading activity…"} /></p> : <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[["Search edits", totals.searches.toLocaleString()], ["A–Z selections", totals.letters.toLocaleString()], ["Profile views", totals.profiles.toLocaleString()], ["Modal dismissal rate", rate === null ? '—' : `${rate.toFixed(1)}%`]].map(([label,value]) => <div key={label} className="border border-border rounded-md p-5 bg-card"><p className="text-xs text-muted-foreground">{label}</p><p className="font-display text-3xl text-foreground mt-3">{value}</p></div>)}
      </div>
      <p className="text-xs text-muted-foreground">{query.data?.started_at ? `Ongoing tracking since ${new Date(query.data.started_at).toLocaleDateString('en-SG', { timeZone: 'Asia/Singapore' })}.` : frenchCopy("No consented activity recorded for this traffic source yet.")} <FrenchText text={"Historical searches are not reconstructed. Search edits count nonempty input changes, not unique searches."} /></p>
      <section aria-label={frenchCopy("Search to profile outcomes")} className="space-y-4">
        <h2 className="font-display text-lg"><FrenchText text={"Searches leading to designer profiles"} /></h2>
        {designerQuery.isLoading ? <p className="text-muted-foreground text-sm"><FrenchText text={"Loading search outcomes…"} /></p> : designerQuery.isError ? <p className="text-destructive text-sm"><FrenchText text={"Search outcomes could not be loaded."} /></p> : <>
          <div className="flex flex-wrap gap-x-12 gap-y-4"><div><p className="text-xs text-muted-foreground"><FrenchText text={"Search-to-profile rate"} /></p><p className="font-display text-3xl mt-2">{designerQuery.data?.outcomes?.rate == null ? '—' : `${designerQuery.data.outcomes.rate.toFixed(1)}%`}</p></div><div><p className="text-xs text-muted-foreground"><FrenchText text={"Searched openings"} /></p><p className="font-display text-3xl mt-2">{designerQuery.data?.outcomes?.searched ?? 0}</p></div><div><p className="text-xs text-muted-foreground"><FrenchText text={"Reached a profile"} /></p><p className="font-display text-3xl mt-2">{designerQuery.data?.outcomes?.reached ?? 0}</p></div></div>
          <p className="text-xs text-muted-foreground"><FrenchText text={"Each directory opening with typed search counts once. Only a searched result followed by an actual profile view counts as success; A–Z browsing and unrelated views are excluded. Linked tracking starts 2 November 2026, 08:12 Singapore; earlier outcomes are unknown. Opening a profile indicates interest, not confirmed relevance."} /></p>
          {!!designerQuery.data?.destinations?.length && <table className="w-full text-sm"><thead><tr className="border-b border-border text-muted-foreground"><th className="text-left py-3 font-normal"><FrenchText text={"Designer reached from search"} /></th><th className="text-right py-3 font-normal"><FrenchText text={"Successful searched openings"} /></th></tr></thead><tbody>{designerQuery.data.destinations.map(row => <tr key={row.slug} className="border-b border-border"><td className="py-3">{row.name}</td><td className="py-3 text-right">{row.views}</td></tr>)}</tbody></table>}
          <div className="h-56"><ResponsiveContainer width="100%" height="100%"><LineChart data={rows.map(row => { const outcomes = designerQuery.data?.outcomes; const ids = [...(outcomes?.firstSearch ?? [])].filter(([,at]) => new Date(new Date(at).getTime()+8*3600000).toISOString().slice(0,10) === row.day).map(([id]) => id); return { date: row.day.slice(5), searched: ids.length, reached: ids.filter(id => outcomes?.reachedIds.has(id)).length }; })}><CartesianGrid stroke="hsl(var(--border))" vertical={false}/><XAxis dataKey="date"/><YAxis allowDecimals={false}/><Tooltip/><Legend/><Line name="Searched openings" dataKey="searched" stroke="hsl(var(--gold))" dot={{r:3}}/><Line name="Reached a profile" dataKey="reached" stroke="hsl(var(--primary))" dot={{r:3}}/></LineChart></ResponsiveContainer></div>
        </>}
      </section>
      <section className="space-y-4" aria-label={frenchCopy("Designer profile views")}>
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-lg"><FrenchText text={"Designers being viewed"} /></h2><select aria-label={frenchCopy("Designer view trend")} className="bg-background text-foreground border border-border p-2 text-xs max-w-full" value={selectedDesigner} onChange={e => setSelectedDesigner(e.target.value)}><option value="all"><FrenchText text={"All designers"} /></option>{designerRows.map(row => <option key={row.slug} value={row.slug}>{row.name}</option>)}</select></div>
        {designerQuery.isError ? <p className="text-sm text-destructive"><FrenchText text={"Designer views could not be loaded."} /> <Button variant="link" onClick={() => void designerQuery.refetch()}><FrenchText text={"Try again"} /></Button></p> : designerQuery.isLoading ? <p className="text-sm text-muted-foreground"><FrenchText text={"Loading designer views…"} /></p> : designerRows.length ? <>
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="py-3 text-left font-normal"><FrenchText text={"Designer"} /></th><th className="py-3 text-right font-normal"><FrenchText text={"Profile views"} /></th><th className="py-3 text-right font-normal"><FrenchText text={"Last viewed · Singapore"} /></th></tr></thead><tbody>{designerRows.map(row => <tr key={row.slug} className="border-b border-border"><td className="py-3 pr-4"><Button variant="link" className="h-auto p-0 text-left whitespace-normal" onClick={() => setSelectedDesigner(row.slug)}>{row.name}</Button></td><td className="py-3 text-right tabular-nums">{row.views.toLocaleString()}</td><td className="py-3 pl-4 text-right text-xs text-muted-foreground whitespace-nowrap">{new Date(row.lastViewed).toLocaleString('en-SG', { timeZone: 'Asia/Singapore' })}</td></tr>)}</tbody></table></div>
          <div className="h-56"><ResponsiveContainer width="100%" height="100%"><LineChart data={designerDaily}><CartesianGrid stroke="hsl(var(--border))" vertical={false}/><XAxis dataKey="date"/><YAxis allowDecimals={false}/><Tooltip/><Line name={designerRows.find(row => row.slug === selectedDesigner)?.name ?? 'All designer views'} dataKey="views" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }}/></LineChart></ResponsiveContainer></div>
        </> : <p className="text-sm text-muted-foreground"><FrenchText text={"No designer profile views recorded for these filters."} /></p>}
      </section>
      <section className="space-y-4"><h2 className="font-display text-lg"><FrenchText text={"Daily directory activity"} /></h2><div className="h-72"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartRows}><CartesianGrid stroke="hsl(var(--border))" vertical={false}/><XAxis dataKey="date" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}/><YAxis allowDecimals={false}/><Tooltip/><Legend/><Line name="Search edits" dataKey="searches" stroke="hsl(var(--foreground))" dot={false}/><Line name="A–Z selections" dataKey="letters" stroke="hsl(var(--gold))" dot={false}/><Line name="Profile views" dataKey="profiles" stroke="hsl(var(--primary))" strokeWidth={2} dot={false}/></LineChart></ResponsiveContainer></div></section>
      <section className="space-y-4"><h2 className="font-display text-lg"><FrenchText text={"Modal dismissal rate"} /></h2><p className="text-xs text-muted-foreground">{totals.dismissed} <FrenchText text={"dismissed /"} /> {totals.opens} <FrenchText text={"openings · matched to each opening’s day; navigation is not a dismissal."} /></p><div className="h-56"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartRows}><CartesianGrid stroke="hsl(var(--border))" vertical={false}/><XAxis dataKey="date"/><YAxis domain={[0,100]} unit="%"/><Tooltip/><Line name="Dismissal %" dataKey="rate" stroke="hsl(var(--gold))" strokeWidth={2} connectNulls={false} dot={{ r: 3 }}/></LineChart></ResponsiveContainer></div></section>
      <div className="grid md:grid-cols-2 gap-8"><section><h2 className="font-display text-lg mb-4"><FrenchText text={"Selected initials"} /></h2>{query.data?.letters.length ? query.data.letters.map(row => <div key={row.letter} className="flex justify-between py-2 border-b border-border text-sm"><span>{row.letter}</span><span>{row.count}</span></div>) : <p className="text-sm text-muted-foreground"><FrenchText text={"No A–Z selections recorded."} /></p>}</section><section><h2 className="font-display text-lg mb-4"><FrenchText text={"Dismissal reasons"} /></h2>{query.data?.reasons.length ? query.data.reasons.map(row => <div key={row.reason} className="flex justify-between py-2 border-b border-border text-sm"><span>{{escape:'Escape',outside:'Outside click',close_button:'Close button'}[row.reason] ?? row.reason}</span><span>{row.count}</span></div>) : <p className="text-sm text-muted-foreground"><FrenchText text={"No dismissals recorded."} /></p>}</section></div>
    </>}
  </div>;
}