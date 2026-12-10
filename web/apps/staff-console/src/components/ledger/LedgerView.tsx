'use client';

import { type LedgerLine, type LedgerSummary, type LedgerSummaryRow, staffLedgerQueries } from '@afrotransact/api-client';
import { Button, Select, TextField, Toolbar } from '@afrotransact/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { ErrorState, Spinner } from '@/components/ui/States';
import { staffApi } from '@/lib/api';
import { dateTime, money } from '@/lib/format';

const ACCOUNT_CODES = /^[0-9]{4}$/;

/** What `from`/`to` default to in the screen: the last 30 days, as UTC dates (the same days payments counts). */
function defaultRange(): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to.getTime() - 29 * 24 * 3600 * 1000);
  const d = (x: Date) => x.toISOString().slice(0, 10);
  return { from: d(from), to: d(to) };
}

/**
 * Finance > Ledger: where the money came in and went out in a period, read from the double-entry ledger. Money in is shown by
 * where it came from (own products, sellers' orders, delivery by AfroTransact, subscriptions and memberships); what is held for
 * others (sellers, sales tax, customer credit, gift cards) is kept apart because it is not revenue. The journal below lists every
 * movement with the store it is about, the order it belongs to and the Stripe object behind it, each one a link.
 */
export function LedgerView() {
  const api = staffApi();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const fallback = defaultRange();
  const from = params.get('ledger.from') ?? fallback.from;
  const to = params.get('ledger.to') ?? fallback.to;
  const account = params.get('ledger.account') ?? '';
  const seller = params.get('ledger.seller') ?? '';
  const order = params.get('ledger.order') ?? '';
  const page = Math.max(0, Number(params.get('ledger.page') ?? '0') || 0);
  const badRange = from && to && from > to ? 'The end date must be after the start.' : undefined;
  const badAccount = account && !ACCOUNT_CODES.test(account) ? 'An account code has four digits, like 4000.' : undefined;
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(`ledger.${key}`, value);
    else next.delete(`ledger.${key}`);
    if (key !== 'page') next.delete('ledger.page');
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const ok = !badRange && !badAccount;
  const summary = useQuery({ ...staffLedgerQueries.summary(api.ledger, { from, to }), enabled: ok, placeholderData: keepPreviousData });
  const lines = useQuery({
    ...staffLedgerQueries.lines(api.ledger, { from, to, account: account || undefined, orgId: seller || undefined, orderId: order || undefined, page, size: 25 }),
    enabled: ok,
    placeholderData: keepPreviousData
  });
  const accountOptions = [{ value: '', label: 'Every account' }, ...(summary.data ? [...summary.data.moneyIn, ...summary.data.heldForOthers, ...summary.data.costs, ...summary.data.cash] : []).map((r) => ({ value: r.code, label: `${r.code} · ${r.title}` }))];

  return (
    <div className="flex flex-col gap-6">
      <p className="m-0 max-w-[80ch] text-sm text-muted">
        Every payment, refund, payout, fee, subscription and gift card is a balanced entry in the ledger. Pick the days you want; amounts are counted by the day each
        movement happened (UTC).
      </p>
      <Toolbar>
        <TextField label="From" type="date" value={from} max={to} onChange={(e) => set('from', e.currentTarget.value)} />
        <TextField label="To" type="date" value={to} min={from} error={badRange} onChange={(e) => set('to', e.currentTarget.value)} />
      </Toolbar>
      {summary.isPending && ok ? <Spinner /> : null}
      {summary.isError ? <ErrorState error={summary.error} onRetry={() => void summary.refetch()} /> : null}
      {summary.data ? <Summary d={summary.data} /> : null}

      <section aria-label="Journal" className="flex flex-col gap-3">
        <h3 className="m-0 text-base font-bold">Journal</h3>
        <Toolbar>
          <Select label="Account" value={account} options={accountOptions} onChange={(e) => set('account', e.currentTarget.value)} className="min-w-72" error={badAccount} />
          <TextField label="Store id" value={seller} onChange={(e) => set('seller', e.currentTarget.value.trim())} help="Filter to one store" />
          <TextField label="Order id" value={order} onChange={(e) => set('order', e.currentTarget.value.trim())} help="Filter to one order" />
        </Toolbar>
        {lines.isPending && ok ? <Spinner /> : null}
        {lines.isError ? <ErrorState error={lines.error} onRetry={() => void lines.refetch()} /> : null}
        {lines.data ? (
          <>
            <JournalTable items={lines.data.items} />
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="text-muted">
                {lines.data.total === 0 ? 'No movements in these days.' : `${(page * lines.data.size + 1).toLocaleString()}–${Math.min((page + 1) * lines.data.size, lines.data.total).toLocaleString()} of ${lines.data.total.toLocaleString()}`}
              </span>
              <Button size="sm" variant="neutral" disabled={page === 0} onClick={() => set('page', String(page - 1))}>Previous</Button>
              <Button size="sm" variant="neutral" disabled={(page + 1) * lines.data.size >= lines.data.total} onClick={() => set('page', String(page + 1))}>Next</Button>
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}

function Rows({ rows, empty }: { rows: LedgerSummaryRow[]; empty: string }) {
  if (rows.length === 0) return <p className="m-0 text-sm text-muted">{empty}</p>;
  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="text-left text-muted">
          <th scope="col" className="py-1 pe-3 font-normal">Account</th>
          <th scope="col" className="py-1 pe-3 text-right font-normal">In</th>
          <th scope="col" className="py-1 pe-3 text-right font-normal">Out</th>
          <th scope="col" className="py-1 text-right font-normal">Net</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={`${r.code}-${r.currency}`} className="border-t border-border">
            <th scope="row" className="py-1.5 pe-3 text-left font-normal">
              {r.title} <span className="font-mono text-xs text-muted">{r.code}</span>
            </th>
            <td className="py-1.5 pe-3 text-right tabular-nums">{money(r.creditsMinor, r.currency)}</td>
            <td className="py-1.5 pe-3 text-right tabular-nums">{money(r.debitsMinor, r.currency)}</td>
            <td className="py-1.5 text-right font-semibold tabular-nums">{money(r.netMinor, r.currency)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Summary({ d }: { d: LedgerSummary }) {
  const total = (rows: LedgerSummaryRow[]) => rows.reduce((n, r) => n + r.netMinor, 0);
  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Money in" className="flex flex-col gap-3">
        <h3 className="m-0 text-base font-bold">Money in, {d.from} to {d.to}</h3>
        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
          {d.bySource.length === 0 ? (
            <li className="text-sm text-muted">Nothing came in over these days.</li>
          ) : (
            d.bySource.map((s) => (
              <li key={`${s.key}-${s.currency}`} className="flex flex-col gap-0.5 rounded-md border border-border p-3" data-testid={`ledger-source-${s.key}`}>
                <span className="text-sm text-muted">{s.label}</span>
                <strong className="text-lg tabular-nums">{money(s.netMinor, s.currency)}</strong>
              </li>
            ))
          )}
        </ul>
        <Rows rows={d.moneyIn} empty="No revenue accounts moved over these days." />
        {d.moneyIn.length > 0 ? <p className="m-0 text-sm font-semibold">Total money in: {money(total(d.moneyIn), d.currency)}</p> : null}
      </section>
      <section aria-label="Held for others" className="flex flex-col gap-2">
        <h3 className="m-0 text-base font-bold">Held for others (not revenue)</h3>
        <Rows rows={d.heldForOthers} empty="Nothing is held for others over these days." />
      </section>
      <section aria-label="Costs" className="flex flex-col gap-2">
        <h3 className="m-0 text-base font-bold">Costs</h3>
        <Rows rows={d.costs} empty="No costs over these days." />
        {d.costs.length > 0 ? <p className="m-0 text-sm font-semibold">Total costs: {money(total(d.costs), d.currency)}</p> : null}
      </section>
      <section aria-label="Cash and receivables" className="flex flex-col gap-2">
        <h3 className="m-0 text-base font-bold">Cash and receivables</h3>
        <Rows rows={d.cash} empty="No cash accounts moved over these days." />
      </section>
      <p className="m-0 max-w-[80ch] text-xs text-muted">{d.note}</p>
    </div>
  );
}

function JournalTable({ items }: { items: LedgerLine[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[56rem] border-collapse text-sm">
        <thead>
          <tr className="text-left text-muted">
            <th scope="col" className="py-1 pe-3 font-normal">When</th>
            <th scope="col" className="py-1 pe-3 font-normal">What happened</th>
            <th scope="col" className="py-1 pe-3 font-normal">Store</th>
            <th scope="col" className="py-1 pe-3 font-normal">Order</th>
            <th scope="col" className="py-1 pe-3 font-normal">Account</th>
            <th scope="col" className="py-1 pe-3 text-right font-normal">Debit</th>
            <th scope="col" className="py-1 pe-3 text-right font-normal">Credit</th>
            <th scope="col" className="py-1 font-normal">Stripe</th>
          </tr>
        </thead>
        <tbody>
          {items.map((l, i) => (
            <tr key={`${l.journalId}-${i}`} className="border-t border-border align-top">
              <td className="py-1.5 pe-3 whitespace-nowrap">{dateTime(l.occurredAt)}</td>
              <td className="py-1.5 pe-3">
                <span className="block font-semibold">{l.type}</span>
                {l.description ? <span className="block text-muted">{l.description}</span> : null}
              </td>
              <td className="py-1.5 pe-3">{l.seller || <span className="text-muted">—</span>}</td>
              <td className="py-1.5 pe-3">
                {l.orderHref ? (
                  <Link className="text-link" href={l.orderHref}>
                    {l.orderNumber}
                  </Link>
                ) : (
                  <span className="text-muted">—</span>
                )}
              </td>
              <td className="py-1.5 pe-3">
                {l.account} <span className="font-mono text-xs text-muted">{l.accountCode}</span>
              </td>
              <td className="py-1.5 pe-3 text-right tabular-nums">{l.debitMinor ? money(l.debitMinor, l.currency) : ''}</td>
              <td className="py-1.5 pe-3 text-right tabular-nums">{l.creditMinor ? money(l.creditMinor, l.currency) : ''}</td>
              <td className="py-1.5">
                {l.stripeUrl ? (
                  <a className="text-link" href={l.stripeUrl} target="_blank" rel="noreferrer noopener">
                    <span className="font-mono text-xs">{l.stripeRef}</span>
                    <span className="at-visually-hidden"> (opens in the Stripe dashboard)</span>
                  </a>
                ) : l.stripeRef ? (
                  <span className="font-mono text-xs">{l.stripeRef}</span>
                ) : (
                  <span className="text-muted">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

