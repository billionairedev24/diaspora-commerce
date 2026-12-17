import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRouter } from 'next/navigation';
import { describe, expect, it, vi } from 'vitest';

import { AddressBook } from '@/components/account/AddressBook';
import { PaymentsView } from '@/components/account/PaymentsView';
import { CheckoutFooter } from '@/components/checkout/CheckoutChrome';
import { CheckoutView } from '@/components/checkout/CheckoutView';
import { ProductView } from '@/components/product/ProductView';
import { ServiceDetailView } from '@/components/services/ServiceDetailView';
import { LolaSheet } from '@/components/shell/LolaSheet';
import { tEn } from '@/i18n/t';
import { applyLolaEvent as apply, GREETING } from '@/lib/lola/useLola';

const applyLolaEvent: (m: Parameters<typeof apply>[0], e: Parameters<typeof apply>[1]) => ReturnType<typeof apply> = (m, e) => apply(m, e, tEn);

import { installMockBff,signInDemo } from './mockBff';
import { renderWithProviders } from './render';

installMockBff();

describe('Lola stream reducer', () => {
  it('builds the answer token by token, keeps proposals and finishes on done', () => {
    let m = { ...GREETING, id: 'a', text: '', streaming: true };
    m = applyLolaEvent(m, { type: 'tool_call', data: { id: 't1', tool: 'search_products', label: 'Searching for egusi' } });
    m = applyLolaEvent(m, { type: 'tool_result', data: { id: 't1', tool: 'search_products', kind: 'products', data: { products: [{ atin: 'AT000000P2', title: 'Jollof', priceMinor: 649 }] } } });
    m = applyLolaEvent(m, { type: 'action_proposal', data: { proposal: { id: 'p1', type: 'ADD_TO_CART', label: 'Add all', payload: {} } } });
    m = applyLolaEvent(m, { type: 'token', data: { text: 'Here ' } });
    m = applyLolaEvent(m, { type: 'token', data: { text: 'you go' } });
    expect(m.text).toBe('Here you go');
    expect(m.tools[0]?.done).toBe(true);
    m = applyLolaEvent(m, { type: 'done', data: { sessionId: 'lola_12345678', message: 'Here you go.', products: [], proposals: [], suggestions: ['More'] } });
    expect(m.streaming).toBe(false);
    expect(m.text).toBe('Here you go.');
    expect(m.products).toHaveLength(1);
    expect(m.proposals.map((p) => p.state)).toEqual(['open']);
  });
});

describe('Lola sheet (mock SSE)', () => {
  it('keeps the greeting, streams the answer and adds the proposal to the cart on confirm', async () => {
    await signInDemo();
    const user = userEvent.setup();
    renderWithProviders(<LolaSheet open onOpenChange={() => undefined} />);
    expect(screen.getByText(/I’m Lola/)).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Message Lola' }), 'jollof seasoning{Enter}');
    const proposal = await screen.findByTestId('lola-proposal', {}, { timeout: 5000 });
    await waitFor(() => expect(screen.getByRole('log').textContent).toContain('in stock'), { timeout: 8000 });
    expect(screen.getByText(/I’m Lola/)).toBeInTheDocument();
    await user.click(within(proposal).getByRole('button', { name: 'Add to cart' }));
    expect(await within(proposal).findByText('Done')).toBeInTheDocument();
  }, 20_000);
});

