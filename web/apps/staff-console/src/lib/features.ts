/* Launch flags (the same rules as apps/storefront/src/lib/features/flags.ts) for features that exist in the code but are
   not offered yet (owner decision, release 1): Services (bookings, Provider Hub, "Offer your services"), Pre-orders, AfroTransact Retail, Delivery dispatch, Delivery quotes, Credit and gift cards and Exchange rates.
   A deployment setting, not a staff setting, so nobody can switch them on from a console: FEATURE_SERVICES /
   FEATURE_PREORDERS = 1|0 in the app's wrangler vars. Unset, they are OFF in uat and prod and ON elsewhere (local, dev),
   so a missing variable never launches a feature. Read per request on the server and handed to the client by the
   RuntimeConfigProvider. */

export interface Features {
  services: boolean;
  preorders: boolean;
  /** AfroTransact Retail (1P purchasing: suppliers, purchase orders, receiving). */
  retail: boolean;
  /** Delivery dispatch (AfroTransact Delivery routes and drivers). */
  dispatch: boolean;
  /** Delivery quotes (customer care prices a delivery outside the zones). */
  deliveryQuotes: boolean;
  /** Store credit and gift cards (credit adjustments, gift cards, the liability report and their settings). */
  credit: boolean;
  /** Exchange rates (paying in other currencies). */
  exchangeRates: boolean;
}

export const ALL_FEATURES: Features = { services: true, preorders: true, retail: true, dispatch: true, deliveryQuotes: true, credit: true, exchangeRates: true };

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
    deliveryQuotes: flag(env, 'FEATURE_DELIVERY_QUOTES'),
    credit: flag(env, 'FEATURE_CREDIT'),
    exchangeRates: flag(env, 'FEATURE_EXCHANGE_RATES')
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
    FEATURE_DELIVERY_QUOTES: process.env['FEATURE_DELIVERY_QUOTES'],
    FEATURE_CREDIT: process.env['FEATURE_CREDIT'],
    FEATURE_EXCHANGE_RATES: process.env['FEATURE_EXCHANGE_RATES']
  });
}

/** Staff modules of features that are not launched: removed from the session, so the sidebar, Settings and tours never
    offer them and their pages refuse to open. */
const FEATURE_MODULES: Record<string, keyof Features> = { preorders: 'preorders', retail: 'retail', dispatch: 'dispatch', deliveryQuotes: 'deliveryQuotes' };

const SERVICE_LESS_MODULE_COPY: Record<string, { label?: string; description: string }> = {
  orgs: { label: 'Sellers', description: 'Every seller organisation on the marketplace, plus Stripe Connect compliance.' },
  apps: { description: 'Seller onboarding queue. Every application goes through two people: a reviewer, then a different approver.' },
  plans: { description: 'Seller plans, trials, rewards and billing adjustments. AfroTransact owns them; Stripe executes the charges.' }
};

export function launchedOnly<S extends { navGroups: Array<{ modules: Array<{ key: string; label?: string; description?: string }> }> }>(
  session: S,
  f: Features
): S {
  const hidden = (key: string) => FEATURE_MODULES[key] !== undefined && !f[FEATURE_MODULES[key]];
  const adapt = <M extends { key: string; label?: string; description?: string }>(m: M): M => {
    if (f.services) return m;
    const patch = SERVICE_LESS_MODULE_COPY[m.key];
    return patch ? { ...m, ...(patch.label ? { label: patch.label } : {}), ...(m.description !== undefined ? { description: patch.description } : {}) } : m;
  };
  return {
    ...session,
    navGroups: session.navGroups
      .map((g) => ({ ...g, modules: g.modules.filter((m) => !hidden(m.key)).map(adapt) }))
      .filter((g) => g.modules.length > 0)
  };
}
