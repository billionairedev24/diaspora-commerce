'use client';

import { type StaffModuleKey } from '@afrotransact/api-client';
import { Tabs } from '@afrotransact/ui';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { LedgerView } from '@/components/ledger/LedgerView';
import { PublishedPagesView } from '@/components/pages/PublishedPagesView';
import { ResourceTable } from '@/components/resources/ResourceTable';
import { useT } from '@/i18n/t';
import { MODULE_TABLES } from '@/lib/modules';
import { useFeatures } from '@/lib/runtime-config';
import { useStaff } from '@/lib/session';

import { ModulePage } from './ModulePage';
import { OrderSummary } from './OrderSummary';

/** A module page: one server-driven table, or tabs when the module has several (claims and returns, people and roles…). */
export function ModuleView({ module }: { module: StaffModuleKey }) {
  const t = useT();
  const launched = useFeatures();
  const { hasPermission, session } = useStaff();
  // Payouts & ledger opens on the ledger for staff who may read it (payments:read); the other tabs are the exception queues.
  const ledgerTab = module === 'payouts' && hasPermission('payments:read');
  // A tab of a feature that is not launched or restricted to another role is not shown.
  const tables = (MODULE_TABLES[module] ?? []).filter(
    (x) => (!x.feature || launched[x.feature]) && (!x.roles || x.roles.some((role) => session.roles.some((sr) => sr.key === role)))
  );
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  // Site content & legal opens on the index of every public page; its other tables are the records behind them.
  const pagesTab = module === 'siteCfg';
  const fallbackTab = pagesTab ? 'published-pages' : ledgerTab ? 'ledger' : (tables[0]?.resource ?? '');
  const requestedTab = params.get('tab');
  const validTab =
    requestedTab &&
    ((requestedTab === 'published-pages' && pagesTab) ||
      (requestedTab === 'ledger' && ledgerTab) ||
      tables.some((table) => table.resource === requestedTab));
  const tab = validTab ? requestedTab : fallbackTab;
  const only = tables.length === 1 && !ledgerTab ? tables[0] : undefined;
  return (
    <ModulePage module={module}>
      {module === 'orders' ? <OrderSummary /> : null}
      {only ? (
        <ResourceTable resource={only.resource} statusFilter={only.statusFilter} defaultStatus={only.defaultStatus} fixedStatus={only.fixedStatus} />
      ) : (
        <Tabs
          label={t('st.moduleView.tables')}
          value={tab}
          onValueChange={(v) => router.replace(`${pathname}?${new URLSearchParams([...params.entries()].filter(([k]) => k === 'section').concat([['tab', v]])).toString()}`, { scroll: false })}
          items={[...(pagesTab ? [{ value: 'published-pages', label: t('st.settings.pages.label'), content: <PublishedPagesView /> }] : []), ...(ledgerTab ? [{ value: 'ledger', label: 'Ledger', content: <LedgerView /> }] : []), ...tables.map((table) => ({ value: table.resource, label: table.labelKey ? t(table.labelKey) : table.label, content: <ResourceTable resource={table.resource} urlPrefix={table.resource} statusFilter={table.statusFilter} fixedStatus={table.fixedStatus} /> }))]}
        />
      )}
    </ModulePage>
  );
}
