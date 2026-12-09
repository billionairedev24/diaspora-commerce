import { type Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { RetailBulkView } from '@/components/inventory/NewProductView';
import { Spinner } from '@/components/ui/States';

export const metadata: Metadata = { title: 'Upload history' };

/** /inventory/bulk/history: only Inventory has bulk upload. */
export default async function UploadHistoryPage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  if (module !== 'inventory') notFound();
  return (
    <Suspense fallback={<Spinner />}>
      <RetailBulkView screen={{ kind: 'history' }} />
    </Suspense>
  );
}
