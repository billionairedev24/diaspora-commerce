import { resetStaffDb } from '@afrotransact/api-client/mocks/staff';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { MarketsView } from '@/components/markets/MarketsView';
import { ModuleView } from '@/components/module/ModuleView';
import { ALL_FEATURES } from '@/lib/features';
import { RuntimeConfigProvider } from '@/lib/runtime-config';

import { asRoles } from './mock-api';
import { renderScreen } from './render';
import { nav } from './setup';

const withFlags = async (features: Partial<typeof ALL_FEATURES>, ui: React.ReactElement) =>
  renderScreen(<RuntimeConfigProvider value={{ storefrontUrl: 'http://shop.test', features: { ...ALL_FEATURES, ...features } }}>{ui}</RuntimeConfigProvider>);

describe('features that are not launched leave no tab behind', () => {
  beforeEach(() => {
    resetStaffDb(new Date());
    asRoles(null);
    nav.set('/payouts');
  });

  it('Payouts & ledger has no credit or gift card tabs while credit is off, and has them when it is on', async () => {
    await withFlags({ credit: false }, <ModuleView module="payouts" />);
    await screen.findByRole('tab', { name: 'Payout requests' });
    expect(screen.queryByRole('tab', { name: 'Gift cards' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Credit adjustments' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Referrals' })).not.toBeInTheDocument();
  });

  it('keeps them while credit is on', async () => {
    await withFlags({ credit: true }, <ModuleView module="payouts" />);
    expect(await screen.findByRole('tab', { name: 'Gift cards' })).toBeInTheDocument();
  });

  it('Markets shows no service areas while Services is off', async () => {
    nav.set('/settings/markets');
    await withFlags({ services: false }, <MarketsView />);
    await screen.findByText(/Only what is live or planned shows/);
    expect(screen.queryByTestId('service-area-settings')).not.toBeInTheDocument();
  });
});
