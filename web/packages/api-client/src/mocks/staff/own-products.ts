/* Mock BFF for Inventory › AfroTransact products (/v1/staff/own/**): catalog reads, AfroTransact Retail's offers and
   stock receipts, with the rules the real BFF enforces (Inventory module levels, AfroTransact Retail only, one offer
   per variant, an Idempotency-Key on receipts and a replay answered as such). State lives with the staff mock DB, so
   resetting the DB resets it. */
import { http } from 'msw';
import { z } from 'zod';

import { productNeedsExpiry } from '../../own-products';
import { type MockStaffDb } from './db';
import { allows } from './model';
import { type PreorderCtx, type PreorderHandlerDeps } from './preorders';

const RETAIL_ORG = 'org_afrotransact_retail';

interface MockVariant {
  atin: string;
  options: Record<string, string>;
  priceMinor: number;
}
interface MockProduct {
  id: string;
  atin: string;
  title: string;
  productType: string;
  ownerKind: string;
  ownerOrgId: string;
  status: string;
  variants: MockVariant[];
}
interface MockOffer {
  id: string;
  atin: string;
  productAtin: string;
  productId: string;
  priceMinor: number;
  currency: string;
  status: string;
  heldReason: string | null;
  availableQty: number;
  productLive: boolean;
  version: number;
}
interface OwnState {
  seq: number;
  products: MockProduct[];
  offers: MockOffer[];
  stock: { sku: string; nodeId: string; onHand: number }[];
  receipts: Set<string>;
}

const PRODUCTS: MockProduct[] = [
  {
    id: '7a000000-0000-4000-8000-000000000001', atin: 'ATEGUSI000', title: 'AfroTransact Brand Ground Egusi', productType: 'grocery', ownerKind: 'PLATFORM', ownerOrgId: RETAIL_ORG, status: 'LIVE',
    variants: [
      { atin: 'ATEGUSI001', options: { size: '1 lb' }, priceMinor: 899 },
      { atin: 'ATEGUSI002', options: { size: '2 lb' }, priceMinor: 1599 }
    ]
  },
  {
    id: '7a000000-0000-4000-8000-000000000002', atin: 'ATSHEA0000', title: 'Raw Unrefined Shea Butter', productType: 'body_butter', ownerKind: 'SELLER', ownerOrgId: 'org_kente_naturals', status: 'LIVE',
    variants: [{ atin: 'ATSHEA0001', options: { size: '8 oz' }, priceMinor: 1250 }]
  }
];

const NODES = [
  { id: 'HOU-FC', name: 'Houston fulfilment centre', kind: 'FC', country: 'US', timezone: 'America/Chicago', active: true },
  { id: 'EWR-FC', name: 'Newark fulfilment centre', kind: 'FC', country: 'US', timezone: 'America/New_York', active: true }
];

const states = new WeakMap<MockStaffDb, OwnState>();
function stateOf(db: MockStaffDb): OwnState {
  let s = states.get(db);
  if (!s) {
    s = {
      seq: 0,
      products: structuredClone(PRODUCTS),
      offers: [
        { id: 'own-offer-1', atin: 'ATEGUSI001', productAtin: 'ATEGUSI000', productId: PRODUCTS[0]!.id, priceMinor: 899, currency: 'USD', status: 'ACTIVE', heldReason: null, availableQty: 0, productLive: true, version: 0 }
      ],
      stock: [],
      receipts: new Set()
    };
    states.set(db, s);
  }
  return s;
}

const OfferBody = z.object({ atin: z.string().trim().min(1).optional(), priceMinor: z.number().int().optional(), listPriceMinor: z.number().int().nullish() });
const PatchBody = z.object({ priceMinor: z.number().int().optional(), listPriceMinor: z.number().int().nullish(), version: z.number().int().optional() });
const ReceiptBody = z.object({
  receiptRef: z.string(),
  nodeId: z.string(),
  lines: z.array(z.object({ sku: z.string(), lotNo: z.string(), qtyGood: z.number().int(), mfgDate: z.string().nullish(), expDate: z.string().nullish() }).passthrough()).min(1)
});

