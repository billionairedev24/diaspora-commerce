import { resetStaffDb } from '@afrotransact/api-client/mocks/staff';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ModuleView } from '@/components/module/ModuleView';
import { FormFields } from '@/components/resources/FormFields';
import { ResourceTable } from '@/components/resources/ResourceTable';

import { asRoles } from './mock-api';
import { renderScreen } from './render';
import { nav } from './setup';

describe('server-driven tables and detail sheets', () => {
  beforeEach(() => {
    resetStaffDb(new Date());
    asRoles(null);
    nav.set('/payouts');
  });

  it('opens a payout sheet from the table and approves it after confirmation', async () => {
    asRoles('platform.finance');
    const user = userEvent.setup();
    await renderScreen(<ResourceTable resource="payouts" />);
    const table = await screen.findByRole('table', { name: 'Payout requests' });
    // A row click opens the sheet (the checkbox never does).
    // The first request is by Ada Obi; the table shows who asked, not the request's internal id.
    await user.click((await within(table).findAllByText('Ada Obi'))[0]!);
    expect(nav.search).toBe('open=pay-700');
    const approve = await screen.findByRole('button', { name: 'Approve & pay' });
    await user.click(approve);
    await user.click(within(await screen.findByRole('dialog', { name: 'Approve & pay' })).getByRole('button', { name: 'Approve & pay' }));
    await waitFor(() => expect(screen.getAllByText('Approved').length).toBeGreaterThan(0));
    expect(await screen.findByText(/Approved — Stripe payout created/)).toBeInTheDocument();
  });

  it('shows actions the role may not run as locked, with the reason', async () => {
    asRoles('platform.auditor');
    nav.set('/payouts?open=pay-700');
    await renderScreen(<ResourceTable resource="payouts" />);
    const approve = await screen.findByRole('button', { name: /Approve & pay/ });
    expect(approve).toBeDisabled();
    expect(approve).toHaveAttribute('title', 'Needs the payouts:approve permission.');
    expect(screen.getByText(/Locked actions need a permission/)).toBeInTheDocument();
  });

  it('validates the create form before it reaches the BFF', async () => {
    const user = userEvent.setup();
    nav.set('/tax?tab=tax-rates');
    await renderScreen(<ModuleView module="tax" />);
    await user.click(await screen.findByRole('button', { name: 'New' }));
    const dialog = await screen.findByRole('dialog', { name: 'New local rate' });
    await user.type(within(dialog).getByLabelText('State'), 'Texas');
    await user.click(within(dialog).getByRole('button', { name: 'Add rate' }));
    // The error shows under the field and in the summary at the top, which links to the field (S194).
    expect(within(dialog).getByRole('link', { name: 'Two-letter state code, e.g. TX' })).toHaveAttribute('href', '#fld-state');
    expect(within(dialog).getAllByText('Two-letter state code, e.g. TX')).toHaveLength(2);
    expect(within(dialog).getAllByText('Required').length).toBeGreaterThan(0);
    await user.clear(within(dialog).getByLabelText('State'));
    await user.type(within(dialog).getByLabelText('State'), 'TX');
    await user.type(within(dialog).getByLabelText('ZIP or prefix'), '772');
    await user.type(within(dialog).getByLabelText('Name'), 'Pasadena');
    await user.type(within(dialog).getByLabelText('Rate'), '0.02');
    await user.click(within(dialog).getByRole('button', { name: 'Add rate' }));
    await waitFor(() => expect(nav.search).toContain('open=local%3ATX%3A772'));
  });
});

describe('forms that name their change fields', () => {
  it('keep Save disabled until one of them differs from what the form opened with', async () => {
    const user = userEvent.setup();
    const form = { title: 'Change who calculates sales tax', submitLabel: 'Change method', changeKeys: ['method'], fields: [
      { key: 'method', label: 'Method', type: 'select' as const, required: true, value: 'RULES', options: [{ value: 'RULES', label: 'Our own rules' }, { value: 'STRIPE_TAX', label: 'Stripe Tax' }] },
      { key: 'reason', label: 'Why', type: 'textarea' as const, required: true }
    ] };
    render(<FormFields form={form} onSubmit={vi.fn()} />);
    const save = screen.getByRole('button', { name: 'Change method' });
    expect(save).toBeDisabled();
    await user.type(screen.getByLabelText(/Why/), 'Reviewing the method this quarter');
    expect(save).toBeDisabled();
    await user.selectOptions(screen.getByLabelText('Method'), 'STRIPE_TAX');
    expect(save).toBeEnabled();
  });
});

describe('tables that share a tab and ?open=', () => {
  it('open the record in the table that holds it, and stay quiet in the other', async () => {
    nav.set('/tax?tab=tax-rates&open=state%3ATX');
    await renderScreen(
      <>
        <ResourceTable resource="tax-rates" urlPrefix="tax-rates" />
        <ResourceTable resource="tax-nexus" urlPrefix="tax-nexus" />
      </>
    );
    const sheet = await screen.findByRole('dialog', { name: /Texas/ });
    expect(sheet).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument());
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });
});

describe('names instead of ids', () => {
  beforeEach(() => {
    resetStaffDb(new Date());
    asRoles('platform.operations_manager');
  });

  it('shows the driver and route of an SOS alert by name, never by id', async () => {
    nav.set('/dispatch');
    await renderScreen(<ResourceTable resource="sos-alerts" />);
    const table = await screen.findByRole('table', { name: 'SOS alerts' });
    expect(await within(table).findByText('Tunde Adeyemi')).toBeInTheDocument();
    expect(within(table).getByText('HOU West AM')).toBeInTheDocument();
    expect(table).not.toHaveTextContent('drv-1');
    expect(table).not.toHaveTextContent('rte-1000');
  });

  it('does not show a Technical details section in the sheet', async () => {
    nav.set('/dispatch?open=sos-1');
    await renderScreen(<ResourceTable resource="sos-alerts" />);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('region', { name: 'Technical details' })).toBeNull();
    expect(within(dialog).queryByText('drv-1')).toBeNull();
  });
});

describe('site contacts & social links address autocomplete', () => {
  beforeEach(() => {
    resetStaffDb(new Date());
    asRoles(null);
  });

  it('uses address autocomplete to suggest and populate city, state, postal code and country', async () => {
    const user = userEvent.setup();
    nav.set('/settings/site?tab=site-settings&open=site');
    await renderScreen(<ResourceTable resource="site-settings" />);
    const sheet = await screen.findByRole('dialog', { name: /Contacts & social links/i });
    await user.click(within(sheet).getByRole('button', { name: 'Edit' }));
    const editDialog = await screen.findByRole('dialog', { name: 'Edit contacts & social links' });
    const street = within(editDialog).getByLabelText('Street address');
    await user.clear(street);
    await user.type(street, '9800 Westheimer');
    const option = await within(editDialog).findByRole('option', { name: /9800 Westheimer Rd/i });
    await user.click(option);
    await waitFor(() => {
      expect(within(editDialog).getByLabelText('Street address')).toHaveValue('9800 Westheimer Rd');
      expect(within(editDialog).getByLabelText('City')).toHaveValue('Houston');
      expect(within(editDialog).getByLabelText('State / region')).toHaveValue('TX');
      expect(within(editDialog).getByLabelText('Postal code')).toHaveValue('77042');
      expect(within(editDialog).getByLabelText('Country (ISO 2-letter)')).toHaveValue('US');
    });
  });
});