describe('account pages (mock BFF)', () => {
  it('adds an address with autocomplete fields and validation', async () => {
    await signInDemo();
    const user = userEvent.setup();
    renderWithProviders(<AddressBook />);
    expect(await screen.findAllByTestId('address-card')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: /Add address/ }));
    const dialog = await screen.findByRole('dialog');
    await user.clear(within(dialog).getByLabelText(/Full name/));
    await user.click(within(dialog).getByRole('button', { name: 'Add address' }));
    // Under the field and in the error summary, which links to the field (S194).
    expect(within(dialog).getByRole('link', { name: 'Enter the full name' })).toHaveAttribute('href', '#addr-name');
    expect(within(dialog).getAllByText('Enter the full name')).toHaveLength(2);
    await user.type(within(dialog).getByLabelText(/Full name/), 'Kofi Mensah');
    await user.type(within(dialog).getByLabelText(/Phone number/), '+17135550100');
    await user.type(within(dialog).getByRole('combobox', { name: /Street address/ }), '9800 Westheimer Rd');
    await user.type(within(dialog).getByLabelText('City'), 'Houston');
    await user.selectOptions(within(dialog).getByLabelText('State'), 'TX');
    await user.type(within(dialog).getByLabelText('ZIP code'), '77042');
    await user.click(within(dialog).getByRole('button', { name: 'Add address' }));
    await waitFor(() => expect(screen.getAllByTestId('address-card')).toHaveLength(3));
  });

  it('saves a card through the mock Payment Element; a declined test card is refused', async () => {
    await signInDemo();
    const user = userEvent.setup();
    renderWithProviders(<PaymentsView />);
    expect(await screen.findAllByTestId('payment-method')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Add a payment method' }));
    const form = await screen.findByTestId('mock-payment-element');
    await user.type(within(form).getByLabelText('Card number'), '4000 0000 0000 9995');
    await user.type(within(form).getByLabelText('Expiration'), '12/34');
    await user.type(within(form).getByLabelText('Security code'), '123');
    await user.type(within(form).getByLabelText('ZIP'), '77042');
    await user.click(within(form).getByRole('button', { name: 'Save payment method' }));
    expect(within(form).getByRole('link', { name: 'Your card was declined.' })).toHaveAttribute('href', '#pm-number');
    await user.clear(within(form).getByLabelText('Card number'));
    await user.type(within(form).getByLabelText('Card number'), '5555 5555 5555 4444');
    await user.click(within(form).getByRole('button', { name: 'Save payment method' }));
    await waitFor(() => expect(screen.getAllByTestId('payment-method')).toHaveLength(4));
    expect(screen.getAllByText('Mastercard ending in 4444', { selector: 'strong' })).toHaveLength(2);
  });
});

