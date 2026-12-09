'use client';

import { createSellerApiClient, type SellerApiClient } from '@afrotransact/api-client';
import { createContext, type ReactNode, useContext } from 'react';

/** Where the builder sends people; each host app (Seller Center, staff console) supplies its own. */
export interface BuilderRoutes {
  /** The address of a new product's draft, kept in the address bar while the form autosaves. */
  draft: (draftId: string) => string;
  /** Where to go once a product is submitted or saved. */
  afterSubmit: (productId: string) => string;
  /** Bulk upload, or null where the host has none. */
  bulk: string | null;
  /** Plan and billing, or null where the host has none. */
  billing: string | null;
  /**
   * Maps a Seller Center path the builder links to (/listings/bulk/…, /listings/new, /listings, /inventory) to the host's
   * own path, or null where the host has no such page (the link is not shown). Seller Center keeps every path.
   */
  path?: (sellerCenterPath: string) => string | null;
}

export interface BuilderEnv {
  /** The seller API client (Seller Center calls /v1/seller; the staff console reaches the same routes as AfroTransact Retail). */
  api: () => SellerApiClient;
  routes: BuilderRoutes;
}

export const SELLER_CENTER_ROUTES: BuilderRoutes = {
  draft: (id) => `/listings/new?draft=${encodeURIComponent(id)}`,
  afterSubmit: () => '/listings',
  bulk: '/listings/bulk',
  billing: '/billing'
};

let fallback: SellerApiClient | null = null;
const DEFAULT_ENV: BuilderEnv = {
  api: () => (fallback ??= createSellerApiClient({ baseUrl: '/api/bff' })),
  routes: SELLER_CENTER_ROUTES
};

const Ctx = createContext<BuilderEnv>(DEFAULT_ENV);

export function BuilderEnvProvider({ env, children }: { env: BuilderEnv; children: ReactNode }) {
  return <Ctx.Provider value={env}>{children}</Ctx.Provider>;
}

export function useBuilderEnv(): BuilderEnv {
  return useContext(Ctx);
}
