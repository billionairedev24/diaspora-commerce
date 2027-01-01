'use client';

import { type LedgerCollected, type LedgerLine, type LedgerSummary, type LedgerSummaryRow, staffLedgerQueries } from '@afrotransact/api-client';
import { businessDay } from '@afrotransact/i18n';
import { Button, Select, TextField, Toolbar, useToast } from '@afrotransact/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { ErrorState, Spinner } from '@/components/ui/States';
import { staffApi } from '@/lib/api';
import { dateTime, idempotencyKey, money } from '@/lib/format';
import { useFeatures } from '@/lib/runtime-config';

import { MoneyOverview, type Movement as Entry, Movements, Waiting } from './MoneyOverview';

const ACCOUNT_CODES = /^[0-9]{4}$/;

function ranges(): { label: string; from: string; to: string }[] {
  // Days are business days (Central time); the arithmetic runs on the calendar date, held at UTC noon.
  const today = businessDay(new Date());
  const now = new Date(`${today}T12:00:00Z`);
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const day = (d: Date) => d.toISOString().slice(0, 10);
  return [
    { label: 'Today', from: day(now), to: day(now) },
    { label: '7 days', from: day(new Date(now.getTime() - 6 * 86_400_000)), to: day(now) },
    { label: 'Last 30 days', from: day(new Date(now.getTime() - 29 * 86_400_000)), to: day(now) },
    { label: 'This month', from: day(new Date(Date.UTC(y, m, 1))), to: day(now) },
    { label: 'Last month', from: day(new Date(Date.UTC(y, m - 1, 1))), to: day(new Date(Date.UTC(y, m, 0))) },
    { label: 'This year', from: day(new Date(Date.UTC(y, 0, 1))), to: day(now) }
  ];
}

/** One width for every money column of every table, so numbers line up from the top of the page to the bottom. */
const NUM = 'w-36 py-1.5 ps-3 text-right tabular-nums';

/**
 * Finance > Ledger. First "what customers paid and where every dollar of it went" (it always adds up: the check is shown), then the
 * movement of each kind of account in the period, then the journal behind it: one card per event with the store, the order and the Stripe
 * object, each a link.
 */
