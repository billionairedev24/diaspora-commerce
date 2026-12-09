/* AfroTransact products (staff console › Inventory › AfroTransact products): AfroTransact sells its own stock without
   the Retail (1P) purchasing module — catalog reads, AfroTransact Retail's offers (a price per variant, Fulfilled by
   AfroTransact, no commission) and stock received straight onto the shelf. contracts/openapi/gateway-bff-staff.yaml,
   tag AfroTransact products (/v1/staff/own/**); the BFF forces AfroTransact Retail as seller and stock owner on every
   route. Money is in minor units; lot dates are calendar dates. */
import { keepPreviousData, queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { type Requester } from './http';
import { NodeListSchema, requiresExpiry } from './inventory-hub';

const enc = encodeURIComponent;
const str = z.string().nullish();
const pageOf = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), total: z.number().int().default(0), page: z.number().int().default(0), size: z.number().int().default(25) });

/* ── Catalog ─────────────────────────────────────────────── */

export const CatalogVariantSchema = z.object({
  atin: z.string(),
  sellerSku: str,
  gtin: str,
  options: z.record(z.string(), z.string()).nullish(),
  priceMinor: z.number().int().nullish(),
  currency: str,
  images: z.array(z.object({ url: str }).passthrough()).nullish()
});
export type CatalogVariant = z.infer<typeof CatalogVariantSchema>;

export const CatalogProductSchema = z.object({
  id: z.string(),
  atin: str,
  ownerKind: str,
  ownerOrgId: str,
  productType: str,
  title: z.string().default(''),
  status: str,
  images: z.array(z.object({ url: str }).passthrough()).nullish(),
  variants: z.array(CatalogVariantSchema).default([])
});
export type CatalogProduct = z.infer<typeof CatalogProductSchema>;
export const CatalogProductPageSchema = pageOf(CatalogProductSchema);

/** "1 lb", "Red / M": a variant's options in words (the ATIN when it has none). */
export function variantLabel(v: Pick<CatalogVariant, 'atin' | 'options'>): string {
  const vals = Object.values(v.options ?? {}).filter((x) => x && x.trim());
  return vals.length > 0 ? vals.join(' / ') : v.atin;
}

/** Food and perishables need a lot number and an expiry date on receipt (the inventory rule). */
export const productNeedsExpiry = (p: Pick<CatalogProduct, 'productType'> | null | undefined): boolean => requiresExpiry({ productType: p?.productType ?? null });

/* ── Offers ──────────────────────────────────────────────── */

export const OwnOfferSchema = z.object({
  id: z.string(),
  atin: z.string(),
  productAtin: str,
  productId: str,
  priceMinor: z.number().int(),
  listPriceMinor: z.number().int().nullish(),
  currency: z.string().default('USD'),
  status: z.string(),
  heldReason: str,
  availableQty: z.number().int().default(0),
  stockStatus: str,
  productLive: z.boolean().default(false),
  version: z.number().int().default(0)
});
export type OwnOffer = z.infer<typeof OwnOfferSchema>;
export const OwnOfferPageSchema = pageOf(OwnOfferSchema);

/** Why an offer cannot be bought yet, in words (null when it can). */
export function offerBlocker(o: Pick<OwnOffer, 'status' | 'heldReason' | 'availableQty' | 'productLive'>): string | null {
  if (o.status === 'TAX_HELD') return o.heldReason === 'TAX_PENDING_REVIEW' ? 'Waiting for tax review' : 'Waiting for tax details';
  if (o.status === 'PAUSED') return 'Paused';
  if (o.status === 'WITHDRAWN') return 'Withdrawn';
  if (!o.productLive) return 'Product not live yet';
  if (o.availableQty <= 0) return 'No stock';
  return null;
}

/* ── Stock ───────────────────────────────────────────────── */

export const OwnPositionSchema = z
  .object({ sku: z.string(), nodeId: z.string(), onHand: z.number().int().default(0), available: z.number().int().default(0), reserved: z.number().int().default(0) })
  .passthrough();
export type OwnPosition = z.infer<typeof OwnPositionSchema>;
export const OwnPositionPageSchema = pageOf(OwnPositionSchema);

export const OwnReceiptResultSchema = z.object({ receiptRef: str, replayed: z.boolean().default(false) }).passthrough();
export type OwnReceiptResult = z.infer<typeof OwnReceiptResultSchema>;

export interface OwnReceiptInput {
  /** The variant's ATIN (stock is held under it). */
  atin: string;
  nodeId: string;
  qty: number;
  lotNo: string;
  mfgDate?: string;
  expDate?: string;
  /** What AfroTransact paid per unit, in minor units (0 when not tracked). */
  unitCostMinor?: number;
  currency?: string;
}

const LOT_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,58}$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Field errors of a receipt before it is sent (the same rules inventory checks). */
export function validateOwnReceipt(r: OwnReceiptInput, needsExpiry: boolean, today: string): Record<string, string> {
  const e: Record<string, string> = {};
  if (!r.atin) e.atin = 'Choose the variant';
  if (!r.nodeId) e.nodeId = 'Choose the fulfilment centre';
  if (!Number.isInteger(r.qty) || r.qty <= 0) e.qty = 'Enter a whole number of units above zero';
  if (!LOT_RE.test(r.lotNo)) e.lotNo = 'Letters, digits and . _ / - (up to 59 characters)';
  if (needsExpiry && !r.expDate) e.expDate = 'Food and perishables need an expiry date';
  if (r.expDate && !ISO.test(r.expDate)) e.expDate = 'Use a full date';
  if (r.expDate && r.expDate <= today) e.expDate = 'The expiry date has to be in the future';
  if (r.mfgDate && r.mfgDate > today) e.mfgDate = 'The made-on date cannot be in the future';
  if (r.mfgDate && r.expDate && r.mfgDate >= r.expDate) e.expDate = 'Expiry has to be after the made-on date';
  if (r.unitCostMinor !== undefined && (!Number.isInteger(r.unitCostMinor) || r.unitCostMinor < 0)) e.unitCost = 'Enter a cost of zero or more';
  return e;
}

