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

  it('returns only the dated aggregate snapshot after checking admin access', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: true, error: null });
    const data = await run({ context: { userId: 'admin', supabase: { rpc } } });
    expect(rpc).toHaveBeenCalledWith('has_role', { _user_id: 'admin', _role: 'admin' });
    expect(data).toMatchObject({ to: '2026-12-06T06:00:26Z', totals: { hotspotActivations: 7, alternativeSelections: 2, completedSwaps: 2 } });
    expect(JSON.stringify(data)).not.toMatch(/session|token|price|room_name|product_name|visitor/i);
  });
});
