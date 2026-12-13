/* Popup announcements: they come back at the interval staff set until the shopper stops them. */
import { type Announcement } from '@afrotransact/api-client';
import { beforeEach, describe, expect, it } from 'vitest';

import { popupDue, popupKey } from '@/components/shell/AnnouncementBar';

const popup = (everyMinutes: number): Announcement => ({ id: 'plc_pop', tone: 'ink', icon: '', text: 'Free delivery this weekend', cta: 'Shop', href: '/s', style: 'popup', everyMinutes });

describe('popup announcements', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('shows on a first visit, then waits for the interval, then shows again', () => {
    const a = popup(30);
    const t0 = 1_000_000_000_000;
    expect(popupDue(a, t0)).toBe(true);
    localStorage.setItem(popupKey(a.id, 'seen'), String(t0));
    expect(popupDue(a, t0 + 29 * 60_000)).toBe(false);
    expect(popupDue(a, t0 + 30 * 60_000)).toBe(true);
  });

  it('never comes back once the shopper stopped it', () => {
    const a = popup(1);
    localStorage.setItem(popupKey(a.id, 'stop'), '1');
    expect(popupDue(a, Date.now() + 10 * 60_000 * 60)).toBe(false);
  });

  it('every 0 minutes means once per visit', () => {
    const a = popup(0);
    expect(popupDue(a, Date.now())).toBe(true);
    sessionStorage.setItem(popupKey(a.id, 'seen'), '1');
    expect(popupDue(a, Date.now() + 99 * 60_000)).toBe(false);
  });
});
