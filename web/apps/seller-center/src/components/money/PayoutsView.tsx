'use client';

import { type Payout, type PayoutAutomatic,type PlanFeeDeduction, sellerKeys, sellerQueries } from '@afrotransact/api-client';
import { DataTable, useTableState } from '@afrotransact/data-table';
import { Button, Dialog, StatStrip, TextField, useToast } from '@afrotransact/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ColumnDef } from '@tanstack/react-table';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';

import { Card } from '@/components/ui/Card';
import { ModulePage } from '@/components/ui/ModulePage';
import { Notice } from '@/components/ui/Notice';
import { ErrorState, problemMessage, Spinner } from '@/components/ui/States';
import { StatusPill, toneOf } from '@/components/ui/StatusPill';
import { type MessageKey, type Translator, useT } from '@/i18n/t';
import { sellerApi } from '@/lib/api';
import { idempotencyKey, money, shortDate, toMinor } from '@/lib/format';
import { useSeller } from '@/lib/session';
import { exportDataset, pollExport } from '@/lib/table-export';

const columns: ColumnDef<Payout>[] = [
  { id: 'id', accessorFn: (p) => p.id, header: 'Payout', size: 200, meta: { kind: 'mono' }, cell: ({ row }) => <span className="font-mono text-xs">{row.original.id}</span> },
  { id: 'requestedAt', accessorFn: (p) => p.requestedAt, header: 'Requested', size: 140, meta: { kind: 'date' }, cell: ({ row }) => shortDate(row.original.requestedAt) },
  { id: 'amountMinor', accessorFn: (p) => p.amountMinor, header: 'Amount', size: 130, meta: { kind: 'money', align: 'end' }, cell: ({ row }) => money(row.original.amountMinor, row.original.currency) },
  { id: 'status', accessorFn: (p) => p.status, header: 'Status', size: 130, meta: { kind: 'status' }, cell: ({ row }) => <StatusPill tone={toneOf(row.original.status)}>{row.original.status.replace('_', ' ').toLowerCase()}</StatusPill> },
  { id: 'note', accessorFn: (p) => p.holdReason ?? p.failureMessage ?? undefined, header: 'Note', size: 260, cell: ({ row }) => <span className="text-xs text-muted">{row.original.holdReason ?? row.original.failureMessage ?? ''}</span> }
];

/**
 * Plan invoices paid from sales (S298): one "Plan fee (invoice …)" line each, with the settlements it was deducted
 * from, so the seller's own books reconcile with what was transferred.
 */