describe('checkout (mock BFF + mock Stripe)', () => {
  it('shows every item, delivery or pickup per seller and an always-visible payment form; places with AfroTransact Delivery', async () => {
    const api = await signInDemo();
    const jollof = await api.getProduct('AT000000P2');
    await api.addToCart({ offerId: jollof.buyBox?.offerId ?? '', quantity: 2 });
    const user = userEvent.setup();
    renderWithProviders(<CheckoutView />);
    // The default address is chosen; the items, the saved methods and the Payment Element are all on the page.
    expect(await screen.findByTestId('checkout-address')).toHaveTextContent(/Adaeze Nwosu/);
    const pkg = await screen.findByTestId('checkout-package');
    expect(within(pkg).getAllByTestId('checkout-item')).toHaveLength(1);
    expect(within(within(pkg).getByTestId('checkout-item')).getByRole('group', { name: /^Quantity of/ })).toHaveTextContent('2');
    // With a saved method chosen the payment section is a one-line summary; Change opens it.
    expect(screen.getByTestId('checkout-summary-2')).toHaveTextContent(/ending|Visa|Mastercard|\d{4}/);
    expect(screen.getAllByTestId('checkout-payment')).toHaveLength(3);
    expect(screen.getByTestId('checkout-new-method')).not.toBeVisible();
    await user.click(screen.getByTestId('checkout-change-2'));
    await user.click(screen.getByRole('radio', { name: /Use a different payment method/ }));
    expect(screen.getByTestId('checkout-new-method')).toBeVisible();
    await user.click(within(screen.getAllByTestId('checkout-payment')[0] as HTMLElement).getByRole('radio'));
    expect(screen.getByTestId('checkout-new-method')).not.toBeVisible();
    expect(screen.queryByRole('group', { name: 'Express checkout' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /Use a new payment method/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: 'Powered by Stripe' }).length).toBeGreaterThan(0);
    // Done with payment: the section collapses again and the items section is the open one.
    await user.click(screen.getByRole('button', { name: 'Use this payment method' }));
    const pkg2 = await screen.findByTestId('checkout-package');

    await user.click(within(pkg2).getByRole('radio', { name: /^Delivered by AfroTransact / }));
    expect(within(pkg2).getByText(/Delivery preferences/)).toBeInTheDocument();
    await user.click(within(pkg2).getByTestId('fulfil-pickup'));
    expect(within(pkg2).getByText('Houston FC — Will Call')).toBeInTheDocument();
    expect(within(pkg2).getAllByText(/Mon–Sat/).length).toBeGreaterThan(0);
    await user.click(within(pkg2).getByTestId('delivery-option-afrotransact_delivery'));
    await user.click(within(pkg2).getByRole('radio', { name: /^Delivered by AfroTransact / }));
    await user.click(screen.getAllByRole('button', { name: 'Place your order' })[0] as HTMLElement);
    const push = useRouter().push;
    await waitFor(() => expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/orders\?placed=AT-2026-/)), { timeout: 5000 });
    const orders = await api.getOrderPage();
    expect(orders.items[0]?.shipments[0]?.deliveryCode).toMatch(/^\d{4}$/);
  });

  it('links the Conditions of Use and Privacy Notice next to the order button, and Returns & Refunds in the slim footer', async () => {
    const api = await signInDemo();
    const jollof = await api.getProduct('AT000000P2');
    await api.addToCart({ offerId: jollof.buyBox?.offerId ?? '', quantity: 1 });
    renderWithProviders(
      <>
        <CheckoutView />
        <CheckoutFooter />
      </>
    );
    await screen.findByTestId('checkout-package');
    const terms = screen.getByTestId('checkout-terms');
    expect(within(terms).getByRole('link', { name: 'Conditions of Use' })).toHaveAttribute('href', '/legal/conditions-of-use');
    expect(within(terms).getByRole('link', { name: 'Privacy Notice' })).toHaveAttribute('href', '/legal/privacy');
    expect(terms).not.toHaveTextContent('Returns');
    expect(await within(screen.getByTestId('checkout-footer')).findByRole('link', { name: 'Returns & Refunds' })).toHaveAttribute('href', '/legal/returns');
    expect(screen.queryByTestId('preorder-terms-note')).not.toBeInTheDocument();
  });

  it('picks up at an AfroTransact pickup point: no shipping charge, and the order names the point', async () => {
    const api = await signInDemo();
    const jollof = await api.getProduct('AT000000P2');
    await api.addToCart({ offerId: jollof.buyBox?.offerId ?? '', quantity: 1 });
    const user = userEvent.setup();
    renderWithProviders(<CheckoutView />);
    const pkg = await screen.findByTestId('checkout-package');
    await user.click(within(pkg).getByTestId('fulfil-pickup'));
    const points = within(pkg).getAllByTestId('pickup-point');
    expect(points.length).toBeGreaterThan(0);
    expect(points[0]).toHaveTextContent(/mi away/);
    await user.click(within(points[points.length - 1] as HTMLElement).getByRole('radio'));
    const summary = screen.getByTestId('order-summary');
    expect(summary).toHaveTextContent(/DeliveryFREE/);
    expect(summary).toHaveTextContent(/1 pickup: no shipping charge/);
    await user.click(screen.getAllByRole('button', { name: 'Place your order' })[0] as HTMLElement);
    const push = useRouter().push;
    await waitFor(() => expect(push).toHaveBeenCalled(), { timeout: 5000 });
    const placed = String(vi.mocked(push).mock.calls.at(-1)?.[0] ?? '').split('placed=')[1] ?? '';
    const order = await api.getOrder(decodeURIComponent(placed));
    expect(order.shipments[0]?.deliveryMethod).toBe('pickup');
    expect(order.shipments[0]?.pickup?.name).toBeTruthy();
    expect(order.shippingMinor).toBe(0);
  });
});

