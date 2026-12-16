'use client';

import { type ListingRow, sellerKeys, sellerQueries } from '@afrotransact/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';

import { sellerApi } from '@/lib/api';
import { useSeller } from '@/lib/session';

/**
 * Saves the price of a single-offer listing from its table cell using the dedicated price endpoint
 * (`PATCH /v1/seller/products/{id}/price`), so unrelated product attributes (e.g. size / net_weight) are neither
 * re-submitted nor re-validated, while optimistic locking on `version` still catches concurrent edits with 409.
 */
export function useSavePrice(): (row: ListingRow, priceMinor: number) => Promise<ListingRow> {
  const api = sellerApi();
  const qc = useQueryClient();
  const { orgId } = useSeller();
  // The returned function is stable (table columns depend on it): it reads the latest client through a ref.
  const latest = useRef({ api, qc, orgId });
  latest.current = { api, qc, orgId };
  return useCallback(
    async (row, priceMinor) => {
      const { api, qc, orgId } = latest.current;
      const detail = await qc.fetchQuery({ ...sellerQueries.product(api, orgId, row.productId), staleTime: 0 });
      const saved = await api.updateProductPrice(row.productId, { priceMinor, version: detail.version });
      await Promise.all([
        qc.invalidateQueries({ queryKey: sellerKeys.listings(orgId) }),
        qc.invalidateQueries({ queryKey: sellerKeys.product(orgId, row.productId) })
      ]);
      return saved;
    },
    []
  );
}
