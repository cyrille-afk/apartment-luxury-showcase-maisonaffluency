import { createFileRoute } from '@tanstack/react-router';
import TradeAdminSearchAttribution from '@/pages/TradeAdminSearchAttribution';
import { Button } from '@/components/ui/button';

export const Route = createFileRoute('/trade/admin_/search-attribution')({
  head: () => ({ meta: [
    { title: 'Search to Trade — Admin — Maison Affluency' },
    { name: 'description', content: 'Private weekly report of search visits to designer and piece pages and the Trade applications they led to.' },
    { property: 'og:title', content: 'Search to Trade — Maison Affluency' },
    { property: 'og:description', content: 'Private weekly search-to-application report.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex, nofollow' },
  ] }),
  component: TradeAdminSearchAttribution,
  errorComponent: () => <div role="alert" className="space-y-3"><p>The weekly report could not be loaded or admin access could not be confirmed.</p><Button variant="outline" onClick={() => window.location.reload()}>Try again</Button></div>,
});