describe('checkout with AfroTransact Delivery from the seller’s store (S255)', () => {
  it('quotes the delivery per address and lets the shopper remove an out-of-range package', async () => {
    const api = await signInDemo();
    const palm = await api.getProduct('AT00000P23');
    const jollof = await api.getProduct('AT000000P2');
    await api.addToCart({ offerId: palm.buyBox?.offerId ?? '', quantity: 1 });
    await api.addToCart({ offerId: jollof.buyBox?.offerId ?? '', quantity: 1 });
    const user = userEvent.setup();
    renderWithProviders(<CheckoutView />);
    await user.click(await screen.findByRole('button', { name: 'Change Delivery address' }));
    await user.click(await screen.findByRole('radio', { name: /Adaeze Nwosu \(work\)/ }));
    await user.click(screen.getByRole('button', { name: 'Deliver to this address' }));
    const problem = await screen.findByTestId('local-delivery-problem');
    expect(problem).toHaveTextContent('Not deliverable to this address');
    expect(problem).toHaveTextContent(/too far for AfroTransact Delivery/);
    expect(screen.getAllByRole('button', { name: 'Place your order' })[0] as HTMLElement).toBeDisabled();
    expect(screen.getByTestId('local-delivery-blocked')).toBeInTheDocument();
    await user.click(within(problem).getByRole('button', { name: 'Change address' }));
    await user.click(await screen.findByRole('radio', { name: /Adaeze Nwosu 9800 Westheimer/ }));
    await user.click(screen.getByRole('button', { name: 'Deliver to this address' }));
    const quote = await screen.findByTestId('local-delivery-quote');
    expect(quote).toHaveTextContent('7.4 mi from Houston, TX · about 18 min drive');
    expect(quote).toHaveTextContent('Delivery charge $5.99'); // the staff flat fee, not a distance price (listing rules D16)
    expect(screen.getAllByRole('button', { name: 'Place your order' })[0] as HTMLElement).toBeEnabled();
  });

  it('removes the out-of-range package from the cart for good', async () => {
    const api = await signInDemo();
    const palm = await api.getProduct('AT00000P23');
    const jollof = await api.getProduct('AT000000P2');
    await api.addToCart({ offerId: palm.buyBox?.offerId ?? '', quantity: 1 });
    await api.addToCart({ offerId: jollof.buyBox?.offerId ?? '', quantity: 1 });
    await api.setDefaultAddress('ad2');
    const user = userEvent.setup();
    renderWithProviders(<CheckoutView />);
    const problem = await screen.findByTestId('local-delivery-problem');
    await user.click(within(problem).getByRole('button', { name: /Remove Ama's Market’s items from your cart/ }));
    await waitFor(() => expect(screen.queryByTestId('local-delivery-problem')).not.toBeInTheDocument());
    expect(screen.getAllByTestId('checkout-package')).toHaveLength(1);
    expect((await api.getCart()).itemCount).toBe(1);
  });

  it('Buy now isolates only the chosen product in checkout while leaving existing cart items saved', async () => {
    const api = await signInDemo();
    const existing = await api.getProduct('AT00000P23');
    await api.addToCart({ offerId: existing.buyBox?.offerId ?? '', quantity: 1 });
    const user = userEvent.setup();
    renderWithProviders(<ProductView atin="AT000000P2" />);
    const buyNow = await screen.findByRole('button', { name: 'Buy Now' });
    await user.click(buyNow);
    await waitFor(async () => {
      const cart = await api.getCart();
      const lines = cart.packages.flatMap((p) => p.lines);
      expect(lines).toHaveLength(2);
      const selected = lines.filter((l) => l.selected);
      expect(selected).toHaveLength(1);
      expect(selected[0]?.atin).toBe('AT000000P2');
      const untouched = lines.find((l) => l.atin === 'AT00000P23');
      expect(untouched?.selected).toBe(false);
    });
  });
});

describe('services booking (mock BFF)', () => {
  it('books with a deposit from live slots', async () => {
    await signInDemo();
    const user = userEvent.setup();
    renderWithProviders(<ServiceDetailView serviceId="svc-braids-cornrows" />);
    expect(await screen.findByRole('heading', { name: /Cornrows/ })).toBeInTheDocument();
    const times = await screen.findByRole('group', { name: 'Times' }, { timeout: 5000 });
    const first = (await within(times).findAllByRole('button'))[0];
    if (!first) throw new Error('no slot');
    await user.click(first);
    await waitFor(() => expect(screen.getAllByRole('radio').some((r) => (r as HTMLInputElement).checked)).toBe(true));
    await user.click(screen.getByRole('button', { name: /Book · \$15\.00 deposit/ }));
    expect(await screen.findByTestId('booking-done')).toHaveTextContent('You’re booked!');
  });
});
