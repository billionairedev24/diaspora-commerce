'use client';

import { type LedgerLine, type LedgerSummary, staffQueries } from '@afrotransact/api-client';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Fragment, useState } from 'react';

import { staffApi } from '@/lib/api';
import { dateTime, money } from '@/lib/format';

/** What the four cards and the chart say, worked out from the statement. Every figure is in minor units. */
export function split(d: LedgerSummary) {
  const c = d.collected;
  const sum = (f: (a: LedgerSummary['collected']['allocation'][number]) => boolean) => c.allocation.filter(f).reduce((n, a) => n + a.amountMinor, 0);
  const sellers = sum((a) => a.group === 'others' && a.code === '2000');
  const tax = sum((a) => a.group === 'others' && a.code === '2100');
  const otherHeld = sum((a) => a.group === 'others') - sellers - tax;
  // Stripe's fees that AfroTransact bore itself come out of what it earned.
  const ownFees = d.costs.filter((r) => r.code === '5000').reduce((n, r) => n + r.netMinor, 0);
  const ours = sum((a) => a.group === 'earned' || a.group === 'delivery') - ownFees;
  const fees = sum((a) => a.group === 'fees') + ownFees;
  const held = d.heldForOthers.find((r) => r.code === '2000');
  return { sellers, tax, otherHeld, ours, fees, ownFees, sellersSent: held?.debitsMinor ?? 0, sellersToSend: held?.netMinor ?? 0 };
}

const COLOURS = { sellers: 'var(--at-color-info)', ours: 'var(--at-color-success)', fees: 'var(--at-color-text-muted)', tax: 'var(--at-color-warning)', otherHeld: 'var(--at-color-surface-brand)' } as const;

/** A tilted, extruded ring. The legend beside it carries the exact figures: a tilted chart only gives the impression. */
function Ring3d({ parts, label }: { parts: { key: string; value: number; colour: string }[]; label: string }) {
  const total = parts.reduce((n, p) => n + p.value, 0);
  if (total <= 0) return null;
  const [cx, cy, rx, ry, inner, depth] = [150, 90, 130, 70, 0.55, 22];
  const at = (a: number, k: number, dy = 0) => `${(cx + rx * k * Math.cos(a)).toFixed(2)},${(cy + ry * k * Math.sin(a) + dy).toFixed(2)}`;
  let from = -Math.PI / 2;
  const slices = parts.filter((p) => p.value > 0).map((p) => {
    const sweep = Math.min((p.value / total) * Math.PI * 2, Math.PI * 2 - 0.001);
    const to = from + sweep;
    const big = sweep > Math.PI ? 1 : 0;
    const top = `M${at(from, 1)} A${rx},${ry} 0 ${big} 1 ${at(to, 1)} L${at(to, inner)} A${rx * inner},${ry * inner} 0 ${big} 0 ${at(from, inner)} Z`;
    // The outer wall is only seen on the near half of the ring.
    const a = Math.max(from, 0);
    const b = Math.min(to, Math.PI);
    const wall = b > a ? `M${at(a, 1)} A${rx},${ry} 0 0 1 ${at(b, 1)} L${at(b, 1, depth)} A${rx},${ry} 0 0 0 ${at(a, 1, depth)} Z` : '';
    from = to;
    return { ...p, top, wall };
  });
  return (
    <svg viewBox="0 0 300 190" role="img" aria-label={label} className="w-full max-w-sm">
      {slices.map((s) => (s.wall ? <path key={`w-${s.key}`} d={s.wall} fill={s.colour} style={{ filter: 'brightness(0.72)' }} /> : null))}
      {slices.map((s) => <path key={s.key} d={s.top} fill={s.colour} stroke="var(--at-color-surface)" strokeWidth="1.5" />)}
    </svg>
  );
}

