'use client';

import { StatStrip } from '@afrotransact/ui';
import { useQuery } from '@tanstack/react-query';

import { useT } from '@/i18n/t';
import { staffApi } from '@/lib/api';
import { count } from '@/lib/format';

/** Orders in each state, above the Orders table. Nothing is shown until the counts arrive: the table does not wait for them. */
export function OrderSummary() {
  const t = useT();
  const q = useQuery({ queryKey: ['staff', 'order-counts'], queryFn: ({ signal }) => staffApi().getOrderCounts(signal), staleTime: 60_000 });
  const n = q.data;
  if (!n) return null;
  return (
    <StatStrip
      label={t('st.orderCounts.label')}
      items={[
        { id: 'open', label: t('st.orderCounts.open'), value: count(n.open), tone: n.open ? 'attention' : 'neutral', sub: t('st.orderCounts.openHelp') },
        { id: 'placed', label: t('st.orderCounts.placed'), value: count(n.placed) },
        { id: 'inProgress', label: t('st.orderCounts.inProgress'), value: count(n.inProgress) },
        { id: 'completed', label: t('st.orderCounts.completed'), value: count(n.completed) },
        { id: 'cancelled', label: t('st.orderCounts.cancelled'), value: count(n.cancelled) },
        { id: 'unpaid', label: t('st.orderCounts.unpaid'), value: count(n.pendingPayment) }
      ]}
    />
  );
}
