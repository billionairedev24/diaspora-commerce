'use client';

import { RETAIL_ORG, type SellerSession } from '@afrotransact/api-client';
import {
  type BuilderEnv,
  BuilderEnvProvider,
  BulkUploadView,
  ImportHistory,
  ImportView,
  ProductForm,
  SellerContextProvider,
  type SellerContextValue
} from '@afrotransact/product-builder';
import Link from 'next/link';
import { type ReactNode } from 'react';

import { ModulePage } from '@/components/module/ModulePage';
import { retailBuilderApi } from '@/lib/api';

import { useHubAccess } from './shared';

/** Seller Center paths the builder links to, as staff console pages (null: no such page here, the link is hidden). */
export function retailPath(p: string): string | null {
  if (p === '/listings/bulk' || p.startsWith('/listings/bulk/')) {
    return p.startsWith('/listings/bulk/stock') ? null : p.replace('/listings/bulk', '/inventory/bulk');
  }
  if (p === '/listings/new') return '/inventory/new-product';
  if (p === '/listings') return '/inventory?tab=own';
  return null;
}

/** Once saved, a product is added to AfroTransact products, where it gets its price and first stock. */
const ENV: BuilderEnv = {
  api: retailBuilderApi,
  routes: {
    draft: (id) => `/inventory/new-product?draft=${encodeURIComponent(id)}`,
    afterSubmit: (productId) => `/inventory?tab=own&added=${encodeURIComponent(productId)}`,
    bulk: '/inventory/bulk',
    billing: null,
    path: retailPath
  }
};

/*
 * The builder reads the organisation, its listing access and its plan from the seller context. Here the organisation
 * is always AfroTransact Retail (no plan: every capability), the BFF checks catalog:retail on every call, and the
 * builder never reads the session itself (Seller Center's shell does), so none is fetched. Seller stock files are not
 * offered: AfroTransact receives its own stock in Inventory.
 */
const RETAIL_CONTEXT: SellerContextValue = {
  session: null as unknown as SellerSession,
  orgId: RETAIL_ORG,
  isProvider: false,
  level: (key) => (key === 'inventory' ? null : 'FULL'),
  can: (key) => key !== 'inventory',
  module: () => null,
  has: () => true
};

/** Seller Center's builder screens inside the admin portal, acting as AfroTransact Retail. */
function RetailBuilder({ children }: { children: ReactNode }) {
  const { inventoryEdit } = useHubAccess();
  return (
    <ModulePage module="inventory" actions={<Link href="/inventory?tab=own">Back to AfroTransact products</Link>}>
      {inventoryEdit ? (
        <SellerContextProvider value={RETAIL_CONTEXT}>
          <BuilderEnvProvider env={ENV}>{children}</BuilderEnvProvider>
        </SellerContextProvider>
      ) : (
        <p className="m-0 text-sm text-muted">You need edit access to Inventory to add AfroTransact products.</p>
      )}
    </ModulePage>
  );
}

/** Inventory › AfroTransact products › New product. */
export function NewProductView() {
  return (
    <RetailBuilder>
      <ProductForm />
    </RetailBuilder>
  );
}

/** Inventory › AfroTransact products › Bulk upload: a spreadsheet of products, new offers or price updates. */
export function RetailBulkView({ screen }: { screen: { kind: 'upload' } | { kind: 'history' } | { kind: 'import'; importId: string } }) {
  return (
    <RetailBuilder>
      {screen.kind === 'upload' ? <BulkUploadView /> : screen.kind === 'history' ? <ImportHistory /> : <ImportView key={screen.importId} importId={screen.importId} />}
    </RetailBuilder>
  );
}
