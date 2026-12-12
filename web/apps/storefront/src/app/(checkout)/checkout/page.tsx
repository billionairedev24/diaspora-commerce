import { type Metadata } from 'next';

import { CheckoutView } from '@/components/checkout/CheckoutView';
import { NotAvailableHere } from '@/components/location/NotAvailableHere';
import { getT } from '@/i18n/server';
import { requireCustomer } from '@/lib/auth/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t('title.checkout'), robots: { index: false } };
}

export default async function Page() {
  await requireCustomer('/checkout');
  return (
    <NotAvailableHere source="checkout">
      <CheckoutView />
    </NotAvailableHere>
  );
}
