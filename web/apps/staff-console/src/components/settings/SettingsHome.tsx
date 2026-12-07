'use client';

import { staffAccessQueries, staffAiSpendQueries, staffMarketQueries, staffTaxQueries, usdTextFromMicros } from '@afrotransact/api-client';
import { localeInfo } from '@afrotransact/i18n';
import { useI18n } from '@afrotransact/i18n/react';
import { cx } from '@afrotransact/ui';
import { type Icon } from '@phosphor-icons/react';
import {
  Bank,
  BellRinging,
  Calculator,
  ClipboardText,
  Coins,
  CreditCard,
  FileText,
  Gear,
  Gift,
  GlobeHemisphereWest,
  ImagesSquare,
  Key,
  ListMagnifyingGlass,
  MagnifyingGlass,
  Path,
  Percent,
  Receipt,
  ShareNetwork,
  ShieldCheck,
  Sparkle,
  Star,
  Translate,
  Truck,
  UsersThree
} from '@phosphor-icons/react/ssr';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';

import { PageHeader } from '@/components/ui/PageHeader';
import { type MessageKey, useT } from '@/i18n/t';
import { staffApi } from '@/lib/api';
import { useFeatures } from '@/lib/runtime-config';
import { useStaff } from '@/lib/session';
import { canEditSection, levelOn, SETTINGS_GROUPS, type SettingsKey, type SettingsSection, type SettingsStatus, visibleSections } from '@/lib/settings-sections';

/** The icon of each section: one glyph, so the hub reads at a glance. */
const ICONS: Record<SettingsKey, Icon> = {
  staff: UsersThree, access: Key, security: ShieldCheck, 'sign-in': ShareNetwork, audit: ListMagnifyingGlass,
  markets: GlobeHemisphereWest, language: Translate, notifications: BellRinging, 'published-pages': FileText, general: Gear, ai: Sparkle,
  'picture-rules': ImagesSquare, 'application-review': ClipboardText, payments: Bank, credit: Gift, membership: Star, referrals: ShareNetwork,
  fees: Percent, shipping: Truck, 'delivery-fees': Path, 'run-economics': Calculator, 'exchange-rates': Coins, plans: CreditCard, 'tax-review': Receipt
};

const TONE = { good: 'text-success', warn: 'text-warning', neutral: 'text-muted' } as const;

/** One status per section, from saved state only (never invented): undefined while loading, unavailable, or when there is nothing to say. */
function useStatuses(sections: SettingsSection[]): Partial<Record<SettingsKey, SettingsStatus>> {
  const api = staffApi();
  const { session } = useStaff();
  const { locale } = useI18n();
  const has = (k: SettingsKey) => sections.some((s) => s.key === k);
  const roles = useQuery({ ...staffAccessQueries.roles(api.access, 'platform'), enabled: has('access') });
  const countries = useQuery({ ...staffMarketQueries.countries(api.markets), enabled: has('markets') });
  const review = useQuery({ ...staffTaxQueries.reviewSettings(api.tax), enabled: has('tax-review') });
  const aiCap = useQuery({ ...staffAiSpendQueries.cap(api.aiSpend), enabled: has('ai') });
  const out: Partial<Record<SettingsKey, SettingsStatus>> = {};
  if (has('language')) out.language = { key: 'st.sx.status.language', vars: { language: localeInfo(locale).name }, tone: 'neutral' };
  // the cap in force, read from the AI service (never a number typed here); nothing is said while it loads or cannot be read
  if (aiCap.data) out.ai = aiCap.data.capMicros === 0 ? { key: 'st.sx.status.aiOff', tone: 'warn' } : { key: 'st.sx.status.ai', vars: { amount: usdTextFromMicros(aiCap.data.capMicros) }, tone: 'neutral' };
  if (roles.data) out.access = { key: 'st.sx.status.access', vars: { count: roles.data.items.length }, tone: 'neutral' };
  if (countries.data) {
    const live = countries.data.items.filter((c) => c.status === 'LIVE').length;
    out.markets = live === 0 ? { key: 'st.sx.status.marketsNone', tone: 'warn' } : { key: 'st.sx.status.markets', vars: { count: live }, tone: 'good' };
  }
  if (review.data) out['tax-review'] = review.data.mode === 'RISK_BASED' ? { key: 'st.sx.status.taxRisk', tone: 'neutral' } : { key: 'st.sx.status.taxAll', tone: 'neutral' };
  // Everything else says whether the staff member can only look.
  sections.forEach((s) => {
    if (out[s.key] === undefined && s.own && !canEditSection(session, s) && levelOn(session, s) !== null) out[s.key] = { key: 'st.sx.status.viewOnly', tone: 'neutral' };
  });
  return out;
}

