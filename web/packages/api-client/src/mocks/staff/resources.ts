/* Resource definitions of the mock staff BFF: columns, facets, detail sections, RBAC-gated actions and forms — the
   same shapes the Go BFF builds from the real upstreams (internal/app/staff_resources*.go). */
import { type AccessLevel } from '../../schemas/seller';
import {
  type ActivityEntry,
  type ColumnKind,
  type DetailField,
  type DetailSection,
  type FieldValue,
  type FormField,
  type RecordLink,
  type RecordShipment,
  type RecordTone,
  type ResourceColumn,
  type ResourceFacet,
  type ResourceKey,
  type StaffForm
} from '../../schemas/staff';
import { formatPostalAddress, updateLiveSiteConfig } from '../fixtures/content';
import { APPLICATION_QUEUES, ASSIGNMENT_ACTIONS, inQueue, reviewSettingsDef, stageLine } from './application-flow';
import { changeRequestsDef, duplicatePagesDef, gtinExemptionsDef, heldImagesDef, wrongMatchesDef } from './catalog-review';
import { MOCK_STOREFRONT_URL } from './content-pages';
import { type MockRecord, type Scalar } from './db';
import { inQuoteQueue, QUOTE_ACTIONS, QUOTE_QUEUES, quoteSettingsDef, quoteSheetSections, quoteStageLine } from './delivery-quotes';
import { exchangeRatesDef } from './exchange-rates';
import { IDENTITY_RESOURCES } from './identity';
import { MOCK_DRIVERS } from './lookups';
import { tierBenefitDetails } from './membership-tiers';
import { applyShipmentOverride, applyShipmentStep, noStepReason, orderSections, overrideOptions, type ShipmentCaps, shipmentsOf, staffDelivers, stepOptions } from './order-shipments';
import { sellerApprovalsDef, sellingApprovalsDef, sellingRulesDef } from './selling';
import { deliveryReachDef, geoZonesDef, serviceAreaRulesDef, serviceZonesDef } from './service-areas';
import { shippingSettingsDef } from './shipping-settings';
import { categoryRequestsDef } from './taxonomy';

export interface ActionCtx {
  actor: string;
  actorId: string;
  now: Date;
  refundLimit: number | null;
  /** Puts a secret in the answer of the current action or creation, and nowhere else (a new OAuth client secret). */
  showOnce?: (label: string, value: string, note: string) => void;
  /** Refuses the action with per-field messages (422), like the BFF's validation of an action. */
  fail?: (errors: Record<string, string>) => never;
}

export interface MockAction {
  key: string;
  label: string;
  tone: 'primary' | 'neutral' | 'danger';
  permission: string;
  level?: AccessLevel;
  confirm?: string;
  form?: (r: MockRecord) => StaffForm;
  /** Listed under the sheet's More menu (claim, reassign …). */
  more?: boolean;
  /** null when the action is possible in the record's state, otherwise the reason it is not. */
  when: (r: MockRecord, ctx: ActionCtx) => string | null;
  /**
   * The record already went past this action (like the BFF's settled actions): the caller's own repeat answers 200,
   * anyone else gets 409 ALREADY_DONE with the message (who and when).
   */
  already?: (r: MockRecord, ctx: ActionCtx) => { mine: boolean; message: string } | null;
  apply: (r: MockRecord, values: Record<string, FieldValue>, ctx: ActionCtx) => void;
  /** When true, the handler drops the record and returns a removed detail (advert:delete). */
  removes?: boolean;
}

export interface MockResource {
  title: string;
  roles?: readonly string[];
  columns: ResourceColumn[];
  statusKey?: string;
  facets: ResourceFacet[];
  search?: string[];
  searchPlaceholder?: string;
  /** Tabs that are not statuses (application queues): whether the record belongs to the one chosen, for the caller. */
  queue?: (r: MockRecord, queue: string, me: string) => boolean;
  /** A notice above the sheet's sections. */
  banner?: (r: MockRecord) => { tone: RecordTone; title: string; text: string } | null;
  /** Default row order (records keep their seed order otherwise). */
  sort?: (a: MockRecord, b: MockRecord) => number;
  cursor?: boolean;
  exportable: boolean;
  /** Keys of `actions` that also appear in each row's "⋯" menu (when allowed for the record and the staff member). */
  rowActions?: string[];
  titleOf: (r: MockRecord) => string;
  subtitleOf: (r: MockRecord) => string;
  /**
   * Fields that hold an internal id of a person or organisation, with the label of the person or thing ("customerId" →
   * "Customer"). The table shows the name instead, search still finds the id, and the sheet lists the id apart under
   * "IDs" (the BFF's nameRef).
   */
  ids?: Record<string, string>;
  sections?: [string, string[]][];
  /** Lays out the sheet's facts itself (grouped, empty ones left out) instead of from the fields. */
  sheetSections?: (r: MockRecord) => DetailSection[];
  /** An order's packages with the statuses the caller may set (`may`: they hold the permission and module level). */
  shipments?: (r: MockRecord, may: boolean, caps: ShipmentCaps) => RecordShipment[];
  /** Permissions of which the caller needs one to set a shipment's status. */
  shipmentPermissions?: string[];
  linesTitle?: string;
  lineColumns?: ResourceColumn[];
  links?: (r: MockRecord) => RecordLink[];
  actions: MockAction[];
  edit?: {
    permission: string;
    form: (r: MockRecord) => StaffForm;
    /** Rules across fields that the form's own limits cannot say (the server's messages, by field key). */
    validate?: (r: MockRecord, values: Record<string, FieldValue>) => Record<string, string>;
    apply: (r: MockRecord, values: Record<string, FieldValue>, ctx?: ActionCtx) => void;
  };
  create?: { permission: string; form: StaffForm; build: (values: Record<string, FieldValue>, id: string, ctx: ActionCtx) => MockRecord };
}

/* Membership tier editor (S323): the plan, then a toggle per benefit of the menu with the numbers it takes. */
const TIER_BENEFITS: [string, string][] = [
  ['freeDelivery', 'Free AfroTransact delivery'], ['freeShipping', 'Free carrier shipping'], ['cashback', 'Cashback as credit'], ['memberPrices', 'Member prices and deals'],
  ['earlyAccess', 'Early access to pre-orders and runs'], ['prioritySupport', 'Priority support'], ['boostedRewards', 'Bigger referral and gift rewards'], ['monthlyCredit', 'Monthly credit']
];
const TIER_CHANGE_KEYS = ['name', 'description', 'status', 'sortOrder', 'monthlyPrice', 'yearlyPrice', 'trialDays', 'freeDelivery', 'freeDeliveryMin', 'freeDeliveryCap', 'freeShipping', 'freeShippingMin', 'freeShippingCap', 'cashback', 'cashbackPercent', 'cashbackMin', 'cashbackCap',
  'memberPrices', 'earlyAccess', 'earlyAccessHours', 'prioritySupport', 'boostedRewards', 'boostedPercent', 'monthlyCredit', 'monthlyCreditAmount'];
const TIER_STATUS_OPTIONS: Record<string, { value: string; label: string }[]> = {
  DRAFT: [{ value: 'DRAFT', label: 'Draft (not for sale)' }, { value: 'PUBLISHED', label: 'Published' }, { value: 'RETIRED', label: 'Retired' }],
  PUBLISHED: [{ value: 'PUBLISHED', label: 'Published' }, { value: 'RETIRED', label: 'Retired (no new members)' }],
  RETIRED: [{ value: 'PUBLISHED', label: 'Published' }, { value: 'RETIRED', label: 'Retired (no new members)' }]
};
function tierFields(r: MockRecord | undefined): FormField[] {
  const f = r?.fields ?? {};
  const status = str(f.status) || 'DRAFT';
  const on = (k: string) => f[k] === true;
  const n = (k: string, fallback = 0) => (r ? num(f[k]) : fallback);
  return [
    field('name', 'Name shoppers see (Plus, Premium)', 'text', true, { maxLength: 80, value: str(f.name) }),
    field('description', 'Short description', 'textarea', false, { maxLength: 500, value: str(f.description) }),
    field('status', 'Status', 'select', true, { options: TIER_STATUS_OPTIONS[status], value: status }),
    field('sortOrder', 'Order (lower is the entry tier; a higher tier is an upgrade)', 'number', true, { min: 0, max: 1000, value: n('sortOrder', 10) }),
    field('monthlyPrice', 'Monthly price (dollars)', 'number', true, { min: 0, max: 1000, value: r ? num(f.monthlyPriceMinor) / 100 : 0 }),
    field('yearlyPrice', 'Yearly price (dollars)', 'number', true, { min: 0, max: 10_000, value: r ? num(f.yearlyPriceMinor) / 100 : 0 }),
    field('trialDays', 'Free trial (days, 0 for none)', 'number', true, { min: 0, max: 90, value: n('trialDays', 14) }),
    field('freeDelivery', 'Free AfroTransact delivery', 'toggle', false, { value: on('freeDelivery') }),
    field('freeDeliveryMin', 'Free delivery: order minimum (dollars)', 'number', false, { min: 0, max: 10_000, value: n('freeDeliveryMin') }),
    field('freeDeliveryCap', 'Free delivery: most waived per order (dollars, 0 for no cap)', 'number', false, { min: 0, max: 10_000, value: n('freeDeliveryCap') }),
    field('freeShipping', 'Free carrier shipping', 'toggle', false, { value: on('freeShipping') }),
    field('freeShippingMin', 'Free shipping: order minimum (dollars)', 'number', false, { min: 0, max: 10_000, value: n('freeShippingMin') }),
    field('freeShippingCap', 'Free shipping: most waived per order (dollars, 0 for no cap)', 'number', false, { min: 0, max: 10_000, value: n('freeShippingCap') }),
    field('cashback', 'Cashback as credit on delivered orders', 'toggle', false, { value: on('cashback') }),
    field('cashbackPercent', 'Cashback: percent of the goods (0.01 to 25)', 'number', false, { min: 0, max: 25, value: n('cashbackPercent') }),
    field('cashbackMin', 'Cashback: order minimum (dollars)', 'number', false, { min: 0, max: 10_000, value: n('cashbackMin') }),
    field('cashbackCap', 'Cashback: most per order (dollars, 0 for no cap)', 'number', false, { min: 0, max: 10_000, value: n('cashbackCap') }),
    field('memberPrices', 'Member prices and deals', 'toggle', false, { value: on('memberPrices') }),
    field('earlyAccess', 'Early access to pre-order windows and delivery runs', 'toggle', false, { value: on('earlyAccess') }),
    field('earlyAccessHours', 'Early access: hours before everyone else (1 to 720)', 'number', false, { min: 0, max: 720, value: n('earlyAccessHours') }),
    field('prioritySupport', 'Priority support', 'toggle', false, { value: on('prioritySupport') }),
    field('boostedRewards', 'Bigger referral and gift rewards', 'toggle', false, { value: on('boostedRewards') }),
    field('boostedPercent', 'Bigger rewards: extra percent (0.01 to 100)', 'number', false, { min: 0, max: 100, value: n('boostedPercent') }),
    field('monthlyCredit', 'A credit every month', 'toggle', false, { value: on('monthlyCredit') }),
    field('monthlyCreditAmount', 'Monthly credit (dollars)', 'number', false, { min: 0, max: 1000, value: n('monthlyCreditAmount') })
  ];
}

const COOKIE_CATEGORY_NAMES: Record<string, string> = { necessary: 'Strictly necessary', functional: 'Functional', analytics: 'Analytics', advertising: 'Advertising' };
const JOB_STATUS_OPTIONS = [{ value: 'DRAFT', label: 'Draft (not on the careers page)' }, { value: 'OPEN', label: 'Open (listed, takes applications)' }, { value: 'CLOSED', label: 'Closed' }];
const jobFields = (f: Record<string, Scalar | FieldValue | undefined>): FormField[] => [
  field('title', 'Role title', 'text', true, { maxLength: 120, value: str(f.title) }),
  field('team', 'Team', 'text', true, { maxLength: 60, value: str(f.team) }),
  field('location', 'Location', 'text', true, { maxLength: 80, value: str(f.location) }),
  field('type', 'Type (Full-time, Hourly…)', 'text', true, { maxLength: 40, value: str(f.type) || 'Full-time' }),
  field('pay', 'Pay range shown to candidates', 'text', true, { maxLength: 60, value: str(f.pay) }),
  field('status', 'Status', 'select', true, { options: JOB_STATUS_OPTIONS, value: str(f.status) || 'DRAFT' }),
  field('summary', 'About the role', 'textarea', true, { maxLength: 4000, value: str(f.summary) }),
  field('responsibilities', 'What you will do (one per line)', 'textarea', false, { value: str(f.responsibilities) }),
  field('requirements', 'What you bring (one per line)', 'textarea', false, { value: str(f.requirements) }),
  field('sortOrder', 'Order in the list', 'number', false, { min: 0, max: 1000, value: num(f.sortOrder) })
];
const cookieFields = (f: Record<string, Scalar | FieldValue | undefined>): FormField[] => [
  field('provider', 'Who sets it', 'text', true, { maxLength: 80, value: str(f.provider) }),
  field('purpose', 'What it is for', 'textarea', true, { maxLength: 500, value: str(f.purpose) }),
  field('duration', 'How long it lives', 'text', true, { maxLength: 40, value: str(f.duration) }),
  field('category', 'Category', 'select', true, { options: Object.entries(COOKIE_CATEGORY_NAMES).map(([value, label]) => ({ value, label })), value: str(f.category) })
];

const MARKET_ORDER: Record<string, number> = { LIVE: 0, COMING_SOON: 1, PAUSED: 2, PLANNED: 3 };
const col = (key: string, label: string, kind: ColumnKind, width: number): ResourceColumn => ({ key, label, kind, width });
const facets = (...values: string[]): ResourceFacet[] => values.map((v) => ({ value: v, label: humanize(v) }));
const field = (key: string, label: string, type: FormField['type'], required: boolean, extra: Partial<FormField> = {}): FormField => ({ key, label, type, required, ...extra });
const form = (title: string, submitLabel: string, fields: FormField[], intro?: string, changeKeys?: string[]): StaffForm => ({ title, submitLabel, fields, ...(intro ? { intro } : {}), ...(changeKeys ? { changeKeys } : {}) });
const options = (...values: string[]) => values.map((v) => ({ value: v, label: humanize(v) }));
const str = (v: FieldValue | Scalar | undefined): string => (v === null || v === undefined ? '' : String(v));
const num = (v: FieldValue | Scalar | undefined): number => (typeof v === 'number' ? v : Number(v ?? 0));
const is = (r: MockRecord, ...statuses: string[]) => statuses.includes(str(r.fields.status));
const stateReason = (r: MockRecord, ...ok: string[]) => (is(r, ...ok) ? null : `Not possible while ${humanize(str(r.fields.status)).toLowerCase()}.`);
const log = (r: MockRecord, ctx: ActionCtx, text: string) => r.activity.unshift({ at: ctx.now.toISOString(), actor: ctx.actor, text } satisfies ActivityEntry);
const WHEN = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' });
/** Seller's "already decided" answer: what the application's latest decision was, by whom and when. */
const decidedIn =
  (...statuses: string[]) =>
  (r: MockRecord, ctx: ActionCtx): { mine: boolean; message: string } | null => {
    if (!is(r, ...statuses)) return null;
    const last = r.activity[0];
    const mine = last?.actor === ctx.actor;
    const status = humanize(str(r.fields.status)).toLowerCase();
    const by = last ? ` (by ${mine ? 'you' : last.actor}, ${WHEN.format(new Date(last.at)).replace(' at ', ', ')} UTC)` : '';
    return { mine, message: `This application is already ${status}${by}` };
  };
const finalStep = (r: MockRecord, ctx: ActionCtx) =>
  stateReason(r, 'AWAITING_FINAL_APPROVAL', 'FLAGGED') ?? (r.fields.reviewerId === ctx.actorId ? 'You reviewed step 1 — a different approver must decide step 2.' : null);
const setStatus = (status: string, text: string) => (r: MockRecord, _v: Record<string, FieldValue>, ctx: ActionCtx) => {
  r.fields.status = status;
  log(r, ctx, text);
};

