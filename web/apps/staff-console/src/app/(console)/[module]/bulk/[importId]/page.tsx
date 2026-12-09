import { type Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { RetailBulkView } from '@/components/inventory/NewProductView';
import { Spinner } from '@/components/ui/States';

export const metadata: Metadata = { title: 'Bulk upload' };

/** /inventory/bulk/{importId}: one upload's preview, progress and result. */
export default async function ImportPage({ params }: { params: Promise<{ module: string; importId: string }> }) {
  const { module, importId } = await params;
  if (module !== 'inventory') notFound();
  return (
    <Suspense fallback={<Spinner />}>
      <RetailBulkView screen={{ kind: 'import', importId }} />
    </Suspense>
  );
}
