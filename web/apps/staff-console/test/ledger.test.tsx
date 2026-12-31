import { resetStaffDb } from '@afrotransact/api-client/mocks/staff';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
  it('shows what customers paid, adds up to where it went, and keeps held money apart from revenue', async () => {
    await renderScreen(<ModuleView module="payouts" />);
    expect(await screen.findByRole('tab', { name: 'Ledger' })).toHaveAttribute('aria-selected', 'true');
    const box = await screen.findByTestId('ledger-collected');
    expect(within(box).getByTestId('ledger-gross')).toHaveTextContent('$80.00');
    expect(within(box).getByTestId('ledger-fees')).toHaveTextContent('$3.00');
        expect(within(box).getByTestId('ledger-check')).toHaveTextContent('add up exactly');
    await userEvent.click(screen.getByRole('button', { name: 'Accountant view' }));
    const held = await screen.findByRole('region', { name: /Money we hold for others/ });
    expect(within(held).getByText(/Owed to sellers and providers/)).toBeInTheDocument();
    expect(within(held).getByText(/Gift cards sold, not yet redeemed/)).toBeInTheDocument();
  });

  it('offers the server-built report as PDF, Excel and CSV', async () => {
    await renderScreen(<ModuleView module="payouts" />);
    const box = await screen.findByRole('region', { name: 'Download a report' });
    for (const name of ['PDF with charts', 'Excel with charts', 'CSV (every line)']) expect(within(box).getByRole('button', { name })).toBeEnabled();
  });

  it('has no separate Stripe lookup tab', async () => {
    await renderScreen(<ModuleView module="payouts" />);
    await screen.findByRole('tab', { name: 'Ledger' });
    expect(screen.queryByRole('tab', { name: 'Stripe lookup' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Daily runs' })).toBeInTheDocument();
  });

  it('names the store, opens the order and links Stripe in each entry', async () => {
    await renderScreen(<ModuleView module="payouts" />);
    const entries = await screen.findAllByTestId('ledger-entry');
    const first = entries.find((e) => within(e).queryByText('ch_3PabCdEfGh'));
    expect(first).toBeDefined();
    const e = first as HTMLElement;
    expect(within(e).getAllByText('Kente Naturals').length).toBeGreaterThan(0);
    expect(within(e).getByRole('link', { name: 'AT-2026-DUUWNP' })).toHaveAttribute('href', '/orders?open=ord-1');
    const stripe = within(e).getByRole('link', { name: /ch_3PabCdEfGh/ });
    expect(stripe).toHaveAttribute('href', 'https://dashboard.stripe.com/test/payments/ch_3PabCdEfGh');
    expect(stripe).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(stripe).toHaveAttribute('target', '_blank');
    expect(document.body.textContent).not.toMatch(/\borg-1\b/);
  });
});