export function MoneyOverview({ d, sellersLabel }: { d: LedgerSummary; sellersLabel: string }) {
  const c = d.collected;
  const s = split(d);
  const m = (v: number) => money(v, c.currency);
  const balanced = c.differenceMinor === 0;
  const parts = [
    { key: 'sellers', name: sellersLabel, value: s.sellers },
    { key: 'ours', name: 'AfroTransact', value: s.ours },
    { key: 'fees', name: 'Stripe fees', value: s.fees },
    { key: 'tax', name: 'Sales tax', value: s.tax },
    { key: 'otherHeld', name: 'Held for customers and gift cards', value: s.otherHeld }
  ] as const;
  const card = 'flex flex-col gap-0.5 rounded-lg border border-border p-4';
  return (
    <section aria-label="What customers paid" className="flex flex-col gap-4" data-testid="ledger-collected">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className={card}>
          <span className="text-sm text-muted">Customers paid</span>
          <strong className="text-3xl tabular-nums" data-testid="ledger-gross">{m(c.grossMinor)}</strong>
          <span className="text-xs text-muted">Card payments, gift cards and memberships, before refunds</span>
        </div>
        <div className={card}>
          <span className="text-sm text-muted">AfroTransact kept</span>
          <strong className="text-3xl tabular-nums">{m(s.ours)}</strong>
          <span className="text-xs text-muted">After our own Stripe fees of {m(s.ownFees)}</span>
        </div>
        <div className={card}>
          <span className="text-sm text-muted">{sellersLabel}’ share</span>
          <strong className="text-3xl tabular-nums">{m(s.sellers)}</strong>
          <span className="text-xs text-muted">{m(s.sellersSent)} sent · {m(s.sellersToSend)} still to send</span>
        </div>
        <div className={card}>
          <span className="text-sm text-muted">Sales tax to hand over</span>
          <strong className="text-3xl tabular-nums">{m(s.tax)}</strong>
          <span className="text-xs text-muted">Not our money</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-6 rounded-lg border border-border p-4">
        <Ring3d parts={parts.map((p) => ({ key: p.key, value: p.value, colour: COLOURS[p.key] }))} label="Where the money went" />
        <ul className="m-0 flex min-w-56 flex-1 list-none flex-col gap-1.5 p-0 text-sm">
          {parts.filter((p) => p.value !== 0).map((p) => (
            <li key={p.key} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2"><span aria-hidden className="size-2.5 rounded-sm" style={{ background: COLOURS[p.key] }} />{p.name}</span>
              <span className="tabular-nums" data-testid={p.key === 'fees' ? 'ledger-fees' : undefined}>{m(p.value)}</span>
            </li>
          ))}
          <li className="flex justify-between gap-3 border-t border-border pt-1.5 font-bold"><span>Total</span><span className="tabular-nums">{m(c.allocatedMinor)}</span></li>
          <li className={`text-xs font-semibold ${balanced ? 'text-success' : 'text-danger'}`} role={balanced ? 'status' : 'alert'} data-testid="ledger-check">
            {balanced ? 'Both sides add up exactly: difference $0.00.' : `The two sides differ by ${m(c.differenceMinor)}. Do not rely on these figures; tell the developer.`}
          </li>
        </ul>
      </div>
      {c.otherCurrencies ? <p className="m-0 text-xs text-muted">Money in another currency is not counted here.</p> : null}
    </section>
  );
}

/** Payout requests waiting for a person, with the way to them. */
export function Waiting() {
  const api = staffApi();
  const q = useQuery({ ...staffQueries.page(api, 'payouts', { status: 'REQUESTED', size: 1, page: 0 }), retry: false });
  const n = q.data?.total;
  return (
    <section aria-label="Waiting for you" className="flex flex-wrap gap-3 text-sm">
      <Link className="flex items-center gap-3 rounded-lg border border-border px-4 py-3 text-link" href="/payouts?tab=payouts">
        Payout requests to approve
        {n != null ? <span className="rounded-pill bg-gold-500 px-2 font-bold text-ink-1000">{n}</span> : null}
      </Link>
      <Link className="rounded-lg border border-border px-4 py-3 text-link" href="/orders">
        Orders paid by card are only charged when collected: see orders
      </Link>
    </section>
  );
}

