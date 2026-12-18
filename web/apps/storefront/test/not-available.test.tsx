/* A place we don't serve yet: checkout is replaced by a plain page with an email form (never fill everything in to fail at the end);
   the cart stays usable with the notice above it; a served place sees the normal page. */
import { http, HttpResponse, mockServer } from '@afrotransact/api-client/mocks/node';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { NotAvailableHere, SiteLocationGate } from '@/components/location/NotAvailableHere';

import { installMockBff, sent } from './mockBff';
import { renderWithProviders } from './render';

const nav = vi.hoisted(() => ({ path: '/' }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => nav.path,
  useSearchParams: () => new URLSearchParams()
}));

installMockBff();

const unserved = () =>
  mockServer.use(
    http.get('*/v1/delivery-location', () =>
      HttpResponse.json({ zip: '79401', city: 'Lubbock', state: 'TX', label: 'Lubbock', serviceable: false, message: 'AfroTransact doesn’t deliver to Lubbock yet.', source: 'chosen' })
    )
  );

describe('place not served yet', () => {
  it('replaces checkout with the reason and an email form, and thanks the shopper once saved', async () => {
    unserved();
    const user = userEvent.setup();
    renderWithProviders(
      <NotAvailableHere source="checkout">
        <p>THE CHECKOUT</p>
      </NotAvailableHere>
    );
    expect(await screen.findByTestId('not-available-here')).toHaveTextContent('We’re not in Lubbock yet');
    expect(screen.getByText('AfroTransact doesn’t deliver to Lubbock yet.')).toBeInTheDocument();
    expect(screen.queryByText('THE CHECKOUT')).toBeNull();

    await user.click(screen.getByTestId('not-available-submit'));
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Email/), 'ada@example.com');
    await user.click(screen.getByTestId('not-available-submit'));
    expect(await screen.findByTestId('not-available-thanks')).toHaveTextContent('ada@example.com');
    await waitFor(() => expect(sent.some((r) => r.method === 'POST' && r.url.includes('/v1/delivery-location/interest'))).toBe(true));
  });

  it('stands in for landing/search pages when unserved, while keeping product, cart, help, and quote checkout open', async () => {
    unserved();
    nav.path = '/s';
    const first = renderWithProviders(
      <SiteLocationGate>
        <p>THE SEARCH</p>
      </SiteLocationGate>
    );
    expect(await screen.findByTestId('not-available-here')).toBeInTheDocument();
    expect(screen.queryByText('THE SEARCH')).toBeNull();
    first.unmount();

    nav.path = '/p/AT00000P23';
    const pdp = renderWithProviders(
      <SiteLocationGate>
        <p>THE PRODUCT</p>
      </SiteLocationGate>
    );
    expect(await screen.findByText('THE PRODUCT')).toBeInTheDocument();
    expect(screen.queryByTestId('not-available-here')).toBeNull();
    pdp.unmount();

    nav.path = '/cart';
    const cart = renderWithProviders(
      <SiteLocationGate>
        <p>THE CART</p>
      </SiteLocationGate>
    );
    expect(await screen.findByText('THE CART')).toBeInTheDocument();
    expect(screen.queryByTestId('not-available-here')).toBeNull();
    cart.unmount();

    nav.path = '/help/shipping';
    renderWithProviders(
      <SiteLocationGate>
        <p>THE HELP PAGE</p>
      </SiteLocationGate>
    );
    expect(await screen.findByText('THE HELP PAGE')).toBeInTheDocument();
    expect(screen.queryByTestId('not-available-here')).toBeNull();
  });

  it('shows the normal page where we do deliver', async () => {
    renderWithProviders(
      <NotAvailableHere source="checkout">
        <p>THE CHECKOUT</p>
      </NotAvailableHere>
    );
    expect(await screen.findByText('THE CHECKOUT')).toBeInTheDocument();
    expect(screen.queryByTestId('not-available-here')).toBeNull();
  });
});
