/* Finance > Ledger in the mock staff BFF (gateway-bff-staff.yaml tag Finance): a small fixed period with money in from each source, what is
   held for others, a cost and a few journal lines with a store, an order and a Stripe link. Needs payments:read, like the real thing. */
import { http } from 'msw';

import { type LedgerLine, type LedgerLines, type LedgerSummary } from '../../staff-ledger';
import { type PreorderCtx, type PreorderHandlerDeps } from './preorders';

const LINES: LedgerLine[] = [
  { journalId: 'j-1', occurredAt: '2026-12-02T15:04:00Z', type: 'Capture', description: 'Order paid', orderId: 'ord-1', orderNumber: 'AT-2026-DUUWNP', orderHref: '/orders?open=ord-1',
    stripeRef: 'ch_3PabCdEfGh', stripeUrl: 'https://dashboard.stripe.com/test/payments/ch_3PabCdEfGh', accountCode: '2000', account: 'Owed to sellers and providers · Kente Naturals',
    debitMinor: 0, creditMinor: 7000, currency: 'USD', orgId: 'org-1', seller: 'Kente Naturals' },
  { journalId: 'j-1', occurredAt: '2026-12-02T15:04:00Z', type: 'Capture', description: 'Order paid', orderId: 'ord-1', orderNumber: 'AT-2026-DUUWNP', orderHref: '/orders?open=ord-1',
    stripeRef: 'ch_3PabCdEfGh', stripeUrl: 'https://dashboard.stripe.com/test/payments/ch_3PabCdEfGh', accountCode: '4000', account: 'Commission on sellers’ orders',
    debitMinor: 0, creditMinor: 1200, currency: 'USD', orgId: 'org-1', seller: 'Kente Naturals' },
  { journalId: 'j-2', occurredAt: '2026-12-03T09:30:00Z', type: 'Membership charge', description: 'Shopper membership', orderId: '', orderNumber: '', orderHref: '',
    stripeRef: 'pi_3PzzYyXx', stripeUrl: 'https://dashboard.stripe.com/test/payments/pi_3PzzYyXx', accountCode: '4700', account: 'Shopper memberships',
    debitMinor: 0, creditMinor: 900, currency: 'USD', orgId: '', seller: '' }
];

const SUMMARY: LedgerSummary = {
  from: '2026-12-01',
  to: '2026-12-09',
  currency: 'USD',
  collected: {
    currency: 'USD',
    grossMinor: 8000,
    receivedMinor: 7700,
    feesMinor: 300,
    creditUsedMinor: 0,
    allocation: [
      { code: '4400', label: 'Own products sold', group: 'earned', amountMinor: 5000 },
      { code: '4000', label: 'Commission on sellers’ orders', group: 'earned', amountMinor: 1200 },
      { code: '4200', label: 'Shipping charged', group: 'delivery', amountMinor: 500 },
      { code: '2000', label: 'Owed to sellers', group: 'others', amountMinor: 1300 }
    ],
    allocatedMinor: 8000,
    differenceMinor: 0,
    otherCurrencies: false
  },
  moneyIn: [
    { code: '4000', title: 'Commission on sellers’ orders', currency: 'USD', debitsMinor: 0, creditsMinor: 1200, netMinor: 1200 },
    { code: '4400', title: 'Own products sold (AfroTransact Retail)', currency: 'USD', debitsMinor: 0, creditsMinor: 5000, netMinor: 5000 },
    { code: '4700', title: 'Shopper memberships', currency: 'USD', debitsMinor: 0, creditsMinor: 900, netMinor: 900 }
  ],
  bySource: [
    { key: 'own', label: 'Own products (AfroTransact Retail)', currency: 'USD', netMinor: 5000 },
    { key: 'sellers', label: 'Sellers’ orders (commission and fees)', currency: 'USD', netMinor: 1200 },
    { key: 'subscriptions', label: 'Subscriptions and memberships', currency: 'USD', netMinor: 900 }
  ],
  heldForOthers: [
    { code: '2000', title: 'Owed to sellers and providers', currency: 'USD', debitsMinor: 0, creditsMinor: 10000, netMinor: 10000 },
    { code: '2650', title: 'Gift cards sold, not yet redeemed', currency: 'USD', debitsMinor: 0, creditsMinor: 2500, netMinor: 2500 }
  ],
  costs: [{ code: '5000', title: 'Stripe processing fees', currency: 'USD', debitsMinor: 300, creditsMinor: 0, netMinor: 300 }],
  cash: [],
  note: 'Money in is what AfroTransact earned in the period (by when each movement happened). Held for others is owed onward and is not revenue.'
};

export function ledgerHandlers(W: string, deps: PreorderHandlerDeps) {
  const { route, problem } = deps;
  const need = (ctx: PreorderCtx) => {
    if (!ctx.permissions.includes('payments:read')) throw problem(403, 'FORBIDDEN', 'Forbidden', 'This needs the payments:read permission.');
  };
  return [
    http.get(
      `${W}/finance/ledger/summary`,
      route((ctx: PreorderCtx): LedgerSummary => {
        need(ctx);
        return SUMMARY;
      })
    ),
    http.get(
      `${W}/finance/ledger/lines`,
      route((ctx: PreorderCtx): LedgerLines => {
        need(ctx);
        const account = new URL(ctx.request.url).searchParams.get('account');
        const items = account ? LINES.filter((l) => l.accountCode === account) : LINES;
        return { items, total: items.length, page: 0, size: 25, from: '2026-12-01', to: '2026-12-09' };
      })
    )
  ];
}
