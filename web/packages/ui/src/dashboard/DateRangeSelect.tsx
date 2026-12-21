import { useCallback, useEffect, useState } from 'react';

import { ChipGroup } from '../form/ChipGroup';

import { type Period } from './PeriodSelect';

/** A report range: the last 7 / 30 / 90 days, or any start and end day (YYYY-MM-DD, inclusive). */
export type DateRange = { kind: 'preset'; days: Period } | { kind: 'custom'; from: string; to: string };

export const MAX_RANGE_DAYS = 366;

const DAY_MS = 86_400_000;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const PRESETS: readonly Period[] = ['7', '30', '90'];

const toDay = (d: Date) => d.toISOString().slice(0, 10);
const parse = (s: string) => new Date(`${s}T00:00:00Z`);

/** Today as YYYY-MM-DD (UTC, matching the server's day boundaries). */
export function today(now: Date = new Date()): string {
  return toDay(now);
}

/** Why a custom range can't be used, or null. Mirrors the server: end not in the future, start not after end, at most 366 days. */
export function rangeProblem(from: string, to: string, now: Date = new Date()): 'incomplete' | 'order' | 'future' | 'long' | null {
  if (!ISO.test(from) || !ISO.test(to) || Number.isNaN(parse(from).getTime()) || Number.isNaN(parse(to).getTime())) return 'incomplete';
  if (from > to) return 'order';
  if (to > today(now)) return 'future';
  if ((parse(to).getTime() - parse(from).getTime()) / DAY_MS + 1 > MAX_RANGE_DAYS) return 'long';
  return null;
}

const isRange = (v: unknown): v is DateRange => {
  if (!v || typeof v !== 'object') return false;
  const r = v as Record<string, unknown>;
  if (r.kind === 'preset') return typeof r.days === 'string' && (PRESETS as readonly string[]).includes(r.days);
  return r.kind === 'custom' && typeof r.from === 'string' && typeof r.to === 'string' && rangeProblem(r.from, r.to) === null;
};

/** The remembered range per viewer (localStorage, every access guarded). The first render uses the default so markup matches. */
export function useDateRange(storageKey: string, fallback: Period = '30'): [DateRange, (r: DateRange) => void] {
  const [range, setRange] = useState<DateRange>({ kind: 'preset', days: fallback });
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return;
      const saved: unknown = raw.startsWith('{') ? JSON.parse(raw) : { kind: 'preset', days: raw };
      if (isRange(saved)) setRange(saved);
    } catch {
      /* storage unavailable or unreadable: keep the default */
    }
  }, [storageKey]);
  const set = useCallback(
    (r: DateRange) => {
      setRange(r);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(r));
      } catch {
        /* not remembered */
      }
    },
    [storageKey]
  );
  return [range, set];
}

/** What the dashboard API call takes: the preset day count, or the custom dates. */
export function rangeQuery(r: DateRange): number | { from: string; to: string } {
  return r.kind === 'preset' ? Number(r.days) : { from: r.from, to: r.to };
}

export interface DateRangeSelectLabels {
  group: string;
  custom: string;
  from: string;
  to: string;
  apply: string;
  days: Record<Period, string>;
  problems: Record<'incomplete' | 'order' | 'future' | 'long', string>;
}

export interface DateRangeSelectProps {
  value: DateRange;
  onChange: (r: DateRange) => void;
  labels: DateRangeSelectLabels;
}

/** 7 / 30 / 90 days, or "Custom" with a start and end day. */
export function DateRangeSelect({ value, onChange, labels }: DateRangeSelectProps) {
  const [editing, setEditing] = useState(value.kind === 'custom');
  const [from, setFrom] = useState(value.kind === 'custom' ? value.from : toDay(new Date(Date.now() - 29 * DAY_MS)));
  const [to, setTo] = useState(value.kind === 'custom' ? value.to : today());
  useEffect(() => {
    if (value.kind === 'custom') {
      setEditing(true);
      setFrom(value.from);
      setTo(value.to);
    }
  }, [value]);
  const problem = rangeProblem(from, to);
  const chip = editing ? 'custom' : value.kind === 'preset' ? value.days : 'custom';
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
      <ChipGroup
        label={labels.group}
        value={chip}
        onChange={(v) => {
          if (v === 'custom') {
            setEditing(true);
            return;
          }
          setEditing(false);
          onChange({ kind: 'preset', days: v as Period });
        }}
        options={[...PRESETS.map((p) => ({ value: p as string, label: labels.days[p] })), { value: 'custom', label: labels.custom }]}
      />
      {editing ? (
        <form
          style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!problem) onChange({ kind: 'custom', from, to });
          }}
        >
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
            {labels.from}
            <input type="date" value={from} max={to || today()} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
            {labels.to}
            <input type="date" value={to} min={from} max={today()} onChange={(e) => setTo(e.target.value)} />
          </label>
          <button type="submit" disabled={problem !== null} style={{ fontSize: 13, padding: '4px 12px' }}>
            {labels.apply}
          </button>
          {problem && from && to ? (
            <span role="alert" style={{ fontSize: 12, flexBasis: '100%', textAlign: 'right' }}>
              {labels.problems[problem]}
            </span>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}
