import { describe, expect, it } from 'vitest';

import { featuresFrom } from '@/lib/features';

describe('launch flags (FEATURE_SERVICES / FEATURE_PREORDERS)', () => {
  it('are off in uat and prod when unset, on locally', () => {
    expect(featuresFrom({ APP_ENV: 'uat' })).toEqual({ services: false, preorders: false, retail: false, dispatch: false, deliveryQuotes: false });
    expect(featuresFrom({ APP_ENV: 'prod' })).toEqual({ services: false, preorders: false, retail: false, dispatch: false, deliveryQuotes: false });
    expect(featuresFrom({})).toEqual({ services: true, preorders: true, retail: true, dispatch: true, deliveryQuotes: true });
  });

  it('follow an explicit value', () => {
    expect(featuresFrom({ FEATURE_SERVICES: '0', FEATURE_PREORDERS: '1' })).toEqual({ services: false, preorders: true, retail: true, dispatch: true, deliveryQuotes: true });
  });
});
