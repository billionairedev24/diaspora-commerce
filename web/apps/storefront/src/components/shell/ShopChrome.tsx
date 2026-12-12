import { preorderQueries } from '@afrotransact/api-client';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { type ReactNode, Suspense } from 'react';

import { CookieBanner } from '@/components/legal/CookieBanner';
import { SiteLocationGate } from '@/components/location/NotAvailableHere';
import { Footer } from '@/components/shell/Footer';
import { Header } from '@/components/shell/Header';
import { LolaFab } from '@/components/shell/LolaFab';
import { SignedOutNotice } from '@/components/shell/SignedOutNotice';
import { SupportChat } from '@/components/shell/SupportChat';
import { accountQueries, cartQueries, siteQueries } from '@/lib/api/queries';
import { serverApi } from '@/lib/api/server';
import { getQueryClient } from '@/lib/query/getQueryClient';

/** Storefront chrome: announcement bar, header, department bar, footer, the Lola launcher and the first-visit cookie banner (not used by /signin, /signup and /checkout). */
export async function ShopChrome({ children }: { children: ReactNode }) {
  const api = await serverApi();
  const qc = getQueryClient();
  await Promise.allSettled([
    qc.prefetchQuery(siteQueries.config(api)),
    qc.prefetchQuery(siteQueries.home(api)),
    qc.prefetchQuery(siteQueries.navigation(api)),
    qc.prefetchQuery(siteQueries.deliveryLocation(api)),
    qc.prefetchQuery(accountQueries.me(api)),
    qc.prefetchQuery(cartQueries.current(api)),
    qc.prefetchQuery(preorderQueries.resolution(api)),
    qc.prefetchQuery(preorderQueries.open(api))
  ]);
  return (
    <HydrationBoundary state={dehydrate(qc)}>
      {/* No Suspense boundary around the header: every shop route is dynamic (cookies), so useSearchParams needs none,
          and a boundary this large is streamed out of line (React outlines big completed boundaries) — the page then
          paints without its fixed header and the header pops in later, shifting the layout. */}
      <Header />
      <Suspense>
        <SignedOutNotice />
      </Suspense>
      <main id="main" tabIndex={-1} className="page">
        <SiteLocationGate>{children}</SiteLocationGate>
      </main>
      <Footer />
      <SupportChat />
      <LolaFab />
      <CookieBanner />
    </HydrationBoundary>
  );
}
