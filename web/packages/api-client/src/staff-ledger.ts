/* Finance > Ledger (contracts/openapi/gateway-bff-staff.yaml, tag Finance): the period's money in, money held for others and costs, and the
   journal lines behind them, read from payments' double-entry ledger. Amounts are minor units of `currency`. */
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { type Requester } from './http';

export const LedgerSummaryRowSchema = z.object({
  code: z.string(),
  title: z.string(),
  currency: z.string(),
  debitsMinor: z.number().int(),
  creditsMinor: z.number().int(),
  netMinor: z.number().int()
});
export type LedgerSummaryRow = z.infer<typeof LedgerSummaryRowSchema>;

export const LedgerSourceKeys = ['own', 'sellers', 'delivery', 'subscriptions'] as const;

export const LedgerCollectedSchema = z.object({
  currency: z.string(),
  /** What customers paid: received in Stripe after fees + Stripe fees + store credit used. */
  grossMinor: z.number().int(),
  receivedMinor: z.number().int(),
  feesMinor: z.number().int(),
  creditUsedMinor: z.number().int(),
  allocation: z.array(z.object({ code: z.string(), label: z.string(), group: z.enum(['earned', 'delivery', 'others', 'fees']), amountMinor: z.number().int() })),
  allocatedMinor: z.number().int(),
  /** gross − allocated: a check that is zero when the ledger is consistent. */
  differenceMinor: z.number().int(),
  otherCurrencies: z.boolean()
});
export type LedgerCollected = z.infer<typeof LedgerCollectedSchema>;

export const LedgerSummarySchema = z.object({
  from: z.string(),
  to: z.string(),
  currency: z.string(),
  collected: LedgerCollectedSchema,
  moneyIn: z.array(LedgerSummaryRowSchema),
  bySource: z.array(z.object({ key: z.enum(LedgerSourceKeys), label: z.string(), currency: z.string(), netMinor: z.number().int() })),
  heldForOthers: z.array(LedgerSummaryRowSchema),
  costs: z.array(LedgerSummaryRowSchema),
  cash: z.array(LedgerSummaryRowSchema),
  note: z.string()
});
export type LedgerSummary = z.infer<typeof LedgerSummarySchema>;

export const LedgerLineSchema = z.object({
  journalId: z.string(),
  occurredAt: z.string(),
  type: z.string(),
  description: z.string().default(''),
  orderId: z.string().default(''),
  /** The order's number; empty when the line has no order. */
  orderNumber: z.string().default(''),
  /** Opens the order's sheet in this console. */
  orderHref: z.string().default(''),
  stripeRef: z.string().default(''),
  /** The Stripe dashboard page of `stripeRef`, only ever a dashboard.stripe.com address; empty when there is none. */
  stripeUrl: z.string().default(''),
  accountCode: z.string(),
  /** The account in words, with the store named for seller accounts. */
  account: z.string(),
  debitMinor: z.number().int(),
  creditMinor: z.number().int(),
  currency: z.string(),
  orgId: z.string().default(''),
  /** The store the line is about by name; empty when none. */
  seller: z.string().default('')
});
export type LedgerLine = z.infer<typeof LedgerLineSchema>;

export const LedgerLinesSchema = z.object({
  items: z.array(LedgerLineSchema),
  total: z.number().int(),
  page: z.number().int(),
  size: z.number().int(),
  from: z.string(),
  to: z.string()
});
export type LedgerLines = z.infer<typeof LedgerLinesSchema>;

export interface LedgerRange {
  from?: string | undefined;
  to?: string | undefined;
}

export interface LedgerLinesQuery extends LedgerRange {
  account?: string | undefined;
  orgId?: string | undefined;
  orderId?: string | undefined;
  page?: number | undefined;
  size?: number | undefined;
}

const compact = (q: Record<string, string | number | undefined>): Record<string, string> =>
  Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)]));

export function createStaffLedgerApi(request: Requester) {
  return {
    summary: (range: LedgerRange, signal?: AbortSignal): Promise<LedgerSummary> =>
      request('/v1/staff/finance/ledger/summary', LedgerSummarySchema, { query: compact({ from: range.from, to: range.to }), signal }),
    lines: (q: LedgerLinesQuery, signal?: AbortSignal): Promise<LedgerLines> =>
      request('/v1/staff/finance/ledger/lines', LedgerLinesSchema, { query: compact({ ...q }), signal })
  };
}
export type StaffLedgerApi = ReturnType<typeof createStaffLedgerApi>;

export const staffLedgerKeys = {
  all: ['staff', 'ledger'] as const,
  summary: (r: LedgerRange) => ['staff', 'ledger', 'summary', r] as const,
  lines: (q: LedgerLinesQuery) => ['staff', 'ledger', 'lines', q] as const
};
export const staffLedgerQueries = {
  summary: (api: StaffLedgerApi, r: LedgerRange) => queryOptions({ queryKey: staffLedgerKeys.summary(r), queryFn: ({ signal }) => api.summary(r, signal), staleTime: 30_000 }),
  lines: (api: StaffLedgerApi, q: LedgerLinesQuery) => queryOptions({ queryKey: staffLedgerKeys.lines(q), queryFn: ({ signal }) => api.lines(q, signal), staleTime: 30_000 })
};
