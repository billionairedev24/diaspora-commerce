import { notFound } from 'next/navigation';
import { type ReactNode } from 'react';

import { features } from '@/lib/features';

/** Provider Hub services are not launched yet (FEATURE_SERVICES): 404 until the deployment turns them on. */
export default function Layout({ children }: { children: ReactNode }) {
  if (!features().services) notFound();
  return children;
}
