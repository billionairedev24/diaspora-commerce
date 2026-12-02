import { resetStaffDb } from '@afrotransact/api-client/mocks/staff';
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { NewProductView } from '@/components/inventory/NewProductView';

import { asRoles } from './mock-api';
import { renderScreen } from './render';
import { nav } from './setup';

describe('Inventory › New product', () => {
  beforeEach(() => {
    resetStaffDb(new Date());
    asRoles(null);
    nav.set('/inventory/new-product');
  });

  it('opens Seller Center’s product builder inside the admin portal, without bulk upload or plan links', async () => {
    await renderScreen(<NewProductView />);
    expect(await screen.findByLabelText('Product title', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /bulk/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to AfroTransact products' })).toHaveAttribute('href', '/inventory?tab=own');
  });
});
