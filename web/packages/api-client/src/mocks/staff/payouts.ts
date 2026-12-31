/* Settings > Payments > Automatic payouts in the mock staff BFF (gateway-bff-staff.yaml tag Payouts). Keeps the two rules the screen
   depends on: a change that lets more money out waits for a second person, and only a developer sets the schedule. */
import { http } from 'msw';
import { z } from 'zod';

import { type PayoutAutomation, type PayoutAutomationSettings, type PayoutConditions, type PayoutRunReport } from '../../staff-payouts';
import { type PreorderCtx, type PreorderHandlerDeps } from './preorders';

const START: PayoutAutomationSettings = {
  mode: 'ON_REQUEST', reportOnly: true, cron: '0 0 9 * * MON', zone: 'America/Chicago', minimumMinor: 2500, reviewLimitMinor: 250000,
  newSellerDays: 30, bankChangeDays: 3, skipDisputes: true, updatedBy: 'system', updatedAt: '2026-12-01T00:00:00Z', version: 0
};
const state = new WeakMap<object, PayoutAutomation>();

export function payoutHandlers(W: string, deps: PreorderHandlerDeps) {
  const { route, json, problem } = deps;
  const need = (ctx: PreorderCtx, permission: string) => {
    if (!ctx.permissions.includes(permission)) throw problem(403, 'FORBIDDEN', 'Forbidden', `This needs the ${permission} permission.`);
  };
  const of = (ctx: PreorderCtx) => {
    const key = ctx.db as object;
    if (!state.has(key)) state.set(key, { settings: { ...START }, pending: null, nextRuns: [] });
    return state.get(key) as PayoutAutomation;
  };
  const reasoned = z.object({ reason: z.string().min(15), version: z.number() });
  const B = `${W}/payouts/automation`;
  return [
    http.get(B, route((ctx: PreorderCtx) => { need(ctx, 'payments:read'); return of(ctx); })),
    http.get(`${B}/history`, route((ctx: PreorderCtx) => { need(ctx, 'payments:read'); return []; })),
    http.get(`${B}/runs/latest`, route((ctx: PreorderCtx): PayoutRunReport => { need(ctx, 'payouts:approve'); return { run: null, lines: [] }; })),
    http.get(`${B}/preview`, route((ctx: PreorderCtx): PayoutRunReport => {
      need(ctx, 'payouts:approve');
      return { run: null, lines: [
        { orgId: 'org-1', orgName: 'Kente Naturals', outcome: 'REVIEW', reason: 'first_payout', amountMinor: 41200 },
        { orgId: 'org-2', orgName: 'Mama Ade Foods', outcome: 'SKIP', reason: 'open_dispute', amountMinor: 9900 }
      ] };
    })),
    http.put(`${B}/mode`, route(async (ctx: PreorderCtx) => {
      need(ctx, 'payments:configure');
      const b = await json(ctx.request, reasoned.extend({ mode: z.enum(['ON_REQUEST', 'AUTOMATIC']) }));
      const a = of(ctx);
      a.settings = { ...a.settings, mode: b.mode, version: a.settings.version + 1 };
      return a.settings;
    })),
    http.put(`${B}/conditions`, route(async (ctx: PreorderCtx) => {
      need(ctx, 'payments:configure');
      const b = await json(ctx.request, reasoned.extend({ reportOnly: z.boolean(), minimumMinor: z.number(), reviewLimitMinor: z.number().nullable(), newSellerDays: z.number(), bankChangeDays: z.number(), skipDisputes: z.boolean() }));
      const { reason, version, ...next } = b;
      const a = of(ctx);
      if (version !== a.settings.version) throw problem(409, 'CONFLICT', 'Changed', 'The settings were changed by someone else; reload and try again.');
      const s: PayoutConditions = a.settings as PayoutConditions;
      const looser = (s.reportOnly && !next.reportOnly) || next.minimumMinor < s.minimumMinor || (next.reviewLimitMinor ?? Infinity) > (s.reviewLimitMinor ?? Infinity)
        || next.newSellerDays < s.newSellerDays || next.bankChangeDays < s.bankChangeDays || (s.skipDisputes && !next.skipDisputes);
      const proposed = { ...a.settings, ...next };
      if (looser) a.pending = { id: 'change-1', proposedBy: ctx.action.actor, proposedAt: ctx.now.toISOString(), reason, proposed };
      else a.settings = { ...proposed, version: version + 1 };
      return a;
    }))
  ];
}
