/* Display formatting (amounts are minor units). Formats follow the back office's active language: Providers sets the
   Intl tag from the locale (en-US, fr-FR, es-US, ar, yo-NG) before any page renders. Back-office data loads in the
   browser after the session check, so these run client side. */

import { BUSINESS_TIME_ZONE, formatDateParts, type FormatPreferences, numberTag, validZone } from '@afrotransact/i18n';

let tag = 'en-US';
let prefs: FormatPreferences = {};

/** Called by Providers with the active locale's Intl tag. */
export function setFormatLocale(next: string): void {
  tag = next;
}

/** My account › Preferences: time zone, date order and number style (applied by the shell once they load). */
export function setFormatPreferences(next: FormatPreferences): void {
  prefs = next;
}

const numTag = () => numberTag(prefs.numberFormat, tag);
const zoned = (o: Intl.DateTimeFormatOptions): Intl.DateTimeFormatOptions => {
  return { ...o, timeZone: validZone(prefs.timeZone) ?? BUSINESS_TIME_ZONE };
};
const dateText = (d: Date, o: Intl.DateTimeFormatOptions) => formatDateParts(d, tag, zoned(o), prefs.dateFormat ?? 'AUTO');

/** Amounts are minor units of their currency: 2 digits for USD, MXN and NGN, none for XOF. */
export function money(minor: number, currency = 'USD'): string {
  // Dollars read as "$"; every other currency by its code ("MXN 120.00"), so pesos are never mistaken for dollars.
  const format = new Intl.NumberFormat(numTag(), { style: 'currency', currency, currencyDisplay: currency === 'USD' ? 'symbol' : 'code' });
  return format.format(minor / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2));
}

/** Major units of a currency typed by people ("120.50") → minor units of that currency; NaN when not an amount. */
export function toMinorIn(v: string, currency: string): number {
  const digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const t = v.trim();
  if (!/^\d+(\.\d+)?$/.test(t)) return Number.NaN;
  const [whole = '0', fraction = ''] = t.split('.');
  if (fraction.length > digits) return Number.NaN;
  return Number(whole) * 10 ** digits + Number(fraction.padEnd(digits, '0') || '0');
}

export function dollars(major: number): string {
  return new Intl.NumberFormat(numTag(), { style: 'currency', currency: 'USD', maximumFractionDigits: major % 1 ? 2 : 0 }).format(major);
}

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return dateText(d, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function dateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return dateText(d, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function percent(rate: number): string {
  return `${(rate * 100).toLocaleString(numTag(), { maximumFractionDigits: 3 })} %`;
}

/** A whole number with the active locale's separators (searches, clicks). */
export function count(n: number): string {
  return new Intl.NumberFormat(numTag(), { maximumFractionDigits: 0 }).format(n);
}

/** A 0–1 share as a percentage with at most one decimal ("12.5%"; shares under 0.1% read "<0.1%"). */
export function share(rate: number): string {
  const f = new Intl.NumberFormat(numTag(), { style: 'percent', maximumFractionDigits: 1 });
  return rate > 0 && rate < 0.001 ? `<${f.format(0.001)}` : f.format(rate);
}

/** "AWAITING_FINAL_APPROVAL" → "Awaiting final approval". */
export function humanize(s: string): string {
  const t = s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase().trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Dollars typed by people ("24.99") → minor units; NaN when not a price. */
export function toMinor(v: string): number {
  const n = Number(v.replace(/[$,\s]/g, ''));
  return Number.isFinite(n) && v.trim() !== '' ? Math.round(n * 100) : Number.NaN;
}

/** ISO date-time → the value of a datetime-local input (local time). */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** A fresh Idempotency-Key for one user action. */
export function idempotencyKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** How long a case has waited, from seconds: "12 min", "3 h", "2 days". */
export function duration(seconds: number): string {
  if (seconds < 60) return '<1 min';
  if (seconds < 3_600) return `${Math.floor(seconds / 60)} min`;
  if (seconds < 48 * 3_600) return `${Math.floor(seconds / 3_600)} h`;
  return `${Math.floor(seconds / 86_400)} days`;
}
