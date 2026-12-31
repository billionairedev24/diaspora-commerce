/* Settings > Payments: automatic payouts (contracts/openapi/gateway-bff-staff.yaml, tag Payouts). Payments owns the rules; people and
   sellers arrive named by the BFF. Amounts are minor units. */
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { type Requester } from './http';

export const PayoutAutomationSettingsSchema = z.object({
  mode: z.enum(['ON_REQUEST', 'AUTOMATIC']),
  reportOnly: z.boolean(),
  cron: z.string(),
  zone: z.string(),
  minimumMinor: z.number().int(),
  reviewLimitMinor: z.number().int().nullish(),
  newSellerDays: z.number().int(),
  bankChangeDays: z.number().int(),
  skipDisputes: z.boolean(),
  updatedBy: z.string().nullish(),
  updatedAt: z.string().nullish(),
  version: z.number().int()
});
export type PayoutAutomationSettings = z.infer<typeof PayoutAutomationSettingsSchema>;

export const PayoutAutomationSchema = z.object({
  settings: PayoutAutomationSettingsSchema,
  pending: z
    .object({ id: z.string(), proposedBy: z.string(), proposedAt: z.string(), reason: z.string(), proposed: PayoutAutomationSettingsSchema })
    .nullish(),
  nextRuns: z.array(z.string()).default([])
});
export type PayoutAutomation = z.infer<typeof PayoutAutomationSchema>;

export const PayoutRunReportSchema = z.object({
  run: z.object({ startedAt: z.string(), reportOnly: z.boolean() }).nullish(),
  lines: z
    .array(
      z.object({
        orgId: z.string(),
        orgName: z.string().nullish(),
        outcome: z.enum(['PAY', 'REVIEW', 'SKIP', 'FAILED']),
        reason: z.string().nullish(),
        amountMinor: z.number().int()
      })
    )
    .default([])
});
export type PayoutRunReport = z.infer<typeof PayoutRunReportSchema>;

export const PayoutAutomationChangeSchema = z.object({
  id: z.string(),
  changedBy: z.string(),
  approvedBy: z.string().nullish(),
  changedAt: z.string(),
  reason: z.string()
});
export type PayoutAutomationChange = z.infer<typeof PayoutAutomationChangeSchema>;

export interface PayoutConditions {
  reportOnly: boolean;
  minimumMinor: number;
  reviewLimitMinor: number | null;
  newSellerDays: number;
  bankChangeDays: number;
  skipDisputes: boolean;
}

const B = '/v1/staff/payouts/automation';

export function createStaffPayoutsApi(request: Requester) {
  return {
    overview: (signal?: AbortSignal): Promise<PayoutAutomation> => request(B, PayoutAutomationSchema, { signal }),
    setMode: (mode: PayoutAutomationSettings['mode'], reason: string, version: number): Promise<PayoutAutomationSettings> =>
      request(`${B}/mode`, PayoutAutomationSettingsSchema, { method: 'PUT', body: { mode, reason, version } }),
    setConditions: (conditions: PayoutConditions, reason: string, version: number): Promise<PayoutAutomation> =>
      request(`${B}/conditions`, PayoutAutomationSchema, { method: 'PUT', body: { ...conditions, reason, version } }),
    setSchedule: (cron: string, zone: string, reason: string, version: number): Promise<PayoutAutomation> =>
      request(`${B}/schedule`, PayoutAutomationSchema, { method: 'PUT', body: { cron, zone, reason, version } }),
    decide: (id: string, approve: boolean): Promise<PayoutAutomation> =>
      request(`${B}/proposals/${encodeURIComponent(id)}/decision`, PayoutAutomationSchema, { method: 'POST', body: { approve } }),
    history: (signal?: AbortSignal): Promise<PayoutAutomationChange[]> => request(`${B}/history`, z.array(PayoutAutomationChangeSchema), { signal }),
    latestRun: (signal?: AbortSignal): Promise<PayoutRunReport> => request(`${B}/runs/latest`, PayoutRunReportSchema, { signal }),
    preview: (signal?: AbortSignal): Promise<PayoutRunReport> => request(`${B}/preview`, PayoutRunReportSchema, { signal })
  };
}
export type StaffPayoutsApi = ReturnType<typeof createStaffPayoutsApi>;

export const staffPayoutKeys = { all: ['staff', 'payout-automation'] as const };

export const staffPayoutQueries = {
  overview: (api: StaffPayoutsApi) => queryOptions({ queryKey: [...staffPayoutKeys.all, 'overview'], queryFn: ({ signal }) => api.overview(signal) }),
  history: (api: StaffPayoutsApi) => queryOptions({ queryKey: [...staffPayoutKeys.all, 'history'], queryFn: ({ signal }) => api.history(signal) }),
  latestRun: (api: StaffPayoutsApi) => queryOptions({ queryKey: [...staffPayoutKeys.all, 'latest-run'], queryFn: ({ signal }) => api.latestRun(signal) })
};