export function humanize(s: string): string {
  const spaced = s
    .replace(/Minor$/, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

const TONES: Record<string, RecordTone> = {
  PENDING_REVIEW: 'brand', FLAGGED: 'bad', SUSPENDED: 'bad', AWAITING_FINAL_APPROVAL: 'warn', INFO_REQUESTED: 'warn', APPROVED: 'good', REJECTED: 'bad', LIVE: 'good',
  IN_REVIEW: 'brand', PAUSED: 'info', TAKEN_DOWN: 'bad', PENDING: 'warn', ESCALATED: 'bad', CLOSED: 'info', UNDER_REVIEW: 'brand', AWAITING_SELLER: 'warn',
  RESOLVED_REFUND: 'good', RESOLVED_DENIED: 'info', WITHDRAWN: 'info', REQUESTED: 'brand', ON_HOLD: 'bad', PAID: 'good', FAILED: 'bad', SELLABLE: 'good',
  QUARANTINED: 'bad', DRAFT: 'info', PENDING_APPROVAL: 'warn', SENT: 'info', CONFIRMED: 'info', RECEIVED: 'good', CANCELLED: 'bad', PLANNED: 'info',
  ASSIGNED: 'brand', IN_PROGRESS: 'brand', COMPLETED: 'good', OPEN: 'warn', RESOLVED: 'good', COMING_SOON: 'brand', SCHEDULED: 'brand', ENDED: 'info',
  ENABLED: 'good', DISABLED: 'bad', ACTIVE: 'good', IN_TRANSIT: 'info', REFUNDED: 'good', DELIVERED: 'good', PLACED: 'brand', DELIVERY_FAILED: 'bad',
  OUT_FOR_DELIVERY: 'info', PACKED: 'info', STATE: 'info', LOCAL: 'brand', ALERT: 'bad', BLOCKED: 'bad', AWAITING_ROUTE: 'warn', APPLIED: 'good',
  ACKNOWLEDGED: 'info', DUPLICATE: 'info'
};
export const toneOf = (status: string | null): RecordTone | null => (status ? (TONES[status] ?? 'info') : null);

export function detailKind(key: string, statusKey: string | undefined): DetailField['kind'] {
  if (key === statusKey) return 'status';
  if (/Minor$/.test(key)) return 'money';
  if (/At$/.test(key) || key === 'effectiveFrom') return 'datetime';
  if (/Date$/.test(key)) return 'date';
  if (/^(id|atin|sku|hash|lotNo|reference|number)$/.test(key)) return 'mono';
  return 'text';
}

const REASON_CODES = options('PROHIBITED_ITEM', 'UNAPPROVED_HEALTH_CLAIM', 'RESTRICTED_INGREDIENT', 'COUNTERFEIT', 'IMAGE_POLICY', 'MISLEADING_CONTENT', 'LABELLING', 'OTHER');
const REVIEW_REASON_OPTIONS = options('ABUSIVE', 'PERSONAL_INFORMATION', 'SPAM', 'OFF_TOPIC', 'CONFLICT_OF_INTEREST', 'OTHER');
const noteForm = (title: string, submit: string, required = true) => () => form(title, submit, [field('note', 'Note', 'textarea', required, { maxLength: 2000 })]);
const reasonForm = (title: string, submit: string) => () => form(title, submit, [field('reason', 'Reason', 'textarea', true, { maxLength: 1000 })]);

export const RESOURCES: Record<ResourceKey, MockResource> = {
  users: {
    title: 'People',
    // Like the BFF: staff by default (Settings › Staff accounts), customers on Customer support › Customers, everyone with ALL.
    queue: (r, status) => (status === 'ALL' ? true : status === 'CUSTOMERS' ? r.fields.principalType !== 'STAFF' : r.fields.principalType === 'STAFF'),
    columns: [col('name', 'Name', 'strong', 24), col('email', 'Email', 'text', 30), col('principalType', 'Type', 'text', 12), col('roles', 'Roles', 'text', 22), col('status', 'Status', 'status', 12)],
    statusKey: 'status',
    facets: facets('ACTIVE', 'DISABLED'),
    search: ['name', 'email'],
    searchPlaceholder: 'Search by name or email',
    exportable: true,
    titleOf: (r) => str(r.fields.name),
    subtitleOf: (r) => str(r.fields.email),
    actions: [
      {
        // Like the BFF: several roles at once, each unlocking more of the console.
        key: 'assign-role', label: 'Add roles', tone: 'primary', permission: 'access:admin', when: () => null,
        form: () => form('Add roles', 'Add', [field('roleKeys', 'Roles', 'multiselect', true, { options: options('platform.customer_support', 'platform.finance', 'platform.trust_safety', 'platform.marketing', 'platform.auditor') }), field('reason', 'Reason', 'text', true, { maxLength: 300 })]),
        apply: (r, v, ctx) => {
          const roles = new Set(str(r.fields.roles).split(', ').filter(Boolean));
          const added = (Array.isArray(v.roleKeys) ? v.roleKeys : [v.roleKey]).map(String).filter(Boolean);
          added.forEach((k) => roles.add(k));
          r.fields.roles = [...roles].join(', ');
          log(r, ctx, `Assigned ${added.join(', ')} — ${str(v.reason)}`);
        }
      },
      { key: 'disable', label: 'Disable account', tone: 'danger', permission: 'access:admin', when: (r) => (r.fields.enabled ? null : 'Already disabled.'), form: reasonForm('Disable the account', 'Disable'), apply: (r, v, ctx) => { r.fields.enabled = false; r.fields.status = 'DISABLED'; log(r, ctx, `Disabled — ${str(v.reason)}`); } },
      { key: 'enable', label: 'Enable account', tone: 'neutral', permission: 'access:admin', when: (r) => (r.fields.enabled ? 'Already enabled.' : null), confirm: 'Re-enable this account?', apply: (r, _v, ctx) => { r.fields.enabled = true; r.fields.status = 'ACTIVE'; log(r, ctx, 'Enabled'); } }
    ]
  },
  // Customers in the sidebar (like the BFF): shoppers' accounts, with the account actions and no staff roles.
  customers: {
    title: 'Customers',
    columns: [col('name', 'Name', 'strong', 28), col('email', 'Email', 'text', 34), col('status', 'Status', 'status', 12)],
    statusKey: 'status',
    facets: facets('ACTIVE', 'DISABLED'),
    search: ['name', 'email'],
    searchPlaceholder: 'Search by name or email',
    exportable: true,
    titleOf: (r) => str(r.fields.name),
    subtitleOf: (r) => str(r.fields.email),
    actions: [
      { key: 'disable', label: 'Disable account', tone: 'danger', permission: 'access:admin', when: (r) => (r.fields.enabled ? null : 'Already disabled.'), form: reasonForm('Disable the account', 'Disable'), apply: (r, v, ctx) => { r.fields.enabled = false; r.fields.status = 'DISABLED'; log(r, ctx, `Disabled — ${str(v.reason)}`); } },
      { key: 'enable', label: 'Enable account', tone: 'neutral', permission: 'access:admin', when: (r) => (r.fields.enabled ? 'Already enabled.' : null), confirm: 'Re-enable this account?', apply: (r, _v, ctx) => { r.fields.enabled = true; r.fields.status = 'ACTIVE'; log(r, ctx, 'Enabled'); } }
    ]
  },
  roles: {
    title: 'Roles',
    columns: [col('name', 'Role', 'strong', 26), col('key', 'Key', 'mono', 28), col('description', 'What it can do', 'text', 46)],
    facets: [],
    exportable: false,
    titleOf: (r) => str(r.fields.name),
    subtitleOf: (r) => str(r.fields.key),
    actions: [
      {
        key: 'add-permission', label: 'Add permission', tone: 'neutral', permission: 'access:admin', when: () => null,
        form: () => form('Add a permission to the role', 'Add', [field('permissionKey', 'Permission', 'text', true, { pattern: '^[a-z]+:[a-z.:-]+$' }), field('reason', 'Reason', 'text', true)]),
        apply: (r, v, ctx) => log(r, ctx, `Added ${str(v.permissionKey)} — ${str(v.reason)}`)
      }
    ]
  },
  applications: {
    title: 'Applications',
    columns: [col('reference', 'Reference', 'mono', 11), col('displayName', 'Business', 'strong', 16), col('kind', 'Kind', 'text', 7), col('with', 'With', 'text', 12), col('waiting', 'Waiting', 'duration', 8), col('sla', 'SLA', 'text', 8), col('escalation', 'Escalation', 'text', 9), col('planCode', 'Plan', 'text', 7), col('submittedAt', 'Submitted', 'date', 10), col('status', 'Status', 'status', 12)],
    statusKey: 'status',
    facets: APPLICATION_QUEUES,
    queue: inQueue,
    banner: (r) => (r.fields.returnedByName && r.fields.stage === 'REVIEW' ? { tone: 'warn', title: 'Returned by approver', text: `Sent back by ${str(r.fields.returnedByName)}: ${str(r.fields.returnNote)}${num(r.fields.returnCount) > 1 ? ` (sent back ${num(r.fields.returnCount)} times)` : ''}` } : null),
    exportable: true,
    titleOf: (r) => str(r.fields.displayName),
    subtitleOf: (r) => `${str(r.fields.reference)} · ${humanize(str(r.fields.kind))} · ${stageLine(r)}`,
    ids: { reviewerId: 'Reviewer' },
    sections: [
      ['Who has it', ['with', 'sla', 'escalation']],
      ['Business', ['displayName', 'legalName', 'kind', 'entityType', 'state', 'planCode', 'contactEmail']],
      ['Review', ['status', 'reviewStep', 'reviewerName', 'failedChecks', 'taxIdMasked', 'submittedAt']]
    ],
    actions: [
      ...ASSIGNMENT_ACTIONS,
      { key: 'review-approve', label: 'Approve', tone: 'primary', permission: 'applications:review', level: 'APPROVE', form: noteForm('Approve for final review', 'Approve', false), when: (r) => stateReason(r, 'PENDING_REVIEW'), already: decidedIn('APPROVED', 'REJECTED'), apply: (r, v, ctx) => { r.fields.status = 'AWAITING_FINAL_APPROVAL'; r.fields.reviewerId = ctx.actorId; r.fields.reviewerName = ctx.actor; r.fields.reviewStep = 2; log(r, ctx, `Step 1 approved${v.note ? ` — ${str(v.note)}` : ''}`); } },
      { key: 'review-flag', label: 'Flag for senior review', tone: 'neutral', more: true, permission: 'applications:review', level: 'APPROVE', form: () => form('Flag for senior review', 'Flag', [field('failedChecks', 'Failed checks', 'multiselect', true, { options: options('TIN_MISMATCH', 'DOCUMENT_UNREADABLE', 'PROHIBITED_CATEGORY', 'ADDRESS_UNVERIFIED') }), field('note', 'Note', 'textarea', false)]), when: (r) => stateReason(r, 'PENDING_REVIEW'), already: decidedIn('APPROVED', 'REJECTED'), apply: (r, v, ctx) => { r.fields.status = 'FLAGGED'; r.fields.reviewerId = ctx.actorId; r.fields.reviewerName = ctx.actor; r.fields.failedChecks = (Array.isArray(v.failedChecks) ? v.failedChecks : []).join(', '); log(r, ctx, 'Flagged'); } },
      { key: 'review-request-info', label: 'Return to applicant', tone: 'neutral', permission: 'applications:review', level: 'APPROVE', form: () => form('Return to the applicant', 'Return to applicant', [field('requestedItems', 'What is missing', 'textarea', true, { help: 'One item per line' }), field('note', 'Message to the applicant', 'textarea', true)]), when: (r) => stateReason(r, 'PENDING_REVIEW', 'FLAGGED'), already: decidedIn('APPROVED', 'REJECTED'), apply: setStatus('INFO_REQUESTED', 'Returned to the applicant') },
      { key: 'final-request-info', label: 'Return to applicant', tone: 'neutral', permission: 'applications:approve', level: 'APPROVE', form: () => form('Return to the applicant', 'Return to applicant', [field('requestedItems', 'What is missing', 'textarea', true, { help: 'One item per line' }), field('note', 'Message to the applicant', 'textarea', true)]), when: finalStep, already: decidedIn('APPROVED', 'REJECTED'), apply: setStatus('INFO_REQUESTED', 'Returned to the applicant') },
      { key: 'final-approve', label: 'Final approval', tone: 'primary', permission: 'applications:approve', level: 'APPROVE', form: noteForm('Give final approval', 'Approve', false), when: finalStep, already: decidedIn('APPROVED', 'REJECTED'), apply: setStatus('APPROVED', 'Final approval — organisation approved') },
      { key: 'send-back', label: 'Send back to reviewer', tone: 'neutral', permission: 'applications:approve', level: 'APPROVE', form: noteForm('Send back to the reviewer', 'Send back'), when: finalStep, already: decidedIn('APPROVED', 'REJECTED'), apply: setStatus('PENDING_REVIEW', 'Sent back to step 1') },
      { key: 'reject', label: 'Reject', tone: 'danger', permission: 'applications:approve', level: 'APPROVE', form: noteForm('Reject the application', 'Reject'), when: finalStep, already: decidedIn('APPROVED', 'REJECTED'), apply: setStatus('REJECTED', 'Rejected') }
    ]
  },
  orders: {
    title: 'Orders',
    columns: [col('orderNumber', 'Order', 'mono', 13), col('customer', 'Customer', 'strong', 18), col('seller', 'Seller', 'text', 18), col('totalMinor', 'Total', 'money', 11), col('placedAt', 'Placed', 'datetime', 16), col('shipmentStatus', 'Shipment', 'status', 14), col('status', 'Order', 'status', 10)],
    statusKey: 'status',
    facets: facets('OPEN', 'COMPLETED', 'CANCELLED'),
    search: ['orderNumber'],
    searchPlaceholder: 'Order number (AT-…)',
    cursor: true,
    exportable: true,
    ids: { customerId: 'Customer' },
    titleOf: (r) => `Order ${r.id}`,
    subtitleOf: (r) => `${str(r.fields.customer)} · ${str(r.fields.shipTo)}`,
    sheetSections: orderSections,
    shipments: shipmentsOf,
    shipmentPermissions: ['orders:manage'],
    linesTitle: 'Shipments',
    links: (r) => [
      { label: 'Open in customer support', href: `/support?customer=${encodeURIComponent(str(r.fields.customerId))}` },
      ...((r.lines ?? []).some((l) => staffDelivers(l) && ['READY', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERY_FAILED'].includes(str(l.status))) ? [{ label: 'Open in Delivery', href: `/delivery?q=${encodeURIComponent(r.id)}` }] : [])
    ],
    actions: [
      {
        key: 'shipment-status', label: 'Set shipment status', tone: 'neutral', permission: 'orders:manage', when: (r) => noStepReason(r),
        form: (r) =>
          form('What happened to the shipment?', 'Save', [
            field('step', 'Next step', 'select', true, { options: stepOptions(r) }),
            field('reason', 'Reason or note', 'text', false, { maxLength: 500 }),
            field('handoverCode', 'Customer’s code (handing over a pickup order)', 'text', false, { pattern: '^\\d{4}$' })
          ]),
        apply: (r, v, ctx) =>
          applyShipmentStep(r, v, ctx.actor, ctx.now, ctx.fail ?? ((errors) => { throw new Error(JSON.stringify(errors)); }))
      },
      {
        // The seller ships and updates their own orders; only a holder of orders:override-shipment forces a later status, with a reason.
        key: 'shipment-override', label: 'Override status', tone: 'neutral', permission: 'orders:override-shipment', when: (r) => (overrideOptions(r, { deliver: false, override: true }).length ? null : 'Nothing to override: the seller ships no open shipment on this order.'),
        form: (r) =>
          form('Override the seller’s status', 'Override', [
            field('step', 'New status', 'select', true, { options: overrideOptions(r, { deliver: false, override: true }) }),
            field('reason', 'Why are you overriding it?', 'text', true, { maxLength: 500 })
          ]),
        apply: (r, v, ctx) =>
          applyShipmentOverride(r, v, ctx.actor, ctx.now, { deliver: false, override: true }, ctx.fail ?? ((errors) => { throw new Error(JSON.stringify(errors)); }))
      }
    ]
  },
  products: {
    title: 'Products',
    columns: [col('atin', 'ATIN', 'mono', 15), col('title', 'Product', 'strong', 30), col('seller', 'Seller', 'text', 20), col('productType', 'Type', 'text', 15), col('status', 'Status', 'status', 20)],
    statusKey: 'status',
    facets: facets('IN_REVIEW', 'HELD_FOR_TAX', 'LIVE', 'PAUSED', 'REJECTED', 'TAKEN_DOWN'),
    rowActions: ['approve', 'reject', 'takedown', 'restore'],
    search: ['title', 'atin'],
    searchPlaceholder: 'Title or ATIN',
    exportable: true,
    titleOf: (r) => str(r.fields.title),
    subtitleOf: (r) => `${str(r.fields.atin)} · ${str(r.fields.seller)}`,
    actions: [
      { key: 'approve', label: 'Approve', tone: 'primary', permission: 'catalog:moderate', confirm: 'Approve this product and make it live?', when: (r) => stateReason(r, 'IN_REVIEW', 'HELD_FOR_TAX'), apply: setStatus('LIVE', 'Approved') },
      { key: 'reject', label: 'Reject', tone: 'danger', permission: 'catalog:moderate', form: noteForm('Reject the product', 'Reject'), when: (r) => stateReason(r, 'IN_REVIEW', 'HELD_FOR_TAX'), apply: (r, v, ctx) => { r.fields.status = 'REJECTED'; r.fields.moderationNote = str(v.note); log(r, ctx, 'Rejected'); } },
      { key: 'takedown', label: 'Take down', tone: 'danger', permission: 'catalog:moderate', form: () => form('Take the listing down', 'Take down', [field('reasonCode', 'Reason', 'select', true, { options: REASON_CODES }), field('note', 'Note', 'textarea', false)]), when: (r) => stateReason(r, 'LIVE', 'PAUSED'), apply: setStatus('TAKEN_DOWN', 'Taken down') },
      { key: 'restore', label: 'Restore', tone: 'neutral', permission: 'catalog:moderate', form: noteForm('Restore the listing', 'Restore', false), when: (r) => stateReason(r, 'TAKEN_DOWN'), apply: setStatus('LIVE', 'Restored') }
    ]
  },
  moderation: {
    title: 'Moderation queue',
    columns: [col('title', 'Listing', 'strong', 28), col('seller', 'Seller', 'text', 18), col('type', 'Type', 'text', 14), col('aiFlag', 'AI flag', 'text', 18), col('dueAt', 'Due', 'datetime', 12), col('status', 'Status', 'status', 10)],
    statusKey: 'status',
    facets: facets('PENDING', 'ESCALATED', 'APPROVED', 'REJECTED'),
    exportable: true,
    titleOf: (r) => str(r.fields.title),
    subtitleOf: (r) => `${humanize(str(r.fields.type))} · ${str(r.fields.seller)}`,
    actions: [
      { key: 'assign', label: 'Assign to me', tone: 'neutral', permission: 'catalog:moderate', confirm: 'Take this item?', when: (r) => stateReason(r, 'PENDING', 'ESCALATED'), apply: (r, _v, ctx) => { r.fields.assignee = ctx.actor; log(r, ctx, 'Assigned to me'); } },
      { key: 'approve', label: 'Allow', tone: 'primary', permission: 'catalog:moderate', level: 'APPROVE', form: noteForm('Allow the listing', 'Allow', false), when: (r) => stateReason(r, 'PENDING', 'ESCALATED'), apply: setStatus('APPROVED', 'Allowed') },
      { key: 'reject', label: 'Remove', tone: 'danger', permission: 'catalog:moderate', level: 'APPROVE', form: () => form('Remove the listing', 'Remove', [field('reasonCode', 'Reason', 'select', true, { options: REASON_CODES }), field('note', 'Note', 'textarea', false)]), when: (r) => stateReason(r, 'PENDING', 'ESCALATED'), apply: setStatus('REJECTED', 'Removed') },
      { key: 'escalate', label: 'Escalate', tone: 'neutral', permission: 'catalog:moderate', form: reasonForm('Escalate to senior review', 'Escalate'), when: (r) => stateReason(r, 'PENDING'), apply: setStatus('ESCALATED', 'Escalated') }
    ]
  },
  'product-reviews': {
    title: 'Product reviews',
    columns: [col('productTitle', 'Product', 'strong', 26), col('rating', 'Rating', 'number', 8), col('reviewerName', 'Shown as', 'text', 14), col('seller', 'Seller', 'text', 16), col('reportCount', 'Reports', 'number', 8), col('createdAt', 'Written', 'datetime', 14), col('status', 'Status', 'status', 10)],
    statusKey: 'status',
    facets: facets('PENDING', 'PUBLISHED', 'REJECTED', 'REMOVED'),
    search: ['atin', 'productTitle'],
    searchPlaceholder: 'Product ATIN',
    exportable: true,
    titleOf: (r) => `${'★'.repeat(Number(r.fields.rating))}${'☆'.repeat(5 - Number(r.fields.rating))} · ${str(r.fields.productTitle)}`,
    subtitleOf: (r) => `${str(r.fields.atin)} · shown as ${str(r.fields.reviewerName)}`,
    actions: [
      { key: 'approve', label: 'Publish', tone: 'primary', permission: 'catalog:moderate', level: 'APPROVE', form: noteForm('Publish the review', 'Publish', false), when: (r) => stateReason(r, 'PENDING', 'REJECTED', 'REMOVED'), apply: setStatus('PUBLISHED', 'Published') },
      { key: 'reject', label: 'Reject', tone: 'danger', permission: 'catalog:moderate', level: 'APPROVE', form: () => form('Reject the review', 'Reject', [field('reasonCode', 'Reason (the customer sees it)', 'select', true, { options: REVIEW_REASON_OPTIONS }), field('note', 'Note', 'textarea', false)]), when: (r) => stateReason(r, 'PENDING'), apply: setStatus('REJECTED', 'Rejected') },
      { key: 'remove', label: 'Remove', tone: 'danger', permission: 'catalog:moderate', level: 'APPROVE', form: () => form('Take the review down', 'Remove', [field('reasonCode', 'Reason (the customer sees it)', 'select', true, { options: REVIEW_REASON_OPTIONS }), field('note', 'Note', 'textarea', false)]), when: (r) => stateReason(r, 'PENDING', 'PUBLISHED'), apply: setStatus('REMOVED', 'Removed') }
    ]
  },
  claims: {
    title: 'A-to-z claims',
    columns: [col('reference', 'Claim', 'mono', 13), col('type', 'Type', 'text', 18), col('orderNumber', 'Order', 'mono', 13), col('seller', 'Seller', 'text', 18), col('amountMinor', 'Amount', 'money', 11), col('openedAt', 'Opened', 'date', 12), col('status', 'Status', 'status', 15)],
    statusKey: 'status',
    facets: facets('AWAITING_SELLER', 'UNDER_REVIEW', 'ESCALATED', 'RESOLVED_REFUND', 'RESOLVED_DENIED'),
    exportable: true,
    ids: { customerId: 'Customer' },
    titleOf: (r) => `Claim ${str(r.fields.reference)}`,
    subtitleOf: (r) => `${humanize(str(r.fields.type))} · order ${str(r.fields.orderNumber)}`,
    links: (r) => [{ label: `Order ${str(r.fields.orderNumber)}`, href: `/orders?open=${encodeURIComponent(str(r.fields.orderNumber))}` }, { label: 'Customer 360', href: `/support?customer=${encodeURIComponent(str(r.fields.customerId))}` }],
    actions: [
      {
        key: 'refund', label: 'Refund', tone: 'primary', permission: 'disputes:manage', form: noteForm('Decide with a refund', 'Refund'),
        when: (r, ctx) => stateReason(r, 'UNDER_REVIEW', 'ESCALATED', 'AWAITING_SELLER') ?? (ctx.refundLimit !== null && num(r.fields.amountMinor) > ctx.refundLimit ? `Above your refund limit ($${(ctx.refundLimit / 100).toFixed(2)}).` : null),
        apply: (r, v, ctx) => { r.fields.status = 'RESOLVED_REFUND'; r.fields.refundMinor = num(r.fields.amountMinor); log(r, ctx, `Refunded — ${str(v.note)}`); }
      },
      { key: 'deny', label: 'Deny', tone: 'danger', permission: 'disputes:manage', form: noteForm('Deny the claim', 'Deny'), when: (r) => stateReason(r, 'UNDER_REVIEW', 'ESCALATED', 'AWAITING_SELLER'), apply: setStatus('RESOLVED_DENIED', 'Denied') },
      { key: 'escalate', label: 'Escalate', tone: 'neutral', permission: 'disputes:manage', form: reasonForm('Escalate the claim', 'Escalate'), when: (r) => stateReason(r, 'UNDER_REVIEW', 'AWAITING_SELLER'), apply: setStatus('ESCALATED', 'Escalated') }
    ]
  },
  returns: {
    title: 'Returns',
    columns: [col('number', 'RMA', 'mono', 18), col('orderNumber', 'Order', 'mono', 14), col('reason', 'Reason', 'text', 18), col('method', 'Method', 'text', 14), col('estimateMinor', 'Refund est.', 'money', 14), col('status', 'Status', 'status', 12), col('createdAt', 'Opened', 'date', 10)],
    statusKey: 'status',
    facets: facets('REQUESTED', 'APPROVED', 'IN_TRANSIT', 'RECEIVED', 'REFUNDED', 'REJECTED'),
    cursor: true,
    exportable: true,
    ids: { customerId: 'Customer' },
    titleOf: (r) => `Return ${str(r.fields.number)}`,
    subtitleOf: (r) => `Order ${str(r.fields.orderNumber)}`,
    links: (r) => [{ label: 'Customer 360', href: `/support?customer=${encodeURIComponent(str(r.fields.customerId))}` }],
    actions: [
      { key: 'approve', label: 'Approve', tone: 'primary', permission: 'returns:manage', form: noteForm('Approve the return', 'Approve', false), when: (r) => stateReason(r, 'REQUESTED'), apply: setStatus('APPROVED', 'Approved') },
      { key: 'reject', label: 'Reject', tone: 'danger', permission: 'returns:manage', form: noteForm('Reject the return', 'Reject'), when: (r) => stateReason(r, 'REQUESTED'), apply: setStatus('REJECTED', 'Rejected') },
      { key: 'receive', label: 'Mark received', tone: 'neutral', permission: 'returns:manage', confirm: 'Mark the parcel as received?', when: (r) => stateReason(r, 'APPROVED', 'IN_TRANSIT'), apply: setStatus('RECEIVED', 'Parcel received') }
    ]
  },
  payouts: {
    title: 'Payout requests',
    columns: [col('org', 'Organisation', 'strong', 22), col('requestedBy', 'Requested by', 'text', 16), col('amountMinor', 'Amount', 'money', 14), col('requestedAt', 'Requested', 'date', 14), col('holdReason', 'Hold reason', 'text', 18), col('status', 'Status', 'status', 14)],
    statusKey: 'status',
    facets: facets('REQUESTED', 'ON_HOLD', 'APPROVED', 'PAID', 'FAILED'),
    cursor: true,
    exportable: true,
    titleOf: (r) => `Payout to ${str(r.fields.org)}`,
    subtitleOf: (r) => `Requested by ${str(r.fields.requestedBy)}`,
    actions: [
      { key: 'approve', label: 'Approve & pay', tone: 'primary', permission: 'payouts:approve', level: 'APPROVE', confirm: 'Create the Stripe payout now?', when: (r) => stateReason(r, 'REQUESTED'), apply: setStatus('APPROVED', 'Approved — Stripe payout created') },
      { key: 'hold', label: 'Hold', tone: 'danger', permission: 'payouts:approve', level: 'APPROVE', form: reasonForm('Put the payout on hold', 'Hold'), when: (r) => stateReason(r, 'REQUESTED'), apply: (r, v, ctx) => { r.fields.status = 'ON_HOLD'; r.fields.holdReason = str(v.reason); log(r, ctx, `Held — ${str(v.reason)}`); } },
      { key: 'release', label: 'Release', tone: 'neutral', permission: 'payouts:approve', level: 'APPROVE', confirm: 'Release the hold?', when: (r) => stateReason(r, 'ON_HOLD'), apply: (r, _v, ctx) => { r.fields.status = 'REQUESTED'; r.fields.holdReason = null; log(r, ctx, 'Released'); } }
    ]
  },
  inventory: {
    title: 'Lots',
    columns: [col('sku', 'SKU', 'mono', 12), col('lotNo', 'Lot', 'mono', 13), col('node', 'Centre', 'text', 10), col('qtyOnHand', 'On hand', 'number', 8), col('qtyReserved', 'Reserved', 'number', 8), col('qtyAvailable', 'Available', 'number', 8),
      col('costPaid', 'Unit cost paid', 'text', 13), col('unitCostUsdMinor', 'Unit cost (USD)', 'money', 10), col('expDate', 'Expires', 'date', 10), col('status', 'Status', 'status', 8)],
    statusKey: 'status',
    facets: facets('SELLABLE', 'QUARANTINED', 'DAMAGED', 'EXPIRED'),
    search: ['sku', 'lotNo'],
    searchPlaceholder: 'SKU or lot number',
    exportable: true,
    titleOf: (r) => `${str(r.fields.sku)} · ${str(r.fields.lotNo)}`,
    subtitleOf: (r) => `${str(r.fields.node)} · bin ${str(r.fields.bin)}`,
    actions: [
      {
        key: 'cycle-count', label: 'Cycle count', tone: 'primary', permission: 'inventory:adjust', when: () => null,
        form: (r) => form('Post a counted quantity', 'Post count', [field('countedQty', 'Counted quantity', 'number', true, { min: 0, max: 100_000, value: num(r.fields.qtyOnHand) }), field('reason', 'Reason', 'text', true, { maxLength: 200 })]),
        apply: (r, v, ctx) => { r.fields.qtyOnHand = num(v.countedQty); r.fields.qtyAvailable = num(v.countedQty) - num(r.fields.qtyReserved); log(r, ctx, `Counted ${num(v.countedQty)} — ${str(v.reason)}`); }
      },
      { key: 'quarantine', label: 'Quarantine', tone: 'danger', permission: 'inventory:adjust', form: reasonForm('Quarantine the lot', 'Quarantine'), when: (r) => stateReason(r, 'SELLABLE'), apply: setStatus('QUARANTINED', 'Quarantined') },
      { key: 'release', label: 'Release to sale', tone: 'neutral', permission: 'inventory:adjust', form: reasonForm('Release after inspection', 'Release'), when: (r) => stateReason(r, 'QUARANTINED', 'DAMAGED'), apply: setStatus('SELLABLE', 'Released to sale') }
    ]
  },
  'purchase-orders': {
    title: 'Purchase orders',
    columns: [col('number', 'PO', 'mono', 12), col('supplier', 'Supplier', 'strong', 24), col('destination', 'Ship to', 'text', 14), col('expectedDate', 'Expected', 'date', 13), col('totalMinor', 'Total', 'money', 14), col('status', 'Status', 'status', 23)],
    statusKey: 'status',
    facets: facets('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SENT', 'CONFIRMED', 'RECEIVED', 'CANCELLED'),
    exportable: true,
    titleOf: (r) => `${str(r.fields.number)} · ${str(r.fields.supplier)}`,
    subtitleOf: (r) => `${str(r.fields.incoterm)} → ${str(r.fields.destination)}`,
    linesTitle: 'Lines',
    lineColumns: [col('sku', 'SKU', 'mono', 20), col('title', 'Item', 'strong', 40), col('quantity', 'Qty', 'number', 15), col('unitCostMinor', 'Unit cost', 'money', 25)],
    actions: [
      { key: 'submit', label: 'Submit for approval', tone: 'primary', permission: 'retail:po:write', confirm: 'Submit this PO for approval?', when: (r) => stateReason(r, 'DRAFT'), apply: setStatus('PENDING_APPROVAL', 'Submitted for approval') },
      { key: 'approve', label: 'Approve', tone: 'primary', permission: 'retail:po:approve', level: 'APPROVE', form: noteForm('Approve the PO', 'Approve', false), when: (r) => stateReason(r, 'PENDING_APPROVAL'), apply: setStatus('APPROVED', 'Approved') },
      { key: 'send-back', label: 'Send back', tone: 'neutral', permission: 'retail:po:approve', level: 'APPROVE', form: noteForm('Send back to the buyer', 'Send back'), when: (r) => stateReason(r, 'PENDING_APPROVAL'), apply: setStatus('DRAFT', 'Sent back to the buyer') },
      { key: 'cancel', label: 'Cancel PO', tone: 'danger', permission: 'retail:po:write', form: noteForm('Cancel the PO', 'Cancel PO'), when: (r) => stateReason(r, 'DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SENT'), apply: setStatus('CANCELLED', 'Cancelled') }
    ]
  },
  routes: {
    title: 'Routes',
    columns: [col('name', 'Route', 'mono', 16), col('zone', 'Zone', 'text', 14), col('window', 'Window', 'text', 12), col('driver', 'Driver', 'strong', 18), col('stops', 'Stops', 'number', 8), col('serviceDate', 'Date', 'date', 12), col('status', 'Status', 'status', 20)],
    statusKey: 'status',
    facets: facets('PLANNED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'),
    cursor: true,
    exportable: true,
    titleOf: (r) => `Route ${str(r.fields.name)}`,
    subtitleOf: (r) => `${str(r.fields.zone)} · ${str(r.fields.window)}`,
    linesTitle: 'Stops',
    lineColumns: [col('seq', '#', 'number', 8), col('address', 'Address', 'text', 52), col('packages', 'Packages', 'number', 15), col('status', 'Status', 'status', 25)],
    actions: [
      {
        key: 'assign', label: 'Assign driver', tone: 'primary', permission: 'delivery:dispatch', when: (r) => stateReason(r, 'PLANNED', 'ASSIGNED'),
        form: () => form('Assign a driver', 'Assign', [field('driverId', 'Driver', 'text', true, { maxLength: 64, lookup: 'drivers' }), field('vehicleId', 'Vehicle', 'text', false, { maxLength: 40 })]),
        apply: (r, v, ctx) => { r.fields.driver = MOCK_DRIVERS.find((d) => d.id === v.driverId)?.name ?? 'Driver'; r.fields.vehicle = str(v.vehicleId) || null; r.fields.status = 'ASSIGNED'; log(r, ctx, `Assigned ${str(r.fields.driver)}`); }
      },
      { key: 'cancel', label: 'Cancel route', tone: 'danger', permission: 'delivery:dispatch', form: reasonForm('Cancel the route', 'Cancel route'), when: (r) => stateReason(r, 'PLANNED', 'ASSIGNED'), apply: setStatus('CANCELLED', 'Cancelled — shipments back to the pool') }
    ],
    /* The route builder (fulfilment POST /v1/dispatch/routes/build): the depot's waiting shipments planned into routes per zone. */
    create: {
      permission: 'delivery:dispatch',
      form: form('Build routes from the waiting shipments', 'Build routes', [
        field('depotNodeId', 'Depot (fulfilment centre)', 'text', true, { maxLength: 40, value: 'HOU-FC' }),
        field('serviceDate', 'Service date', 'date', true),
        field('maxDropoffs', 'Drop-offs per route', 'number', false, { min: 0, max: 200, value: 25 }),
        field('window', 'Delivery window', 'text', false, { maxLength: 60 })
      ]),
      build: (v, id, ctx) => ({
        id,
        fields: { name: `${str(v.depotNodeId).slice(0, 3)}-NEW-${str(v.serviceDate).slice(5)}`, zone: 'Alief', serviceDate: str(v.serviceDate), window: str(v.window) || '9am–1pm', driver: null, vehicle: null, status: 'PLANNED', stops: 0, perishable: false },
        activity: [{ at: ctx.now.toISOString(), actor: ctx.actor, text: 'Route built from the waiting shipments' }],
        lines: []
      })
    }
  },
  'dispatch-shipments': {
    title: 'Waiting shipments',
    columns: [col('orderNumber', 'Order', 'mono', 14), col('sellerName', 'Seller', 'strong', 16), col('origin', 'Origin', 'text', 10), col('place', 'Deliver to', 'text', 18), col('units', 'Units', 'number', 7), col('perishable', 'Perishable', 'text', 9), col('promisedBy', 'Promised by', 'date', 11), col('status', 'Status', 'status', 15)],
    statusKey: 'status',
    facets: [],
    search: ['orderNumber', 'sellerName', 'place'],
    cursor: true,
    exportable: true,
    titleOf: (r) => `Shipment ${str(r.fields.orderNumber)}`,
    subtitleOf: (r) => `${str(r.fields.sellerName)} · ${str(r.fields.place)}`,
    actions: []
  },
  'sos-alerts': {
    title: 'SOS alerts',
    columns: [col('kind', 'Emergency', 'strong', 14), col('driverName', 'Driver', 'text', 16), col('routeName', 'Route', 'text', 16), col('where', 'Where (GPS)', 'mono', 18), col('note', 'Note', 'text', 22), col('raisedAt', 'Raised', 'datetime', 14), col('status', 'Status', 'status', 10)],
    statusKey: 'status',
    facets: [],
    cursor: true,
    exportable: true,
    titleOf: (r) => `SOS: ${str(r.fields.kind)}`,
    ids: { driverId: 'Driver', routeId: 'Route' },
    subtitleOf: (r) => `Driver ${str(r.fields.driverName)} · route ${str(r.fields.routeName)}`,
    actions: [
      { key: 'acknowledge', label: 'Acknowledge', tone: 'primary', permission: 'delivery:dispatch', confirm: 'Acknowledge this SOS? The driver sees that dispatch is on it.', when: (r) => stateReason(r, 'ALERT'), apply: setStatus('ACKNOWLEDGED', 'SOS acknowledged') }
    ]
  },
  'vehicle-defects': {
    title: 'Vehicle defects',
    columns: [col('vehicleId', 'Vehicle', 'mono', 12), col('driverName', 'Driver', 'text', 14), col('routeName', 'Route', 'text', 14), col('failed', 'Failed checks', 'text', 20), col('note', 'Note', 'text', 20), col('reportedAt', 'Reported', 'datetime', 12), col('status', 'Status', 'status', 10)],
    statusKey: 'status',
    facets: [],
    cursor: true,
    exportable: true,
    titleOf: (r) => `Defect on ${str(r.fields.vehicleId)}`,
    ids: { driverId: 'Driver', routeId: 'Route' },
    subtitleOf: (r) => `Route ${str(r.fields.routeName)} · driver ${str(r.fields.driverName)}`,
    actions: [
      { key: 'resolve', label: 'Resolve and unblock the route', tone: 'primary', permission: 'delivery:dispatch', form: noteForm('Resolve the defect (the driver re-inspects before starting)', 'Resolve', false), when: (r) => stateReason(r, 'OPEN', 'BLOCKED'), apply: setStatus('RESOLVED', 'Defect resolved, route unblocked') }
    ]
  },
  'driver-events': {
    title: 'Driver events',
    columns: [col('capturedAt', 'When', 'datetime', 14), col('type', 'Event', 'strong', 18), col('driverName', 'Driver', 'text', 14), col('routeName', 'Route', 'text', 14), col('stopName', 'Stop', 'text', 14), col('message', 'Detail', 'text', 18), col('outcome', 'Outcome', 'status', 10)],
    statusKey: 'outcome',
    facets: facets('APPLIED', 'DUPLICATE', 'REJECTED'),
    search: ['type'],
    cursor: true,
    exportable: true,
    titleOf: (r) => str(r.fields.type),
    ids: { driverId: 'Driver', routeId: 'Route', stopId: 'Stop' },
    subtitleOf: (r) => `Driver ${str(r.fields.driverName)} · ${str(r.fields.capturedAt)}`,
    actions: []
  },
  'support-cases': {
    title: 'Support cases',
    columns: [col('reference', 'Case', 'mono', 12), col('customer', 'Customer', 'strong', 18), col('reason', 'Reason', 'text', 22), col('assignee', 'Assignee', 'text', 16), col('openedAt', 'Opened', 'datetime', 16), col('status', 'Status', 'status', 16)],
    statusKey: 'status',
    facets: facets('OPEN', 'IN_PROGRESS', 'RESOLVED'),
    exportable: true,
    ids: { customerId: 'Customer' },
    titleOf: (r) => `${str(r.fields.reference)} · ${str(r.fields.reason)}`,
    subtitleOf: (r) => str(r.fields.customer),
    sections: [['Case', ['reference', 'source', 'status', 'assignee', 'slaState', 'openedAt']], ['Lola hand-off', ['customer', 'orderNumber', 'reason', 'summary']]],
    links: (r) => [
      { label: 'Open customer 360', href: `/support?customer=${encodeURIComponent(str(r.fields.customerId))}&case=${encodeURIComponent(r.id)}` },
      ...(r.fields.orderNumber ? [{ label: `Order ${str(r.fields.orderNumber)}`, href: `/orders?open=${encodeURIComponent(str(r.fields.orderNumber))}` }] : [])
    ],
    actions: [
      { key: 'assign', label: 'Assign to me', tone: 'neutral', permission: 'support:respond', confirm: 'Take this case?', when: (r) => stateReason(r, 'OPEN', 'IN_PROGRESS'), apply: (r, _v, ctx) => { r.fields.assignee = ctx.actor; r.fields.status = 'IN_PROGRESS'; log(r, ctx, 'Assigned'); } },
      { key: 'resolve', label: 'Resolve', tone: 'primary', permission: 'support:respond', form: () => form('Resolve the case', 'Resolve', [field('resolution', 'Resolution', 'textarea', true, { maxLength: 2000 })]), when: (r) => stateReason(r, 'OPEN', 'IN_PROGRESS'), apply: setStatus('RESOLVED', 'Resolved') }
    ]
  },
  audit: {
    title: 'Audit log',
    columns: [col('seq', '#', 'number', 8), col('occurredAt', 'When', 'datetime', 16), col('actor', 'Actor', 'strong', 16), col('action', 'Action', 'mono', 18), col('entityType', 'Entity', 'text', 12), col('summary', 'Summary', 'text', 30)],
    facets: [],
    exportable: true,
    titleOf: (r) => `${str(r.fields.action)} #${str(r.fields.seq)}`,
    subtitleOf: (r) => `${str(r.fields.actor)} · ${str(r.fields.entityType)} ${str(r.fields.entityId)}`,
    actions: []
  },
  markets: {
    title: 'Countries',
    columns: [col('code', 'Code', 'mono', 10), col('name', 'Country', 'strong', 30), col('liveRegions', 'Live states', 'number', 15), col('regionCount', 'States', 'number', 12), col('status', 'Status', 'status', 33)],
    statusKey: 'status',
    facets: facets('LIVE', 'COMING_SOON', 'PLANNED', 'PAUSED'),
    // Backoffice Countries filter (mktCq / mktSf): name or exact code, status chips; Live first, then Coming soon, Paused, Planned.
    search: ['name', 'code'],
    searchPlaceholder: 'Filter countries',
    sort: (a, b) => (MARKET_ORDER[str(a.fields.status)] ?? 9) - (MARKET_ORDER[str(b.fields.status)] ?? 9) || str(a.fields.name).localeCompare(str(b.fields.name)),
    exportable: false,
    titleOf: (r) => str(r.fields.name),
    subtitleOf: (r) => `${str(r.fields.liveRegions)} of ${str(r.fields.regionCount)} states live`,
    actions: [{ key: 'publish', label: 'Publish markets', tone: 'primary', permission: 'content:markets.edit', form: noteForm('Publish the draft as a new version', 'Publish', false), when: () => null, apply: (r, _v, ctx) => log(r, ctx, 'Published a new markets version') }],
    edit: {
      permission: 'content:markets.edit',
      form: (r) => form('Edit country', 'Save draft', [field('status', 'Status', 'select', true, { options: options('LIVE', 'PAUSED', 'COMING_SOON', 'PLANNED'), value: str(r.fields.status) }), field('launchNote', 'Launch note', 'text', false, { maxLength: 200, value: str(r.fields.launchNote) })]),
      apply: (r, v) => { r.fields.status = str(v.status); r.fields.launchNote = str(v.launchNote) || null; }
    }
  },
  'site-settings': {
    title: 'Site settings',
    columns: [col('supportPhoneDisplay', 'Support phone', 'text', 18), col('supportEmail', 'Support email', 'text', 22), col('addressSummary', 'Address', 'text', 28), col('smsProgramName', 'SMS program', 'text', 14), col('revision', 'Revision', 'number', 8), col('updatedAt', 'Updated', 'datetime', 10)],
    facets: [],
    exportable: false,
    titleOf: () => 'Contacts & social links',
    subtitleOf: (r) => `Revision ${str(r.fields.revision)}`,
    sections: [
      ['Contacts', ['supportPhone', 'supportPhoneDisplay', 'supportEmail', 'smsProgramName']],
      ['Company address', ['addressSummary', 'addressName', 'addressLine1', 'addressLine2', 'addressCity', 'addressRegion', 'addressPostalCode', 'addressCountry']],
      ['Social links', ['instagram', 'facebook', 'tiktok', 'whatsappCommunityUrl']],
      ['Revision', ['revision', 'updatedBy', 'updatedAt']]
    ],
    actions: [],
    edit: {
      permission: 'content:site.edit',
      form: (r) => form('Edit contacts & social links', 'Publish', [
        field('supportPhone', 'Support phone (E.164)', 'text', true, { pattern: '^\\+[1-9][0-9]{7,14}$', value: str(r.fields.supportPhone), section: 'Contacts' }),
        field('supportPhoneDisplay', 'Phone as shown', 'text', true, { maxLength: 30, value: str(r.fields.supportPhoneDisplay), section: 'Contacts' }),
        field('supportEmail', 'Support email', 'email', true, { value: str(r.fields.supportEmail), section: 'Contacts' }),
        field('smsProgramName', 'SMS program name', 'text', true, { maxLength: 60, value: str(r.fields.smsProgramName), section: 'Contacts' }),
        field('whatsappCommunityUrl', 'WhatsApp community link (email footers)', 'text', false, { pattern: '^https://(chat\\.whatsapp\\.com/|(www\\.)?whatsapp\\.com/channel/)', value: str(r.fields.whatsappCommunityUrl), section: 'Contacts' }),
        field('addressName', 'Company / legal name', 'text', true, { maxLength: 120, value: str(r.fields.addressName), section: 'Company address' }),
        field('addressLine1', 'Street address', 'text', true, { maxLength: 160, value: str(r.fields.addressLine1), section: 'Company address' }),
        field('addressLine2', 'Suite / unit', 'text', false, { maxLength: 120, value: str(r.fields.addressLine2), section: 'Company address' }),
        field('addressCity', 'City', 'text', true, { maxLength: 100, value: str(r.fields.addressCity), section: 'Company address' }),
        field('addressRegion', 'State / region', 'text', true, { maxLength: 60, value: str(r.fields.addressRegion), section: 'Company address' }),
        field('addressPostalCode', 'Postal code', 'text', true, { maxLength: 20, value: str(r.fields.addressPostalCode), section: 'Company address' }),
        field('addressCountry', 'Country (ISO 2-letter)', 'text', true, { maxLength: 2, pattern: '^[A-Z]{2}$', help: 'Use the 2-letter uppercase country code, e.g. US.', value: str(r.fields.addressCountry), section: 'Company address' }),
        field('instagram', 'Instagram', 'text', false, { pattern: '^https://', value: str(r.fields.instagram), section: 'Social links' }),
        field('facebook', 'Facebook', 'text', false, { pattern: '^https://', value: str(r.fields.facebook), section: 'Social links' }),
        field('tiktok', 'TikTok', 'text', false, { pattern: '^https://', value: str(r.fields.tiktok), section: 'Social links' })
      ]),
      apply: (r, v) => {
        Object.entries(v).forEach(([k, val]) => { r.fields[k] = typeof val === 'string' ? val : r.fields[k] ?? null; });
        r.fields.addressCountry = str(r.fields.addressCountry).toUpperCase();
        const addressSummary = formatPostalAddress({
          name: str(r.fields.addressName),
          line1: str(r.fields.addressLine1),
          line2: str(r.fields.addressLine2),
          city: str(r.fields.addressCity),
          region: str(r.fields.addressRegion),
          postalCode: str(r.fields.addressPostalCode),
          country: str(r.fields.addressCountry)
        });
        r.fields.addressSummary = addressSummary;
        const revision = num(r.fields.revision) + 1;
        r.fields.revision = revision;
        updateLiveSiteConfig({
          revision,
          phone: str(r.fields.supportPhoneDisplay),
          phoneE164: str(r.fields.supportPhone),
          supportEmail: str(r.fields.supportEmail),
          address: addressSummary,
          smsProgramName: str(r.fields.smsProgramName)
        });
      }
    }
  },
  'legal-documents': {
    title: 'Legal documents',
    columns: [col('title', 'Document', 'strong', 28), col('group', 'Group', 'text', 18), col('key', 'Key', 'mono', 18), col('version', 'Version', 'text', 10), col('effectiveDate', 'Effective', 'date', 12), col('state', 'Status', 'text', 14)],
    facets: [],
    exportable: false,
    titleOf: (r) => str(r.fields.title),
    subtitleOf: (r) => `Version ${str(r.fields.version)}`,
    links: (r) => [
      { label: 'Preview, edit and publish', href: `/settings/pages/legal/${r.id}` },
      { label: 'Open the live page', href: str(r.fields.href), external: true }
    ],
    actions: [
      {
        key: 'raise-version', label: 'New version', tone: 'primary', permission: 'content:legal.edit', when: () => null,
        form: () => form('Raise the version (the current one is archived)', 'Publish version', [field('version', 'Version', 'text', true, { pattern: '^[0-9]+\\.[0-9]+$', placeholder: '3.3' }), field('effectiveDate', 'Effective date', 'date', true), field('changeSummary', 'What changed', 'textarea', true, { maxLength: 1000 }), field('body', 'Document (Markdown, English, binding)', 'textarea', true), field('bodyFr', 'Français (optional)', 'textarea', false), field('bodyEs', 'Español (optional)', 'textarea', false), field('bodyAr', 'العربية (optional)', 'textarea', false), field('bodyYo', 'Yorùbá (optional)', 'textarea', false), field('draftBanner', 'Show the draft banner', 'toggle', false)]),
        apply: (r, v, ctx) => { r.fields.version = str(v.version); r.fields.effectiveDate = str(v.effectiveDate); r.fields.draftBanner = v.draftBanner === true; r.fields.state = v.draftBanner === true ? 'Draft for counsel' : 'In force'; log(r, ctx, `Version ${str(v.version)} published — ${str(v.changeSummary)}`); }
      }
    ],
    edit: {
      permission: 'content:legal.edit',
      form: (r) => form('Amend the current version', 'Save', [field('effectiveDate', 'Effective date', 'date', true, { value: str(r.fields.effectiveDate) }), field('draftBanner', 'Show the draft banner', 'toggle', false, { value: r.fields.draftBanner === true })]),
      apply: (r, v) => { r.fields.effectiveDate = str(v.effectiveDate); r.fields.draftBanner = v.draftBanner === true; r.fields.state = v.draftBanner === true ? 'Draft for counsel' : 'In force'; }
    }
  },
  'help-articles': {
    title: 'Help center',
    columns: [col('title', 'Page', 'strong', 30), col('slug', 'Address', 'mono', 22), col('topicTitle', 'Topic', 'text', 20), col('status', 'Status', 'status', 13), col('updatedAt', 'Updated', 'date', 15)],
    statusKey: 'status',
    facets: facets('PUBLISHED', 'DRAFT'),
    exportable: false,
    titleOf: (r) => str(r.fields.title),
    subtitleOf: (r) => `${str(r.fields.topicTitle)} · ${str(r.fields.path)}`,
    links: (r) => [
      { label: 'Preview, edit and publish', href: `/settings/pages/help/${r.id}` },
      ...(str(r.fields.status) === 'PUBLISHED' ? [{ label: 'Open the live page', href: str(r.fields.href), external: true }] : [])
    ],
    actions: [],
    edit: {
      permission: 'content:site.edit',
      form: (r) => form('Edit help page', 'Save', [
        field('title', 'Title', 'text', true, { maxLength: 120, value: str(r.fields.title) }),
        field('summary', 'Summary (shown in the help center list)', 'text', true, { maxLength: 300, value: str(r.fields.summary) }),
        field('status', 'Status', 'select', true, { options: [{ value: 'PUBLISHED', label: 'Published' }, { value: 'DRAFT', label: 'Draft (staff only)' }], value: str(r.fields.status) }),
        field('sections', 'Page (Markdown: a “## Heading” line before each section)', 'textarea', true, { value: str(r.fields.sections), help: 'Paragraphs, “-” lists, **bold** and [links](/orders); email addresses become links.' })
      ]),
      apply: (r, v) => { r.fields.title = str(v.title); r.fields.summary = str(v.summary); r.fields.status = str(v.status); r.fields.sections = str(v.sections); }
    }
  },
  'careers-jobs': {
    title: 'Careers',
    roles: ['platform.developer'],
    columns: [col('title', 'Role', 'strong', 30), col('team', 'Team', 'text', 16), col('location', 'Location', 'text', 18), col('type', 'Type', 'text', 12), col('status', 'Status', 'status', 12), col('postedAt', 'Opened', 'date', 12)],
    statusKey: 'status',
    facets: facets('OPEN', 'DRAFT', 'CLOSED'),
    exportable: false,
    titleOf: (r) => str(r.fields.title),
    subtitleOf: (r) => `${str(r.fields.team)} · ${str(r.fields.location)}`,
    sections: [['Details', ['location', 'pay', 'postedAt', 'status', 'summary', 'team', 'type']]],
    links: (r) => (is(r, 'OPEN') ? [{ label: 'Open the careers page', href: `${MOCK_STOREFRONT_URL}/careers`, external: true }] : []),
    actions: [
      { key: 'open', label: 'Open the role', tone: 'primary', permission: 'content:careers.edit', confirm: 'List this role on the careers page and accept applications?', when: (r) => stateReason(r, 'DRAFT', 'CLOSED'), apply: setStatus('OPEN', 'Opened') },
      { key: 'close', label: 'Close the role', tone: 'danger', permission: 'content:careers.edit', confirm: 'Take this role off the careers page? Applications already received stay.', when: (r) => stateReason(r, 'OPEN'), apply: setStatus('CLOSED', 'Closed') }
    ],
    edit: {
      permission: 'content:careers.edit',
      form: (r) => form('Edit the role', 'Save', jobFields(r.fields)),
      apply: (r, v) => {
        for (const k of ['title', 'team', 'location', 'type', 'pay', 'status', 'summary', 'responsibilities', 'requirements']) r.fields[k] = str(v[k]);
        r.fields.sortOrder = num(v.sortOrder);
      }
    },
    create: {
      permission: 'content:careers.edit',
      form: form('New role', 'Create role', [field('id', 'Address (/careers…)', 'text', true, { pattern: '^[a-z0-9][a-z0-9-]{2,59}$', maxLength: 60 }), ...jobFields({})]),
      build: (v, id, ctx) => ({
        id: str(v.id) || id,
        fields: { title: str(v.title), team: str(v.team), location: str(v.location), type: str(v.type), pay: str(v.pay), status: str(v.status), summary: str(v.summary), responsibilities: str(v.responsibilities), requirements: str(v.requirements), sortOrder: num(v.sortOrder), postedAt: ctx.now.toISOString() },
        activity: [{ at: ctx.now.toISOString(), actor: ctx.actor, text: 'Created' }]
      })
    }
  },
  'cookie-definitions': {
    title: 'Cookies',
    roles: ['platform.developer'],
    columns: [col('name', 'Cookie', 'mono', 22), col('provider', 'Set by', 'text', 18), col('categoryName', 'Category', 'text', 16), col('duration', 'Lives', 'text', 12), col('purpose', 'Purpose', 'text', 32)],
    facets: [],
    exportable: false,
    titleOf: (r) => str(r.fields.name),
    subtitleOf: (r) => `${str(r.fields.provider)} · ${str(r.fields.categoryName)}`,
    sections: [['Details', ['provider', 'categoryName', 'duration', 'purpose']]],
    links: () => [{ label: 'Open the cookie notice', href: `${MOCK_STOREFRONT_URL}/legal/cookies`, external: true }],
    actions: [
      {
        key: 'delete', label: 'Remove from the table', tone: 'danger', permission: 'content:legal.edit', confirm: 'Remove this cookie from the table on the cookie notice?', when: () => null, removes: true,
        apply: (r, _v, ctx) => log(r, ctx, 'Removed')
      }
    ],
    edit: {
      permission: 'content:legal.edit',
      form: (r) => form('Edit cookie', 'Save', cookieFields(r.fields)),
      apply: (r, v) => {
        for (const k of ['provider', 'purpose', 'duration', 'category']) r.fields[k] = str(v[k]);
        r.fields.categoryName = COOKIE_CATEGORY_NAMES[str(v.category)] ?? str(v.category);
      }
    },
    create: {
      permission: 'content:legal.edit',
      form: form('Add a cookie', 'Add cookie', [field('name', 'Cookie name', 'text', true, { pattern: '^[A-Za-z0-9_.\\-]+$', maxLength: 80 }), ...cookieFields({})]),
      build: (v, id, ctx) => ({
        id: str(v.name) || id,
        fields: { name: str(v.name), provider: str(v.provider), purpose: str(v.purpose), duration: str(v.duration), category: str(v.category), categoryName: COOKIE_CATEGORY_NAMES[str(v.category)] ?? str(v.category) },
        activity: [{ at: ctx.now.toISOString(), actor: ctx.actor, text: 'Added' }]
      })
    }
  },
  'privacy-requests': {
    title: 'Privacy requests',
    columns: [col('reference', 'Reference', 'mono', 14), col('type', 'Request', 'strong', 14), col('email', 'Email', 'text', 26), col('state', 'State', 'text', 8), col('dueAt', 'Due', 'date', 14), col('submittedAt', 'Received', 'datetime', 14), col('status', 'Status', 'status', 10)],
    statusKey: 'status',
    facets: facets('RECEIVED', 'COMPLETED', 'DENIED'),
    exportable: false,
    titleOf: (r) => `${str(r.fields.reference)} · ${humanize(str(r.fields.type))}`,
    subtitleOf: (r) => `${str(r.fields.email)} · ${str(r.fields.state)} · due ${str(r.fields.dueAt).slice(0, 10)}`,
    actions: [
      { key: 'complete', label: 'Mark completed', tone: 'primary', permission: 'content:legal.edit', form: noteForm('What was done (kept with the request)', 'Mark completed', false), when: (r) => stateReason(r, 'RECEIVED'), apply: (r, v, ctx) => { r.fields.status = 'COMPLETED'; r.fields.resolutionNote = str(v.note) || null; log(r, ctx, 'Completed'); } },
      { key: 'deny', label: 'Deny', tone: 'danger', permission: 'content:legal.edit', form: noteForm('Why the request is denied (the requester can appeal)', 'Deny request'), when: (r) => stateReason(r, 'RECEIVED'), apply: (r, v, ctx) => { r.fields.status = 'DENIED'; r.fields.resolutionNote = str(v.note); log(r, ctx, `Denied — ${str(v.note)}`); } }
    ]
  },
  announcements: placementsDef('Announcements', true),
  placements: placementsDef('Placements & ads', false),
  'home-layout': {
    title: 'Home page layout',
    columns: [col('name', 'Module', 'strong', 26), col('kind', 'Type', 'text', 22), col('advertiser', 'Advertiser', 'text', 16), col('shows', 'Shown to', 'text', 16), col('priority', 'Priority', 'number', 8), col('status', 'Status', 'status', 12)],
    statusKey: 'status',
    facets: [],
    exportable: false,
    // Page order: priority, highest first (the position the shopper sees).
    sort: (a, b) => num(b.fields.priority) - num(a.fields.priority),
    titleOf: (r) => str(r.fields.name),
    subtitleOf: (r) => `${str(r.fields.kind)} · ${r.fields.paid ? `Labelled Sponsored · ${str(r.fields.advertiser)}` : 'Organic (no label)'} · ${str(r.fields.shows)}`,
    sheetSections: (r) => [
      {
        title: 'Preview',
        fields: [
          { label: 'Type', value: str(r.fields.kind), kind: 'text' },
          { label: 'Disclosure', value: r.fields.paid ? `Labelled Sponsored · ${str(r.fields.advertiser)}` : 'Organic (no label)', kind: 'text' },
          { label: 'Shown to', value: str(r.fields.shows), kind: 'text' },
          { label: 'Priority', value: `${num(r.fields.priority)} (higher shows first)`, kind: 'text' }
        ]
      }
    ],
    rowActions: ['move-up', 'move-down'],
    actions: [
      { key: 'move-up', label: 'Move up', tone: 'neutral', permission: 'content:placements.edit', when: () => null, apply: (r, _v, ctx) => { r.fields.priority = num(r.fields.priority) + 15; log(r, ctx, 'Moved up'); } },
      { key: 'move-down', label: 'Move down', tone: 'neutral', permission: 'content:placements.edit', when: () => null, apply: (r, _v, ctx) => { r.fields.priority = num(r.fields.priority) - 15; log(r, ctx, 'Moved down'); } },
      {
        key: 'set-priority',
        label: 'Set priority',
        tone: 'neutral',
        permission: 'content:placements.edit',
        form: (r) => form('Position on the page', 'Save', [field('priority', 'Priority (higher shows first; -1000 to 1000)', 'number', true, { min: 0, max: 1000, value: num(r.fields.priority) })]),
        when: () => null,
        apply: (r, v, ctx) => { r.fields.priority = num(v.priority); log(r, ctx, `Priority set to ${num(v.priority)}`); }
      }
    ]
  },
  'identity-providers': {
    title: 'Identity providers',
    columns: [col('displayName', 'Provider', 'strong', 30), col('configured', 'Configured', 'text', 20), col('updatedBy', 'Changed by', 'text', 25), col('status', 'Sign-in button', 'status', 25)],
    statusKey: 'status',
    facets: [],
    exportable: false,
    titleOf: (r) => str(r.fields.displayName),
    subtitleOf: (r) => (r.fields.enabled ? 'Shown on sign-in and sign-up' : 'Hidden from sign-in and sign-up'),
    actions: [
      { key: 'enable', label: 'Show button', tone: 'primary', permission: 'access:admin', confirm: 'Show this social login on the storefront?', when: (r) => (r.fields.enabled ? 'Already shown.' : r.fields.configured ? null : 'Not configured at identity yet.'), apply: (r, _v, ctx) => { r.fields.enabled = true; r.fields.status = 'ENABLED'; log(r, ctx, 'Enabled'); } },
      { key: 'disable', label: 'Hide button', tone: 'danger', permission: 'access:admin', confirm: 'Hide this social login? People who use it must sign in another way.', when: (r) => (r.fields.enabled ? null : 'Already hidden.'), apply: (r, _v, ctx) => { r.fields.enabled = false; r.fields.status = 'DISABLED'; log(r, ctx, 'Disabled'); } }
    ]
  },
  'fee-schedules': {
    title: 'Fee schedules',
    columns: [col('version', 'Version', 'number', 9), col('effectiveFrom', 'Effective from', 'datetime', 18), col('status', 'Status', 'status', 12), col('defaultCommissionBps', 'Commission', 'percent', 12), col('cardPctBps', 'Card fee', 'percent', 11), col('fbaPerUnitMinor', 'FBA / unit', 'money', 11), col('note', 'Note', 'text', 27)],
    statusKey: 'status',
    facets: [],
    exportable: true,
    titleOf: (r) => `Fee schedule v${str(r.fields.version)}`,
    subtitleOf: (r) => str(r.fields.note),
    actions: []
  },
  'pickup-locations': {
    title: 'Pickup points',
    columns: [col('name', 'Name', 'strong', 22), col('kindLabel', 'Kind', 'text', 14), col('place', 'Address', 'text', 26), col('hoursLabel', 'Hours', 'text', 18), col('readyHours', 'Ready after (h)', 'number', 8), col('state', 'Status', 'status', 10)],
    statusKey: 'state',
    facets: facets('ACTIVE', 'PAUSED'),
    search: ['name', 'place'],
    searchPlaceholder: 'Name, city or ZIP',
    exportable: false,
    titleOf: (r) => str(r.fields.name),
    subtitleOf: (r) => `${str(r.fields.kindLabel)} · ${str(r.fields.place)}`,
    actions: [],
    // identity grants shipping:admin (what carrier-gateway checks) to every role with shipping:manage.
    edit: {
      permission: 'shipping:manage',
      form: (r) => pickupForm('Edit the pickup point', 'Save pickup point', r),
      apply: (r, v) => applyPickup(r, v)
    },
    create: {
      permission: 'shipping:manage',
      form: pickupForm('New pickup point', 'Add pickup point', null),
      build: (v, id) => {
        const r: MockRecord = { id, fields: {}, activity: [] };
        applyPickup(r, v);
        return r;
      }
    }
  },
  reconciliation: {
    title: 'Differences',
    columns: [col('stripeRef', 'Stripe object', 'mono', 20), col('windowStart', 'Day', 'date', 11), col('ledgerMinor', 'Ledger', 'money', 12), col('stripeMinor', 'Stripe', 'money', 12), col('differenceMinor', 'Difference', 'money', 12), col('note', 'Why', 'text', 21), col('status', 'Status', 'status', 12)],
    statusKey: 'status',
    facets: facets('OPEN', 'EXPLAINED', 'ADJUSTED', 'SUPERSEDED'),
    exportable: true,
    titleOf: (r) => `Difference on ${str(r.fields.stripeRef)}`,
    subtitleOf: (r) => str(r.fields.status),
    sections: [
      ['The difference', ['stripeRef', 'windowStart', 'ledgerMinor', 'stripeMinor', 'differenceMinor', 'meaning']],
      ['Review', ['status', 'note', 'resolvedByName', 'resolvedAt']]
    ],
    actions: [
      {
        key: 'explain', label: 'Mark as explained', tone: 'neutral', permission: 'ledger:adjust', when: (r) => stateReason(r, 'OPEN'),
        form: () => form('Why is this not an error?', 'Mark explained', [field('note', 'Explanation (at least 10 characters)', 'textarea', true, { maxLength: 2000 })], 'Use this when the difference is expected (a fee that settles the next day, a timing gap). Nothing is posted to the ledger.'),
        apply: (r, v, ctx) => { r.fields.status = 'EXPLAINED'; r.fields.note = str(v.note); r.fields.resolvedByName = ctx.actor; r.fields.resolvedAt = ctx.now.toISOString(); log(r, ctx, `Explained — ${str(v.note)}`); }
      },
      {
        key: 'propose-correction', label: 'Propose a correction', tone: 'primary', permission: 'ledger:adjust', when: (r) => stateReason(r, 'OPEN', 'EXPLAINED'),
        form: () => form('Propose a correction', 'Propose', [
          field('account', 'Book the other side against', 'select', true, { options: [{ value: '5000', label: '5000 · Stripe processing fees' }, { value: '2000', label: '2000 · Seller payable (needs the organisation id)' }, { value: '4000', label: '4000 · Commission revenue' }], value: '5000' }),
          field('key', 'Organisation id or jurisdiction (only for 2000 and 2100)', 'text', false, { maxLength: 80 }),
          field('reason', 'Why the ledger is wrong (at least 15 characters)', 'textarea', true, { maxLength: 1000 })
        ], 'Nothing reaches the ledger until a different person approves it under Ledger adjustments.'),
        apply: (r, _v, ctx) => { log(r, ctx, 'Correction proposed — waiting for approval'); }
      }
    ]
  },
  'reconciliation-runs': {
    title: 'Daily runs',
    columns: [col('windowStart', 'Day', 'date', 14), col('ledgerNetMinor', 'Ledger net', 'money', 16), col('stripeNetMinor', 'Stripe net', 'money', 16), col('driftMinor', 'Total difference', 'money', 16), col('differences', 'Objects that differ', 'number', 16), col('state', 'Result', 'status', 14), col('createdAt', 'Run at', 'datetime', 8)],
    statusKey: 'state',
    facets: facets('RECONCILED', 'DIFFERENCES'),
    exportable: true,
    titleOf: (r) => `Reconciliation of ${str(r.fields.windowStart).slice(0, 10)}`,
    subtitleOf: (r) => str(r.fields.state),
    sections: [['Result', ['windowStart', 'ledgerNetMinor', 'stripeNetMinor', 'driftMinor', 'createdAt']]],
    actions: [],
    create: {
      permission: 'payments:configure',
      form: form('Reconcile a day', 'Run', [field('date', 'Day', 'date', true, {})], 'Compares what the ledger booked on 1000 Stripe clearing with Stripe\'s balance transactions for that day.'),
      build: (v, id, ctx) => ({ id, fields: { windowStart: str(v.date), ledgerNetMinor: 0, stripeNetMinor: 0, driftMinor: 0, differences: 0, state: 'RECONCILED', createdAt: ctx.now.toISOString() }, activity: [] })
    }
  },
  'ledger-adjustments': {
    title: 'Ledger adjustments',
    columns: [col('reason', 'Why', 'text', 34), col('amountMinor', 'Amount', 'money', 12), col('stripeRef', 'Stripe object', 'mono', 16), col('proposedByName', 'Proposed by', 'text', 14), col('decidedByName', 'Decided by', 'text', 14), col('status', 'Status', 'status', 10)],
    statusKey: 'status',
    facets: facets('PROPOSED', 'POSTED', 'REJECTED'),
    exportable: true,
    titleOf: (r) => `Adjustment of $${(num(r.fields.amountMinor) / 100).toFixed(2)}`,
    subtitleOf: (r) => str(r.fields.reason),
    sections: [
      ['The correction', ['reason', 'amountMinor', 'stripeRef', 'status', 'journalId']],
      ['Who decided', ['proposedByName', 'proposedAt', 'decidedByName', 'decidedAt', 'decisionNote']]
    ],
    actions: [
      {
        key: 'approve', label: 'Approve and post', tone: 'primary', permission: 'ledger:approve', confirm: 'Post this correction to the ledger now? It cannot be edited afterwards.',
        when: (r, ctx) => stateReason(r, 'PROPOSED') ?? (str(r.fields.proposedByName) === ctx.actor ? 'You proposed this, so a different person must approve it.' : null),
        apply: (r, _v, ctx) => { r.fields.status = 'POSTED'; r.fields.decidedByName = ctx.actor; r.fields.decidedAt = ctx.now.toISOString(); r.fields.journalId = 'jrnl-' + r.id; log(r, ctx, 'Approved and posted'); }
      },
      {
        key: 'reject', label: 'Reject', tone: 'danger', permission: 'ledger:approve', when: (r) => stateReason(r, 'PROPOSED'),
        form: () => form('Why is it rejected?', 'Reject', [field('note', 'Explanation (at least 10 characters)', 'textarea', true, { maxLength: 2000 })]),
        apply: (r, v, ctx) => { r.fields.status = 'REJECTED'; r.fields.decidedByName = ctx.actor; r.fields.decidedAt = ctx.now.toISOString(); r.fields.decisionNote = str(v.note); log(r, ctx, `Rejected — ${str(v.note)}`); }
      }
    ],
    create: {
      permission: 'ledger:adjust',
      form: form('Propose an adjustment', 'Propose', [
        field('debitAccount', 'Debit', 'select', true, { options: [{ value: '5000', label: '5000 · Stripe processing fees' }, { value: '1000', label: '1000 · Stripe clearing' }] }),
        field('creditAccount', 'Credit', 'select', true, { options: [{ value: '5000', label: '5000 · Stripe processing fees' }, { value: '1000', label: '1000 · Stripe clearing' }] }),
        field('amount', 'Amount in dollars', 'number', true, { min: 0, max: 10_000_000 }),
        field('stripeRef', 'Stripe object it corrects (needed when 1000 is used)', 'text', false, { maxLength: 120 }),
        field('reason', 'Why the ledger is wrong (at least 15 characters)', 'textarea', true, { maxLength: 1000 })
      ], 'Nothing reaches the ledger until a different person approves it.'),
      build: (v, id, ctx) => ({ id, fields: { reason: str(v.reason), amountMinor: Math.round(num(v.amount) * 100), stripeRef: str(v.stripeRef) || null, proposedByName: ctx.actor, decidedByName: null, status: 'PROPOSED', proposedAt: ctx.now.toISOString(), decidedAt: null, decisionNote: null, journalId: null }, activity: [] })
    }
  },
  recoveries: {
    title: 'Refund recoveries',
    columns: [col('orgName', 'Seller', 'strong', 18), col('orderNumber', 'Order', 'mono', 12), col('amountMinor', 'Stripe refused', 'money', 11), col('outstandingMinor', 'Still owed', 'money', 11), col('stripeCode', 'Stripe said', 'text', 14), col('waitingFor', 'Waiting for', 'text', 14), col('createdAt', 'Opened', 'date', 10), col('status', 'Status', 'status', 10)],
    statusKey: 'status',
    facets: facets('OPEN', 'RECOVERED', 'WRITTEN_OFF'),
    exportable: true,
    titleOf: (r) => `Refund recovery of $${(num(r.fields.outstandingMinor) / 100).toFixed(2)}`,
    subtitleOf: (r) => `${str(r.fields.orgName)} · order ${str(r.fields.orderNumber)}`,
    sections: [
      ['What happened', ['orgName', 'orderNumber', 'amountMinor', 'stripeCode', 'reason', 'createdAt']],
      ['Where it stands', ['status', 'outstandingMinor', 'recoveredMinor', 'resolvedMinor', 'waitingFor']],
      ['Who decided', ['proposedByName', 'decidedByName', 'decidedAt', 'decisionNote', 'resolutionRef']]
    ],
    actions: [
      {
        key: 'mark-recovered', label: 'Mark recovered', tone: 'primary', permission: 'ledger:adjust',
        when: (r) => stateReason(r, 'OPEN') ?? (str(r.fields.waitingFor) ? 'A resolution already waits for approval.' : null),
        form: (r) => form('The seller paid the platform back', 'Propose', [
          field('reference', 'Bank reference of the money received', 'text', true, { maxLength: 120 }),
          field('reason', 'Why (at least 15 characters)', 'textarea', true, { maxLength: 500 })
        ], `Use this when the seller paid outside Stripe (a bank transfer). It covers the $${(num(r.fields.outstandingMinor) / 100).toFixed(2)} still owed. Nothing is posted until a different person approves it.`),
        apply: (r, v, ctx) => { r.fields.waitingFor = 'Approval of money received'; r.fields.proposedByName = ctx.actor; r.fields.resolutionRef = str(v.reference); log(r, ctx, `Proposed: money received (${str(v.reference)}) — ${str(v.reason)}`); }
      },
      {
        key: 'write-off', label: 'Write off', tone: 'danger', permission: 'ledger:adjust',
        when: (r) => stateReason(r, 'OPEN') ?? (str(r.fields.waitingFor) ? 'A resolution already waits for approval.' : null),
        form: (r) => form('Write the recovery off', 'Propose', [field('reason', 'Why (at least 15 characters)', 'textarea', true, { maxLength: 500 })],
          `The platform absorbs the loss (account 5300) and never takes it from the seller's earnings. It covers the $${(num(r.fields.outstandingMinor) / 100).toFixed(2)} still owed. Nothing is posted until a different person approves it.`),
        apply: (r, v, ctx) => { r.fields.waitingFor = 'Approval of a write-off'; r.fields.proposedByName = ctx.actor; r.fields.resolutionRef = null; log(r, ctx, `Proposed: write-off — ${str(v.reason)}`); }
      },
      {
        key: 'approve', label: 'Approve and post', tone: 'primary', permission: 'ledger:approve', confirm: 'Post this to the ledger now? It cannot be edited afterwards.',
        when: (r, ctx) => stateReason(r, 'OPEN') ?? (!str(r.fields.waitingFor) ? 'Nothing waits for approval.' : str(r.fields.proposedByName) === ctx.actor ? 'You proposed this, so a different person must approve it.' : null),
        apply: (r, _v, ctx) => {
          const writeOff = str(r.fields.waitingFor).includes('write-off');
          r.fields.status = writeOff ? 'WRITTEN_OFF' : 'RECOVERED';
          r.fields.resolvedMinor = num(r.fields.outstandingMinor);
          r.fields.outstandingMinor = 0;
          r.fields.waitingFor = '';
          r.fields.decidedByName = ctx.actor;
          r.fields.decidedAt = ctx.now.toISOString();
          log(r, ctx, writeOff ? 'Approved: written off' : 'Approved: recovered');
        }
      },
      {
        key: 'reject', label: 'Reject', tone: 'danger', permission: 'ledger:approve', when: (r) => stateReason(r, 'OPEN') ?? (!str(r.fields.waitingFor) ? 'Nothing waits for approval.' : null),
        form: () => form('Why is it rejected?', 'Reject', [field('note', 'Explanation (at least 10 characters)', 'textarea', true, { maxLength: 2000 })], 'The proposer sees this reason. The recovery stays open.'),
        apply: (r, v, ctx) => { r.fields.waitingFor = ''; r.fields.decidedByName = ctx.actor; r.fields.decidedAt = ctx.now.toISOString(); r.fields.decisionNote = str(v.note); r.fields.resolutionRef = null; log(r, ctx, `Rejected — ${str(v.note)}`); }
      }
    ]
  },
  'credit-adjustments': {
    title: 'Credit adjustments',
    columns: [col('customerName', 'Customer', 'strong', 18), col('reason', 'Why', 'text', 30), col('amountMinor', 'Amount', 'money', 11), col('source', 'Kind', 'text', 12), col('proposedByName', 'Proposed by', 'text', 13), col('decidedByName', 'Decided by', 'text', 13), col('status', 'Status', 'status', 10)],
    statusKey: 'status',
    facets: facets('PROPOSED', 'POSTED', 'REJECTED'),
    exportable: true,
    ids: { customerId: 'Customer' },
    titleOf: (r) => `${num(r.fields.amountMinor) < 0 ? 'Credit taken back from' : 'Credit added for'} ${str(r.fields.customerName)}`,
    subtitleOf: (r) => str(r.fields.reason),
    sections: [
      ['The change', ['customerName', 'amountMinor', 'source', 'reason', 'status', 'balanceMinor']],
      ['Who decided', ['proposedByName', 'proposedAt', 'decidedByName', 'decidedAt', 'decisionNote']]
    ],
    actions: [
      {
        key: 'approve', label: 'Approve and post', tone: 'primary', permission: 'ledger:approve', confirm: "Post this change to the customer's credit now? It cannot be edited afterwards.",
        when: (r, ctx) => stateReason(r, 'PROPOSED') ?? (str(r.fields.proposedByName) === ctx.actor ? 'You proposed this, so a different person must approve it.' : null),
        apply: (r, _v, ctx) => { r.fields.status = 'POSTED'; r.fields.decidedByName = ctx.actor; r.fields.decidedAt = ctx.now.toISOString(); r.fields.balanceMinor = Math.max(0, num(r.fields.balanceMinor) + num(r.fields.amountMinor)); log(r, ctx, 'Approved and posted'); }
      },
      {
        key: 'reject', label: 'Reject', tone: 'danger', permission: 'ledger:approve', when: (r) => stateReason(r, 'PROPOSED'),
        form: () => form('Why is it rejected?', 'Reject', [field('note', 'Explanation (at least 10 characters)', 'textarea', true, { maxLength: 2000 })], 'The proposer sees this reason. The customer\'s credit does not change.'),
        apply: (r, v, ctx) => { r.fields.status = 'REJECTED'; r.fields.decidedByName = ctx.actor; r.fields.decidedAt = ctx.now.toISOString(); r.fields.decisionNote = str(v.note); log(r, ctx, `Rejected — ${str(v.note)}`); }
      }
    ],
    create: {
      permission: 'ledger:adjust',
      form: form('Adjust a customer\'s credit', 'Continue', [
        field('customerEmail', "Customer's email address", 'email', true, { maxLength: 254 }),
        field('change', 'What to do', 'select', true, { options: [{ value: 'ADD', label: 'Add credit' }, { value: 'TAKE_BACK', label: 'Take credit back' }], value: 'ADD' }),
        field('amount', 'Amount in dollars', 'number', true, { min: 0, max: 100_000 }),
        field('source', 'Kind', 'select', true, { options: [{ value: 'STAFF', label: 'Goodwill or correction' }, { value: 'PROMO', label: 'Promotion' }], value: 'STAFF' }),
        field('reason', 'Why (at least 15 characters; the customer is not shown it)', 'textarea', true, { maxLength: 500 })
      ], 'Adds to a customer\'s AfroTransact credit, or takes some back after a mistake (never below zero). Credit only buys products and services: it cannot be paid out or refunded to a card. Up to $100.00 is posted at once; more needs a different person to approve it.'),
      build: (v, id, ctx) => {
        const cents = Math.round(num(v.amount) * 100) * (str(v.change) === 'TAKE_BACK' ? -1 : 1);
        const local = str(v.customerEmail).split('@')[0] ?? 'customer';
        const posted = Math.abs(cents) <= 10_000;
        return {
          id,
          fields: { customerId: `cus-${local}`, customerName: local.charAt(0).toUpperCase() + local.slice(1), amountMinor: cents, source: str(v.source) || 'STAFF', reason: str(v.reason), proposedByName: ctx.actor, decidedByName: posted ? ctx.actor : null, status: posted ? 'POSTED' : 'PROPOSED', proposedAt: ctx.now.toISOString(), decidedAt: posted ? ctx.now.toISOString() : null, decisionNote: null, balanceMinor: Math.max(0, cents) },
          activity: []
        };
      }
    }
  },
  'gift-cards': {
    title: 'Gift cards',
    columns: [col('code', 'Code', 'mono', 10), col('amountMinor', 'Amount', 'money', 10), col('recipient', 'Recipient', 'text', 20), col('origin', 'Origin', 'text', 10), col('purchaserName', 'Bought by', 'text', 16), col('sendAt', 'Emailed on', 'date', 11), col('createdAt', 'Created', 'datetime', 12), col('status', 'Status', 'status', 11)],
    statusKey: 'status',
    facets: facets('ACTIVE', 'REDEEMED', 'VOID', 'PENDING_PAYMENT', 'PAYMENT_FAILED'),
    search: ['codeLast4', 'recipientEmail', 'recipientName', 'senderName', 'purchaserName'],
    searchPlaceholder: "Last four of the code, recipient, sender or buyer's email",
    exportable: true,
    ids: { purchaserId: 'Buyer' },
    titleOf: (r) => `Gift card ${str(r.fields.code)}`,
    subtitleOf: (r) => `$${(num(r.fields.amountMinor) / 100).toFixed(2)} · ${humanize(str(r.fields.status))}`,
    sections: [
      ['The card', ['amountMinor', 'status', 'codeLast4', 'origin', 'createdAt']],
      ['Recipient and delivery', ['recipientName', 'recipientEmail', 'senderName', 'message', 'locale', 'sendAt', 'deliveryStatus', 'deliveryCount', 'sentAt']],
      ['Who did what', ['purchaserName', 'issuedByName', 'issueReason', 'redeemedByName', 'redeemedAt', 'voidedByName', 'voidedAt', 'voidReason', 'refundedToCard']]
    ],
    actions: [
      {
        key: 'void', label: 'Void this gift card', tone: 'danger', permission: 'ledger:adjust', when: (r) => stateReason(r, 'ACTIVE', 'PENDING_PAYMENT', 'PAYMENT_FAILED'),
        confirm: 'Void this gift card? Its code stops working. A card a customer bought is refunded to their card; one staff issued just ends. A redeemed card is credit and cannot be voided.',
        form: () => form('Why is it voided?', 'Void', [field('reason', 'Reason (at least 15 characters)', 'textarea', true, { maxLength: 500 })], 'The reason is kept on the card and in the audit log.'),
        apply: (r, v, ctx) => { r.fields.status = 'VOID'; r.fields.voidedByName = ctx.actor; r.fields.voidedAt = ctx.now.toISOString(); r.fields.voidReason = str(v.reason); r.fields.refundedToCard = str(r.fields.origin) === 'PURCHASE' ? 'Yes' : 'No'; log(r, ctx, `Voided — ${str(v.reason)}`); }
      },
      {
        key: 'resend', label: 'Email it again with a new code', tone: 'neutral', permission: 'ledger:adjust', when: (r) => stateReason(r, 'ACTIVE'),
        form: () => form('Why is it sent again?', 'Send again', [field('reason', 'Reason (at least 15 characters)', 'textarea', true, { maxLength: 500 })], 'The old code stops working and the recipient gets a new one by email.'),
        apply: (r, v, ctx) => { r.fields.deliveryCount = num(r.fields.deliveryCount) + 1; r.fields.deliveryStatus = 'SENT'; r.fields.sentAt = ctx.now.toISOString(); log(r, ctx, `Sent again — ${str(v.reason)}`); }
      }
    ],
    create: {
      permission: 'ledger:adjust',
      form: form('Issue a gift card', 'Issue', [
        field('amount', 'Amount in dollars', 'number', true, { min: 0, max: 100_000 }),
        field('recipientEmail', "Recipient's email address", 'email', true, { maxLength: 254 }),
        field('recipientName', "Recipient's name", 'text', false, { maxLength: 120 }),
        field('message', 'Message', 'textarea', false, { maxLength: 500 }),
        field('sendAt', 'Email it on (empty = now)', 'date', false),
        field('locale', 'Language of the email', 'select', true, { options: [{ value: 'en', label: 'English' }, { value: 'fr', label: 'French' }, { value: 'es', label: 'Spanish' }, { value: 'ar', label: 'Arabic' }, { value: 'yo', label: 'Yoruba' }], value: 'en' }),
        field('reason', 'Why it is issued (at least 15 characters)', 'textarea', true, { maxLength: 500 })
      ], 'Goodwill or a promotion. The card is a liability from the moment it is issued and is emailed to the recipient on the day you choose. Amounts from $10.00 to $500.00 (Settings, Money).'),
      build: (v, id, ctx) => ({
        id,
        fields: { code: `•••• ${id.slice(-4).toUpperCase()}`, codeLast4: id.slice(-4).toUpperCase(), amountMinor: Math.round(num(v.amount) * 100), status: 'ACTIVE', origin: 'STAFF', purchaserId: null, purchaserName: null, recipient: str(v.recipientName) || str(v.recipientEmail), recipientName: str(v.recipientName) || null, recipientEmail: str(v.recipientEmail), senderName: null, message: str(v.message) || null, locale: str(v.locale) || 'en', sendAt: str(v.sendAt) ? `${str(v.sendAt)}T09:00:00Z` : ctx.now.toISOString(), deliveryStatus: str(v.sendAt) ? 'SCHEDULED' : 'SENT', deliveryCount: str(v.sendAt) ? 0 : 1, sentAt: str(v.sendAt) ? null : ctx.now.toISOString(), issueReason: str(v.reason), issuedByName: ctx.actor, redeemedByName: null, redeemedAt: null, voidedByName: null, voidedAt: null, voidReason: null, refundedToCard: 'No', createdAt: ctx.now.toISOString() },
        activity: []
      })
    }
  },
  'credit-liabilities': {
    title: 'Credit & gift card liability',
    columns: [col('item', 'What', 'strong', 38), col('amountMinor', 'Amount', 'money', 16), col('count', 'Count', 'number', 10), col('account', 'Ledger account', 'mono', 14), col('note', 'What it means', 'text', 22)],
    facets: [],
    exportable: true,
    titleOf: (r) => str(r.fields.item),
    subtitleOf: (r) => `$${(num(r.fields.amountMinor) / 100).toFixed(2)}`,
    sections: [['This line', ['item', 'amountMinor', 'count', 'account', 'note']]],
    actions: []
  },
  'money-settings': {
    title: 'Credit & gift card limits',
    columns: [col('giftCardMinMinor', 'Smallest gift card', 'money', 18), col('giftCardMaxMinor', 'Largest gift card', 'money', 18), col('creditApprovalLimitMinor', 'Second approver above', 'money', 20), col('updatedByName', 'Last changed by', 'text', 24), col('updatedAt', 'Changed', 'datetime', 20)],
    facets: [],
    exportable: false,
    titleOf: () => 'Credit and gift card limits',
    subtitleOf: (r) => `Version ${str(r.fields.version)} · ${str(r.fields.updatedByName)}`,
    sections: [
      ['Gift cards', ['giftCardMinMinor', 'giftCardMaxMinor', 'presetsText']],
      ['Credit granted by staff', ['creditApprovalLimitMinor']],
      ['Gift card terms (shown on the buy page)', ['termsEn', 'termsFr', 'termsEs', 'termsAr', 'termsYo']],
      ['Last change', ['updatedByName', 'updatedAt']]
    ],
    linesTitle: 'Who changed it and why',
    lineColumns: [col('changedAt', 'When', 'datetime', 20), col('changedByName', 'Who', 'text', 24), col('reason', 'Why', 'text', 56)],
    actions: [],
    edit: {
      permission: 'payments:configure',
      form: (r) => form('Change the credit and gift card limits', 'Save', [
        field('giftCardMin', 'Smallest gift card (dollars)', 'number', true, { min: 0, max: 100_000, value: num(r.fields.giftCardMinMinor) / 100 }),
        field('giftCardMax', 'Largest gift card (dollars)', 'number', true, { min: 0, max: 100_000, value: num(r.fields.giftCardMaxMinor) / 100 }),
        field('presets', 'Amounts offered on the buy page (dollars, separated by commas; up to 8)', 'text', true, { maxLength: 120, pattern: '^\\s*\\d+(\\.\\d{1,2})?(\\s*,\\s*\\d+(\\.\\d{1,2})?){0,7}\\s*$', help: 'For example 25, 50, 100, 200', value: str(r.fields.presetsText).replace(/\$/g, '') }),
        field('creditApprovalLimit', 'A second approver is needed for staff credit above (dollars)', 'number', true, { min: 0, max: 100_000, value: num(r.fields.creditApprovalLimitMinor) / 100 }),
        ...(['en', 'fr', 'es', 'ar', 'yo'] as const).map((l) => field(`terms.${l}`, `Gift card terms · ${l.toUpperCase()} (empty = built-in terms)`, 'textarea', false, { maxLength: 4000, value: str(r.fields[`terms${l.charAt(0).toUpperCase()}${l.slice(1)}`]) })),
        field('reason', 'Why it changes (at least 15 characters)', 'textarea', true, { maxLength: 500, value: '' })
      ], 'Takes effect at once for new gift cards and staff credit. Every change is kept with who made it and why.', ['giftCardMin', 'giftCardMax', 'presets', 'creditApprovalLimit', 'terms.en', 'terms.fr', 'terms.es', 'terms.ar', 'terms.yo']),
      apply: (r, v, ctx) => {
        const presets = str(v.presets).split(',').map((p) => p.trim()).filter(Boolean);
        r.fields.giftCardMinMinor = Math.round(num(v.giftCardMin) * 100);
        r.fields.giftCardMaxMinor = Math.round(num(v.giftCardMax) * 100);
        r.fields.creditApprovalLimitMinor = Math.round(num(v.creditApprovalLimit) * 100);
        r.fields.presetsText = presets.map((p) => `$${Number(p).toFixed(2)}`).join(', ');
        for (const l of ['en', 'fr', 'es', 'ar', 'yo']) r.fields[`terms${l.charAt(0).toUpperCase()}${l.slice(1)}`] = str(v[`terms.${l}`]);
        r.fields.version = num(r.fields.version) + 1;
        r.fields.updatedByName = ctx?.actor ?? 'Platform Admin';
        r.fields.updatedAt = (ctx?.now ?? new Date()).toISOString();
        r.lines = [{ id: `mh-${num(r.fields.version)}`, changedAt: str(r.fields.updatedAt), changedByName: str(r.fields.updatedByName), reason: str(v.reason) }, ...(r.lines ?? [])];
      }
    }
  },
  referrals: {
    title: 'Referrals',
    columns: [col('referrerName', 'Referrer', 'strong', 17), col('referredName', 'Friend', 'text', 17), col('status', 'Status', 'status', 12), col('flagsText', 'Held for', 'text', 14), col('rewardsText', 'Rewards', 'text', 20), col('costMinor', 'Paid by AfroTransact', 'money', 10), col('signedUpAt', 'Signed up', 'date', 10)],
    statusKey: 'status',
    facets: facets('IN_REVIEW', 'PENDING', 'WAITING', 'PARTIALLY_REWARDED', 'REWARDED', 'REJECTED', 'EXPIRED'),
    exportable: true,
    ids: { referrerId: 'Referrer', referredId: 'Friend' },
    titleOf: (r) => `${str(r.fields.referrerName)} referred ${str(r.fields.referredName)}`,
    subtitleOf: (r) => `${humanize(str(r.fields.status))} · $${(num(r.fields.costMinor) / 100).toFixed(2)} paid`,
    sections: [
      ['The referral', ['referrerName', 'referredName', 'status', 'signedUpAt', 'expiresAt', 'costMinor']],
      ['The qualifying order', ['qualifyingOrderId', 'qualifyingMinor', 'deliveredAt', 'eligibleAt']],
      ['Checks and decision', ['flagsText', 'decision', 'decisionReason', 'decidedByName', 'decidedAt']]
    ],
    linesTitle: 'Rewards',
    lineColumns: [col('who', 'Who', 'strong', 24), col('side', 'As', 'text', 16), col('reward', 'Reward', 'text', 24), col('status', 'Status', 'status', 16), col('grantedAt', 'Granted', 'datetime', 20)],
    actions: [
      {
        key: 'approve', label: 'Approve', tone: 'primary', permission: 'ledger:adjust', confirm: 'The checks found something shared between the referrer and the friend. Approving says it is fine: the rewards are then granted after the return window.',
        when: (r) => stateReason(r, 'IN_REVIEW'),
        form: () => form('Why is it fine?', 'Approve', [field('reason', 'Reason (at least 15 characters)', 'textarea', true, { maxLength: 500 })], 'The reason is kept with your name. If the return window has passed, both rewards are granted now.'),
        apply: (r, v, ctx) => { if (str(v.reason).trim().length < 15) throw new Error('Say why (at least 15 characters)'); r.fields.status = 'WAITING'; r.fields.flagsText = ''; r.fields.decision = 'APPROVED'; r.fields.decisionReason = str(v.reason); r.fields.decidedByName = ctx.actor; r.fields.decidedAt = ctx.now.toISOString(); log(r, ctx, `Approved — ${str(v.reason)}`); }
      },
      {
        key: 'reject', label: 'Reject', tone: 'danger', permission: 'ledger:adjust', when: (r) => stateReason(r, 'IN_REVIEW', 'WAITING'),
        form: () => form('Why is it rejected?', 'Reject', [field('reason', 'Reason (at least 15 characters)', 'textarea', true, { maxLength: 500 })], 'No reward is granted to either side. The reason is kept with your name.'),
        apply: (r, v, ctx) => { if (str(v.reason).trim().length < 15) throw new Error('Say why (at least 15 characters)'); r.fields.status = 'REJECTED'; r.fields.decision = 'REJECTED'; r.fields.decisionReason = str(v.reason); r.fields.decidedByName = ctx.actor; r.fields.decidedAt = ctx.now.toISOString(); log(r, ctx, `Rejected — ${str(v.reason)}`); }
      }
    ]
  },
  'referral-settings': {
    title: 'Referral program',
    columns: [col('stateText', 'Program', 'status', 10), col('referrerText', 'Referrer earns', 'text', 22), col('referredText', 'Friend earns', 'text', 22), col('minOrderMinor', 'Smallest order', 'money', 14), col('returnWindowDays', 'Return window (days)', 'text', 12), col('updatedByName', 'Last changed by', 'text', 20)],
    statusKey: 'stateText',
    facets: [],
    exportable: false,
    titleOf: () => 'Referral program',
    subtitleOf: (r) => `${str(r.fields.stateText)} · version ${str(r.fields.version)} · ${str(r.fields.updatedByName)}`,
    sections: [
      ['The offer', ['stateText', 'referrerText', 'referredText']],
      ['The rules', ['qualifyingEvent', 'minOrderMinor', 'returnWindowDays', 'maxRewardedPerReferrer', 'maxCreditPerCustomerMinor', 'validityDays']],
      ['What the program has cost so far', ['costMinor', 'pendingMinor', 'membershipDaysGranted', 'countsText']],
      ['Last change', ['updatedByName', 'updatedAt']]
    ],
    linesTitle: 'Who changed it and why',
    lineColumns: [col('changedAt', 'When', 'datetime', 20), col('changedByName', 'Who', 'text', 24), col('reason', 'Why', 'text', 56)],
    actions: [],
    edit: {
      permission: 'payments:configure',
      form: (r) => {
        const rewardTypes = [{ value: 'CREDIT', label: 'AfroTransact credit' }, { value: 'MEMBERSHIP_DAYS', label: 'Free membership days' }];
        const sharer = 'What the customer who shares earns';
        const friend = 'What the friend who joins earns';
        const rules = 'When it is earned';
        const limits = 'Limits';
        return form('Change the referral program', 'Save', [
          field('enabled', 'Program on (off stops new referrals and pauses granting)', 'toggle', false, { value: r.fields.enabled === true, section: 'The program' }),
          field('referrerType', 'Reward', 'select', true, { options: rewardTypes, value: str(r.fields.referrerType) || 'CREDIT', section: sharer }),
          field('referrerCredit', 'Credit (dollars, when the reward is credit)', 'number', false, { min: 0, max: 1000, value: num(r.fields.referrerCreditMinor) / 100, section: sharer }),
          field('referrerDays', 'Membership days (when the reward is membership)', 'number', false, { min: 0, max: 366, value: num(r.fields.referrerDays), section: sharer }),
          field('referredType', 'Reward', 'select', true, { options: rewardTypes, value: str(r.fields.referredType) || 'CREDIT', section: friend }),
          field('referredCredit', 'Credit (dollars, when the reward is credit)', 'number', false, { min: 0, max: 1000, value: num(r.fields.referredCreditMinor) / 100, section: friend }),
          field('referredDays', 'Membership days (when the reward is membership)', 'number', false, { min: 0, max: 366, value: num(r.fields.referredDays), section: friend }),
          field('qualifyingEvent', 'Qualifying event', 'select', true, { options: [{ value: 'FIRST_ORDER_DELIVERED', label: "The friend's first order is delivered" }], value: 'FIRST_ORDER_DELIVERED', section: rules }),
          field('minOrder', 'Smallest order that qualifies (dollars)', 'number', true, { min: 0, max: 10_000, value: num(r.fields.minOrderMinor) / 100, section: rules }),
          field('returnWindowDays', 'Grant the rewards this many days after delivery (the return window)', 'number', true, { min: 0, max: 180, value: num(r.fields.returnWindowDays), section: rules }),
          field('validityDays', 'A friend can qualify for this many days after signing up', 'number', true, { min: 0, max: 730, value: num(r.fields.validityDays), section: rules }),
          field('maxRewarded', 'Most rewarded referrals per customer (0 = no limit)', 'number', true, { min: 0, max: 10_000, value: num(r.fields.maxRewardedPerReferrer), section: limits }),
          field('maxCredit', 'Most referral credit one customer can earn (dollars, 0 = no limit)', 'number', true, { min: 0, max: 1_000_000, value: num(r.fields.maxCreditPerCustomerMinor) / 100, section: limits }),
          field('reason', 'Why it changes (at least 15 characters)', 'textarea', true, { maxLength: 500, value: '', section: 'Why' })
        ], 'AfroTransact pays the rewards. Each side is set on its own. Credit only buys products and services and is never cash. A change applies to new sign-ups and to referrals that qualify afterwards; rewards already promised keep their amounts. Every change is kept with who made it and why.',
        ['enabled', 'referrerType', 'referrerCredit', 'referrerDays', 'referredType', 'referredCredit', 'referredDays', 'qualifyingEvent', 'minOrder', 'returnWindowDays', 'validityDays', 'maxRewarded', 'maxCredit']);
      },
      apply: (r, v, ctx) => {
        if (str(v.reason).trim().length < 15) throw new Error('Say why (at least 15 characters)');
        const text = (type: string, credit: number, days: number) => (type === 'MEMBERSHIP_DAYS' ? `${days} membership days` : `$${credit.toFixed(2)} credit`);
        r.fields.enabled = v.enabled === true;
        r.fields.stateText = v.enabled === true ? 'On' : 'Off';
        r.fields.referrerType = str(v.referrerType);
        r.fields.referrerCreditMinor = str(v.referrerType) === 'MEMBERSHIP_DAYS' ? 0 : Math.round(num(v.referrerCredit) * 100);
        r.fields.referrerDays = str(v.referrerType) === 'MEMBERSHIP_DAYS' ? num(v.referrerDays) : 0;
        r.fields.referredType = str(v.referredType);
        r.fields.referredCreditMinor = str(v.referredType) === 'MEMBERSHIP_DAYS' ? 0 : Math.round(num(v.referredCredit) * 100);
        r.fields.referredDays = str(v.referredType) === 'MEMBERSHIP_DAYS' ? num(v.referredDays) : 0;
        r.fields.referrerText = text(str(v.referrerType), num(r.fields.referrerCreditMinor) / 100, num(r.fields.referrerDays));
        r.fields.referredText = text(str(v.referredType), num(r.fields.referredCreditMinor) / 100, num(r.fields.referredDays));
        r.fields.minOrderMinor = Math.round(num(v.minOrder) * 100);
        r.fields.returnWindowDays = num(v.returnWindowDays);
        r.fields.validityDays = num(v.validityDays);
        r.fields.maxRewardedPerReferrer = num(v.maxRewarded);
        r.fields.maxCreditPerCustomerMinor = Math.round(num(v.maxCredit) * 100);
        r.fields.version = num(r.fields.version) + 1;
        r.fields.updatedByName = ctx?.actor ?? 'Platform Admin';
        r.fields.updatedAt = (ctx?.now ?? new Date()).toISOString();
        r.lines = [{ id: `rh-${num(r.fields.version)}`, changedAt: str(r.fields.updatedAt), changedByName: str(r.fields.updatedByName), reason: str(v.reason) }, ...(r.lines ?? [])];
      }
    }
  },
  'membership-tiers': {
    title: 'Membership tiers',
    columns: [col('name', 'Tier', 'strong', 14), col('status', 'Status', 'status', 10), col('monthlyPriceMinor', 'Monthly', 'money', 9), col('yearlyPriceMinor', 'Yearly', 'money', 9), col('trialDays', 'Trial days', 'number', 8), col('members', 'Members', 'number', 8), col('trialing', 'On a trial', 'number', 8), col('benefitsText', 'Benefits', 'text', 34)],
    statusKey: 'status',
    facets: facets('DRAFT', 'PUBLISHED', 'RETIRED'),
    exportable: true,
    titleOf: (r) => `${str(r.fields.name)} membership`,
    subtitleOf: (r) => `${humanize(str(r.fields.status))} · $${(num(r.fields.monthlyPriceMinor) / 100).toFixed(2)} a month or $${(num(r.fields.yearlyPriceMinor) / 100).toFixed(2)} a year · ${str(r.fields.members)} members`,
    sections: [
      ['The plan', ['name', 'code', 'description', 'status', 'sortOrder', 'monthlyPriceMinor', 'yearlyPriceMinor', 'trialDays']],
      ['Benefits', ['benefitDetails']],
      ['Members', ['members', 'trialing']],
      ['Last change', ['updatedByName', 'updatedAt']]
    ],
    linesTitle: 'Who changed it and why',
    lineColumns: [col('changedAt', 'When', 'datetime', 20), col('changedByName', 'Who', 'text', 20), col('action', 'What', 'text', 14), col('reason', 'Why', 'text', 46)],
    actions: [
      {
        key: 'publish', label: 'Publish', tone: 'primary', permission: 'payments:configure', when: (r) => stateReason(r, 'DRAFT', 'RETIRED'),
        form: () => form('Why?', 'Publish', [field('reason', 'Reason (at least 15 characters)', 'textarea', true, { maxLength: 500 })], 'Shoppers can join this tier at once. A published tier never goes back to a draft.'),
        apply: (r, v, ctx) => { r.fields.status = 'PUBLISHED'; r.fields.version = num(r.fields.version) + 1; r.lines = [{ id: `th-${num(r.fields.version)}`, changedAt: ctx.now.toISOString(), changedByName: ctx.actor, action: 'Published', reason: str(v.reason) }, ...(r.lines ?? [])]; log(r, ctx, `Published — ${str(v.reason)}`); }
      },
      {
        key: 'retire', label: 'Retire', tone: 'danger', permission: 'payments:configure', when: (r) => stateReason(r, 'PUBLISHED'),
        form: () => form('Why?', 'Retire', [field('reason', 'Reason (at least 15 characters)', 'textarea', true, { maxLength: 500 })], 'Stops new sign-ups. Current members keep their benefits and their price and can stay for as long as they like.'),
        apply: (r, v, ctx) => { r.fields.status = 'RETIRED'; r.fields.version = num(r.fields.version) + 1; r.lines = [{ id: `th-${num(r.fields.version)}`, changedAt: ctx.now.toISOString(), changedByName: ctx.actor, action: 'Retired', reason: str(v.reason) }, ...(r.lines ?? [])]; log(r, ctx, `Retired — ${str(v.reason)}`); }
      }
    ],
    edit: {
      permission: 'payments:configure',
      form: (r) => form(`Change the ${str(r.fields.name)} tier`, 'Save', [...tierFields(r), field('reason', 'Why it changes (at least 15 characters; kept in the history)', 'textarea', true, { maxLength: 500, value: '' })],
        'Benefit changes apply to every member at once. Members keep the price they signed up at. A reason is required and is kept with who made the change.', TIER_CHANGE_KEYS),
      apply: (r, v, ctx) => {
        for (const k of ['name', 'description', 'status']) r.fields[k] = str(v[k]);
        for (const k of ['sortOrder', 'trialDays', 'freeDeliveryMin', 'freeDeliveryCap', 'freeShippingMin', 'freeShippingCap', 'cashbackPercent', 'cashbackMin', 'cashbackCap', 'earlyAccessHours', 'boostedPercent', 'monthlyCreditAmount']) r.fields[k] = num(v[k]);
        for (const k of ['freeDelivery', 'freeShipping', 'cashback', 'memberPrices', 'earlyAccess', 'prioritySupport', 'boostedRewards', 'monthlyCredit']) r.fields[k] = v[k] === true;
        r.fields.monthlyPriceMinor = Math.round(num(v.monthlyPrice) * 100);
        r.fields.yearlyPriceMinor = Math.round(num(v.yearlyPrice) * 100);
        r.fields.benefitsText = TIER_BENEFITS.filter(([k]) => r.fields[k] === true).map(([, label]) => label).join(', ') || 'None';
        r.fields.benefitDetails = tierBenefitDetails(r.fields);
        r.fields.version = num(r.fields.version) + 1;
        r.fields.updatedByName = ctx?.actor ?? 'Platform Admin';
        r.fields.updatedAt = (ctx?.now ?? new Date()).toISOString();
        r.lines = [{ id: `th-${num(r.fields.version)}`, changedAt: str(r.fields.updatedAt), changedByName: str(r.fields.updatedByName), action: 'Updated', reason: str(v.reason) }, ...(r.lines ?? [])];
      }
    },
    create: {
      permission: 'payments:configure',
      form: form('Add a membership tier', 'Add tier', [
        field('code', 'Code (lower case letters, numbers and dashes; cannot change later)', 'text', true, { maxLength: 40, pattern: '^[a-z][a-z0-9-]{1,39}$', help: 'Use 2 to 40 lower case letters, numbers or dashes, starting with a letter' }),
        ...tierFields(undefined),
        field('reason', 'Why this tier is added (at least 15 characters)', 'textarea', true, { maxLength: 500, value: '' })
      ], 'Define the price, the trial and the benefits from the menu. Start it as a draft to review it, or publish it to open it to shoppers at once.'),
      build: (v, id, ctx) => {
        const fields: MockRecord['fields'] = { code: str(v.code), name: str(v.name), description: str(v.description), status: str(v.status) || 'DRAFT', sortOrder: num(v.sortOrder), monthlyPriceMinor: Math.round(num(v.monthlyPrice) * 100), yearlyPriceMinor: Math.round(num(v.yearlyPrice) * 100), trialDays: num(v.trialDays), members: 0, trialing: 0, updatedByName: ctx.actor, updatedAt: ctx.now.toISOString(), version: 1 };
        for (const k of ['freeDeliveryMin', 'freeDeliveryCap', 'freeShippingMin', 'freeShippingCap', 'cashbackPercent', 'cashbackMin', 'cashbackCap', 'earlyAccessHours', 'boostedPercent', 'monthlyCreditAmount']) fields[k] = num(v[k]);
        for (const k of ['freeDelivery', 'freeShipping', 'cashback', 'memberPrices', 'earlyAccess', 'prioritySupport', 'boostedRewards', 'monthlyCredit']) fields[k] = v[k] === true;
        fields.benefitsText = TIER_BENEFITS.filter(([k]) => fields[k] === true).map(([, label]) => label).join(', ') || 'None';
        fields.benefitDetails = tierBenefitDetails(fields);
        return { id: str(v.code) || id, fields, activity: [], lines: [{ id: 'th-1', changedAt: ctx.now.toISOString(), changedByName: ctx.actor, action: 'Created', reason: str(v.reason) }] };
      }
    }
  },
  memberships: {
    title: 'Members',
    columns: [col('customerName', 'Member', 'strong', 20), col('tierName', 'Tier', 'text', 12), col('status', 'Status', 'status', 11), col('interval', 'Billed', 'text', 9), col('priceMinor', 'Price', 'money', 9), col('source', 'Source', 'text', 11), col('startedAt', 'Joined', 'date', 12), col('periodEnd', 'Renews or ends', 'date', 14)],
    statusKey: 'status',
    facets: facets('TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELED', 'LAPSED', 'EXPIRED'),
    searchPlaceholder: 'Member, tier or status',
    exportable: true,
    ids: { customerId: 'Customer' },
    titleOf: (r) => `${str(r.fields.customerName)} · ${str(r.fields.tierName)}`,
    subtitleOf: (r) => `${humanize(str(r.fields.status))} · $${(num(r.fields.priceMinor) / 100).toFixed(2)} ${str(r.fields.interval).toLowerCase()}`,
    sections: [
      ['Membership', ['customerName', 'tierName', 'status', 'source', 'interval', 'priceMinor', 'startedAt', 'periodEnd']],
      ['Cancellation, changes and retries', ['cancelAtPeriodEnd']],
      ['Refund rule', ['refundPossible', 'refundWhy']]
    ],
    linesTitle: 'Charges',
    lineColumns: [col('createdAt', 'When', 'datetime', 24), col('kind', 'Kind', 'text', 16), col('amountMinor', 'Amount', 'money', 16), col('status', 'Status', 'status', 16), col('refundedMinor', 'Refunded', 'money', 16)],
    actions: [
      {
        key: 'refund', label: 'Refund the latest fee to the card', tone: 'danger', permission: 'payments:configure',
        confirm: 'Refund the whole fee to the card it was charged on? When it paid the current period of a live membership, the membership ends now. Credit is never refunded to a card.',
        when: (r) => ((r.lines ?? []).some((l) => l.status === 'SUCCEEDED' && num(l.amountMinor) > 0 && num(l.refundedMinor) === 0) ? null : 'There is no fee to refund.'),
        form: () => form('Why is the fee refunded?', 'Refund', [field('reason', 'Reason (at least 15 characters)', 'textarea', true, { maxLength: 500 })], 'The reason is kept on the charge and in the audit log.'),
        apply: (r, v, ctx) => {
          const last = (r.lines ?? []).find((l) => l.status === 'SUCCEEDED' && num(l.amountMinor) > 0 && num(l.refundedMinor) === 0);
          if (last) { last.status = 'REFUNDED'; last.refundedMinor = num(last.amountMinor); }
          r.fields.status = 'CANCELED';
          log(r, ctx, `Fee refunded — ${str(v.reason)}`);
        }
      }
    ]
  },
  'membership-settings': {
    title: 'Membership billing rules',
    columns: [col('enabledLabel', 'Storefront visibility', 'text', 20), col('refundWindowDays', 'Refund window (days)', 'number', 18), col('retryText', 'Retries after a failed renewal (days)', 'text', 28), col('updatedByName', 'Last changed by', 'text', 22), col('updatedAt', 'Changed', 'datetime', 18)],
    facets: [],
    exportable: false,
    titleOf: () => 'Membership billing rules',
    subtitleOf: (r) => `Version ${str(r.fields.version)} · ${str(r.fields.updatedByName)}`,
    sections: [
      ['Storefront visibility', ['enabledLabel']],
      ['Refund rule', ['refundWindowDays']],
      ['When a renewal fails', ['retryText']],
      ['Last change', ['updatedByName', 'updatedAt']]
    ],
    linesTitle: 'Who changed it and why',
    lineColumns: [col('changedAt', 'When', 'datetime', 20), col('changedByName', 'Who', 'text', 24), col('reason', 'Why', 'text', 56)],
    actions: [],
    edit: {
      permission: 'payments:configure',
      form: (r) => form('Change the membership billing rules', 'Save', [
        field('enabled', 'Show AfroTransact+ membership on the storefront', 'toggle', false, { help: 'When off, AfroTransact+ bands, checkout upsells, header badges, and sign-ups are hidden everywhere.', value: Boolean(r.fields.enabled) }),
        field('refundWindowDays', 'Full refund when canceling within (days; 0 turns the refund off)', 'number', true, { min: 0, max: 60, value: num(r.fields.refundWindowDays) }),
        field('retryDays', 'Retry a failed renewal after these many days (up to 6, like 1, 3, 5)', 'text', false, { maxLength: 40, pattern: '^\\s*\\d{1,2}(\\s*,\\s*\\d{1,2}){0,5}\\s*$', help: 'For example 1, 3, 5', value: str(r.fields.retryText) }),
        field('reason', 'Why it changes (at least 15 characters; kept in the history)', 'textarea', true, { maxLength: 500, value: '' })
      ], 'Takes effect at once. Every change is kept with who made it and why.', ['enabled', 'refundWindowDays', 'retryDays']),
      apply: (r, v, ctx) => {
        const enabled = Boolean(v.enabled);
        r.fields.enabled = enabled;
        r.fields.enabledLabel = enabled ? 'Live on storefront' : 'Hidden (off)';
        r.fields.refundWindowDays = num(v.refundWindowDays);
        r.fields.retryText = str(v.retryDays);
        r.fields.version = num(r.fields.version) + 1;
        r.fields.updatedByName = ctx?.actor ?? 'Platform Admin';
        r.fields.updatedAt = (ctx?.now ?? new Date()).toISOString();
        r.lines = [{ id: `sh-${num(r.fields.version)}`, changedAt: str(r.fields.updatedAt), changedByName: str(r.fields.updatedByName), reason: str(v.reason) }, ...(r.lines ?? [])];
        updateLiveSiteConfig({ membershipEnabled: enabled });
      }
    }
  },
  'membership-report': {
    title: 'Membership: members, churn, cost and revenue',
    columns: [col('item', 'What', 'strong', 32), col('amountMinor', 'Amount', 'money', 14), col('count', 'Count', 'number', 10), col('note', 'What it means', 'text', 44)],
    facets: [],
    exportable: true,
    titleOf: (r) => str(r.fields.item),
    subtitleOf: (r) => str(r.fields.note),
    sections: [['This line', ['item', 'amountMinor', 'count', 'note']]],
    actions: []
  },
  'stripe-lookup': {
    title: 'Stripe lookup',
    columns: [col('ref', 'Stripe id', 'mono', 30), col('kind', 'What it is', 'text', 20), col('stripeStatus', 'Status at Stripe', 'status', 20), col('amountMinor', 'Amount', 'money', 14), col('created', 'Created', 'datetime', 16)],
    statusKey: 'stripeStatus',
    facets: [],
    exportable: false,
    titleOf: (r) => `Stripe ${str(r.fields.ref)}`,
    subtitleOf: (r) => str(r.fields.kind),
    sections: [['What Stripe says', ['ref', 'kind', 'stripeStatus', 'amountMinor', 'created']]],
    actions: [],
    create: {
      permission: 'payments:read',
      form: form('Look up in Stripe', 'Look up', [
        field('ref', 'Stripe id', 'text', true, { maxLength: 120, pattern: '^[a-z]{2,6}_[A-Za-z0-9_]{6,100}$', help: 'For example po_…, tr_…, pi_…, ch_…, re_…, txn_…, dp_…, acct_…' }),
        field('orgId', 'Seller (for a payout)', 'text', false, { maxLength: 80, lookup: 'sellers' })
      ], 'Reads the object from Stripe and shows what the ledger booked for it.'),
      build: (v, _id, ctx) => ({ id: `${str(v.ref)} ${str(v.orgId)}`.trim(), fields: { ref: str(v.ref), kind: 'Payout', stripeStatus: 'in_transit', amountMinor: 50_000, created: ctx.now.toISOString() }, activity: [] })
    }
  },
  'payment-settings': {
    title: 'Payments & payouts',
    columns: [col('label', 'Setting', 'strong', 30), col('value', 'In force', 'text', 40), col('source', 'Set in', 'mono', 22)],
    facets: [],
    exportable: false,
    titleOf: (r) => str(r.fields.label),
    subtitleOf: (r) => str(r.fields.value),
    sections: [['This setting', ['label', 'value', 'help', 'source']]],
    actions: []
  },
  'tax-nexus': {
    title: 'Nexus tracker',
    columns: [col('jurisdiction', 'State', 'mono', 9), col('name', 'Name', 'strong', 16), col('salesMinor', 'Sales, last 12 months', 'money', 16), col('salesThresholdMinor', 'Sales threshold', 'money', 14), col('orders', 'Orders', 'text', 9), col('percentLabel', 'Of threshold', 'text', 11), col('registrationNumber', 'Registration', 'mono', 16), col('status', 'Status', 'status', 16)],
    statusKey: 'status',
    facets: facets('EXCEEDED', 'APPROACHING', 'REGISTERED', 'BELOW'),
    exportable: true,
    titleOf: (r) => `${str(r.fields.name)} (${str(r.fields.jurisdiction)})`,
    subtitleOf: (r) => str(r.fields.status),
    sections: [['Where sales stand', ['status', 'salesMinor', 'orders', 'salesThresholdMinor', 'percentLabel', 'facilitatorLabel']], ['Registration', ['registrationNumber']]],
    actions: [],
    edit: {
      permission: 'tax:configure',
      form: (r) => form(`Thresholds and registration for ${str(r.fields.name)}`, 'Save', [
        field('salesThreshold', 'Sales threshold (dollars)', 'number', true, { value: num(r.fields.salesThresholdMinor) / 100 }),
        field('registered', 'Registered in this state', 'toggle', false, { value: r.fields.registered === true }),
        field('registrationNumber', 'Registration or permit number', 'text', false, { maxLength: 80, value: str(r.fields.registrationNumber) }),
        field('registeredOn', 'Registration effective on', 'date', false)
      ], 'The defaults are a common state figure, not legal advice: confirm each state with your tax advisor.'),
      apply: (r, v) => {
        const registered = v.registered === true;
        if (registered && !str(v.registrationNumber).trim()) throw new Error("Give the state's registration or permit number");
        r.fields.salesThresholdMinor = Math.round(num(v.salesThreshold) * 100);
        r.fields.registered = registered;
        r.fields.registrationNumber = registered ? str(v.registrationNumber) : null;
        const percent = Math.round((num(r.fields.salesMinor) * 100) / Math.max(num(r.fields.salesThresholdMinor), 1));
        r.fields.percent = percent;
        r.fields.percentLabel = `${percent}%`;
        r.fields.status = registered ? 'REGISTERED' : percent >= 100 ? 'EXCEEDED' : percent >= 80 ? 'APPROACHING' : 'BELOW';
      }
    }
  },
  'tax-filings': {
    title: 'Tax filings',
    columns: [col('month', 'Month', 'mono', 10), col('jurisdiction', 'State', 'mono', 10), col('dueMinor', 'Due now', 'money', 12), col('paidMinor', 'Paid', 'money', 12), col('outstandingMinor', 'Outstanding', 'money', 12), col('filedOn', 'Filed', 'date', 12), col('confirmationRef', 'State confirmation', 'mono', 18), col('state', 'Status', 'status', 12)],
    statusKey: 'state',
    facets: facets('NOT_FILED', 'OWES_MORE', 'OVERPAID', 'SETTLED', 'NOTHING_DUE'),
    exportable: true,
    titleOf: (r) => `${str(r.fields.jurisdiction)} · ${str(r.fields.month)}`,
    subtitleOf: (r) => str(r.fields.statusLabel),
    sections: [['What the ledger says', ['month', 'jurisdiction', 'dueMinor', 'state', 'outstandingMinor']], ['What was filed and paid', ['paidMinor', 'filedOn', 'confirmationRef']]],
    actions: [
      {
        key: 'record', label: 'Record filing and payment', tone: 'primary', permission: 'tax:configure',
        when: (r) => (r.fields.remittanceId ? 'A remittance is already recorded; void it first if it was a mistake.' : null),
        form: (r) => form('Record what was filed and paid', 'Record', [
          field('paid', 'Amount paid to the state (dollars)', 'number', true, { value: Math.max(num(r.fields.dueMinor), 0) / 100 }),
          field('filedOn', 'Return filed on', 'date', true),
          field('paidOn', 'Payment made on', 'date', true),
          field('confirmationRef', 'State confirmation number', 'text', false, { maxLength: 80 }),
          field('note', 'Note', 'textarea', false, { maxLength: 1000 })
        ], 'Do this after you have filed the return and paid it. A mistake is voided, not edited.'),
        apply: (r, v) => {
          const paid = Math.round(num(v.paid) * 100);
          r.fields.paidMinor = paid;
          r.fields.filedOn = str(v.filedOn);
          r.fields.confirmationRef = str(v.confirmationRef) || null;
          r.fields.remittanceId = `rem-${Date.now()}`;
          r.fields.outstandingMinor = num(r.fields.dueMinor) - paid;
          r.fields.state = r.fields.outstandingMinor === 0 ? 'SETTLED' : r.fields.outstandingMinor > 0 ? 'OWES_MORE' : 'OVERPAID';
          r.fields.statusLabel = str(r.fields.state);
        }
      },
      {
        key: 'void', label: 'Void this record', tone: 'danger', permission: 'tax:configure',
        when: (r) => (r.fields.remittanceId ? null : 'Nothing is recorded for this month and state.'),
        form: () => form('Why is it voided?', 'Void', [field('note', 'Explanation (at least 10 characters)', 'textarea', true, { maxLength: 2000 })]),
        apply: (r) => {
          r.fields.paidMinor = null; r.fields.filedOn = null; r.fields.confirmationRef = null; r.fields.remittanceId = null;
          r.fields.outstandingMinor = num(r.fields.dueMinor); r.fields.state = 'NOT_FILED'; r.fields.statusLabel = 'Not filed';
        }
      }
    ]
  },
  maintenance: {
    title: 'Maintenance mode',
    columns: [col('setting', 'Setting', 'strong', 24), col('stateLabel', 'Now', 'status', 40), col('updatedByName', 'Changed by', 'text', 16), col('updatedAt', 'Changed', 'datetime', 12)],
    facets: [],
    exportable: false,
    titleOf: () => 'Maintenance mode',
    subtitleOf: (r) => str(r.fields.stateLabel),
    sections: [['Now', ['stateLabel', 'title', 'message', 'expectedBackAt', 'updatedByName', 'updatedAt']]],
    actions: [],
    edit: {
      permission: 'content:site.edit',
      form: (r) => form('Maintenance mode', 'Save', [
        field('enabled', 'Maintenance mode on', 'toggle', false, { value: str(r.fields.state) === 'ON' }),
        field('scope', 'Who is paused', 'select', true, { options: [{ value: 'SHOPPERS', label: 'Shoppers only (sellers can keep working)' }, { value: 'ALL', label: 'Shoppers and sellers' }], value: str(r.fields.scope) || 'SHOPPERS' }),
        field('title', 'Heading', 'text', false, { maxLength: 80, value: str(r.fields.title) }),
        field('message', 'What customers are told (required when turning on)', 'textarea', false, { maxLength: 600, value: str(r.fields.message) }),
        field('backIn', 'When we expect to be back', 'select', false, { options: [{ value: '0', label: 'Not sure yet' }, { value: '15', label: 'About 15 minutes' }, { value: '30', label: 'About 30 minutes' }, { value: '60', label: 'About 1 hour' }], value: '0' })
      ], 'While it is on, shoppers see the maintenance page instead of the site. Staff can still sign in.'),
      apply: (r, v) => {
        const on = v.enabled === true;
        if (on && str(v.message).trim().length < 10) throw new Error('Tell customers what is happening, in at least 10 characters.');
        r.fields.state = on ? 'ON' : 'OFF';
        r.fields.stateLabel = on ? 'On: Shoppers only see the maintenance page' : 'Off: the platform is open';
        r.fields.scope = str(v.scope);
        r.fields.title = str(v.title) || 'We’ll be right back';
        r.fields.message = str(v.message);
      }
    }
  },
  'tax-rates': {
    title: 'Tax rates',
    columns: [col('kind', 'Rule', 'status', 10), col('country', 'Country', 'mono', 8), col('state', 'State', 'mono', 8), col('zipPrefix', 'ZIP prefix', 'mono', 10), col('name', 'Name', 'strong', 20), col('generalRate', 'General', 'percent', 10), col('groceryRate', 'Grocery', 'percent', 10), col('preparedFoodRate', 'Prepared food', 'percent', 12), col('version', 'Version', 'number', 8)],
    statusKey: 'kind',
    facets: facets('STATE', 'LOCAL'),
    exportable: true,
    titleOf: (r) => `${str(r.fields.name)} (${str(r.fields.state)}${r.fields.zipPrefix ? ` ${str(r.fields.zipPrefix)}` : ''})`,
    subtitleOf: (r) => (r.fields.kind === 'STATE' ? 'State rule' : 'Local rate'),
    actions: [],
    edit: {
      permission: 'tax:configure',
      form: (r) =>
        r.fields.kind === 'STATE'
          ? form('Edit the state rule', 'Save rule', [
            field('name', 'Name', 'text', true, { value: str(r.fields.name) }),
            field('generalRate', 'General rate', 'number', true, { min: 0, max: 0.2, value: num(r.fields.generalRate), help: 'Decimal, e.g. 0.0625 for 6.25 %' }),
            field('groceryRate', 'Grocery rate', 'number', true, { min: 0, max: 0.2, value: num(r.fields.groceryRate) }),
            field('preparedFoodRate', 'Prepared food rate', 'number', true, { min: 0, max: 0.2, value: num(r.fields.preparedFoodRate) }),
            field('shippingTaxable', 'Shipping is taxable', 'toggle', false, { value: r.fields.shippingTaxable === true }),
            field('facilitator', 'Marketplace facilitator', 'toggle', false, { value: r.fields.facilitator === true })
          ])
          : form('Edit the local rate', 'Save rate', [field('name', 'Name', 'text', true, { value: str(r.fields.name) }), field('generalRate', 'Rate', 'number', true, { min: 0, max: 0.1, value: num(r.fields.generalRate) })]),
      apply: (r, v) => {
        Object.entries(v).forEach(([k, val]) => { if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') r.fields[k] = val; });
        if (r.fields.version !== null) r.fields.version = num(r.fields.version) + 1;
      }
    },
    create: {
      permission: 'tax:configure',
      form: form('New local rate', 'Add rate', [
        field('state', 'State', 'text', true, { pattern: '^[A-Z]{2}$', placeholder: 'TX', help: 'Two-letter state code, e.g. TX' }),
        field('zipPrefix', 'ZIP or prefix', 'text', true, { pattern: '^([0-9]{3}|[0-9]{5})$', placeholder: '770', help: 'A 3-digit prefix or a 5-digit ZIP' }),
        field('name', 'Name', 'text', true, { maxLength: 80 }),
        field('rate', 'Rate', 'number', true, { min: 0, max: 0.1, help: 'Decimal, e.g. 0.02 for 2 %' })
      ]),
      build: (v) => ({ id: `local:${str(v.state)}:${str(v.zipPrefix)}`, fields: { kind: 'LOCAL', state: str(v.state), zipPrefix: str(v.zipPrefix), name: str(v.name), generalRate: num(v.rate), groceryRate: null, preparedFoodRate: null, shippingTaxable: null, facilitator: null, version: null }, activity: [] })
    }
  },
  organisations: {
    title: 'Organisations',
    columns: [col('name', 'Organisation', 'strong', 30), col('kind', 'Kind', 'text', 14), col('plan', 'Plan', 'text', 16), col('createdAt', 'Since', 'date', 14), col('status', 'Status', 'status', 14)],
    statusKey: 'status',
    facets: facets('APPROVED', 'SUSPENDED'),
    exportable: true,
    titleOf: (r) => str(r.fields.name),
    subtitleOf: (r) => str(r.fields.kind),
    rowActions: ['suspend', 'reinstate'],
    // trust-ops runs these (audited reason); sellers:enforce is the gate, so VIEW on the module is enough.
    actions: [
      {
        key: 'suspend',
        label: 'Suspend…',
        tone: 'danger',
        permission: 'sellers:enforce',
        level: 'VIEW',
        form: () =>
          form(
            'Suspend this organisation',
            'Suspend',
            [
              field('reason', 'Reason', 'select', true, { options: options('POOR_PERFORMANCE', 'PROHIBITED_ITEMS', 'COUNTERFEIT', 'FRAUD_RISK', 'POLICY_VIOLATION', 'COMPLIANCE', 'OTHER') }),
              field('note', 'What happened (at least 10 characters)', 'textarea', true, { maxLength: 1000, minLength: 10 })
            ],
            'Its listings are hidden from the marketplace and its payouts are paused straight away, and it is restricted in the buy box. Open orders are not cancelled. The reason is kept in the audit log. Reinstating restores the listings and payouts.'
          ),
        when: (r) => (r.fields.status === 'APPROVED' ? null : `Not possible while ${humanize(String(r.fields.status ?? '')).toLowerCase()}.`),
        apply: (r) => {
          r.fields.status = 'SUSPENDED';
        }
      },
      {
        key: 'reinstate',
        label: 'Reinstate…',
        tone: 'primary',
        permission: 'sellers:enforce',
        level: 'VIEW',
        form: () =>
          form(
            'Reinstate this organisation',
            'Reinstate',
            [field('note', 'Why it is safe to reinstate (at least 10 characters)', 'textarea', true, { maxLength: 1000, minLength: 10 })],
            'Its listings are shown again and its payouts resume. A payout hold from Stripe compliance, if there is one, stays until Stripe clears it. The reason is kept in the audit log.'
          ),
        when: (r) => (r.fields.status === 'SUSPENDED' ? null : `Not possible while ${humanize(String(r.fields.status ?? '')).toLowerCase()}.`),
        apply: (r) => {
          r.fields.status = 'APPROVED';
        }
      }
    ]
  },
  'connect-accounts': {
    title: 'Stripe Connect accounts',
    columns: [col('organisation', 'Organisation', 'strong', 30), col('accountId', 'Account', 'mono', 22), col('payoutsEnabled', 'Payouts', 'text', 12), col('status', 'Status', 'status', 14)],
    statusKey: 'status',
    facets: facets('ACTIVE', 'RESTRICTED'),
    exportable: true,
    titleOf: (r) => str(r.fields.organisation),
    subtitleOf: (r) => str(r.fields.accountId),
    actions: []
  },
  coupons: {
    title: 'Platform coupons',
    columns: [col('code', 'Code', 'mono', 10), col('description', 'Description', 'text', 22), col('type', 'Type', 'status', 10), col('value', 'Value', 'number', 8), col('scope', 'Scope', 'text', 12), col('status', 'Status', 'status', 10), col('redeemedCount', 'Redeemed', 'number', 8)],
    statusKey: 'status',
    facets: facets('ACTIVE', 'PAUSED', 'EXPIRED'),
    exportable: true,
    titleOf: (r) => str(r.fields.code),
    subtitleOf: (r) => str(r.fields.description),
    actions: [
      { key: 'pause', label: 'Pause', tone: 'neutral', permission: 'coupons:manage', confirm: 'Pause this coupon?', when: (r) => (r.fields.status === 'ACTIVE' ? null : 'Only active coupons can be paused'), apply: (r) => { r.fields.status = 'PAUSED'; } },
      { key: 'activate', label: 'Activate', tone: 'primary', permission: 'coupons:manage', confirm: 'Activate this coupon?', when: (r) => (r.fields.status === 'PAUSED' ? null : 'Only paused coupons can be activated'), apply: (r) => { r.fields.status = 'ACTIVE'; } }
    ],
    create: {
      permission: 'coupons:manage',
      form: form('New platform coupon', 'Create coupon', [
        field('code', 'Code', 'text', true, { pattern: '^[A-Za-z0-9]{3,20}$', placeholder: 'WELCOME10' }),
        field('description', 'Description', 'text', false, { maxLength: 300 }),
        field('type', 'Type', 'select', true, { options: options('PERCENT', 'FIXED', 'FREE_SHIPPING'), value: 'PERCENT' }),
        field('value', 'Value', 'number', true, { min: 0, value: 10 }),
        field('scope', 'Scope', 'select', true, { options: options('CART', 'CATEGORY', 'PRODUCT', 'SELLER', 'FULFILLED_BY_AFROTRANSACT'), value: 'CART' })
      ]),
      build: (v, id) => ({
        id,
        fields: { code: str(v.code).toUpperCase(), description: str(v.description), type: str(v.type), value: num(v.value), scope: str(v.scope), status: 'ACTIVE', funding: 'PLATFORM', redeemedCount: 0, version: 1 },
        activity: []
      })
    }
  },
  'exchange-rates': exchangeRatesDef,
  'application-review-settings': reviewSettingsDef,
  'delivery-quote-settings': quoteSettingsDef,
  'delivery-quotes': {
    title: 'Delivery quotes',
    columns: [col('reference', 'Reference', 'mono', 12), col('customerName', 'Customer', 'strong', 14), col('place', 'Deliver to', 'text', 16), col('itemCount', 'Items', 'number', 5), col('with', 'With', 'text', 12), col('waiting', 'Waiting', 'duration', 8), col('sla', 'SLA', 'text', 8), col('escalation', 'Escalation', 'text', 9), col('amountMinor', 'Charge', 'money', 8), col('createdAt', 'Asked', 'datetime', 14), col('statusLabel', 'Status', 'status', 12)],
    statusKey: 'status',
    facets: QUOTE_QUEUES,
    queue: inQuoteQueue,
    search: ['reference', 'place', 'assigneeName'],
    searchPlaceholder: 'Reference, place or who has it',
    exportable: false,
    titleOf: (r) => `${str(r.fields.reference)} · ${str(r.fields.place)}`,
    subtitleOf: (r) => `${str(r.fields.customerName)} · ${quoteStageLine(r)}`,
    sheetSections: quoteSheetSections,
    actions: QUOTE_ACTIONS
  },
  'service-area-rules': serviceAreaRulesDef,
  'service-zones': serviceZonesDef,
  'delivery-reach': deliveryReachDef,
  'geo-zones': geoZonesDef,
  'shipping-settings': shippingSettingsDef,
  'selling-approvals': sellingApprovalsDef,
  'seller-approvals': sellerApprovalsDef,
  'selling-rules': sellingRulesDef,
  'category-requests': categoryRequestsDef,
  'change-requests': changeRequestsDef,
  'wrong-matches': wrongMatchesDef,
  'duplicate-pages': duplicatePagesDef,
  'gtin-exemptions': gtinExemptionsDef,
  'held-images': heldImagesDef,
  // Identity & access (S291)
  ...IDENTITY_RESOURCES
};

/* Home tile cell rules and hero slide windows, as the BFF's placement editor offers them (staff_placement_rules.go). */
/** Functions, not constants: the resource table above builds its create forms at module load. */
function tileRules() {
  return [
    { value: 'top-rated', label: 'Top rated in a department' },
    { value: 'new', label: 'New in a department' },
    { value: 'bestsellers', label: 'Top rated in a department' },
    { value: 'search', label: 'Search results for words' },
    { value: 'fastest', label: 'Fastest delivery from AfroTransact' },
    { value: 'near-you', label: 'Ships from near the shopper (their city, state or region)' },
    { value: 'deliverable-fast', label: "Delivered within 2 days to the shopper's ZIP" },
    { value: 'picked', label: 'Picked products (ATINs)' }
  ];
}
function tileDepartments() {
  return ['Groceries', 'Fashion', 'Beauty', 'Home & Art', 'Books', 'Health', 'Event & party'].map((d) => ({ value: d, label: d }));
}

/** The four tile cells' fields (shown for home tiles only) and the hero window fields (hero carousel only). */
function slotFields(slot: string | null, values: Record<string, FieldValue | Scalar | undefined> = {}): FormField[] {
  const when = (s: string): Partial<FormField> => (slot === null ? { showWhen: { key: 'slot', in: [s] } } : {});
  const out: FormField[] = [];
  if (slot === null || slot === 'home_tiles') {
    out.push(field('cta', 'Button text', 'text', false, { maxLength: 40, value: str(values.cta), ...when('home_tiles') }));
    for (let n = 1; n <= 4; n += 1) {
      const sec = { section: `Tile cell ${n} (home tiles only)`, ...when('home_tiles') };
      const k = (f: string) => `cell${n}_${f}`;
      out.push(
        field(k('rule'), 'Product rule (leave empty for a fixed image)', 'select', false, { options: tileRules(), help: 'A rule shows the best in-stock product with a real photo; its image, name and link are filled in for you.', value: str(values[k('rule')]), ...sec }),
        field(k('department'), 'Department (for department rules)', 'select', false, { options: tileDepartments(), value: str(values[k('department')]), ...sec }),
        field(k('query'), 'Search words (for search rules)', 'text', false, { maxLength: 120, value: str(values[k('query')]), ...sec }),
        field(k('atins'), 'Product ATINs, comma separated (for picked products)', 'text', false, { maxLength: 240, value: str(values[k('atins')]), ...sec }),
        field(k('label'), 'Fixed cell: label', 'text', false, { maxLength: 40, value: str(values[k('label')]), ...sec }),
        field(k('href'), 'Fixed cell: link', 'text', false, { pattern: '^(/|https://)', help: 'A storefront path starting with / or an https:// address', value: str(values[k('href')]), ...sec }),
        field(k('imageUrl'), 'Fixed cell: image address', 'text', false, { pattern: '^https://', help: 'An https:// image address', value: str(values[k('imageUrl')]), ...sec })
      );
    }
  }
  if (slot === null || slot === 'hero_carousel') {
    const sec = { section: 'Hero slide schedule (hero carousel only)', ...when('hero_carousel') };
    out.push(
      field('slideStartsAt', 'Show the slide from', 'datetime', false, { value: str(values.slideStartsAt), ...sec }),
      field('slideEndsAt', 'Hide the slide after', 'datetime', false, { value: str(values.slideEndsAt), ...sec })
    );
  }
  return out;
}

function slotFieldKeys(): string[] {
  return slotFields(null).map((f) => f.key);
}

function placementsDef(title: string, announcementsOnly: boolean): MockResource {
  const baseActions: MockAction[] = [
    { key: 'submit', label: 'Send for review', tone: 'primary', permission: 'content:placements.edit', confirm: 'Send this placement for review?', when: (r) => stateReason(r, 'DRAFT'), apply: setStatus('IN_REVIEW', 'Sent for review') },
    { key: 'approve', label: 'Approve', tone: 'primary', permission: 'content:placements.approve', level: 'APPROVE', confirm: 'Approve and schedule?', when: (r) => stateReason(r, 'IN_REVIEW'), apply: setStatus('LIVE', 'Approved — live') },
    { key: 'reject', label: 'Reject', tone: 'danger', permission: 'content:placements.approve', level: 'APPROVE', form: noteForm('Reject back to draft', 'Reject'), when: (r) => stateReason(r, 'IN_REVIEW'), apply: setStatus('DRAFT', 'Rejected back to draft') },
    { key: 'end', label: 'End now', tone: 'danger', permission: 'content:placements.edit', confirm: 'End this placement now?', when: (r) => stateReason(r, 'SCHEDULED', 'LIVE'), apply: setStatus('ENDED', 'Ended') }
  ];
  const actions =
    announcementsOnly
      ? baseActions
      : [
          ...baseActions,
          {
            key: 'delete',
            label: 'Delete',
            tone: 'danger' as const,
            permission: 'advert:delete',
            confirm: 'Permanently delete this advert?',
            when: (r: MockRecord) => (r.fields.paid ? stateReason(r, 'DRAFT', 'ENDED') : 'Only paid adverts can be deleted.'),
            removes: true,
            apply: () => {}
          }
        ];
  return {
    title,
    columns: [col('name', 'Name', 'strong', 28), col('slot', 'Slot', 'mono', 18), col('advertiser', 'Advertiser', 'text', 16), col('startsAt', 'Starts', 'date', 12), col('endsAt', 'Ends', 'date', 12), col('status', 'Status', 'status', 14)],
    statusKey: 'status',
    facets: facets('DRAFT', 'IN_REVIEW', 'SCHEDULED', 'LIVE', 'ENDED'),
    exportable: true,
    titleOf: (r) => str(r.fields.name),
    subtitleOf: (r) => `${str(r.fields.slot)}${r.fields.paid ? ` · paid by ${str(r.fields.advertiser)}` : ''}`,
    actions,
    edit: {
      permission: 'content:placements.edit',
      form: (r) => form('Edit draft', 'Save draft', [
        field('name', 'Name', 'text', true, { maxLength: 120, value: str(r.fields.name) }),
        field('text', announcementsOnly ? 'Announcement text' : 'Headline', 'text', true, { maxLength: 140, value: str(r.fields.text) }),
        field('startsAt', 'Starts', 'datetime', true, { value: str(r.fields.startsAt) }),
        field('endsAt', 'Ends', 'datetime', false, { value: str(r.fields.endsAt) }),
        ...(announcementsOnly ? [] : slotFields(str(r.fields.slot), r.fields))
      ]),
      apply: (r, v) => {
        r.fields.name = str(v.name); r.fields.text = str(v.text); r.fields.startsAt = str(v.startsAt); r.fields.endsAt = str(v.endsAt) || null; r.fields.version = num(r.fields.version) + 1;
        if (!announcementsOnly) slotFieldKeys().forEach((k) => { r.fields[k] = v[k] === undefined ? null : str(v[k]); });
      }
    },
    create: {
      permission: 'content:placements.edit',
      form: form(announcementsOnly ? 'New announcement' : 'New placement', 'Create draft', [
        field('name', 'Name', 'text', true, { maxLength: 120 }),
        ...(announcementsOnly ? [] : [field('slot', 'Slot', 'select', true, { options: [...options('hero_carousel', 'display_banner', 'home_tiles', 'home_product_row'), ...options('home_brand_banner', 'home_sponsored_products', 'home_ad_row', 'home_advertorial', 'home_block:deals', 'home_block:occasions', 'home_block:community-spotlight', 'home_block:seller-spotlight', 'home_block:services-near-you', 'home_block:membership-promo', 'home_block:signin-promo')] })]),
        field('text', announcementsOnly ? 'Announcement text' : 'Headline', 'text', true, { maxLength: 140 }),
        field('href', 'Link', 'text', false, { pattern: '^/' }),
        field('startsAt', 'Starts', 'datetime', true),
        field('endsAt', 'Ends', 'datetime', false),
        ...(announcementsOnly ? [] : [...slotFields(null), field('advertiser', 'Advertiser (paid)', 'text', false, { maxLength: 80 })])
      ]),
      build: (v, id, ctx) => ({
        id,
        fields: {
          name: str(v.name), slot: announcementsOnly ? 'announcement_bar' : str(v.slot), status: 'DRAFT', paid: !!v.advertiser, advertiser: str(v.advertiser) || null, text: str(v.text), priority: 10, startsAt: str(v.startsAt), endsAt: str(v.endsAt) || null, version: 1,
          ...Object.fromEntries(slotFieldKeys().filter((k) => v[k] !== undefined).map((k) => [k, str(v[k])]))
        },
        activity: [{ at: ctx.now.toISOString(), actor: ctx.actor, text: 'Draft created' }]
      })
    }
  };
}

/* Delivery dispatch › Pickup points (carrier-gateway pickup locations, like staff_resources_pickup.go). */
/** Opening-day patterns (a function: the resource table above builds its create form at module load). */
function pickupDays(): [string, string][] {
  return [['MON_SAT', 'Monday to Saturday'], ['MON_FRI', 'Monday to Friday'], ['EVERY_DAY', 'Every day'], ['TUE_SUN', 'Tuesday to Sunday']];
}

function pickupForm(title: string, submit: string, r: MockRecord | null): StaffForm {
  const f = r?.fields ?? {};
  return form(title, submit, [
    field('name', 'Name customers see', 'text', true, { maxLength: 80, value: str(f.name) }),
    field('kind', 'Kind', 'select', true, { options: [{ value: 'PLATFORM_COUNTER', label: 'Pickup counter' }, { value: 'LOCKER', label: 'Locker' }], value: str(f.kind) || 'PLATFORM_COUNTER' }),
    field('line1', 'Street address', 'text', true, { maxLength: 120, value: str(f.line1) }),
    field('city', 'City', 'text', true, { maxLength: 60, value: str(f.city) }),
    field('state', 'State', 'text', true, { pattern: '^[A-Z]{2}$', help: 'Two-letter state code, e.g. TX', value: str(f.stateCode) }),
    field('postalCode', 'ZIP code', 'text', true, { pattern: '^[0-9]{5}$', help: '5-digit ZIP', value: str(f.postalCode) }),
    field('days', 'Open on', 'select', true, { options: pickupDays().map(([value, label]) => ({ value, label })), value: str(f.days) || 'MON_SAT' }),
    field('opens', 'Opens (24-hour)', 'text', true, { pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$', help: 'HH:MM, e.g. 09:00', value: str(f.opens) || '09:00' }),
    field('closes', 'Closes (24-hour)', 'text', true, { pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$', help: 'HH:MM, e.g. 18:00', value: str(f.closes) || '18:00' }),
    field('readyHours', 'Ready after (hours)', 'number', false, { min: 0, max: 168, value: num(f.readyHours) }),
    field('active', 'Customers can choose it at checkout', 'toggle', false, { value: r ? f.state === 'ACTIVE' : true })
  ]);
}

function applyPickup(r: MockRecord, v: Record<string, FieldValue>): void {
  const days = str(v.days) || 'MON_SAT';
  const kind = str(v.kind) === 'LOCKER' ? 'LOCKER' : 'PLATFORM_COUNTER';
  Object.assign(r.fields, {
    name: str(v.name), kind, kindLabel: kind === 'LOCKER' ? 'AfroTransact locker' : 'AfroTransact counter', line1: str(v.line1), city: str(v.city),
    stateCode: str(v.state).toUpperCase(), postalCode: str(v.postalCode), days, opens: str(v.opens), closes: str(v.closes), readyHours: num(v.readyHours),
    place: `${str(v.line1)}, ${str(v.city)}, ${str(v.state).toUpperCase()} ${str(v.postalCode)}`,
    hoursLabel: `${pickupDays().find(([k]) => k === days)?.[1] ?? days} ${str(v.opens)}–${str(v.closes)}`, state: v.active === false ? 'PAUSED' : 'ACTIVE'
  });
}
