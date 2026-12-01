/* Launch flags for features that exist in the code but are not offered yet (owner decision, release 1): Services
   (bookings, Provider Hub, "Offer your services"), Pre-orders, AfroTransact Retail, Delivery dispatch and Delivery quotes. A deployment setting, not a staff setting, so nobody
   can switch them on from a console: FEATURE_SERVICES / FEATURE_PREORDERS = 1|0 in the app's wrangler vars. Unset, they
   are OFF in uat and prod and ON elsewhere (local, dev), so a missing variable never launches a feature. Read per
   request on the server (bracket access, not inlined at build time) and handed to the client by FeaturesProvider. */

export interface Features {
  services: boolean;
  preorders: boolean;
  /** AfroTransact Retail (1P purchasing: suppliers, purchase orders, receiving). */
  retail: boolean;
  /** Delivery dispatch (AfroTransact Delivery routes and drivers). */
  dispatch: boolean;
  /** Delivery quotes (customer care prices a delivery outside the zones). */
  deliveryQuotes: boolean;
}

export const ALL_FEATURES: Features = { services: true, preorders: true, retail: true, dispatch: true, deliveryQuotes: true };

const LAUNCH_ENVS = ['uat', 'prod', 'production'];

function flag(env: Record<string, string | undefined>, name: string): boolean {
  const v = (env[name] ?? '').trim().toLowerCase();
  if (v === '1' || v === 'true' || v === 'on') return true;
  if (v === '0' || v === 'false' || v === 'off') return false;
  return !LAUNCH_ENVS.includes((env.APP_ENV ?? '').trim().toLowerCase());
}

export function featuresFrom(env: Record<string, string | undefined>): Features {
  return {
    services: flag(env, 'FEATURE_SERVICES'),
    preorders: flag(env, 'FEATURE_PREORDERS'),
    retail: flag(env, 'FEATURE_RETAIL'),
    dispatch: flag(env, 'FEATURE_DISPATCH'),
    deliveryQuotes: flag(env, 'FEATURE_DELIVERY_QUOTES')
  };
}

/** This deployment's flags (server only). */
export function features(): Features {
  return featuresFrom({
    APP_ENV: process.env['APP_ENV'],
    FEATURE_SERVICES: process.env['FEATURE_SERVICES'],
    FEATURE_PREORDERS: process.env['FEATURE_PREORDERS'],
    FEATURE_RETAIL: process.env['FEATURE_RETAIL'],
    FEATURE_DISPATCH: process.env['FEATURE_DISPATCH'],
    FEATURE_DELIVERY_QUOTES: process.env['FEATURE_DELIVERY_QUOTES']
  });
}

/** The catalog's Services department (and its categories): bookable services, never goods AfroTransact ships. */
export function isServicesDepartment(name: string | null | undefined, key?: string | null): boolean {
  const n = (name ?? '').trim().toLowerCase();
  return (key ?? '').trim().toLowerCase() === 'services' || n === 'services' || n.startsWith('services ›') || n.startsWith('services >');
}

/** The site navigation without the Services department while Services is not launched (bar, All menu, footer, search). */
export function launchedNavigation<N extends { bar: D[]; all: D[] }, D extends { name: string; key: string }>(nav: N, f: Pick<Features, 'services'>): N {
  if (f.services) return nav;
  const keep = (d: D) => !isServicesDepartment(d.name, d.key);
  return { ...nav, bar: nav.bar.filter(keep), all: nav.all.filter(keep) };
}
