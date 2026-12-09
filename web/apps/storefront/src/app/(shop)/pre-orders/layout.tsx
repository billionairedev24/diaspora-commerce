import { type ReactNode } from 'react';

import { requireFeature } from '@/lib/features/guard';

/** Pre-orders is not launched yet (FEATURE_PREORDERS): every page below answers 404 until the deployment turns it on. */
export default function Layout({ children }: { children: ReactNode }) {
  requireFeature('preorders');
  return children;
}
