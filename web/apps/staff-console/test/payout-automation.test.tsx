import { resetStaffDb } from '@afrotransact/api-client/mocks/staff';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { PayoutAutomationView } from '@/components/payout-automation/PayoutAutomationView';

import { asRoles } from './mock-api';
import { renderScreen } from './render';
import { nav } from './setup';

/* Settings > Payments: automatic payouts start off and reporting only; letting money out waits for a second person; only a developer sees the
   schedule. */

beforeEach(() => {
  resetStaffDb(new Date('2026-12-10T12:00:00Z'));
  asRoles(null);
  nav.set('/settings/payments');
});

describe('Settings > Payments > Automatic payouts', () => {
  it('starts reporting only and previews who would be paid, by seller name and reason', async () => {
    await renderScreen(<PayoutAutomationView />);
    expect(await screen.findByTestId('autopay-state')).toHaveTextContent('Reporting only');
    await userEvent.click(screen.getByRole('button', { name: 'Preview now' }));
    const table = await screen.findByRole('table', { name: 'Who would be paid' });
    expect(within(table).getByText('Kente Naturals')).toBeInTheDocument();
    expect(within(table).getByText('First payout to this seller')).toBeInTheDocument();
    expect(within(table).getByText('A dispute is open')).toBeInTheDocument();
  });

  it('holds a change that lets money out until a second person approves it', async () => {
    await renderScreen(<PayoutAutomationView />);
    await userEvent.click(await screen.findByRole('checkbox', { name: /Report only/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save conditions' }));
    await userEvent.type(await screen.findByRole('textbox', { name: /Why/ }), 'Start paying from next week');
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByTestId('autopay-pending')).toHaveTextContent('Start paying from next week');
    expect(screen.getByTestId('autopay-state')).toHaveTextContent('Reporting only');
  });
});
