import { type ReactNode } from 'react';

import { requireFeature } from '@/lib/features/guard';

/** Delivery quotes are not launched yet (FEATURE_DELIVERY_QUOTES): every page below answers 404 until the deployment turns them on. */
export default function Layout({ children }: { children: ReactNode }) {
  requireFeature('deliveryQuotes');
  return children;
}