export interface Movement {
  journalId: string;
  occurredAt: string;
  type: string;
  description: string;
  orderNumber: string;
  orderHref: string;
  stripeRef: string;
  stripeUrl: string;
  stores: string[];
  lines: LedgerLine[];
}

/** One journal entry as four plain figures; null when this page of lines holds only part of the entry. */
export function figures(lines: LedgerLine[]) {
  const debits = lines.reduce((n, l) => n + l.debitMinor, 0);
  const credits = lines.reduce((n, l) => n + l.creditMinor, 0);
  if (debits !== credits) return null;
  const net = (match: (code: string) => boolean) => lines.filter((l) => match(l.accountCode)).reduce((n, l) => n + l.creditMinor - l.debitMinor, 0);
  const fee = -net((code) => code === '5000');
  return { amount: debits, seller: net((code) => code === '2000'), keep: net((code) => code.startsWith('4')) - fee, fee };
}

export function Movements({ entries }: { entries: Movement[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const th = 'px-2 py-2 font-semibold';
  const td = 'px-2 py-2.5 align-top';
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[60rem] border-collapse text-sm">
        <thead>
          <tr className="bg-surface-sunken text-left text-muted">
            <th scope="col" className={th}>When</th>
            <th scope="col" className={th}>What</th>
            <th scope="col" className={th}>Store</th>
            <th scope="col" className={th}>Order</th>
            <th scope="col" className={`${th} text-right`}>Amount</th>
            <th scope="col" className={`${th} text-right`}>Seller</th>
            <th scope="col" className={`${th} text-right`}>We keep</th>
            <th scope="col" className={`${th} text-right`}>Stripe fee</th>
            <th scope="col" className={th}>Stripe record</th>
            <th scope="col" className={th}><span className="at-visually-hidden">Accounting lines</span></th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => {
            const f = figures(e.lines);
            const currency = e.lines[0]?.currency ?? 'USD';
            const show = (v: number | undefined) => (v === undefined ? '—' : money(v, currency));
            const isOpen = open === e.journalId;
            return (
              <Fragment key={e.journalId}>
                <tr className="border-t border-border" data-testid="ledger-entry">
                  <td className={td}>{dateTime(e.occurredAt)}</td>
                  <td className={td}>{e.type}</td>
                  <td className={td}>{e.stores.join(', ') || '—'}</td>
                  <td className={td}>{e.orderHref ? <Link className="text-link" href={e.orderHref}>{e.orderNumber}</Link> : '—'}</td>
                  <td className={`${td} text-right tabular-nums`}>{show(f?.amount)}</td>
                  <td className={`${td} text-right tabular-nums`}>{show(f?.seller)}</td>
                  <td className={`${td} text-right tabular-nums`}>{show(f?.keep)}</td>
                  <td className={`${td} text-right tabular-nums`}>{show(f?.fee)}</td>
                  <td className={td}>
                    {e.stripeUrl ? (
                      <a className="text-link" href={e.stripeUrl} target="_blank" rel="noreferrer noopener">
                        <span className="font-mono text-xs break-all">{e.stripeRef}</span>
                        <span className="at-visually-hidden"> (opens in the Stripe dashboard)</span>
                      </a>
                    ) : <span className="font-mono text-xs break-all">{e.stripeRef || '—'}</span>}
                  </td>
                  <td className={td}>
                    <button type="button" className="text-link" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : e.journalId)}>
                      {isOpen ? 'Hide lines' : 'Lines'}
                    </button>
                  </td>
                </tr>
                {isOpen ? (
                  <tr className="border-t border-border bg-surface-sunken">
                    <td colSpan={10} className="px-4 py-2">
                      {e.lines.map((l, i) => (
                        <div key={`${l.accountCode}-${i}`} className="flex justify-between gap-4 py-0.5">
                          <span>{l.account} <span className="font-mono text-xs text-muted">{l.accountCode}</span></span>
                          <span className="tabular-nums">{l.debitMinor ? `Debit ${money(l.debitMinor, l.currency)}` : `Credit ${money(l.creditMinor, l.currency)}`}</span>
                        </div>
                      ))}
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