export function LedgerView() {
  const api = staffApi();
  const { services } = useFeatures();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const presets = ranges();
  const usual = presets.find((p) => p.label === 'Last 30 days');
  const from = params.get('ledger.from') ?? usual?.from ?? '';
  const to = params.get('ledger.to') ?? usual?.to ?? '';
  const accountant = params.get('ledger.view') === 'accountant';
  const account = params.get('ledger.account') ?? '';
  const seller = params.get('ledger.seller') ?? '';
  const order = params.get('ledger.order') ?? '';
  const page = Math.max(0, Number(params.get('ledger.page') ?? '0') || 0);
  const badRange = from && to && from > to ? 'The end date must be after the start.' : undefined;
  const badAccount = account && !ACCOUNT_CODES.test(account) ? 'An account code has four digits, like 4000.' : undefined;
  const setMany = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(`ledger.${k}`, v);
      else next.delete(`ledger.${k}`);
    }
    if (!('page' in changes)) next.delete('ledger.page');
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const ok = !badRange && !badAccount;
  const summary = useQuery({ ...staffLedgerQueries.summary(api.ledger, { from, to }), enabled: ok, placeholderData: keepPreviousData });
  const lines = useQuery({
    ...staffLedgerQueries.lines(api.ledger, { from, to, account: account || undefined, orgId: seller || undefined, orderId: order || undefined, page, size: 40 }),
    enabled: ok,
    placeholderData: keepPreviousData
  });
  const all = summary.data ? [...summary.data.moneyIn, ...summary.data.heldForOthers, ...summary.data.costs, ...summary.data.cash] : [];
  const labelAccount = (title: string) => (services ? title : title.replace(/sellers and providers/i, 'sellers'));
  const accountOptions = [{ value: '', label: 'Every account' }, ...all.map((r) => ({ value: r.code, label: `${r.code} · ${labelAccount(r.title)}` }))];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="View" className="flex gap-1.5">
          <Button size="sm" variant={accountant ? 'neutral' : 'secondary'} aria-pressed={!accountant} onClick={() => setMany({ view: '' })}>Overview</Button>
          <Button size="sm" variant={accountant ? 'secondary' : 'neutral'} aria-pressed={accountant} onClick={() => setMany({ view: 'accountant' })}>Accountant view</Button>
        </div>
        <ReportDownloads from={from} to={to} disabled={!ok} />
      </div>
      <Toolbar>
        <TextField label="From" type="date" value={from} max={to} onChange={(e) => setMany({ from: e.currentTarget.value })} />
        <TextField label="To" type="date" value={to} min={from} error={badRange} onChange={(e) => setMany({ to: e.currentTarget.value })} />
        <div role="group" aria-label="Quick ranges" className="flex flex-wrap items-end gap-1.5">
          {presets.map((p) => (
            <Button key={p.label} size="sm" variant={p.from === from && p.to === to ? 'secondary' : 'neutral'} onClick={() => setMany({ from: p.from, to: p.to })}>
              {p.label}
            </Button>
          ))}
        </div>
      </Toolbar>
      {summary.isPending && ok ? <Spinner /> : null}
      {summary.isError ? <ErrorState error={summary.error} onRetry={() => void summary.refetch()} /> : null}
      {summary.data && !accountant ? (
        <>
          <MoneyOverview d={summary.data} sellersLabel={services ? 'Sellers and providers' : 'Sellers'} />
          <Waiting />
        </>
      ) : null}
      {summary.data && accountant ? (
        <Summary
          d={
            services
              ? summary.data
              : {
                  ...summary.data,
                  moneyIn: summary.data.moneyIn.map((r) => ({ ...r, title: labelAccount(r.title) })),
                  heldForOthers: summary.data.heldForOthers.map((r) => ({ ...r, title: labelAccount(r.title) })),
                  costs: summary.data.costs.map((r) => ({ ...r, title: labelAccount(r.title) })),
                  cash: summary.data.cash.map((r) => ({ ...r, title: labelAccount(r.title) })),
                  collected: { ...summary.data.collected, allocation: summary.data.collected.allocation.map((a) => ({ ...a, label: labelAccount(a.label) })) }
                }
          }
        />
      ) : null}

      <section aria-label="Journal" className="flex flex-col gap-3">
        <h3 className="m-0 text-lg font-bold">Every movement</h3>
        {accountant ? <Toolbar>
          <Select label="Account" value={account} options={accountOptions} onChange={(e) => setMany({ account: e.currentTarget.value })} className="min-w-72" error={badAccount} />
          <TextField label="Store id" value={seller} onChange={(e) => setMany({ seller: e.currentTarget.value.trim() })} help="Show one store only" />
          <TextField label="Order id" value={order} onChange={(e) => setMany({ order: e.currentTarget.value.trim() })} help="Show one order only" />
        </Toolbar> : null}
        {lines.isPending && ok ? <Spinner /> : null}
        {lines.isError ? <ErrorState error={lines.error} onRetry={() => void lines.refetch()} /> : null}
        {lines.data ? (
          <>
            {accountant ? <Journal items={lines.data.items} /> : <Movements entries={entriesOf(lines.data.items)} />}
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="text-muted">
                {lines.data.total === 0
                  ? 'No entries in these days.'
                  : `Lines ${(page * lines.data.size + 1).toLocaleString()}–${Math.min((page + 1) * lines.data.size, lines.data.total).toLocaleString()} of ${lines.data.total.toLocaleString()}`}
              </span>
              <Button size="sm" variant="neutral" disabled={page === 0} onClick={() => setMany({ page: String(page - 1) })}>Previous</Button>
              <Button size="sm" variant="neutral" disabled={(page + 1) * lines.data.size >= lines.data.total} onClick={() => setMany({ page: String(page + 1) })}>Next</Button>
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}

const FORMATS = [
  { format: 'pdf', label: 'PDF with charts' },
  { format: 'xlsx', label: 'Excel with charts' },
  { format: 'csv', label: 'CSV (every line)' }
] as const;

/** Builds the finance report on the server for the days chosen (the statement, charts and every journal line) and downloads it. */
function ReportDownloads({ from, to, disabled }: { from: string; to: string; disabled: boolean }) {
  const api = staffApi();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (format: (typeof FORMATS)[number]['format']) => {
    setBusy(format);
    try {
      let job = await api.createExport({ resource: 'ledger', format, from, to }, idempotencyKey());
      if (job.status === 'QUEUED' || job.status === 'RUNNING') {
        toast.show('Building the report… it downloads when ready.');
        for (let i = 0; i < 150 && (job.status === 'QUEUED' || job.status === 'RUNNING'); i++) {
          await new Promise((r) => setTimeout(r, 2000));
          job = await api.getExport(job.id);
        }
      }
      if (job.status === 'READY' && job.downloadUrl) {
        const a = document.createElement('a');
        a.href = job.downloadUrl;
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast.show(`Report ready · ${job.fileName}`);
      } else {
        toast.show(job.error ?? 'The report could not be built. Please try again.', 'error');
      }
    } catch (e) {
      toast.show(e instanceof Error && e.message ? e.message : 'The report could not be built. Please try again.', 'error');
    } finally {
      setBusy(null);
    }
  };
  return (
    <section aria-label="Download a report" className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">Download a report for these days:</span>
      {FORMATS.map((f) => (
        <Button key={f.format} size="sm" variant="neutral" disabled={disabled || busy !== null} onClick={() => void run(f.format)}>
          {busy === f.format ? 'Building…' : f.label}
        </Button>
      ))}
    </section>
  );
}

function Summary({ d }: { d: LedgerSummary }) {
  return (
    <div className="flex flex-col gap-8">
      <Collected c={d.collected} from={d.from} to={d.to} />
      <Movement
        title="What AfroTransact earned"
        help="Revenue for the days chosen, after anything given back."
        rows={d.moneyIn}
        heads={['Earned', 'Given back', 'Net earned']}
        side="credit"
        empty="Nothing was earned in these days."
        currency={d.currency}
        total="Total earned"
      />
      <Movement
        title="Money we hold for others (not ours)"
        help="Owed to sellers, to the tax authority, to customers and for gift cards. It is not revenue."
        rows={d.heldForOthers}
        heads={['Added', 'Paid out or released', 'Still held']}
        side="credit"
        empty="Nothing is held for others over these days."
        currency={d.currency}
      />
      <Movement
        title="What it cost us"
        help="Stripe's fees, chargeback losses and what we gave away as credit."
        rows={d.costs}
        heads={['Cost', 'Given back', 'Net cost']}
        side="debit"
        empty="No costs are recorded in these days."
        currency={d.currency}
        total="Total cost"
      />
      <Movement
        title="Cash and money still to come in"
        help="What Stripe and the bank received and paid out."
        rows={d.cash}
        heads={['Received', 'Paid out', 'Net']}
        side="debit"
        empty="No cash moved in these days."
        currency={d.currency}
      />
      <p className="m-0 max-w-[80ch] text-xs text-muted">{d.note}</p>
    </div>
  );
}

const GROUPS: { key: LedgerCollected['allocation'][number]['group']; label: string }[] = [
  { key: 'earned', label: 'Earned by AfroTransact' },
  { key: 'delivery', label: 'Delivery, shipping and handling' },
  { key: 'others', label: 'Owed onward (not ours)' },
  { key: 'fees', label: 'Stripe fees' }
];

/** "What customers paid": the total, how it reached us, and where every dollar went. The check line proves the two sides are equal. */
function Collected({ c, from, to }: { c: LedgerCollected; from: string; to: string }) {
  const balanced = c.differenceMinor === 0;
  return (
    <section aria-label="The statement" className="flex flex-col gap-4 rounded-lg border border-border p-4 sm:p-5">
      <div className="flex flex-col gap-0.5">
        <h3 className="m-0 text-lg font-bold">What customers paid, {from} to {to}</h3>
        <strong className="text-3xl tabular-nums" data-testid="ledger-gross">{money(c.grossMinor, c.currency)}</strong>
        <span className="text-sm text-muted">Card payments, gift cards and memberships, before any refund. Refunds and payouts are in the tables below.</span>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-1">
          <h4 className="m-0 text-sm font-bold">How it reached us</h4>
          <Line label="Received in Stripe, after fees" value={c.receivedMinor} currency={c.currency} />
          <Line label="Stripe fees" value={c.feesMinor} currency={c.currency} testId="ledger-fees" />
          {c.creditUsedMinor > 0 ? <Line label="Paid with store credit" value={c.creditUsedMinor} currency={c.currency} /> : null}
          <Line label="Total" value={c.grossMinor} currency={c.currency} strong />
          {c.feesMinor === 0 && c.grossMinor > 0 ? (
            <p className="m-0 mt-1 text-xs text-warning" role="note">
              No Stripe fee is booked on these payments yet. The daily run brings each charge's fee to what Stripe took; run it for these days under Daily runs.
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-3">
          <h4 className="m-0 text-sm font-bold">Where it went</h4>
          {GROUPS.map((g) => {
            const rows = c.allocation.filter((a) => a.group === g.key);
            if (rows.length === 0) return null;
            return (
              <div key={g.key} className="flex flex-col gap-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">{g.label}</span>
                {rows.map((r) => (
                  <Line key={r.code} label={r.label} value={r.amountMinor} currency={c.currency} code={r.code} />
                ))}
              </div>
            );
          })}
          <Line label="Total" value={c.allocatedMinor} currency={c.currency} strong />
        </div>
      </div>
      <p className={`m-0 text-sm font-semibold ${balanced ? 'text-success' : 'text-danger'}`} role={balanced ? 'status' : 'alert'} data-testid="ledger-check">
        {balanced ? 'Both sides add up exactly: difference $0.00.' : `The two sides differ by ${money(c.differenceMinor, c.currency)}. Do not rely on these figures; tell the developer.`}
      </p>
      {c.otherCurrencies ? <p className="m-0 text-xs text-muted">Money in another currency is not counted here.</p> : null}
    </section>
  );
}

function Line({ label, value, currency, code, strong, testId }: { label: string; value: number; currency: string; code?: string; strong?: boolean; testId?: string }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${strong ? 'border-t border-border pt-1 font-bold' : ''}`}>
      <span className="min-w-0">
        {label}
        {code ? <span className="ms-2 font-mono text-xs text-muted">{code}</span> : null}
      </span>
      <span className="tabular-nums" data-testid={testId}>{money(value, currency)}</span>
    </div>
  );
}

/** One table per kind of account, with headings that mean the right thing for that kind (an asset's debit is money received; a liability's credit is money added). */
function Movement({ title, help, rows, heads, side, empty, currency, total }: { title: string; help: string; rows: LedgerSummaryRow[]; heads: [string, string, string]; side: 'credit' | 'debit'; empty: string; currency: string; total?: string }) {
  const first = (r: LedgerSummaryRow) => (side === 'credit' ? r.creditsMinor : r.debitsMinor);
  const second = (r: LedgerSummaryRow) => (side === 'credit' ? r.debitsMinor : r.creditsMinor);
  const net = rows.reduce((n, r) => n + r.netMinor, 0);
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <div className="flex flex-col gap-0.5">
        <h3 className="m-0 text-lg font-bold">{title}</h3>
        <p className="m-0 text-sm text-muted">{help}</p>
      </div>
      {rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">{empty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] table-fixed border-collapse text-sm">
            <colgroup>
              <col />
              <col className="w-36" />
              <col className="w-36" />
              <col className="w-36" />
            </colgroup>
            <thead>
              <tr className="text-muted">
                <th scope="col" className="py-1 pe-3 text-left font-normal">Account</th>
                {heads.map((h) => (
                  <th key={h} scope="col" className="py-1 ps-3 text-right font-normal">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.code}-${r.currency}`} className="border-t border-border">
                  <th scope="row" className="py-1.5 pe-3 text-left font-normal">
                    {r.title} <span className="font-mono text-xs text-muted">{r.code}</span>
                  </th>
                  <td className={NUM}>{money(first(r), r.currency)}</td>
                  <td className={NUM}>{money(second(r), r.currency)}</td>
                  <td className={`${NUM} font-semibold`}>{money(r.netMinor, r.currency)}</td>
                </tr>
              ))}
            </tbody>
            {total ? (
              <tfoot>
                <tr className="border-t-2 border-border font-bold">
                  <th scope="row" className="py-1.5 pe-3 text-left">{total}</th>
                  <td />
                  <td />
                  <td className={NUM}>{money(net, currency)}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      )}
    </section>
  );
}

