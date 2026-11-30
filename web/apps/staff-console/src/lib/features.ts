/* Launch flags (the same rules as apps/storefront/src/lib/features/flags.ts) for features that exist in the code but are
   not offered yet (owner decision, release 1): Services (bookings, Provider Hub, "Offer your services") and Pre-orders.
   A deployment setting, not a staff setting, so nobody can switch them on from a console: FEATURE_SERVICES /
   FEATURE_PREORDERS = 1|0 in the app's wrangler vars. Unset, they are OFF in uat and prod and ON elsewhere (local, dev),
   so a missing variable never launches a feature. Read per request on the server and handed to the client by the
   RuntimeConfigProvider. */

export interface Features {
  services: boolean;
  preorders: boolean;
}

export const ALL_FEATURES: Features = { services: true, preorders: true };

const LAUNCH_ENVS = ['uat', 'prod', 'production'];

function flag(env: Record<string, string | undefined>, name: string): boolean {
  const v = (env[name] ?? '').trim().toLowerCase();
  if (v === '1' || v === 'true' || v === 'on') return true;
  if (v === '0' || v === 'false' || v === 'off') return false;
  return !LAUNCH_ENVS.includes((env.APP_ENV ?? '').trim().toLowerCase());
}

export function featuresFrom(env: Record<string, string | undefined>): Features {
  return { services: flag(env, 'FEATURE_SERVICES'), preorders: flag(env, 'FEATURE_PREORDERS') };
}

/** This deployment's flags (server only). */
export function features(): Features {
  return featuresFrom({
    APP_ENV: process.env['APP_ENV'],
    FEATURE_SERVICES: process.env['FEATURE_SERVICES'],
    FEATURE_PREORDERS: process.env['FEATURE_PREORDERS']
  });
}

/** Staff modules of features that are not launched: removed from the session, so the sidebar, Settings and tours never
    offer them and their pages refuse to open. */
const FEATURE_MODULES: Record<string, keyof Features> = { preorders: 'preorders' };

export function launchedOnly<S extends { navGroups: Array<{ modules: Array<{ key: string }> }> }>(session: S, f: Features): S {
  const hidden = (key: string) => FEATURE_MODULES[key] !== undefined && !f[FEATURE_MODULES[key]];
  return {
    ...session,
    navGroups: session.navGroups
      .map((g) => ({ ...g, modules: g.modules.filter((m) => !hidden(m.key)) }))
      .filter((g) => g.modules.length > 0)
  };
}
