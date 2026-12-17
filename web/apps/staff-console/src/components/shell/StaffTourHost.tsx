'use client';

import { type StaffSession } from '@afrotransact/api-client';
import { TourProvider } from '@afrotransact/tour/react';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useCallback, useMemo } from 'react';

import { type MessageKey, useT } from '@/i18n/t';
import { useFeatures } from '@/lib/runtime-config';
import { staffTourRemote, TOUR_NAMESPACE } from '@/tours/remote';
import { STAFF_JOURNEYS, STAFF_TOURS } from '@/tours/staff-tours';
import { staffGuards, staffSubject, TOUR_HUB_HREF, tourLabels } from '@/tours/subject';

/**
 * Guided tours for the console: gives the shell's header (Help menu), the Tour hub and the pages the tour service. The person's
 * progress comes from the server first (so it follows them to any browser), and only then may a first-time tour start by itself,
 * once, on its page, when nothing else is open (see @afrotransact/tour). Must sit inside the session provider.
 */
const SERVICE_LESS_TOUR_KEYS: Partial<Record<string, MessageKey>> = {
  'st.tour.journey.partners.title': 'st.tour.journey.partners.titleSellers',
  'st.tour.payouts.page.body': 'st.tour.payouts.page.bodySellers',
  'st.tour.payouts.requests.body': 'st.tour.payouts.requests.bodySellers',
  'st.tour.feesPlans.commission.body': 'st.tour.feesPlans.commission.bodySellers',
  'st.tour.feesPlans.plans.body': 'st.tour.feesPlans.plans.bodySellers'
};

export function StaffTourHost({ session, children }: { session: StaffSession; children: ReactNode }) {
  const t = useT();
  const { services } = useFeatures();
  const router = useRouter();
  const pathname = usePathname();
  const subject = useMemo(() => staffSubject(session), [session]);
  const guards = useMemo(() => staffGuards(session), [session]);
  const labels = useMemo(() => tourLabels(t), [t]);
  const remote = useMemo(() => staffTourRemote(), []);
  const translate = useCallback(
    (key: string) => t(((!services && SERVICE_LESS_TOUR_KEYS[key]) || key) as MessageKey),
    [services, t]
  );
  const navigate = useCallback((route: string) => router.push(route), [router]);
  return (
    <TourProvider
      tours={STAFF_TOURS}
      journeys={STAFF_JOURNEYS}
      subject={subject}
      translate={translate}
      labels={labels}
      pathname={pathname}
      navigate={navigate}
      guards={guards}
      remote={remote}
      namespace={TOUR_NAMESPACE}
      hubHref={TOUR_HUB_HREF}
      autoStart
    >
      {children}
    </TourProvider>
  );
}
