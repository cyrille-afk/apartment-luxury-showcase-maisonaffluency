import { createFileRoute } from '@tanstack/react-router';
import TradeAdminStage3Analytics from '@/pages/TradeAdminStage3Analytics';
import { Button } from '@/components/ui/button';

export const Route = createFileRoute('/trade/admin_/stage-3-analytics')({
  head: () => ({ meta: [
    { title: 'Stage 3 Engagement — Maison Affluency Admin' },
    { name: 'description', content: 'Private Stage 3 hotspot activations, alternative selections and completed swaps over time.' },
    { property: 'og:title', content: 'Stage 3 Engagement — Maison Affluency' },
    { property: 'og:description', content: 'Private, aggregate viewing-room buyer engagement dashboard.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex, nofollow' },
  ] }),
  component: TradeAdminStage3Analytics,
  errorComponent: () => <div role="alert" className="space-y-3"><p>Stage 3 activity could not be loaded or admin access could not be confirmed.</p><Button variant="outline" onClick={() => window.location.reload()}>Try again</Button></div>,
});
