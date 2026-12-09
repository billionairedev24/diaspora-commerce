'use client';

import { CaretRight } from '@phosphor-icons/react/ssr';
import { type ReactNode } from 'react';

import { useT } from '../../../i18n/t';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Required items still open inside: the group is open and says how many. */
  missing: number;
  children: ReactNode;
}

/**
 * Everything after the three essentials (product, photos, price) lives in one folded group, like Amazon's "show required only":
 * it opens by itself when something required is still missing inside it, and stays closed for an optional-only category.
 */
export function MoreDetails({ open, onOpenChange, missing, children }: Props) {
  const t = useT();
  return (
    <details id="pf-more" open={open} onToggle={(e) => onOpenChange(e.currentTarget.open)} className="group border-t border-border pt-5">
      <summary className="flex min-h-11 cursor-pointer list-none items-start gap-3 [&::-webkit-details-marker]:hidden">
        <CaretRight size={18} aria-hidden className="mt-1 flex-none transition-transform group-open:rotate-90" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-display text-lg font-semibold">{t('sc.pf.more.title')}</span>
          <span className="text-sm text-muted">{t('sc.pf.more.hint')}</span>
        </span>
        <span
          className={missing ? 'flex-none rounded-pill bg-warning-bg px-2 py-0.5 text-xs font-semibold text-warning' : 'flex-none rounded-pill bg-surface-sunken px-2 py-0.5 text-xs font-semibold text-muted'}
          data-testid="more-state"
        >
          {missing ? t('sc.pf.nav.todo', { count: missing }) : t('sc.pf.more.optional')}
        </span>
      </summary>
      <div className="mt-2 flex flex-col gap-0">{children}</div>
    </details>
  );
}
