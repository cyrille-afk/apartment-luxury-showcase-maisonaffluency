import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PublicLanguageContext } from '@/contexts/PublicLanguageValue';
import { translatePublicText } from '@/lib/publicLanguage';
import TradeAdminPaymentSettings from '@/pages/TradeAdminPaymentSettings';
import TradeAdminShippingRates from '@/pages/TradeAdminShippingRates';
import { ViewingRoomAccessEnded } from '@/components/trade/ViewingRoomAccessEnded';
vi.mock('@/hooks/usePaymentMode', () => ({ usePaymentMode: () => ({ data: null, isLoading: false, refetch: vi.fn() }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/trade/WebhookDeliveryStatus', () => ({ WebhookDeliveryStatus: () => null }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ isAdmin: true, loading: false }) }));
vi.mock('@/lib/router-compat', () => ({ Navigate: () => null, Link: ({children}:{children:React.ReactNode}) => <span>{children}</span> }));
vi.mock('react-helmet-async', () => ({ Helmet: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ select: () => ({ order: () => ({ order: async () => ({ data: [] }) }) }) }) } }));
afterEach(cleanup);
function renderFrench(child: React.ReactNode) {
 return render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><PublicLanguageContext.Provider value={{language:'fr', homePath:'/',setLanguage:()=>{},t:source=>translatePublicText('fr',source)}}>{child}</PublicLanguageContext.Provider></QueryClientProvider>);
}
describe('French recovered message and admin rendering', () => {
 it('renders the shipping page through the French dictionary', async () => {
  renderFrench(<TradeAdminShippingRates />);
  expect(await screen.findByRole('heading', { name: translatePublicText('fr','Shipping rate matrix') })).toBeTruthy();
  expect(screen.getByRole('button',{name:translatePublicText('fr','CSV import')})).toBeTruthy();
 });
 it('renders static payment-setting labels in French without credential values', async () => {
  renderFrench(<TradeAdminPaymentSettings />);
  expect(await screen.findByRole('heading', { name: translatePublicText('fr','Payment Settings') })).toBeTruthy();
  expect(screen.getAllByText(translatePublicText('fr','Live Publishable Key')).length).toBeGreaterThan(0);
 });
 it.each(['expired','revoked'] as const)('uses the existing French %s invitation copy and French renewal mail', status => {
  renderFrench(<ViewingRoomAccessEnded status={status} onNewCode={()=>{}} />);
  const title=status==='expired'?'Your private viewing has ended':'This invitation is no longer active';
  expect(screen.getByRole('heading',{name:translatePublicText('fr',title)})).toBeTruthy();
  const link=screen.getByRole('link',{name:translatePublicText('fr','Contact our team for renewed access')});
  const href=decodeURIComponent(link.getAttribute('href')??'');
  expect(href).toContain('concierge@maisonaffluency.com');
  expect(href).toContain('Renouvellement');
 });
});
