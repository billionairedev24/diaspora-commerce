'use client';

import { sellerQueries } from '@afrotransact/api-client';
import { I18N_ENABLED, localeInfo } from '@afrotransact/i18n';
import { useI18n } from '@afrotransact/i18n/react';
import { cx } from '@afrotransact/ui';
import { type Icon } from '@phosphor-icons/react';
import { Bank, BellRinging, Calculator, FileText, MagnifyingGlass, MapPin, Package, ShieldCheck, Storefront, Translate, Truck, UsersThree } from '@phosphor-icons/react/ssr';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';

import { PageHeader } from '@/components/ui/PageHeader';
import { type MessageKey, useT } from '@/i18n/t';
import { sellerApi } from '@/lib/api';
import { useSeller } from '@/lib/session';
import {
  documentsStatus,
  locationsStatus,
  payoutsStatus,
  pickupStatus,
  type SettingsKey,
  type SettingsStatus,
  shippingStatus,
  visibleSections
} from '@/lib/settings-sections';

type SectionCopy = Extract<MessageKey, `sc.settings.${SettingsKey}.${'title' | 'description'}`>;

/** What each section is for, grouped the way a seller thinks: the store, selling and delivery, money, the account. */
const GROUPS: { key: 'store' | 'delivery' | 'money' | 'account'; sections: SettingsKey[] }[] = [
  { key: 'store', sections: ['business', 'store-page', 'locations'] },
  { key: 'delivery', sections: ['shipping', 'pickup'] },
  { key: 'money', sections: ['payouts', 'tax'] },
  { key: 'account', sections: ['team', 'notifications', 'documents', 'language'] }
];

const ICONS: Record<SettingsKey, Icon> = {
  business: Storefront, 'store-page': FileText, locations: MapPin, shipping: Truck, pickup: Package, payouts: Bank, tax: Calculator,
  team: UsersThree, notifications: BellRinging, documents: ShieldCheck, language: Translate
};

const TONE = { good: 'text-success', warn: 'text-warning', neutral: 'text-muted' } as const;

/** One status per section, from what the section's own page saves (never invented): undefined while loading or unavailable. */
function useStatuses(): Partial<Record<SettingsKey, SettingsStatus>> {
  const api = sellerApi();
  const { orgId, level, isProvider } = useSeller();
  const { locale } = useI18n();
  const canOrders = level('orders') !== null && !isProvider;
  const shipFrom = useQuery({ ...sellerQueries.shipFrom(api, orgId), enabled: canOrders });
  const compliance = useQuery({ ...sellerQueries.compliance(api, orgId), enabled: level('account-health') !== null || level('payouts') !== null });
  const team = useQuery({ ...sellerQueries.team(api, orgId), enabled: level('team') !== null });
  const page = useQuery({ ...sellerQueries.businessPage(api, orgId), enabled: level('team') !== null });
  const storePage = useQuery({ ...sellerQueries.storePage(api, orgId), enabled: level('team') !== null });
  const onboarding = useQuery({ ...sellerQueries.onboarding(api, orgId), enabled: level('payouts') !== null });
  const out: Partial<Record<SettingsKey, SettingsStatus>> = {
    notifications: { key: 'sc.settings.status.notifications', tone: 'neutral' },
    language: { key: 'sc.settings.status.language', vars: { language: localeInfo(locale).name }, tone: 'neutral' }
  };
  if (shipFrom.data) {
    out.locations = locationsStatus(shipFrom.data);
    out.pickup = pickupStatus(shipFrom.data);
    out.shipping = shippingStatus(shipFrom.data);
  }
  if (compliance.data) {
    out.payouts = payoutsStatus(compliance.data);
    out.documents = documentsStatus(compliance.data);
  }
  if (team.data) out.team = { key: 'sc.settings.status.team', vars: { count: team.data.members.filter((m) => m.status === 'ACTIVE').length }, tone: 'neutral' };
  if (page.data) out.business = page.data.description && page.data.logoUrl ? { key: 'sc.settings.status.businessDone', tone: 'good' } : { key: 'sc.settings.status.businessTodo', tone: 'warn' };
  if (storePage.data) {
    const sp = storePage.data;
    out['store-page'] = sp.isPublished ? (sp.hasUnpublishedChanges ? { key: 'sc.settings.status.storeChanges', tone: 'warn' } : { key: 'sc.settings.status.storePublished', tone: 'good' }) : { key: 'sc.settings.status.storeDraft', tone: 'neutral' };
  }
  const tax = onboarding.data?.form.details;
  if (tax) out.tax = tax.taxIdMasked ? { key: 'sc.settings.status.taxOnFile', vars: { type: tax.taxIdType ?? '', last: tax.taxIdMasked.slice(-4) }, tone: 'good' } : { key: 'sc.settings.status.taxMissing', tone: 'warn' };
  return out;
}

/** Settings home: sections grouped by what they change, each an icon, a title, one line and its status. Search filters them. */
export function SettingsLanding() {
  const t = useT();
  const { level, isProvider } = useSeller();
  const statuses = useStatuses();
  const sections = visibleSections(isProvider, level).filter((x) => I18N_ENABLED || x.key !== 'language');
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const matches = (key: SettingsKey) =>
    needle === '' || `${t(`sc.settings.${key}.title` as SectionCopy)} ${t(`sc.settings.${key}.description` as SectionCopy)}`.toLowerCase().includes(needle);
  const shown = GROUPS.map((g) => ({ g, items: sections.filter((s) => g.sections.includes(s.key) && matches(s.key)) })).filter((x) => x.items.length > 0);
  return (
    <>
      <PageHeader title={t('sc.settings.title')} description={t('sc.settings.description')} tour="page-settings" />
      <label className="flex h-11 w-full max-w-sm items-center gap-2 rounded-md border border-border-strong bg-surface px-3 text-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-text">
        <MagnifyingGlass size={18} aria-hidden />
        <span className="at-visually-hidden">{t('sc.settings.search')}</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('sc.settings.search')} className="min-w-0 flex-1 border-0 bg-transparent text-md text-text outline-none" />
      </label>
      <div className="flex flex-col gap-8" data-testid="settings-list" data-tour="settings-list">
        {shown.length === 0 ? <p className="m-0 text-muted">{t('sc.settings.searchNone')}</p> : null}
        {shown.map(({ g, items }) => (
          <section key={g.key} aria-labelledby={`settings-group-${g.key}`} className="flex flex-col gap-2">
            <h2 id={`settings-group-${g.key}`} className="m-0 text-xl">
              {t(`sc.settings.group.${g.key}` as MessageKey)}
            </h2>
            <ul className="m-0 grid list-none grid-cols-1 gap-x-7 gap-y-1 p-0 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((s) => {
                const st = statuses[s.key];
                const Glyph = ICONS[s.key];
                return (
                  <li key={s.key}>
                    <Link href={s.href} className="-mx-3 flex gap-3.5 rounded-lg px-3 py-3.5 text-text no-underline hover:bg-surface-hover hover:text-text hover:no-underline">
                      <span className="inline-flex size-10 flex-none items-center justify-center rounded-md border border-border bg-surface-muted text-link">
                        <Glyph size={20} aria-hidden />
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <strong className="text-md text-link">{t(`sc.settings.${s.key}.title` as SectionCopy)}</strong>
                        <span className="text-sm leading-normal text-muted">{t(`sc.settings.${s.key}.description` as SectionCopy)}</span>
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
