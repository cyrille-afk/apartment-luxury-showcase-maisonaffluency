import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BoardRecommendations } from './BoardRecommendations';

const mocks = vi.hoisted(() => ({ invoke: vi.fn(), user: { id: 'owner' } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@/lib/invokeWithAuthRetry', () => ({ invokeWithAuthRetry: mocks.invoke }));
vi.mock('@/components/FrenchText', () => ({ FrenchText: ({ text }: { text: string }) => <>{text}</> }));
vi.mock('@/lib/router-compat', () => ({ Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: {} } }) },
  from(table: string) {
    const rows = table === 'projects' ? [{ id: 'project', name: 'Project' }]
      : table === 'trade_quotes' ? [{ id: 'quote' }]
      : table === 'trade_quote_items' ? [...Array.from({ length: 22 }, (_, index) => ({ product_id: `piece-${String(22 - index).padStart(2, '0')}` })), { product_id: 'piece-01' }]
      : [];
    const query = { select() { return query; }, eq() { return query; }, order() { return query; }, limit() { return query; }, in() { return query; },
      then(resolve: (value: unknown) => unknown) { return Promise.resolve(resolve({ data: rows })); } };
    return query;
  },
} }));

describe('dashboard recommendation requests', () => {
  beforeEach(() => {
    mocks.invoke.mockReset().mockResolvedValue({ data: { recommendations: [{ product_id: 'recommended', title: 'Piece', brand: 'Maker', reason: 'Reason', image_url: '' }] }, error: null });
  });
  it('requests the full sorted unique set on load and explicitly refreshes only on button click', async () => {
    render(<BoardRecommendations />);
    await screen.findByRole('button', { name: 'Refresh' });
    const ids = Array.from({ length: 22 }, (_, index) => `piece-${String(index + 1).padStart(2, '0')}`);
    expect(mocks.invoke).toHaveBeenCalledWith('board-recommendations', { product_ids: ids, source: 'mood_board', force_refresh: false });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(mocks.invoke).toHaveBeenLastCalledWith('board-recommendations', { product_ids: ids, source: 'mood_board', force_refresh: true }));
    expect(mocks.invoke).toHaveBeenCalledTimes(2);
  });
});