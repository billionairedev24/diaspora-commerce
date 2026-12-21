'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

import styles from './CommunityTable.module.css';

export const COMMUNITY_COOKIE = 'at_community';

export interface CommunityChip {
  key: string;
  label: string;
}

/**
 * "What's on your table this week?": the community choice, remembered in a first-party preference cookie (a year) so the
 * next visit opens on it. The server only ever matches the cookie against the live list of communities, so a tampered
 * value shows the everyday home page. Choosing "All" forgets it.
 */
export function CommunityChips({ chips, selected, allLabel, groupLabel }: { chips: CommunityChip[]; selected: string | null; allLabel: string; groupLabel: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const choose = (key: string | null) => {
    try {
      document.cookie = key
        ? `${COMMUNITY_COOKIE}=${encodeURIComponent(key)}; Max-Age=31536000; Path=/; SameSite=Lax`
        : `${COMMUNITY_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`;
    } catch {
      /* cookies blocked: the choice lasts for this page view only */
    }
    start(() => router.refresh());
  };
  return (
    <div role="group" aria-label={groupLabel} className={styles.chips} aria-busy={pending}>
      {chips.map((c) => (
        <button key={c.key} type="button" className={styles.chip} aria-pressed={selected === c.key} onClick={() => choose(c.key)}>
          {c.label}
        </button>
      ))}
      <button type="button" className={styles.chip} aria-pressed={selected === null} onClick={() => choose(null)}>
        {allLabel}
      </button>
    </div>
  );
}
