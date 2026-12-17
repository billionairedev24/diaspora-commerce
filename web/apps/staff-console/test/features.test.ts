import { describe, expect, it } from 'vitest';

import { ALL_FEATURES as ALL, featuresFrom, launchedOnly } from '@/lib/features';

const session = {
  navGroups: [
    { key: 'ops', modules: [{ key: 'orders' }, { key: 'preorders' }] },
    { key: 'only', modules: [{ key: 'preorders' }] }
  ]
};

describe('launch flags (FEATURE_PREORDERS)', () => {
  it('are off in uat and prod when unset', () => {
    expect(featuresFrom({ APP_ENV: 'uat' }).preorders).toBe(false);
    expect(featuresFrom({}).preorders).toBe(true);
  });

  it('take the pre-orders module out of the session (and an emptied group with it)', () => {
    const out = launchedOnly(session, { services: false, preorders: false, retail: false, dispatch: false, deliveryQuotes: false, credit: false, exchangeRates: false });
    expect(out.navGroups).toEqual([{ key: 'ops', modules: [{ key: 'orders' }] }]);
    expect(launchedOnly(session, ALL)).toEqual(session);
  });

  it('replaces "Sellers & providers" with "Sellers" when services are not launched', () => {
    const partnersSession = {
      navGroups: [{ key: 'partners', modules: [{ key: 'orgs', label: 'Sellers & providers', description: 'Every seller and service-provider organisation.' }] }]
    };
    const off = launchedOnly(partnersSession, { ...ALL, services: false });
    expect(off.navGroups[0]?.modules[0]).toMatchObject({ key: 'orgs', label: 'Sellers' });
    const on = launchedOnly(partnersSession, ALL);
    expect(on.navGroups[0]?.modules[0]).toMatchObject({ key: 'orgs', label: 'Sellers & providers' });
  });
});

describe('launch flags for credit and exchange rates', () => {
  it('are off in uat and prod when unset, on locally, and can be switched on', () => {
    expect(featuresFrom({ APP_ENV: 'uat' }).credit).toBe(false);
    expect(featuresFrom({ APP_ENV: 'prod' }).exchangeRates).toBe(false);
    expect(featuresFrom({}).credit).toBe(true);
    expect(featuresFrom({ APP_ENV: 'uat', FEATURE_CREDIT: '1', FEATURE_EXCHANGE_RATES: '1' })).toMatchObject({ credit: true, exchangeRates: true });
  });
});
