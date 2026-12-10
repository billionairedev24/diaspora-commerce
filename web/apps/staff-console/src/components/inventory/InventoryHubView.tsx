'use client';

import { Tabs } from '@afrotransact/ui';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { ModulePage } from '@/components/module/ModulePage';

import { CountsPanel } from './CountsPanel';
import { ExpiryPanel } from './ExpiryPanel';
import { FlowPanel } from './FlowPanel';
import { InboundPanel } from './InboundPanel';
import { MovementsPanel } from './MovementsPanel';
import { OverviewPanel } from './OverviewPanel';
import { OwnProductsPanel } from './OwnProductsPanel';
import { ReceivingPanel } from './ReceivingPanel';
import { StockPanel } from './StockPanel';

/** AfroTransact's own stock only: sellers keep theirs. Three tabs; counts, expiry and movements are views of Stock, receiving a view of Inbound. */
const TABS = [
  ['own', 'Products'],
  ['stock', 'Stock'],
  ['inbound', 'Inbound']
] as const;

const STOCK_VIEWS = [['lots', 'Stock & lots'], ['counts', 'Cycle counts'], ['expiry', 'Expiry'], ['movements', 'Movements']] as const;
const INBOUND_VIEWS = [['shipments', 'Inbound shipments'], ['receiving', 'Receiving']] as const;
/** Old links (`?tab=receiving`, `?tab=counts` ...) land on the right view of the new tabs. */
const LEGACY: Record<string, [string, string]> = {
  receiving: ['inbound', 'receiving'], counts: ['stock', 'counts'], expiry: ['stock', 'expiry'], movements: ['stock', 'movements'], overview: ['stock', 'lots']
};

function Views({ items, value, onChange }: { items: readonly (readonly [string, string])[]; value: string; onChange: (v: string) => void }) {
  return (
    <div role="group" aria-label="View" className="mb-3 flex flex-wrap gap-1.5">
      {items.map(([v, label]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}
          className={`rounded-pill border px-3 py-1 text-sm ${v === value ? 'border-transparent bg-brand-600 text-white' : 'border-border-strong'}`}>{label}</button>
      ))}
    </div>
  );
}

/** Inventory hub (design/InventoryHub.dc.html): the pipeline from purchase order to the storefront and every step of it. */
export function InventoryHubView() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  // AfroTransact products first: with Retail (1P) off it is how AfroTransact's own stock gets onto the platform.
  const raw = params.get('tab') ?? 'own';
  const legacy = LEGACY[raw];
  const tab = legacy ? legacy[0] : raw;
  const view = params.get('view') ?? legacy?.[1] ?? '';
  const setView = (v: string) => router.replace(`${pathname}?tab=${tab}&view=${v}`, { scroll: false });
  const panel = (v: string) => {
    switch (v) {
      case 'own':
        return <OwnProductsPanel />;
      case 'stock': {
        const cur = STOCK_VIEWS.some(([k]) => k === view) ? view : 'lots';
        return (
          <>
            <OverviewPanel />
            <Views items={STOCK_VIEWS} value={cur} onChange={setView} />
            {cur === 'counts' ? <CountsPanel /> : cur === 'expiry' ? <ExpiryPanel /> : cur === 'movements' ? <MovementsPanel /> : <StockPanel />}
          </>
        );
      }
      case 'inbound': {
        const cur = INBOUND_VIEWS.some(([k]) => k === view) ? view : 'shipments';
        return (
          <>
            <Views items={INBOUND_VIEWS} value={cur} onChange={setView} />
            {cur === 'receiving' ? <ReceivingPanel /> : <InboundPanel />}
          </>
        );
      }
      default:
        // `?tab=flow&trace=…` (Retail's trace link) still opens the workflow and trace view.
        return <FlowPanel />;
    }
  };
  return (
    <ModulePage module="inventory">
      <Tabs
        label="Inventory"
        value={tab}
        onValueChange={(v) => router.replace(`${pathname}?tab=${encodeURIComponent(v)}`, { scroll: false })}
        items={[...TABS.map(([value, label]) => ({ value, label, content: value === tab ? panel(value) : null })), ...(tab === 'flow' ? [{ value: 'flow', label: 'Trace', content: panel('flow') }] : [])]}
      />
    </ModulePage>
  );
}