/** The goods receipt body for POST /v1/staff/own/receipts (one line; the BFF forces the owner). */
export function receiptBody(r: OwnReceiptInput, ref: string) {
  return {
    receiptRef: ref,
    nodeId: r.nodeId,
    lines: [
      {
        sku: r.atin,
        lotNo: r.lotNo,
        qtyGood: r.qty,
        qtyDamaged: 0,
        currency: r.currency ?? 'USD',
        unitLandedCostMinor: r.unitCostMinor ?? 0,
        ...(r.mfgDate ? { mfgDate: r.mfgDate } : {}),
        ...(r.expDate ? { expDate: r.expDate } : {})
      }
    ]
  };
}

/* ── API ─────────────────────────────────────────────────── */

const qs = (o: Record<string, string | number | undefined | null>) => {
  const out: Record<string, string> = {};
  Object.entries(o).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') out[k] = String(v);
  });
  return out;
};

/** Staff console: AfroTransact products (/v1/staff/own/**). */
export function createOwnProductsApi(request: Requester) {
  const O = '/v1/staff/own';
  return {
    searchProducts: (q: { q?: string; page?: number; size?: number }, signal?: AbortSignal) =>
      request(`${O}/products`, CatalogProductPageSchema, { query: qs({ q: q.q, status: 'LIVE', page: q.page, size: q.size ?? 20 }), signal }),
    product: (id: string, signal?: AbortSignal): Promise<CatalogProduct> => request(`${O}/products/${enc(id)}`, CatalogProductSchema, { signal }),
    offers: (q: { page?: number; size?: number }, signal?: AbortSignal) => request(`${O}/offers`, OwnOfferPageSchema, { query: qs({ page: q.page, size: q.size ?? 200 }), signal }),
    createOffer: (body: { atin: string; priceMinor: number; listPriceMinor?: number }): Promise<OwnOffer> =>
      request(`${O}/offers`, OwnOfferSchema, { method: 'POST', body }),
    reprice: (id: string, body: { priceMinor: number; listPriceMinor?: number | null; version: number }): Promise<OwnOffer> =>
      request(`${O}/offers/${enc(id)}`, OwnOfferSchema, { method: 'PATCH', body }),
    setOfferState: (id: string, action: 'pause' | 'resume' | 'withdraw'): Promise<OwnOffer> =>
      request(`${O}/offers/${enc(id)}/${action}`, OwnOfferSchema, { method: 'POST' }),
    nodes: (signal?: AbortSignal) => request(`${O}/nodes`, NodeListSchema, { signal }).then((r) => r.items),
    stock: (q: { sku?: string; size?: number }, signal?: AbortSignal) => request(`${O}/stock`, OwnPositionPageSchema, { query: qs({ sku: q.sku, size: q.size ?? 200 }), signal }),
    receive: (r: OwnReceiptInput, key: string): Promise<OwnReceiptResult> =>
      request(`${O}/receipts`, OwnReceiptResultSchema, { method: 'POST', body: receiptBody(r, key), headers: { 'Idempotency-Key': key } })
  };
}
export type OwnProductsApi = ReturnType<typeof createOwnProductsApi>;

export const ownProductKeys = {
  all: ['own-products'] as const,
  offers: () => [...ownProductKeys.all, 'offers'] as const,
  product: (id: string) => [...ownProductKeys.all, 'product', id] as const,
  search: (q: string) => [...ownProductKeys.all, 'search', q] as const,
  nodes: () => [...ownProductKeys.all, 'nodes'] as const,
  stock: () => [...ownProductKeys.all, 'stock'] as const
};

export const ownProductQueries = {
  offers: (api: OwnProductsApi) => queryOptions({ queryKey: ownProductKeys.offers(), queryFn: ({ signal }) => api.offers({}, signal), staleTime: 10_000 }),
  product: (api: OwnProductsApi, id: string) =>
    queryOptions({ queryKey: ownProductKeys.product(id), queryFn: ({ signal }) => api.product(id, signal), enabled: Boolean(id), staleTime: 60_000 }),
  search: (api: OwnProductsApi, q: string) =>
    queryOptions({
      queryKey: ownProductKeys.search(q),
      queryFn: ({ signal }) => api.searchProducts({ q }, signal),
      enabled: q.trim().length >= 2,
      placeholderData: keepPreviousData,
      staleTime: 30_000
    }),
  nodes: (api: OwnProductsApi) => queryOptions({ queryKey: ownProductKeys.nodes(), queryFn: ({ signal }) => api.nodes(signal), staleTime: 300_000 }),
  stock: (api: OwnProductsApi) => queryOptions({ queryKey: ownProductKeys.stock(), queryFn: ({ signal }) => api.stock({}, signal), staleTime: 10_000 })
};
