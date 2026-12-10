import { resetStaffDb } from '@afrotransact/api-client/mocks/staff';
import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { ModuleView } from '@/components/module/ModuleView';

import { asRoles } from './mock-api';
import { renderScreen } from './render';
import { nav } from './setup';

/* Finance > Ledger: money in by where it came from, what is held for others kept apart from revenue, and a journal that names the store,
   opens the order and links the Stripe object. */

beforeEach(() => {
  resetStaffDb(new Date('2026-12-10T12:00:00Z'));
  asRoles(null);
  nav.set('/payouts');
});

describe('Payouts & ledger > Ledger', () => {
  it('opens on the ledger with money in by source and what is held for others apart from revenue', async () => {
    await renderScreen(<ModuleView module="payouts" />);
    expect(await screen.findByRole('tab', { name: 'Ledger' })).toHaveAttribute('aria-selected', 'true');
    const own = await screen.findByTestId('ledger-source-own');
    expect(within(own).getByText('$50.00')).toBeInTheDocument();
    expect(within(await screen.findByTestId('ledger-source-sellers')).getByText('$12.00')).toBeInTheDocument();
    const held = await screen.findByRole('region', { name: 'Held for others' });
    expect(within(held).getByText(/Owed to sellers and providers/)).toBeInTheDocument();
    expect(within(held).getByText(/Gift cards sold, not yet redeemed/)).toBeInTheDocument();
    expect(screen.getByText('Held for others (not revenue)')).toBeInTheDocument();
  });

  it('names the store, opens the order and links Stripe in the journal', async () => {
    await renderScreen(<ModuleView module="payouts" />);
    const journal = await screen.findByRole('region', { name: 'Journal' });
    const rows = await within(journal).findAllByRole('row');
    const first = rows.find((r) => within(r).queryByText('ch_3PabCdEfGh'));
    expect(first).toBeDefined();
    expect(within(first as HTMLElement).getAllByText('Kente Naturals').length).toBeGreaterThan(0);
    expect(within(first as HTMLElement).getByRole('link', { name: 'AT-2026-DUUWNP' })).toHaveAttribute('href', '/orders?open=ord-1');
    const stripe = within(first as HTMLElement).getByRole('link', { name: /ch_3PabCdEfGh/ });
    expect(stripe).toHaveAttribute('href', 'https://dashboard.stripe.com/test/payments/ch_3PabCdEfGh');
    expect(stripe).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(stripe).toHaveAttribute('target', '_blank');
    // No row shows a bare organisation id in place of a name.
    expect(journal.textContent).not.toMatch(/\borg-1\b/);
  });
});
