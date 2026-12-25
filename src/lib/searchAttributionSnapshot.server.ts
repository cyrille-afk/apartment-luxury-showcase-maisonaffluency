import type { SearchVisitSnapshot } from './searchAttribution';

// Tool-queried published-site aggregates only: visits whose first page was a
// designer or piece page and whose referrer was a search engine or AI
// assistant, known bots excluded. No collector credential or per-visit
// identifier is stored. Not a live feed — replace with a freshly queried
// snapshot when the owner asks for an update.
export const searchAttributionSnapshot: SearchVisitSnapshot = {
  capturedAt: '2026-12-25T08:30:00Z',
  weeks: [
    { week: '2026-12-21', complete: false, designerPageVisits: 6, piecePageVisits: 14, continuedToTradeProgram: 0, invitationClicks: null, applicationsSubmitted: null },
    { week: '2026-12-14', complete: true, designerPageVisits: 6, piecePageVisits: 14, continuedToTradeProgram: 0, invitationClicks: null, applicationsSubmitted: null },
  ],
};
