'use client';

import { type Announcement } from '@afrotransact/api-client';
import { buttonClassName, CalendarStar, Storefront, Truck, X } from '@afrotransact/ui';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { useT } from '@/i18n/t';
import { browserApi } from '@/lib/api/browser';
import { siteQueries } from '@/lib/api/queries';

import styles from './AnnouncementBar.module.css';

const ICONS = { truck: Truck, 'calendar-star': CalendarStar, storefront: Storefront } as const;

/** Announcement bar driven by content placements; rotates every 6 s (paused on hover/focus and for reduced motion). */
export function AnnouncementBar() {
  const t = useT();
  const { data } = useQuery(siteQueries.home(browserApi()));
  const all = data?.announcements ?? [];
  const items = all.filter((a) => a.style === 'bar');
  const tickers = all.filter((a) => a.style === 'ticker');
  const popups = all.filter((a) => a.style === 'popup');
  const [idx, setIdx] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (items.length < 2 || paused) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setIdx((i) => i + 1), 6000);
    return () => clearInterval(id);
  }, [items.length, paused]);

  const extras = (
    <>
      {tickers.length > 0 && <AnnouncementTicker items={tickers} />}
      {popups.length > 0 && <AnnouncementPopup items={popups} />}
    </>
  );
  if (hidden || items.length === 0) return extras;
  const a = items[idx % items.length];
  if (!a) return extras;
  const Icon = ICONS[a.icon as keyof typeof ICONS] ?? Truck;
  return (
    <>
    <section
      className={`${styles.bar} ${styles[a.tone]}`}
      aria-label={t('announcement.label')}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <Icon className={styles.icon} aria-hidden />
      <span>{a.text}</span>
      {a.href.startsWith('/sell') ? (
        <a className={styles.cta} href={a.href}>
          {a.cta}
        </a>
      ) : (
        <Link className={styles.cta} href={a.href}>
          {a.cta}
        </Link>
      )}
      {items.length > 1 && <span className={styles.pos}>{t('announcement.position', { n: (idx % items.length) + 1, total: items.length })}</span>}
      <button type="button" className={styles.dismiss} onClick={() => setHidden(true)} aria-label={t('announcement.dismiss')}>
        <X aria-hidden />
      </button>
    </section>
    {extras}
    </>
  );
}

/** A ticker: the messages scroll across the page; it pauses on hover and focus, and does not move for reduced motion (the messages wrap instead). */
function AnnouncementTicker({ items }: { items: Announcement[] }) {
  const t = useT();
  const tone = items[0]?.tone ?? 'ink';
  const line = (suffix: string) =>
    items.map((a) => (
      <span key={`${a.id}${suffix}`} className={styles.tickerItem}>
        {a.text}{' '}
        {a.cta ? (
          <Link className={styles.cta} href={a.href}>
            {a.cta}
          </Link>
        ) : null}
      </span>
    ));
  return (
    <section className={`${styles.ticker} ${styles[tone]}`} aria-label={t('announcement.label')}>
      <div className={styles.tickerTrack}>
        <div className={styles.tickerRun}>{line('a')}</div>
        <div className={styles.tickerRun} aria-hidden>
          {line('b')}
        </div>
      </div>
    </section>
  );
}

const POPUP_DELAY_MS = 3000;

/** What the browser remembers about one popup: when it was last shown, and whether the shopper asked never to see it again. */
export function popupKey(id: string, what: 'seen' | 'stop') {
  return `at.popup.${what}.${id}`;
}

export function popupDue(a: Announcement, now: number): boolean {
  try {
    if (localStorage.getItem(popupKey(a.id, 'stop'))) return false;
    if (a.everyMinutes === 0) return !sessionStorage.getItem(popupKey(a.id, 'seen'));
    const last = Number(localStorage.getItem(popupKey(a.id, 'seen')) ?? '0');
    return now - last >= a.everyMinutes * 60_000;
  } catch {
    return a.everyMinutes === 0 ? true : false;
  }
}

/**
 * A popup announcement. It shows a few seconds after the page opens and comes back every `everyMinutes` (set by staff, stored with the
 * announcement) until the shopper presses "Don't show again"; closing it only hides it until the next interval. Never over the checkout.
 */
function AnnouncementPopup({ items }: { items: Announcement[] }) {
  const t = useT();
  const pathname = usePathname() ?? '';
  const [current, setCurrent] = useState<Announcement | null>(null);
  const blocked = pathname.startsWith('/checkout');
  useEffect(() => {
    if (blocked) return;
    const check = () => {
      if (current) return;
      const due = items.find((a) => popupDue(a, Date.now()));
      if (due) setCurrent(due);
    };
    const first = setTimeout(check, POPUP_DELAY_MS);
    const again = setInterval(check, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [items, current, blocked]);
  useEffect(() => {
    if (!current) return;
    try {
      localStorage.setItem(popupKey(current.id, 'seen'), String(Date.now()));
      sessionStorage.setItem(popupKey(current.id, 'seen'), '1');
    } catch {
      /* storage blocked: it shows again at the next check, never loops faster than the interval */
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setCurrent(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current]);
  if (!current || blocked) return null;
  const stop = () => {
    try {
      localStorage.setItem(popupKey(current.id, 'stop'), '1');
    } catch {
      /* ignore */
    }
    setCurrent(null);
  };
  return (
    <div className={styles.popupScrim} role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setCurrent(null)} data-testid="announcement-popup">
      <div className={styles.popup} role="dialog" aria-modal="true" aria-label={t('announcement.label')}>
        <button type="button" className={styles.popupClose} onClick={() => setCurrent(null)} aria-label={t('announcement.dismiss')}>
          <X aria-hidden />
        </button>
        <p className={styles.popupText}>{current.text}</p>
        <div className={styles.popupActions}>
          {current.cta ? (
            <Link className={buttonClassName({})} href={current.href} onClick={() => setCurrent(null)}>
              {current.cta}
            </Link>
          ) : null}
          <button type="button" className={styles.popupStop} onClick={stop} data-testid="announcement-popup-stop">
            {t('announcement.stop')}
          </button>
        </div>
      </div>
    </div>
  );
}
