import { type ReactNode } from 'react';

import { requireFeature } from '@/lib/features/guard';

/** Services (bookings) is not launched yet (FEATURE_SERVICES): every page below answers 404 until the deployment turns it on. */
export default function Layout({ children }: { children: ReactNode }) {
  requireFeature('services');
  return children;
}
