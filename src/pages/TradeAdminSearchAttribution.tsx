import { Suspense } from 'react';
import { Link } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { Navigate } from '@/lib/router-compat';
import { getSearchAttribution } from '@/lib/searchAttribution.functions';

const stamp = (s: string) => new Date(s).toLocaleString('en-SG', { timeZone: 'Asia/Singapore', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const weekLabel = (week: string) => new Date(`${week}T00:00:00Z`).toLocaleDateString('en-SG', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
const cell = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n);

export default function TradeAdminSearchAttribution() {
  const { rolesLoaded, isAdmin, lookupFailed } = useAuth();
  if (!rolesLoaded) return <p className="text-muted-foreground">{lookupFailed ? 'Access could not be confirmed. Use the connection notice to retry.' : 'Checking access…'}</p>;
  if (!isAdmin) return <Navigate to="/trade" replace />;
  return <Suspense fallback={<p className="text-muted-foreground">Loading the weekly report…</p>}><Report /></Suspense>;
}

function Report() {
  const fetchReport = useServerFn(getSearchAttribution);
  const { data } = useSuspenseQuery(queryOptions({ queryKey: ['admin-search-attribution'], queryFn: () => fetchReport(), staleTime: 60_000 }));
  const visits = new Map(data.snapshot.weeks.map((w) => [w.week, w]));
  const attributed = data.weeks.reduce((sum, w) => sum + w.viaDesignerPage + w.viaPiecePage, 0);
  const total = data.weeks.reduce((sum, w) => sum + w.applications, 0);
  return <main className="max-w-6xl space-y-8 pb-12">
    <Button variant="ghost" size="sm" asChild><Link to="/trade/admin-dashboard"><ArrowLeft className="h-4 w-4" />Admin dashboard</Link></Button>
    <header>
      <p className="text-xs uppercase text-muted-foreground">Maison Affluency · Growth</p>
      <h1 className="font-display text-3xl mt-2">Search to Trade</h1>
      <p className="text-sm text-muted-foreground mt-3 max-w-3xl">Visitors who arrive from a search engine or AI assistant on a designer or piece page, and the Trade applications that began that way. Weeks run Monday to Sunday, Singapore time.</p>
    </header>
    <div className="grid grid-cols-2 gap-4 max-w-xl">
      <div className="border border-border rounded-md p-5"><p className="text-xs text-muted-foreground">Applications, last 12 weeks</p><p className="font-display text-3xl mt-3">{total}</p></div>
      <div className="border border-border rounded-md p-5"><p className="text-xs text-muted-foreground">Began with a search visit to a designer or piece page</p><p className="font-display text-3xl mt-3">{attributed}</p></div>
    </div>
    <div className="overflow-x-auto border-y border-border">
      <table className="w-full min-w-[940px] text-sm">
        <caption className="sr-only">Weekly search visits and Trade applications</caption>
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th scope="col" rowSpan={2} className="py-3 pr-4 font-normal align-bottom">Week of</th>
            <th scope="colgroup" colSpan={5} className="py-2 px-3 font-normal border-l border-border">Search visits (snapshot)</th>
            <th scope="colgroup" colSpan={4} className="py-2 px-3 font-normal border-l border-border">Applications received (live)</th>
          </tr>
          <tr className="text-left text-xs text-muted-foreground border-b border-border">
            <th scope="col" className="py-2 px-3 font-normal border-l border-border">Designer pages</th>
            <th scope="col" className="py-2 px-3 font-normal">Piece pages</th>
            <th scope="col" className="py-2 px-3 font-normal">Opened Trade Program</th>
            <th scope="col" className="py-2 px-3 font-normal">Invitation clicks</th>
            <th scope="col" className="py-2 px-3 font-normal">Applied in same visit</th>
            <th scope="col" className="py-2 px-3 font-normal border-l border-border">All</th>
            <th scope="col" className="py-2 px-3 font-normal">Via designer page</th>
            <th scope="col" className="py-2 px-3 font-normal">Via piece page</th>
            <th scope="col" className="py-2 px-3 font-normal">Of which on a later visit</th>
          </tr>
        </thead>
        <tbody>
          {data.weeks.map((w) => {
            const v = visits.get(w.week);
            return <tr key={w.week} className="border-b border-border last:border-b-0">
              <th scope="row" className="py-3 pr-4 font-normal whitespace-nowrap">{weekLabel(w.week)}{v && !v.complete ? <span className="text-xs text-muted-foreground"> · part week</span> : null}</th>
              <td className="py-3 px-3 border-l border-border">{cell(v?.designerPageVisits)}</td>
              <td className="py-3 px-3">{cell(v?.piecePageVisits)}</td>
              <td className="py-3 px-3">{cell(v?.continuedToTradeProgram)}</td>
              <td className="py-3 px-3">{cell(v?.invitationClicks)}</td>
              <td className="py-3 px-3">{cell(v?.applicationsSubmitted)}</td>
              <td className="py-3 px-3 border-l border-border">{w.applications}</td>
              <td className="py-3 px-3">{w.viaDesignerPage}</td>
              <td className="py-3 px-3">{w.viaPiecePage}{w.landingPages.length > 0 ? <span className="block text-xs text-muted-foreground">{w.landingPages.join(', ')}</span> : null}</td>
              <td className="py-3 px-3">{w.returnedLater}</td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>
    <section aria-labelledby="landing-breakdown-title" className="space-y-4">
      <div>
        <h2 id="landing-breakdown-title" className="font-display text-2xl">Designer & product breakdown</h2>
        <p className="text-sm text-muted-foreground mt-2">Qualification: Unconfirmed. Search arrivals, application-page visits and submissions do not establish that a visitor is a qualified architect or interior designer.</p>
      </div>
      <p className="text-xs text-muted-foreground max-w-3xl">Arrival counts and onward visits belong to the arrival week. Received applications belong to their submission week and are matched using their recorded search origin, including later visits. These are not an arrival-cohort conversion rate. Language versions and biography pages of the same origin are combined.</p>
      <div className="overflow-x-auto border-y border-border">
        <table className="w-full min-w-[900px] text-sm">
          <caption className="sr-only">Weekly designer and product search arrivals through to Trade applications</caption>
          <thead><tr className="text-left text-xs text-muted-foreground border-b border-border">
            {['Week of', 'Search landing page', 'Arrivals (snapshot)', 'Reached application page (snapshot)', 'Applications received (live)', 'Of which on a later visit', 'Qualification'].map((label) => <th key={label} scope="col" className="py-3 px-3 font-normal">{label}</th>)}
          </tr></thead>
          <tbody>{data.landingBreakdown.map((row) => <tr key={JSON.stringify([row.week, row.pageType, row.slug])} className="border-b border-border last:border-b-0">
            <td className="py-3 px-3 whitespace-nowrap">{weekLabel(row.week)}{visits.get(row.week)?.complete === false ? <span className="text-xs text-muted-foreground"> · part week</span> : null}</td>
            <th scope="row" className="py-3 px-3 text-left font-normal max-w-sm">
              <span className="block text-xs text-muted-foreground">{row.pageType === 'designer' ? 'Designer' : 'Product'}</span>
              <span className="break-words">{row.slug?.replaceAll('__', ' / ').replaceAll('-', ' ') ?? 'Landing page not recorded'}</span>
              {row.landingPaths.map((path) => <span key={path} className="block text-xs text-muted-foreground break-all mt-1">{path}</span>)}
              {row.landingPaths.length === 0 ? <span className="block text-xs text-muted-foreground mt-1">Recorded application origin; no matching arrival snapshot.</span> : null}
            </th>
            <td className="py-3 px-3">{cell(row.arrivals)}</td>
            <td className="py-3 px-3">{cell(row.reachedApplicationPage)}</td>
            <td className="py-3 px-3">{row.applications}</td>
            <td className="py-3 px-3">{row.returnedLater}</td>
            <td className="py-3 px-3 text-muted-foreground">{row.qualification}</td>
          </tr>)}</tbody>
        </table>
        {data.landingBreakdown.length === 0 ? <p className="text-sm text-muted-foreground p-4">No landing-page arrivals or search-attributed applications are available for these weeks.</p> : null}
      </div>
      <p className="text-xs text-muted-foreground max-w-3xl">Reached application page means the visit continued to the Trade Program page, where the application form is shown, or its legacy application address. It does not mean the form was started. A dash means no matching visit snapshot is available, not zero. Submissions use received application records; qualification remains Unconfirmed even after submission. Restricted-page arrivals remain in this private report without changing catalogue access.</p>
    </section>
    <footer className="text-xs text-muted-foreground space-y-2 max-w-3xl">
      <p>Search visits were read from the published site on {stamp(data.snapshot.capturedAt)} and are not live; a dash means that week has not been read, or the moment was not yet being recorded. Applications update on every load.</p>
      <p>An application is credited to search when the applicant's visit began on a designer or piece page reached from a search engine or AI assistant, and they applied in that visit or returned on the same device and browser within 90 days. Later visits are connected only for visitors who accepted analytics in the privacy notice. Applications from before 25 December 2026 carry no origin. Visits are not people; known bots are excluded.</p>
    </footer>
  </main>;
}
