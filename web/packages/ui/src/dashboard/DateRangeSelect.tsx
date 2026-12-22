import { useCallback, useEffect, useRef, useState } from 'react';

import { CaretDown } from '../icons';
import { Popover } from '../overlay/Popover';
import styles from './DateRangeSelect.module.css';

/** The two quick picks; anything else is chosen with a start and end day. */
export type QuickRange = '7' | '30';

/** A report range: the last 7 / 30 days, or any start and end day (YYYY-MM-DD, inclusive). */
export type DateRange = { kind: 'preset'; days: QuickRange } | { kind: 'custom'; from: string; to: string };

export const MAX_RANGE_DAYS = 366;

const DAY_MS = 86_400_000;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const PRESETS: readonly QuickRange[] = ['7', '30'];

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
export function useDateRange(storageKey: string, fallback: QuickRange = '30'): [DateRange, (r: DateRange) => void] {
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
  close: string;
  days: Record<QuickRange, string>;
  problems: Record<'incomplete' | 'order' | 'future' | 'long', string>;
}

export interface DateRangeSelectProps {
  value: DateRange;
  onChange: (r: DateRange) => void;
  labels: DateRangeSelectLabels;
}

/** "1 Dec 2026 – 20 Dec 2026" in the page's language. */
function span(from: string, to: string): string {
  const lang = (typeof document !== 'undefined' && document.documentElement.lang) || undefined;
  const f = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return `${f.format(parse(from))} – ${f.format(parse(to))}`;
}

/** One button that says which range is shown; it opens two quick picks and a start and end day. */
export function DateRangeSelect({ value, onChange, labels }: DateRangeSelectProps) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const shown = value.kind === 'preset' ? labels.days[value.days] : span(value.from, value.to);
  const problem = rangeProblem(from, to);
  const show = () => {
    // The fields start on the range that is on screen.
    setFrom(value.kind === 'custom' ? value.from : toDay(new Date(Date.now() - (Number(value.days) - 1) * DAY_MS)));
    setTo(value.kind === 'custom' ? value.to : today());
    setOpen(true);
  };
  const pick = (r: DateRange) => {
    onChange(r);
    setOpen(false);
  };
  return (
    <>
      <button ref={anchor} type="button" className={styles.trigger} aria-haspopup="dialog" aria-expanded={open} aria-label={`${labels.group}: ${shown}`} onClick={show}>
        {shown}
        <CaretDown size={14} aria-hidden />
      </button>
      <Popover open={open} onOpenChange={setOpen} anchorRef={anchor} title={labels.group} width={340} closeLabel={labels.close}>
        <div className={styles.quick}>
          {PRESETS.map((p) => (
            <button key={p} type="button" className={styles.pick} aria-pressed={value.kind === 'preset' && value.days === p} onClick={() => pick({ kind: 'preset', days: p })}>
              {labels.days[p]}
            </button>
          ))}
        </div>
        <form
          className={styles.custom}
          aria-label={labels.custom}
          onSubmit={(e) => {
            e.preventDefault();
            if (!problem) pick({ kind: 'custom', from, to });
          }}
        >
          <p className={styles.heading}>{labels.custom}</p>
          <label className={styles.field}>
            {labels.from}
            <input type="date" value={from} max={to || today()} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <label className={styles.field}>
            {labels.to}
            <input type="date" value={to} min={from} max={today()} onChange={(e) => setTo(e.target.value)} />
          </label>
          {problem && from && to ? (
            <p role="alert" className={styles.problem}>
              {labels.problems[problem]}
            </p>
          ) : null}
          <button type="submit" className={styles.apply} disabled={problem !== null}>
            {labels.apply}
          </button>
        </form>
      </Popover>
    </>
  );
}
