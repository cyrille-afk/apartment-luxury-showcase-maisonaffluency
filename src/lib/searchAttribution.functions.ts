import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { recentWeeks, weekStartInstant, weeklyApplicationOrigins, weeklyLandingBreakdown, type ApplicationRow, type SearchAttributionReport } from './searchAttribution';

const WEEKS = 12;
const PAGE = 500;

export const getSearchAttribution = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SearchAttributionReport> => {
    const [admin, superAdmin] = await Promise.all([
      context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' }),
      context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'super_admin' }),
    ]);
    if (admin.data !== true && superAdmin.data !== true) throw new Error('Admin access could not be confirmed.');
    const now = new Date();
    const oldest = recentWeeks(now, WEEKS).at(-1);
    if (!oldest) throw new Error('The report period could not be worked out.');
    const rows: ApplicationRow[] = [];
    for (let from = 0; ;) {
      const { data, error } = await context.supabase
        .from('trade_accounts')
        .select('id, created_at, source')
        .gte('created_at', weekStartInstant(oldest).toISOString())
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) throw new Error('Applications could not be read.');
      if (!data || data.length === 0) break;
      for (const row of data) if (row.created_at) rows.push({ created_at: row.created_at, source: row.source });
      from += data.length;
    }
    const { searchAttributionSnapshot } = await import('./searchAttributionSnapshot.server');
    return { snapshot: searchAttributionSnapshot, weeks: weeklyApplicationOrigins(rows, now, WEEKS), landingBreakdown: weeklyLandingBreakdown(searchAttributionSnapshot, rows, now, WEEKS) };
  });
