import { type ResourceKey, type StaffModuleKey } from '@afrotransact/api-client';
import { type Icon } from '@phosphor-icons/react';
import {
  Bank,
  BellRinging,
  Calculator,
  CalendarCheck,
  Code,
  CreditCard,
  DownloadSimple,
  GlobeHemisphereWest,
  Handshake,
  Headset,
  IdentificationCard,
  Key,
  ListMagnifyingGlass,
  Megaphone,
  Package,
  Path,
  Percent,
  Receipt,
  Scales,
  ShieldCheck,
  SquaresFour,
  Stack,
  Storefront,
  Truck,
  UserList,
  UsersThree
} from '@phosphor-icons/react/ssr';

import { type MessageKey } from '@/i18n/t';

import { type Features } from './features';

/** Sidebar icon of each module (the Backoffice prototype's Phosphor icons). */
export const MODULE_ICONS: Record<StaffModuleKey, Icon> = {
  dash: SquaresFour, exports: DownloadSimple, orders: Receipt, catalog: ShieldCheck, inventory: Stack, retail: Package, dispatch: Path, delivery: Truck,
  orgs: UsersThree, customers: UserList, apps: IdentificationCard, deptRequests: Storefront, deliveryQuotes: Handshake, support: Headset, rbac: UsersThree, payouts: Bank, fees: Percent, tax: Calculator, marketing: Megaphone, disputes: Scales,
  audit: ListMagnifyingGlass, markets: GlobeHemisphereWest, siteCfg: Scales, dev: Code, identity: Key, notifications: BellRinging, preorders: CalendarCheck,
  plans: CreditCard
};

/** URL path of each module. */
export const MODULE_PATHS: Record<StaffModuleKey, string> = {
  dash: '/', exports: '/exports', orders: '/orders', catalog: '/moderation', inventory: '/inventory', retail: '/retail', dispatch: '/dispatch', delivery: '/delivery',
  orgs: '/organisations', customers: '/customers', apps: '/applications', deptRequests: '/department-requests', deliveryQuotes: '/delivery-quotes', support: '/support', rbac: '/users', payouts: '/payouts', fees: '/fees', tax: '/tax', marketing: '/marketing', disputes: '/disputes',
  audit: '/audit', markets: '/markets', siteCfg: '/site-content', dev: '/developers', identity: '/identity', notifications: '/notifications', preorders: '/preorders',
  plans: '/plans'
};

export const hrefOf = (key: StaffModuleKey): string => MODULE_PATHS[key];

/**
 * Where a record opens in the console: the module page that shows its table (on the right tab when the module has several)
 * with the record's sheet open (?open=<id>). Null for a table no module shows.
 */
export function recordHref(resource: string, id: string): string | null {
  for (const [module, tables] of Object.entries(MODULE_TABLES) as [StaffModuleKey, { resource: ResourceKey }[]][]) {
    if (!tables.some((t) => t.resource === resource)) continue;
    const params = new URLSearchParams();
    if (tables.length > 1) params.set('tab', resource);
    params.set('open', id);
    return `${hrefOf(module)}?${params.toString()}`;
  }
  return null;
}

/** Module that owns a pathname (null for unknown paths). */
export function moduleOf(pathname: string): StaffModuleKey | null {
  const seg = `/${pathname.split('/').filter(Boolean)[0] ?? ''}`;
  if (seg === '/') return 'dash';
  // A module's path may go deeper than its first segment (for example /preorders/{id}): the first segment owns the pages below it.
  const hit = (Object.entries(MODULE_PATHS) as [StaffModuleKey, string][]).find(([, p]) => `/${p.split('/').filter(Boolean)[0] ?? ''}` === seg);
  return hit ? hit[0] : null;
}

