import { type Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { RetailBulkView } from '@/components/inventory/NewProductView';
import { Spinner } from '@/components/ui/States';

export const metadata: Metadata = { title: 'Bulk upload AfroTransact products' };

/** /inventory/bulk: only Inventory has bulk upload. */
export default async function BulkUploadPage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  if (module !== 'inventory') notFound();
  return (
    <Suspense fallback={<Spinner />}>
      <RetailBulkView screen={{ kind: 'upload' }} />
    </Suspense>
  );
}