/** The page's lines gathered into their entries (an entry that straddles two pages shows the part on each). */
function entriesOf(items: LedgerLine[]): Entry[] {
  const out: Entry[] = [];
  const byId = new Map<string, Entry>();
  for (const l of items) {
    let e = byId.get(l.journalId);
    if (!e) {
      e = { journalId: l.journalId, occurredAt: l.occurredAt, type: l.type, description: l.description, orderNumber: l.orderNumber, orderHref: l.orderHref, stripeRef: l.stripeRef, stripeUrl: l.stripeUrl, stores: [], lines: [] };
      byId.set(l.journalId, e);
      out.push(e);
    }
    if (l.seller && !e.stores.includes(l.seller)) e.stores.push(l.seller);
    e.lines.push(l);
  }
  return out;
}

function Journal({ items }: { items: LedgerLine[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {entriesOf(items).map((e) => (
        <li key={`${e.journalId}-${e.lines[0]?.accountCode ?? ''}`} className="rounded-md border border-border" data-testid="ledger-entry">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-border bg-surface-sunken px-3 py-2 text-sm">
            <strong>{e.type}</strong>
            <span className="text-muted">{dateTime(e.occurredAt)}</span>
            {e.stores.length > 0 ? <span>Store: <strong>{e.stores.join(', ')}</strong></span> : null}
            {e.orderHref ? (
              <span>
                Order: <Link className="text-link" href={e.orderHref}>{e.orderNumber}</Link>
              </span>
            ) : null}
            {e.stripeRef ? (
              <span>
                Stripe:{' '}
                {e.stripeUrl ? (
                  <a className="text-link" href={e.stripeUrl} target="_blank" rel="noreferrer noopener">
                    <span className="font-mono text-xs">{e.stripeRef}</span>
                    <span className="at-visually-hidden"> (opens in the Stripe dashboard)</span>
                  </a>
                ) : (
                  <span className="font-mono text-xs">{e.stripeRef}</span>
                )}
              </span>
            ) : null}
          </div>
          {e.description ? <p className="m-0 px-3 pt-2 text-sm text-muted">{e.description}</p> : null}
          <table className="w-full table-fixed border-collapse text-sm">
            <colgroup>
              <col />
              <col className="w-32" />
              <col className="w-32" />
            </colgroup>
            <thead>
              <tr className="text-muted">
                <th scope="col" className="px-3 py-1 text-left font-normal">Account</th>
                <th scope="col" className="px-3 py-1 text-right font-normal">Debit</th>
                <th scope="col" className="px-3 py-1 text-right font-normal">Credit</th>
              </tr>
            </thead>
            <tbody>
              {e.lines.map((l, i) => (
                <tr key={`${l.accountCode}-${i}`} className="border-t border-border">
                  <td className="px-3 py-1.5">
                    {l.account} <span className="font-mono text-xs text-muted">{l.accountCode}</span>
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{l.debitMinor ? money(l.debitMinor, l.currency) : ''}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{l.creditMinor ? money(l.creditMinor, l.currency) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </li>
      ))}
    </ul>
  );
}