/** Settings home: sections grouped by what they change, each an icon, a title and one line, with its status. Search filters them all. */
export function SettingsHome() {
  const t = useT();
  const { session } = useStaff();
  const launched = useFeatures();
  // Credit and exchange rates are not launched, so their settings are not listed either.
  const sections = visibleSections(session).filter((x) => (x.key !== 'credit' || launched.credit) && (x.key !== 'exchange-rates' || launched.exchangeRates));
  const statuses = useStatuses(sections);
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const matches = (s: SettingsSection) =>
    needle === '' || `${t(`st.sx.${s.key}.title` as MessageKey)} ${t(`st.sx.${s.key}.description` as MessageKey)}`.toLowerCase().includes(needle);
  const shown = SETTINGS_GROUPS.map((g) => ({ g, items: sections.filter((s) => s.group === g.key && matches(s)) })).filter((x) => x.items.length > 0);
  return (
    <>
      <PageHeader title={t('st.sx.title')} description={t('st.sx.description')} tour="settings-hub" />
      <label className="flex h-11 w-full max-w-sm items-center gap-2 rounded-md border border-border-strong bg-surface px-3 text-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-text">
        <MagnifyingGlass size={18} aria-hidden />
        <span className="at-visually-hidden">{t('st.sx.search')}</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('st.sx.search')} className="min-w-0 flex-1 border-0 bg-transparent text-md text-text outline-none" />
      </label>
      <div className="flex flex-col gap-8" data-testid="settings-list" data-tour="settings-list">
        {shown.length === 0 ? <p className="m-0 text-muted">{t('st.sx.searchNone')}</p> : null}
        {shown.map(({ g, items }) => (
          <section key={g.key} aria-labelledby={`settings-group-${g.key}`} className="flex flex-col gap-2">
            <h2 id={`settings-group-${g.key}`} className="m-0 text-xl">
              {t(g.labelKey)}
            </h2>
            <ul className="m-0 grid list-none grid-cols-1 gap-x-7 gap-y-1 p-0 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((s) => {
                const st = statuses[s.key];
                const Glyph = ICONS[s.key];
                return (
                  <li key={s.key}>
                    <Link
                      href={s.href}
                      data-tour={`settings-card-${s.key}`}
                      data-testid={`settings-row-${s.key}`}
                      className="-mx-3 flex gap-3.5 rounded-lg px-3 py-3.5 text-text no-underline hover:bg-surface-hover hover:text-text hover:no-underline"
                    >
                      <span className="inline-flex size-10 flex-none items-center justify-center rounded-md border border-border bg-surface-muted text-link">
                        <Glyph size={20} aria-hidden />
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <strong className="text-md text-link">{t(`st.sx.${s.key}.title` as MessageKey)}</strong>
                        <span className="text-sm leading-normal text-muted">{t(`st.sx.${s.key}.description` as MessageKey)}</span>
                        {st ? (
                          <span className={cx('text-sm font-semibold', TONE[st.tone])} data-testid={`settings-status-${s.key}`}>
                            {t(st.key, st.vars)}
                          </span>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
