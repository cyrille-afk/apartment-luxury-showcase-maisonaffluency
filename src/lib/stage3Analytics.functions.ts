import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { ordersPaidMonthly } from './stage3Analytics';

export const getStage3Analytics = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (error || data !== true) throw new Error('Admin access could not be confirmed.');
    const { stage3Snapshot } = await import('./stage3AnalyticsSnapshot.server');
    const paid = await context.supabase.rpc('admin_paid_orders_monthly', { _months: 12, _include_test: false });
    const ordersPaid = paid.error
      ? { months: [], error: 'Paid orders could not be loaded. Try refreshing the dashboard.' }
      : { months: ordersPaidMonthly(Array.isArray(paid.data) ? paid.data : []), error: null };
    return { ...stage3Snapshot, ordersPaid };
  });
