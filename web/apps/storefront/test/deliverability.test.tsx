import { http, HttpResponse, mockServer } from '@afrotransact/api-client/mocks/node';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CartView } from '@/components/cart/CartView';
import { ProductView } from '@/components/product/ProductView';

import { installMockBff, sent, signInDemo } from './mockBff';
import { renderWithProviders } from './render';

const nav = vi.hoisted(() => ({ push: vi.fn(), params: new URLSearchParams() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => '/p/AT00000001',
  useSearchParams: () => nav.params
}));

installMockBff();

beforeEach(() => {
  nav.push.mockClear();
  nav.params = new URLSearchParams();
});

describe('product and cart deliverability + arranged shipment opt-in', () => {
  it('blocks add to cart / buy now on PDP when undeliverable and lets user request an arranged shipment', async () => {
    await signInDemo();
    mockServer.use(
      http.get('*/v1/delivery-location', () =>
        HttpResponse.json({
          zip: '90210',
          city: 'Beverly Hills',
          state: 'CA',
          label: 'Beverly Hills',
          serviceable: false,
          source: 'chosen'
        })
      ),
      http.get('*/v1/products/AT00000001', () =>
        HttpResponse.json({
          product: {
            atin: 'AT00000001',
            title: 'Smoked Catfish',
            brand: 'Lagos Kitchen',
            community: 'West African',
            department: 'Groceries',
            unit: '2 lb',
            rating: 4.8,
            reviewCount: 12,
            images: [{ url: null, alt: 'Smoked Catfish' }],
            variants: [{ atin: 'AT000000V1', label: '2 lb', selected: true, available: true, priceMinor: 2400, options: { Size: '2 lb' } }],
            bullets: ['Authentic smoked catfish']
          },
          buyBox: {
            offerId: 'offer-catfish',
            seller: { id: 'org-1', name: 'Lagos Kitchen', kind: 'SELLER', city: 'Austin' },
            priceMinor: 2400,
            listPriceMinor: null,
            currency: 'USD',
            fulfilment: 'AFROTRANSACT',
            availableQty: 10,
            stockStatus: 'IN_STOCK',
            delivery: {
              prefix: 'AfroTransact Delivery',
              feeMinor: 599,
              free: false,
              days: 0,
              basis: 'NONE',
              label: '',
              reason: 'UNAVAILABLE',
              cutoff: null
            },
            deliverable: false,
            deliveryIssue: 'Not available for delivery to 90210. AfroTransact currently delivers within 50 miles of Austin, TX.',
            deliveryCoverageHint: 'within 50 miles of Austin, TX'
          },
          otherOffers: [],
          shipsFrom: 'AfroTransact',
          soldBy: 'Lagos Kitchen',
          returnsPolicy: 'Non-returnable food item',
          unitPriceLabel: '$24.00 / 2 lb',
          sizeChart: null
        })
      )
    );

    const user = userEvent.setup();
    renderWithProviders(<ProductView atin="AT00000001" />);

    expect(await screen.findByTestId('pdp-undeliverable')).toHaveTextContent(
      'Not available for delivery to 90210. AfroTransact currently delivers within 50 miles of Austin, TX.'
    );
    expect(screen.getByRole('button', { name: 'Add to Cart' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Buy Now' })).toBeNull();

    await user.click(screen.getByTestId('pdp-request-arranged'));
    expect(await screen.findByTestId('arranged-shipment-panel')).toBeInTheDocument();
    await user.click(screen.getByTestId('ask-for-quote-send'));

    await waitFor(() =>
      expect(sent.some((r) => r.method === 'POST' && r.url.includes('/v1/me/delivery-quotes'))).toBe(true)
    );
    expect(await screen.findByText(/We’ll email you when your quote is ready/)).toBeInTheDocument();
  });

  it('uses product.variantAtin instead of product.atin for single-variant arranged shipment quotes', async () => {
    await signInDemo();
    mockServer.use(
      http.get('*/v1/delivery-location', () =>
        HttpResponse.json({
          zip: '78626',
          city: 'Georgetown',
          state: 'TX',
          label: 'Georgetown, TX',
          serviceable: false,
          source: 'chosen'
        })
      ),
      http.get('*/v1/products/ATF5GTYYJ7', () =>
        HttpResponse.json({
          product: {
            atin: 'ATF5GTYYJ7',
            variantAtin: 'ATF5GTYYV1',
            title: 'Dudu-Osun Black Soap',
            brand: 'Tropical Naturals',
            community: 'West African',
            department: 'Beauty',
            unit: '5 oz',
            rating: 4.9,
            reviewCount: 4,
            images: [{ url: null, alt: 'Dudu-Osun' }],
            variants: [],
            bullets: ['Authentic black soap']
          },
          buyBox: {
            offerId: 'offer-dudu',
            seller: { id: 'org-at', name: 'AfroTransact', kind: 'PLATFORM', city: 'Austin' },
            priceMinor: 899,
            listPriceMinor: null,
            currency: 'USD',
            fulfilment: 'AFROTRANSACT',
            availableQty: 15,
            stockStatus: 'IN_STOCK',
            delivery: {
              prefix: 'AfroTransact Delivery',
              feeMinor: 599,
              free: false,
              days: 0,
              basis: 'NONE',
              label: '',
              reason: 'UNAVAILABLE',
              cutoff: null
            },
            deliverable: false,
            deliveryIssue: 'Too far for standard delivery to 78626.',
            deliveryCoverageHint: 'within 50 miles of Austin, TX'
          },
          otherOffers: [],
          shipsFrom: 'AfroTransact',
          soldBy: 'AfroTransact',
          returnsPolicy: 'Returnable within 30 days',
          unitPriceLabel: '$8.99 / 5 oz',
          sizeChart: null
        })
      )
    );

    const user = userEvent.setup();
    renderWithProviders(<ProductView atin="ATF5GTYYJ7" />);

    await user.click(await screen.findByTestId('pdp-request-arranged'));
    expect(await screen.findByTestId('arranged-shipment-panel')).toBeInTheDocument();
    await user.click(screen.getByTestId('ask-for-quote-send'));

    await waitFor(async () => {
      const req = sent.find((r) => r.method === 'POST' && r.url.includes('/v1/me/delivery-quotes'));
      expect(req).toBeDefined();
      expect(await req!.clone().json()).toMatchObject({ lines: [{ variantAtin: 'ATF5GTYYV1', quantity: 1 }] });
    });
  });

  it('shows cart undeliverable banner and disables checkout until undeliverable lines are unchecked or removed', async () => {
    await signInDemo();
    let line1Selected = true;
    const cartPayload = () => ({
      cartId: 'cart_1',
      currency: 'USD',
      destinationZip: '90210',
      destinationLabel: 'Beverly Hills, CA',
      deliveryCoverageHint: 'within 50 miles of Austin, TX',
      undeliverableCount: 1,
      packages: [
        {
          packageId: 'org-1:AFROTRANSACT',
          seller: { id: 'org-1', name: 'Lagos Kitchen', kind: 'SELLER', city: 'Austin' },
          fulfilment: 'AFROTRANSACT',
          heading: 'Sold by Lagos Kitchen',
          shipsFrom: 'Lagos Kitchen',
          delivery: {
            prefix: 'AfroTransact Delivery',
            feeMinor: 599,
            free: false,
            days: 0,
            basis: 'NONE',
            label: '',
            reason: 'UNAVAILABLE',
            cutoff: null
          },
          deliveryOptions: [],
          lines: [
            {
              lineId: 'AT000000V1',
              atin: 'AT00000001',
              offerId: 'offer-1',
              title: 'Smoked Catfish',
              unit: '2 lb',
              department: 'Groceries',
              imageUrl: null,
              priceMinor: 2400,
              lineTotalMinor: 2400,
              quantity: 1,
              maxQuantity: 10,
              availableQty: 10,
              stockStatus: 'IN_STOCK',
              selected: line1Selected,
              deliverable: false,
              deliveryIssue: 'Not available for delivery to 90210.'
            },
            {
              lineId: 'AT000000V2',
              atin: 'AT00000002',
              offerId: 'offer-2',
              title: 'Plantain Chips',
              unit: 'pack',
              department: 'Groceries',
              imageUrl: null,
              priceMinor: 800,
              lineTotalMinor: 800,
              quantity: 1,
              maxQuantity: 10,
              availableQty: 10,
              stockStatus: 'IN_STOCK',
              selected: true,
              deliverable: true
            }
          ],
          itemCount: 2,
          subtotalMinor: line1Selected ? 3200 : 800,
          freeShippingNudge: null,
          preorder: null
        }
      ],
      saved: [],
      itemCount: 2,
      selectedCount: line1Selected ? 2 : 1,
      subtotalMinor: line1Selected ? 3200 : 800,
      allSelected: line1Selected,
      sellerCount: 1
    });

    mockServer.use(
      http.get('*/v1/cart', () => HttpResponse.json(cartPayload())),
      http.patch('*/v1/cart/items/AT000000V1', async ({ request }) => {
        const body = (await request.json()) as { selected?: boolean };
        if (typeof body.selected === 'boolean') line1Selected = body.selected;
        return HttpResponse.json(cartPayload());
      })
    );

    const user = userEvent.setup();
    renderWithProviders(<CartView />);

    expect(await screen.findByTestId('cart-undeliverable-banner')).toHaveTextContent(
      /1 item can’t be delivered to your address \(Beverly Hills, CA\)/
    );
    expect(screen.getByTestId('cart-request-arranged')).toBeInTheDocument();
    expect(screen.getByTestId('cart-line-request-arranged')).toBeInTheDocument();
    expect(screen.getByTestId('cart-line-undeliverable')).toHaveTextContent('Not available for delivery to 90210.');
    expect(screen.getByRole('button', { name: 'Proceed to checkout' })).toBeDisabled();
    expect(screen.getByTestId('cart-checkout-blocked')).toBeInTheDocument();

    // Clicking the per-line arranged shipment action opens the quote request dialog.
    await user.click(screen.getByTestId('cart-line-request-arranged'));
    expect(await screen.findByTestId('arranged-shipment-panel')).toBeInTheDocument();

    // Close the modal dialog, then unchecking the undeliverable item re-enables checkout for the remaining deliverable item.
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByTestId('arranged-shipment-panel')).toBeNull());
    await user.click(screen.getByRole('checkbox', { name: /Include in checkout: Smoked Catfish/ }));
    expect(await screen.findByRole('link', { name: 'Proceed to checkout' })).toHaveAttribute('href', '/checkout');
  });
});
