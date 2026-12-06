import { describe, expect, it, vi } from 'vitest';
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => ({ middleware: () => ({ handler: (fn: unknown) => fn }) }) }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
import { getStage3Analytics } from './stage3Analytics.functions';
const run = getStage3Analytics as unknown as (arg: { context: { userId: string; supabase: { rpc: ReturnType<typeof vi.fn> } } }) => Promise<unknown>;

describe('Stage 3 analytics authorization', () => {
  it('rejects a non-admin', async () => {
    await expect(run({ context: { userId: 'customer', supabase: { rpc: vi.fn().mockResolvedValue({ data: false, error: null }) } } })).rejects.toThrow('Admin access');
  });

  it('fails closed when the role lookup errors', async () => {
    await expect(run({ context: { userId: 'admin', supabase: { rpc: vi.fn().mockResolvedValue({ data: true, error: { message: 'offline' } }) } } })).rejects.toThrow('Admin access');
  });

  it('returns dated activity and twelve count-only paid-order months after checking admin access', async () => {
    const rpc = vi.fn().mockImplementation((name: string) => Promise.resolve(name === 'has_role'
      ? { data: true, error: null }
      : { data: [
          { month: '2026-12-01', source: 'payment_notice', currency: 'USD', order_count: 2, total_cents: 5000 },
          { month: '2026-12-01', source: 'bank_transfer', currency: 'EUR', order_count: 1, total_cents: 7000 },
        ], error: null }));
    const data = await run({ context: { userId: 'admin', supabase: { rpc } } });
    expect(rpc).toHaveBeenCalledWith('has_role', { _user_id: 'admin', _role: 'admin' });
    expect(rpc).toHaveBeenCalledWith('admin_paid_orders_monthly', { _months: 12, _include_test: false });
    expect(data).toMatchObject({ to: '2026-12-06T06:00:26Z', totals: { hotspotActivations: 7, alternativeSelections: 2, completedSwaps: 2 } });
    expect(data).toHaveProperty('ordersPaid.months');
    const orders = (data as { ordersPaid: { months: { month: string; orders: number }[] } }).ordersPaid.months;
    expect(orders).toHaveLength(12);
    expect(orders.at(-1)).toMatchObject({ month: '2026-12-01', orders: 3 });
    expect(JSON.stringify(data)).not.toMatch(/session|token|price|room_name|product_name|visitor|total_cents/i);
  });

  it('keeps Stage 3 activity available when paid orders cannot load', async () => {
    const rpc = vi.fn().mockImplementation((name: string) => Promise.resolve(name === 'has_role'
      ? { data: true, error: null }
      : { data: null, error: { message: 'offline' } }));
    const data = await run({ context: { userId: 'admin', supabase: { rpc } } });
    expect(data).toMatchObject({ totals: { hotspotActivations: 7 }, ordersPaid: { months: [], error: 'Paid orders could not be loaded. Try refreshing the dashboard.' } });
  });
});
