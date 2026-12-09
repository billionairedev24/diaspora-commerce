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

describe('Services department while Services is not launched', () => {
  const dept = (name: string, key: string) => ({ name, key });
  const nav = { bar: [dept('Groceries', 'groceries'), dept('Services', 'services')], all: [dept('Groceries', 'groceries'), dept('Services', 'services')] };

  it('leaves the Services department out of the bar and the All menu', async () => {
    const { launchedNavigation } = await import('@/lib/features/flags');
    expect(launchedNavigation(nav, { services: false }).bar.map((d) => d.name)).toEqual(['Groceries']);
    expect(launchedNavigation(nav, { services: false }).all.map((d) => d.name)).toEqual(['Groceries']);
    expect(launchedNavigation(nav, { services: true })).toBe(nav);
  });

  it('knows the Services department and its categories', async () => {
    const { isServicesDepartment } = await import('@/lib/features/flags');
    expect(isServicesDepartment('Services')).toBe(true);
    expect(isServicesDepartment('Services › Laundry & Dry Cleaning')).toBe(true);
    expect(isServicesDepartment('Groceries')).toBe(false);
  });
});
