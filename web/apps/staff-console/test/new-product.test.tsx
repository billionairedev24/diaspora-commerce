import { resetStaffDb } from '@afrotransact/api-client/mocks/staff';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { NewProductView, RetailBulkView, retailPath } from '@/components/inventory/NewProductView';

import { asRoles } from './mock-api';
import { renderScreen } from './render';
import { nav } from './setup';

describe('Inventory › New product', () => {
  beforeEach(() => {
    resetStaffDb(new Date());
    asRoles(null);
    nav.set('/inventory/new-product');
  });

  it('opens Seller Center’s product builder inside the admin portal, with bulk upload and no plan links', async () => {
    await renderScreen(<NewProductView />);
    expect(await screen.findByLabelText('Product title', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /bulk/i })).toHaveAttribute('href', '/inventory/bulk');
    expect(screen.getByRole('link', { name: 'Back to AfroTransact products' })).toHaveAttribute('href', '/inventory?tab=own');
  });
});

describe('Inventory › Bulk upload (AfroTransact products)', () => {
  beforeEach(() => {
    resetStaffDb(new Date());
    asRoles(null);
    nav.set('/inventory/bulk');
  });

  it('opens Seller Center’s bulk upload as AfroTransact Retail, without seller stock files', async () => {
    await renderScreen(<RetailBulkView screen={{ kind: 'upload' }} />);
    expect(await screen.findByRole('link', { name: /upload history/i }, { timeout: 5000 })).toHaveAttribute('href', '/inventory/bulk/history');
    expect(screen.getByRole('link', { name: /one product|single product|add one/i })).toHaveAttribute('href', '/inventory/new-product');
    expect(screen.queryByRole('link', { name: /product images/i })).not.toBeInTheDocument();
  });

  it('maps the builder’s links to staff console pages', () => {
    expect(retailPath('/listings/bulk/abc')).toBe('/inventory/bulk/abc');
    expect(retailPath('/listings/bulk/stock/abc')).toBeNull();
    expect(retailPath('/listings/images')).toBeNull();
    expect(retailPath('/listings')).toBe('/inventory?tab=own');
  });
});
