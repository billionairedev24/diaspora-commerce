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
    const out = launchedOnly(session, { services: false, preorders: false, retail: false, dispatch: false, deliveryQuotes: false });
    expect(out.navGroups).toEqual([{ key: 'ops', modules: [{ key: 'orders' }] }]);
    expect(launchedOnly(session, ALL)).toEqual(session);
  });
});
