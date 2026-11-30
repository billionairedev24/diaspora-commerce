import { describe, expect, it } from 'vitest';

import { featuresFrom } from '@/lib/features/flags';

describe('launch flags (FEATURE_SERVICES / FEATURE_PREORDERS)', () => {
  it('are off in uat and prod when unset, so a missing variable never launches a feature', () => {
    for (const APP_ENV of ['uat', 'prod', 'production', ' UAT ']) {
      expect(featuresFrom({ APP_ENV })).toEqual({ services: false, preorders: false });
    }
  });

  it('are on locally and in dev when unset', () => {
    expect(featuresFrom({})).toEqual({ services: true, preorders: true });
    expect(featuresFrom({ APP_ENV: 'dev' })).toEqual({ services: true, preorders: true });
  });

  it('follow an explicit value in every environment', () => {
    expect(featuresFrom({ APP_ENV: 'prod', FEATURE_SERVICES: '1', FEATURE_PREORDERS: 'true' })).toEqual({ services: true, preorders: true });
    expect(featuresFrom({ APP_ENV: 'dev', FEATURE_SERVICES: '0', FEATURE_PREORDERS: 'off' })).toEqual({ services: false, preorders: false });
  });
});