function PlanFeeDeductions({ items, currency, t }: { items: PlanFeeDeduction[]; currency: string; t: Translator<MessageKey> }) {
  return (
    <Card title={t('sc.payouts.planFees.title')}>
      <p className="m-0 text-sm text-muted">{t('sc.payouts.planFees.help')}</p>
      <ul aria-label={t('sc.payouts.planFees.title')} className="m-0 flex list-none flex-col gap-3 p-0 text-sm">
        {items.map((d) => (
          <li key={d.invoiceId} className="flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <strong className="flex-1">{t('sc.payouts.planFees.line', { invoice: d.invoiceNumber ?? d.invoiceId })}</strong>
              <span className="text-xs text-muted">{shortDate(d.createdAt)}</span>
              <strong>{money(-(d.withheldMinor - d.releasedMinor), currency)}</strong>
            </div>
            {d.transfers.map((x) => (
              <span key={`${x.orderId}-${x.at}`} className="flex gap-2 pl-3 text-xs text-muted">
                <span className="flex-1">
                  {x.amountMinor >= 0 ? t('sc.payouts.planFees.deducted', { order: x.orderNumber ?? t('sc.payouts.order.unnamed') }) : t('sc.payouts.planFees.paidBack', { order: x.orderNumber ?? t('sc.payouts.order.unnamed') })}
                </span>
                <span>{money(-x.amountMinor, currency)}</span>
              </span>
            ))}
            {d.status === 'RELEASED' ? <span className="pl-3 text-xs text-muted">{t('sc.payouts.planFees.released')}</span> : null}
            {d.outstandingMinor > 0 ? (
              <span className="pl-3 text-xs text-warning">{t('sc.payouts.planFees.outstanding', { amount: money(d.outstandingMinor, currency) })}</span>
            ) : d.outstandingMinor < 0 ? (
              <span className="pl-3 text-xs text-success">{t('sc.payouts.planFees.owed', { amount: money(-d.outstandingMinor, currency) })}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Whether the organisation is paid without asking, and its choice. The platform's setting wins: on request means nobody is. */
function AutomaticPayouts({ automatic, editable, t }: { automatic: PayoutAutomatic; editable: boolean; t: Translator<MessageKey> }) {
  const api = sellerApi();
  const qc = useQueryClient();
  const toast = useToast();
  const { orgId } = useSeller();
  const save = useMutation({
    mutationFn: (choice: PayoutAutomatic['choice']) => api.setPayoutChoice(choice),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: sellerKeys.payouts(orgId) });
      toast.show(t('sc.payouts.auto.saved'));
    }
  });
  return (
    <Card title={t('sc.payouts.auto.title')}>
      <p className="m-0 text-sm">
        {automatic.blocked
          ? t('sc.payouts.auto.blocked')
          : automatic.automatic
            ? t('sc.payouts.auto.on', { when: automatic.nextRun ? shortDate(automatic.nextRun) : '—' })
            : t('sc.payouts.auto.off')}
      </p>
      <fieldset className="m-0 mt-2 flex flex-col gap-1 border-0 p-0 text-sm" disabled={!editable || save.isPending}>
        <legend className="sr-only">{t('sc.payouts.auto.title')}</legend>
        {(['FOLLOW', 'AUTOMATIC', 'ON_REQUEST'] as const).map((choice) => (
          <label key={choice} className="flex min-h-11 items-center gap-2">
            <input type="radio" name="payout-choice" checked={automatic.choice === choice} onChange={() => save.mutate(choice)} />
            {t(`sc.payouts.auto.choice.${choice}` as MessageKey)}
          </label>
        ))}
      </fieldset>
      {save.isError ? <p role="alert" className="m-0 text-sm text-danger">{t('sc.payouts.auto.failed')}</p> : null}
    </Card>
  );
}

/** Payouts: available / on hold / on the way, holds per order, history and "Request payout" (payments). */
export function PayoutsView() {
  const t = useT();
  const api = sellerApi();
  const qc = useQueryClient();
  const toast = useToast();
  const { orgId, can } = useSeller();
  const q = useQuery(sellerQueries.payouts(api, orgId));
  const state = useTableState({ searchParams: useSearchParams() });
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const key = useRef(idempotencyKey());
  const request = useMutation({
    mutationFn: (body: { amountMinor?: number; all?: boolean }) => api.requestPayout(body, key.current),
    onSuccess: (p) => {
      key.current = idempotencyKey();
      setOpen(false);
      void qc.invalidateQueries({ queryKey: sellerKeys.payouts(orgId) });
      toast.show(`Payout of ${money(p.amountMinor, p.currency)} requested`);
    },
    onError: (e) => setError(problemMessage(e))
  });
  if (q.isPending) return <ModulePage module="payouts"><Spinner /></ModulePage>;
  if (q.isError) return <ModulePage module="payouts"><ErrorState error={q.error} onRetry={() => void q.refetch()} /></ModulePage>;
  const b = q.data.balance;
  const canRequest = can('payouts') && b.canRequestToday && !b.payoutsPaused && b.availableMinor >= b.minimumPayoutMinor;
  return (
    <ModulePage
      module="payouts"
      actions={
        can('payouts') ? (
          <Button disabled={!canRequest} onClick={() => { setError(null); setAmount(''); setOpen(true); }}>
            Request payout
          </Button>
        ) : null
      }
    >
      {b.payoutAccountMissing ? (
        <Notice tone="warning" title={t('sc.payouts.accountMissing.title')}>
          {t('sc.payouts.accountMissing.body')}{' '}
          <Link href="/account-health" className="font-semibold">
            {t('sc.payouts.accountMissing.action')}
          </Link>
        </Notice>
      ) : null}

      {b.availableMinor < 0 ? (
        <Notice tone="warning" title="Account balance is negative.">
          You have {money(Math.abs(b.availableMinor), b.currency)} in shipping label or service charges awaiting settlement. Once your held funds of {money(b.onHoldMinor, b.currency)} release upon delivery, this amount will automatically be offset and the remainder will be available to request.
        </Notice>
      ) : null}

      <StatStrip
        tour="payouts-balance"
        label="Balance"
        items={[
          {
            id: 'available',
            label: 'Available to request',
            value: money(b.availableMinor, b.currency),
            tone: b.availableMinor < 0 ? 'attention' : 'neutral',
            sub: b.payoutsPaused
              ? 'Paused — see above'
              : b.availableMinor < 0
              ? 'Negative balance: shipping label charges will be covered once orders on hold settle.'
              : `Minimum ${money(b.minimumPayoutMinor, b.currency)} · one request a day`
          },
          { id: 'hold', label: 'Still settling (on hold)', value: money(b.onHoldMinor, b.currency), sub: 'Released after delivery or completion buffer' },
          { id: 'transit', label: 'On the way', value: money(b.requestedOrInTransitMinor, b.currency), sub: 'Requested or in transit to your bank' },
          { id: 'paid', label: 'Paid out', value: money(b.paidMinor, b.currency), sub: 'Total earnings transferred to date' },
          ...(b.providerFeesMinor ? [{ id: 'fees', label: 'Provider fees', value: money(b.providerFeesMinor, b.currency), sub: 'Late cancellations debited from your balance' }] : [])
        ]}
      />

      {b.holds.length ? (
        <Card title="Coming to your balance">
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
            {b.holds.map((h) => (
              <li key={h.orderId} className="flex items-center gap-2 border-b border-border/50 py-1.5 last:border-0">
                <span className="flex-1 font-mono text-xs text-text" data-testid="hold-order">
                  {h.orderNumber ?? t('sc.payouts.order.unnamed')}
                </span>
                <span className="text-xs text-muted">{h.releaseAt ? `Releases ${shortDate(h.releaseAt)}` : 'Releases after the settlement period'}</span>
                <strong>{money(h.amountMinor, b.currency)}</strong>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {q.data.automatic ? <AutomaticPayouts automatic={q.data.automatic} editable={can('payouts')} t={t} /> : null}
      {q.data.planFeeDeductions.length ? <PlanFeeDeductions items={q.data.planFeeDeductions} currency={b.currency} t={t} /> : null}
      <Card title={t('sc.tax.link')}>
        <p className="m-0 text-sm text-muted">{t('sc.tax.linkHelp')}</p>
        <Link href="/payouts/tax" data-tour="payouts-tax" className="text-sm font-semibold">{t('sc.tax.link')}</Link>
      </Card>
      <h2 className="m-0 text-lg font-semibold">History</h2>
      {q.data.historyAvailable ? (
        <DataTable<Payout> id="seller.payouts" label="Payouts" columns={columns} data={q.data.payouts} getRowId={(p) => p.id} rowLabel={(p) => p.id}
          state={state} mode="client" fetching={q.isFetching} empty="No payouts yet." onExport={exportDataset} pollExport={pollExport} />
      ) : (
        <p className="m-0 text-sm text-muted">Payout history isn’t available for your role yet.</p>
      )}
      <Dialog open={open} onOpenChange={setOpen} title="Request a payout" description={`Up to ${money(b.availableMinor, b.currency)} is available. No fee; it reaches your bank in 1–2 business days.`}>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const minor = toMinor(amount);
            if (!Number.isFinite(minor) || minor < b.minimumPayoutMinor) return setError(`Enter at least ${money(b.minimumPayoutMinor, b.currency)}`);
            if (minor > b.availableMinor) return setError('That’s more than is available');
            request.mutate({ amountMinor: minor });
          }}
        >
          <TextField label="Amount (USD)" inputMode="decimal" value={amount} error={error} onChange={(e) => setAmount(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={request.isPending}>Request payout</Button>
            <Button variant="neutral" onClick={() => request.mutate({ all: true })} disabled={request.isPending}>
              Request everything ({money(b.availableMinor, b.currency)})
            </Button>
          </div>
        </form>
      </Dialog>
    </ModulePage>
  );
}
