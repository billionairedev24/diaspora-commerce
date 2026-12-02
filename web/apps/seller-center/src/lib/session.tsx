'use client';

import { type SellerSession } from '@afrotransact/api-client';
import { BuilderEnvProvider, SELLER_CENTER_ROUTES } from '@afrotransact/product-builder/env';
import { SellerSessionProvider as BaseProvider } from '@afrotransact/product-builder/lib/session';
import { type ReactNode } from 'react';

import { sellerApi } from './api';

export { buildSellerContext, type SellerContextValue, useSeller } from '@afrotransact/product-builder/lib/session';

const ENV = { api: () => sellerApi(), routes: SELLER_CENTER_ROUTES };

/** The member's session for the portal shell, plus the product builder's API client and routes. */
export function SellerSessionProvider({ session, children }: { session: SellerSession; children: ReactNode }) {
  return (
    <BaseProvider session={session}>
      <BuilderEnvProvider env={ENV}>{children}</BuilderEnvProvider>
    </BaseProvider>
  );
}