/** The server-driven tables each module shows (one tab per table). */
export const MODULE_TABLES: Partial<Record<StaffModuleKey, { resource: ResourceKey; label: string; labelKey?: MessageKey; statusFilter?: boolean; defaultStatus?: string; fixedStatus?: string; feature?: keyof Features }[]>> = {
  orders: [{ resource: 'orders', label: 'Orders' }],
  customers: [
    { resource: 'customers', label: 'Customers' },
    { resource: 'memberships', label: 'Members' },
    { resource: 'membership-report', label: 'Membership report' },
    { resource: 'referrals', label: 'Referrals', statusFilter: true }
  ],
  catalog: [
    { resource: 'moderation', label: 'Moderation queue' },
    { resource: 'change-requests', label: 'Change requests', labelKey: 'st.moduleView.tab.changeRequests', statusFilter: true, defaultStatus: 'PENDING' },
    { resource: 'wrong-matches', label: 'Wrong matches', labelKey: 'st.moduleView.tab.wrongMatches', statusFilter: true, defaultStatus: 'PENDING' },
    { resource: 'duplicate-pages', label: 'Duplicate pages', labelKey: 'st.moduleView.tab.duplicatePages', statusFilter: true, defaultStatus: 'PENDING' },
    { resource: 'gtin-exemptions', label: 'No-barcode items', labelKey: 'st.moduleView.tab.gtinExemptions', statusFilter: true, defaultStatus: 'PENDING' },
    { resource: 'held-images', label: 'Held images', labelKey: 'st.moduleView.tab.heldImages' },
    { resource: 'products', label: 'Products' },
    { resource: 'category-requests', label: 'Category requests', statusFilter: true },
    { resource: 'selling-rules', label: 'Selling rules', statusFilter: true }
  ],
  inventory: [{ resource: 'inventory', label: 'Lots' }],
  retail: [{ resource: 'purchase-orders', label: 'Purchase orders' }],
  dispatch: [{ resource: 'routes', label: 'Routes' }],
  orgs: [
    { resource: 'organisations', label: 'Organisations' },
    { resource: 'connect-accounts', label: 'Stripe Connect' }
  ],
  apps: [
    { resource: 'applications', label: 'Applications', statusFilter: true, defaultStatus: 'MY' },
    { resource: 'selling-approvals', label: 'Selling approvals', statusFilter: true, defaultStatus: 'MY' },
    { resource: 'seller-approvals', label: 'Seller approvals', statusFilter: true }
  ],
  deliveryQuotes: [
    { resource: 'delivery-quotes', label: 'Delivery quotes', statusFilter: true, defaultStatus: 'MY' },
    { resource: 'delivery-quote-settings', label: 'SLA, escalation and amounts' }
  ],
  // People are Settings > Staff accounts; the roles table is replaced by Settings > Roles and permissions.
  rbac: [{ resource: 'users', label: 'People' }],
  payouts: [
    { resource: 'payouts', label: 'Payout requests', statusFilter: true },
    { resource: 'reconciliation', label: 'Differences' },
    { resource: 'ledger-adjustments', label: 'Ledger adjustments' },
    { resource: 'recoveries', label: 'Refund recoveries', labelKey: 'st.moduleView.tab.recoveries' },
    { resource: 'credit-adjustments', label: 'Credit adjustments', feature: 'credit' },
    { resource: 'gift-cards', label: 'Gift cards', feature: 'credit' },
    { resource: 'credit-liabilities', label: 'Credit & gift card liability', feature: 'credit' },
    { resource: 'reconciliation-runs', label: 'Daily runs' },
    { resource: 'stripe-lookup', label: 'Stripe lookup' }
  ],
  fees: [{ resource: 'fee-schedules', label: 'Fee schedules' }],
  // Sales tax has its own screen (tabs); the list lets recordHref find the right tab of a filing, a state or a rate.
  tax: [
    { resource: 'tax-filings', label: 'Tax filings' },
    { resource: 'tax-nexus', label: 'Nexus tracker' },
    { resource: 'tax-rates', label: 'Tax rates' }
  ],
  marketing: [
    { resource: 'announcements', label: 'Announcements' },
    { resource: 'placements', label: 'Placements & ads' },
    { resource: 'coupons', label: 'Platform coupons' }
  ],
  disputes: [
    { resource: 'claims', label: 'A-to-z claims' },
    { resource: 'returns', label: 'Returns' },
    { resource: 'product-reviews', label: 'Product reviews' }
  ],
  audit: [{ resource: 'audit', label: 'Audit log' }],
  markets: [{ resource: 'markets', label: 'Countries' }],
  siteCfg: [
    { resource: 'maintenance', label: 'Maintenance mode' },
    { resource: 'site-settings', label: 'Contacts & social links' },
    { resource: 'legal-documents', label: 'Legal documents' },
    { resource: 'help-articles', label: 'Help center' },
    { resource: 'careers-jobs', label: 'Careers' },
    { resource: 'cookie-definitions', label: 'Cookies' },
    { resource: 'privacy-requests', label: 'Privacy requests' }
  ],
  dev: [{ resource: 'identity-providers', label: 'Identity providers' }],
  // Identity & access (S291) has its own screen (tabs, plus the token inspector); the list lets recordHref find the right tab.
  identity: [
    { resource: 'oauth-clients', label: 'OAuth clients' },
    { resource: 'identity-sessions', label: 'Sessions & tokens' },
    { resource: 'signing-keys', label: 'Signing keys' },
    { resource: 'auth-settings', label: 'Settings' },
    { resource: 'session-policy', label: 'Sign-out' }
  ]
};

/** Every console module key (URL segments are validated against these). */
export const MODULE_KEYS = Object.keys(MODULE_PATHS) as StaffModuleKey[];
