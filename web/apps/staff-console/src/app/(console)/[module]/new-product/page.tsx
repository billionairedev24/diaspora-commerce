import { type Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { NewProductView } from '@/components/inventory/NewProductView';
import { Spinner } from '@/components/ui/States';

export const metadata: Metadata = { title: 'New AfroTransact product' };

/** /inventory/new-product (?draft=…): only Inventory has a product builder. */
export default async function NewProductPage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  if (module !== 'inventory') notFound();
  return (
    <Suspense fallback={<Spinner />}>
      <NewProductView />
    </Suspense>
  );
}