export function ownProductHandlers(W: string, deps: PreorderHandlerDeps) {
  const { route, json, problem } = deps;
  const O = `${W}/own`;
  const need = (ctx: PreorderCtx, level: 'VIEW' | 'EDIT') => {
    if (!allows(ctx.roles, 'inventory', level)) throw problem(403, 'FORBIDDEN', 'Forbidden', `Your roles can’t ${level === 'VIEW' ? 'open' : 'change'} inventory.`);
  };
  const invalid = (errors: Record<string, string>) => problem(422, 'VALIDATION_FAILED', 'Validation failed', 'One or more fields are invalid.', errors);
  const page = <T,>(items: T[]) => ({ items, total: items.length, page: 0, size: items.length || 25 });
  const offerOf = (s: OwnState, id: string | undefined) => {
    const o = s.offers.find((x) => x.id === id);
    if (!o) throw problem(404, 'NOT_FOUND', 'Not found', 'No such AfroTransact offer.');
    return o;
  };
  const available = (s: OwnState, atin: string) => s.stock.filter((p) => p.sku === atin).reduce((n, p) => n + p.onHand, 0);

  return [
    http.get(`${O}/products`, route((ctx) => {
      need(ctx, 'VIEW');
      const q = (new URL(ctx.request.url).searchParams.get('q') ?? '').toLowerCase();
      return page(stateOf(ctx.db).products.filter((p) => p.status === 'LIVE' && (!q || p.title.toLowerCase().includes(q))));
    })),
    http.get(`${O}/products/:id`, route((ctx, p) => {
      need(ctx, 'VIEW');
      const product = stateOf(ctx.db).products.find((x) => x.id === p.id);
      if (!product) throw problem(404, 'NOT_FOUND', 'Not found', 'No such product.');
      return product;
    })),
    http.get(`${O}/offers`, route((ctx) => {
      need(ctx, 'VIEW');
      return page(stateOf(ctx.db).offers);
    })),
    http.post(`${O}/offers`, route(async (ctx) => {
      need(ctx, 'EDIT');
      const s = stateOf(ctx.db);
      const b = await json(ctx.request, OfferBody);
      const errors: Record<string, string> = {};
      if (!b.atin) errors.atin = 'Choose the variant to sell';
      if (!b.priceMinor || b.priceMinor <= 0) errors.priceMinor = 'Enter a price above zero';
      if (Object.keys(errors).length) throw invalid(errors);
      const product = s.products.find((p) => p.variants.some((v) => v.atin === b.atin));
      if (!product) throw problem(404, 'NOT_FOUND', 'Not found', 'No such variant.');
      if (s.offers.some((o) => o.atin === b.atin && o.status !== 'WITHDRAWN')) throw problem(409, 'OFFER_EXISTS', 'Already sold', 'AfroTransact already sells this variant.');
      const offer: MockOffer = { id: `own-offer-${++s.seq + 100}`, atin: b.atin!, productAtin: product.atin, productId: product.id, priceMinor: b.priceMinor!, currency: 'USD',
        status: 'ACTIVE', heldReason: null, availableQty: available(s, b.atin!), productLive: true, version: 0 };
      s.offers.push(offer);
      return offer;
    }, 201)),
    http.patch(`${O}/offers/:id`, route(async (ctx, p) => {
      need(ctx, 'EDIT');
      const o = offerOf(stateOf(ctx.db), p.id);
      const b = await json(ctx.request, PatchBody);
      if (b.version !== undefined && b.version !== o.version) throw problem(409, 'STALE', 'Changed by someone else', 'Reload and try again.');
      if (!b.priceMinor || b.priceMinor <= 0) throw invalid({ priceMinor: 'Enter a price above zero' });
      o.priceMinor = b.priceMinor;
      o.version += 1;
      return o;
    })),
    http.post(`${O}/offers/:id/:action`, route((ctx, p) => {
      need(ctx, 'EDIT');
      const o = offerOf(stateOf(ctx.db), p.id);
      const next = { pause: 'PAUSED', resume: 'ACTIVE', withdraw: 'WITHDRAWN' }[p.action ?? ''];
      if (!next) throw problem(404, 'NOT_FOUND', 'Not found', 'No such action.');
      o.status = next;
      o.version += 1;
      return o;
    })),
    http.get(`${O}/nodes`, route((ctx) => {
      need(ctx, 'VIEW');
      return { items: NODES };
    })),
    http.get(`${O}/stock`, route((ctx) => {
      need(ctx, 'VIEW');
      return page(stateOf(ctx.db).stock.map((p) => ({ ...p, ownerOrg: RETAIL_ORG, available: p.onHand, reserved: 0 })));
    })),
    http.post(`${O}/receipts`, route(async (ctx) => {
      need(ctx, 'EDIT');
      const s = stateOf(ctx.db);
      const key = ctx.request.headers.get('Idempotency-Key') ?? '';
      if (!key) throw invalid({ idempotencyKey: 'Send an Idempotency-Key so a retry never receives the stock twice' });
      const b = await json(ctx.request, ReceiptBody);
      if (s.receipts.has(key)) return { receiptRef: b.receiptRef, replayed: true };
      for (const l of b.lines) {
        const product = s.products.find((p) => p.variants.some((v) => v.atin === l.sku));
        if (!product) throw problem(404, 'NOT_FOUND', 'Not found', `No such variant ${l.sku}.`);
        if (productNeedsExpiry(product) && !l.expDate) throw invalid({ expDate: 'Food and perishables need an expiry date' });
        const pos = s.stock.find((p) => p.sku === l.sku && p.nodeId === b.nodeId);
        if (pos) pos.onHand += l.qtyGood;
        else s.stock.push({ sku: l.sku, nodeId: b.nodeId, onHand: l.qtyGood });
        s.offers.filter((o) => o.atin === l.sku).forEach((o) => (o.availableQty = available(s, l.sku)));
      }
      s.receipts.add(key);
      return { receiptRef: b.receiptRef, replayed: false };
    }, 201))
  ];
}

