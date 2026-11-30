import { describe, expect, it } from 'vitest';

import { ALL_FEATURES, featuresFrom } from '@/lib/features/flags';

const NONE = { services: false, preorders: false, retail: false, dispatch: false, deliveryQuotes: false };

describe('launch flags (FEATURE_*)', () => {
  it('are off in uat and prod when unset, so a missing variable never launches a feature', () => {
    for (const APP_ENV of ['uat', 'prod', 'production', ' UAT ']) expect(featuresFrom({ APP_ENV })).toEqual(NONE);
  });

  it('are on locally and in dev when unset', () => {
    expect(featuresFrom({})).toEqual(ALL_FEATURES);
    expect(featuresFrom({ APP_ENV: 'dev' })).toEqual(ALL_FEATURES);
  });

  it('follow an explicit value in every environment', () => {
    expect(featuresFrom({ APP_ENV: 'prod', FEATURE_SERVICES: '1', FEATURE_DELIVERY_QUOTES: 'true' })).toEqual({ ...NONE, services: true, deliveryQuotes: true });
    expect(featuresFrom({ APP_ENV: 'dev', FEATURE_RETAIL: '0', FEATURE_DISPATCH: 'off' })).toEqual({ ...ALL_FEATURES, retail: false, dispatch: false });
  });
});
