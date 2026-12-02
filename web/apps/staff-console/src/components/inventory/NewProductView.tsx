'use client';

import { RETAIL_ORG, type SellerSession } from '@afrotransact/api-client';
import { type BuilderEnv, BuilderEnvProvider, ProductForm, SellerContextProvider, type SellerContextValue } from '@afrotransact/product-builder';
import Link from 'next/link';

import { ModulePage } from '@/components/module/ModulePage';
import { retailBuilderApi } from '@/lib/api';

import { useHubAccess } from './shared';

/** Once saved, the product is added to AfroTransact products, where it gets its price and first stock. */
const ENV: BuilderEnv = {
  api: retailBuilderApi,
  routes: {
    draft: (id) => `/inventory/new-product?draft=${encodeURIComponent(id)}`,
    afterSubmit: (productId) => `/inventory?tab=own&added=${encodeURIComponent(productId)}`,
    bulk: null,
    billing: null
  }
};

/*
 * The builder reads the organisation, its listing access and its plan from the seller context. Here the organisation
 * is always AfroTransact Retail, the BFF checks catalog:retail on every call, and the builder never reads the session
 * itself (Seller Center's shell does), so none is fetched.
 */
const RETAIL_CONTEXT: SellerContextValue = {
  session: null as unknown as SellerSession,
  orgId: RETAIL_ORG,
  isProvider: false,
  level: () => 'FULL',
  can: () => true,
  module: () => null,
  has: (capability) => capability !== 'bulkUpload'
};

/** Inventory › AfroTransact products › New product: Seller Center's product builder, inside the admin portal. */
export function NewProductView() {
  const { inventoryEdit } = useHubAccess();
  return (
    <ModulePage module="inventory" actions={<Link href="/inventory?tab=own">Back to AfroTransact products</Link>}>
      {inventoryEdit ? (
        <SellerContextProvider value={RETAIL_CONTEXT}>
          <BuilderEnvProvider env={ENV}>
            <ProductForm />
          </BuilderEnvProvider>
        </SellerContextProvider>
      ) : (
        <p className="m-0 text-sm text-muted">You need edit access to Inventory to add AfroTransact products.</p>
      )}
    </ModulePage>
  );
}
