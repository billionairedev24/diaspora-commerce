import { type AddressSearchOptions } from './address-lookup';
import { ApiError, problemFrom } from './errors';
import { createStaffFeeRatesApi } from './fee-rates';
import { absolute, type ApiClientOptions, createRequester, type FetchLike } from './http';
import { createInventoryHubApi } from './inventory-hub';
import { createOwnProductsApi } from './own-products';
import { createStaffPictureRulesApi } from './picture-rules';
import { type ExportJob, type ExportJobList, ExportJobListSchema, ExportJobSchema } from './schemas/exports';
import { type AddressSuggestions, AddressSuggestionsSchema, type PostalAddress, PostalAddressSchema } from './schemas/location';
import { type LookupKind, type LookupResult, LookupResultSchema } from './schemas/staff';
import {
  type Customer360,
  Customer360Schema,
  type CustomerSearch,
  CustomerSearchSchema,
  type DeliveryQuote,
  type DeliveryQuoteRequest,
  DeliveryQuoteSchema,
  type DriverSuggestions,
  DriverSuggestionsSchema,
  type ExportRequest,
  type FeeOrgSearch,
  FeeOrgSearchSchema,
  type FeeScheduleDraft,
  type FeeScheduleView,
  FeeScheduleViewSchema,
  type FeesOverview,
  FeesOverviewSchema,
  type IdentityDocuments,
  IdentityDocumentsSchema,
  type IdentityTokenInspection,
  IdentityTokenInspectionSchema,
  type NotificationPreview,
  type NotificationPreviewRequest,
  NotificationPreviewSchema,
  type NotificationTemplateDetail,
  NotificationTemplateDetailSchema,
  type NotificationTemplateList,
  NotificationTemplateListSchema,
  type NotificationTemplateVersion,
  NotificationTemplateVersionSchema,
  type NotificationTestSendResult,
  NotificationTestSendResultSchema,
  type NotificationVersionDraft,
  type PickupAssignmentList,
  PickupAssignmentListSchema,
  type PickupAssignRequest,
  type PickupAssignResult,
  PickupAssignResultSchema,
  type PickupList,
  PickupListSchema,
  type RecordDetail,
  RecordDetailSchema,
  type RecordValues,
  type ResourceKey,
  type ResourcePage,
  ResourcePageSchema,
  type RunAdvanceRequest,
  type RunDispatch,
  type RunDispatchList,
  RunDispatchListSchema,
  RunDispatchSchema,
  type RunDispatchStatus,
  type ShipFromLocation,
  ShipFromLocationSchema,
  type StaffAssistantChatRequest,
  type StaffAssistantReply,
  StaffAssistantReplySchema,
  type StaffAssistantStatus,
  StaffAssistantStatusSchema,
  type StaffDashboard,
  StaffDashboardSchema,
  type StaffSession,
  StaffSessionSchema,
  type SupportActionResult,
  SupportActionResultSchema,
  type SupportRefundRequest,
  type TaxRatesImportResult,
  TaxRatesImportResultSchema} from './schemas/staff';
import {
  type DeliveryActionInput,
  type DeliveryCourier,
  DeliveryCourierListSchema,
  type DeliveryDetail,
  DeliveryDetailSchema,
  type DeliveryList,
  DeliveryListSchema,
  type DeliveryProofInput,
  type DeliveryQuery,
  type DeliveryUploadTicket,
  DeliveryUploadTicketSchema
} from './schemas/staff-delivery';
import { createStaffAccessApi } from './staff-access';
import { type StaffOrderCounts, StaffOrderCountsSchema } from './staff-order-counts';
import { createStaffAiSpendApi } from './staff-ai-spend';
import { createStaffContentApi } from './staff-content';
import { createStaffDeliveryFeesApi } from './staff-delivery-fees';
import { createStaffDepartmentsApi } from './staff-departments';
import { createStaffHomeApi } from './staff-home';
import { createStaffLedgerApi } from './staff-ledger';
import { createStaffMarketsApi } from './staff-markets';
import { createStaffPayoutsApi } from './staff-payouts';
import { createStaffPlansApi } from './staff-plans';
import { createStaffPreordersApi } from './staff-preorders';
import { createStaffRunsApi } from './staff-runs';
import { createStaffTaxApi } from './staff-tax';
import { createStaffTaxonomyApi } from './staff-taxonomy';
import { tableSearchParams } from './table-query';

/** Server-driven table query: one search over every column, the sort (`<column>,asc|desc`), page or cursor, size. */
export interface ResourceQuery {
  q?: string;
  status?: string;
  sort?: string[];
  page: number;
  size: number;
  cursor?: string;
}

const enc = encodeURIComponent;

/** Typed client for the staff console routes (contracts/openapi/gateway-bff-staff.yaml). */
export function createStaffApiClient(options: ApiClientOptions) {
  const request = createRequester(options);
  const doFetch: FetchLike = options.fetch ?? ((req) => fetch(req));
  const idem = (key?: string): Record<string, string> | undefined => (key ? { 'Idempotency-Key': key } : undefined);
  const record = (resource: ResourceKey, id: string) => `/v1/staff/resources/${enc(resource)}/${enc(id)}`;

  return {
    /** Address suggestions (geo service: Google Places / OSM), the same search the storefront uses. */
    searchAddresses: (q: string, signal?: AbortSignal, options: AddressSearchOptions = {}): Promise<AddressSuggestions> =>
      request('/v1/geo/address-suggestions', AddressSuggestionsSchema, { query: { q, sessionToken: options.sessionToken, country: options.country }, signal }),
    resolveAddressSuggestion: (id: string, sessionToken?: string, signal?: AbortSignal): Promise<PostalAddress> =>
      request(`/v1/geo/address-suggestions/${encodeURIComponent(id)}`, PostalAddressSchema, { query: { sessionToken }, signal }),
    /* Shell & dashboard */
    getSession: (signal?: AbortSignal): Promise<StaffSession> => request('/v1/staff/session', StaffSessionSchema, { signal }),
    getOrderCounts: (signal?: AbortSignal): Promise<StaffOrderCounts> => request('/v1/staff/orders/counts', StaffOrderCountsSchema, { signal }),
    getDashboard: (range: number | { from: string; to: string }, signal?: AbortSignal): Promise<StaffDashboard> =>
      request('/v1/staff/dashboard', StaffDashboardSchema, { query: typeof range === 'number' ? { rangeDays: String(range) } : { from: range.from, to: range.to }, signal }),

    /* Lola (read-only) */
    getAssistantStatus: (signal?: AbortSignal): Promise<StaffAssistantStatus> => request('/v1/staff/assistant', StaffAssistantStatusSchema, { signal }),
    askAssistant: (body: StaffAssistantChatRequest): Promise<StaffAssistantReply> =>
      request('/v1/staff/assistant/chat', StaffAssistantReplySchema, { method: 'POST', body }),

    /* Resources */
    listResource: (resource: ResourceKey, q: ResourceQuery, signal?: AbortSignal): Promise<ResourcePage> =>
      request(`/v1/staff/resources/${enc(resource)}`, ResourcePageSchema, {
        query: tableSearchParams({ q: q.q, status: q.status, page: q.page, size: q.size, cursor: q.cursor }, q.sort),
        signal
      }),
    getRecord: (resource: ResourceKey, id: string, signal?: AbortSignal): Promise<RecordDetail> => request(record(resource, id), RecordDetailSchema, { signal }),
    createRecord: (resource: ResourceKey, values: RecordValues, key?: string): Promise<RecordDetail> =>
      request(`/v1/staff/resources/${enc(resource)}`, RecordDetailSchema, { method: 'POST', body: { values }, headers: idem(key) }),
    updateRecord: (resource: ResourceKey, id: string, values: RecordValues, version: string | null): Promise<RecordDetail> =>
      request(record(resource, id), RecordDetailSchema, { method: 'PATCH', body: { values, version } }),
    runAction: (resource: ResourceKey, id: string, action: string, values: RecordValues, key?: string): Promise<RecordDetail> =>
      request(`${record(resource, id)}/actions/${enc(action)}`, RecordDetailSchema, { method: 'POST', body: { values }, headers: idem(key) }),
    addNote: (resource: ResourceKey, id: string, text: string): Promise<RecordDetail> =>
      request(`${record(resource, id)}/notes`, RecordDetailSchema, { method: 'POST', body: { text } }),

    /* Identity & access (S291): the module's tables are Resources; the token inspector and the OIDC documents are routes of their own.
       The pasted token goes in the request body only and is not part of the answer. */
    inspectIdentityToken: (token: string): Promise<IdentityTokenInspection> =>
      request('/v1/staff/identity/token-inspector', IdentityTokenInspectionSchema, { method: 'POST', body: { token } }),
    getIdentityDocuments: (signal?: AbortSignal): Promise<IdentityDocuments> => request('/v1/staff/identity/documents', IdentityDocumentsSchema, { signal }),

    /* Exports */
    /** `background`: a poll nobody asked for (does not count as activity). */
    listExports: (signal?: AbortSignal, background?: boolean): Promise<ExportJobList> => request('/v1/staff/exports', ExportJobListSchema, { signal, background }),
    createExport: (body: ExportRequest, key?: string): Promise<ExportJob> => request('/v1/staff/exports', ExportJobSchema, { method: 'POST', body, headers: idem(key) }),
    getExport: (id: string, signal?: AbortSignal): Promise<ExportJob> => request(`/v1/staff/exports/${enc(id)}`, ExportJobSchema, { signal }),

    /* Support console */
    searchCustomers: (q: string, signal?: AbortSignal): Promise<CustomerSearch> =>
      request('/v1/staff/support/customers', CustomerSearchSchema, { query: { q }, signal }),
    getCustomer: (customerId: string, signal?: AbortSignal): Promise<Customer360> =>
      request(`/v1/staff/support/customers/${enc(customerId)}`, Customer360Schema, { signal }),
    refund: (body: SupportRefundRequest, key: string): Promise<SupportActionResult> =>
      request('/v1/staff/support/refunds', SupportActionResultSchema, { method: 'POST', body, headers: idem(key) }),
    resendNotification: (notificationId: string, customerId: string, key?: string): Promise<SupportActionResult> =>
      request(`/v1/staff/support/notifications/${enc(notificationId)}/resend`, SupportActionResultSchema, { method: 'POST', body: { customerId }, headers: idem(key) }),
    cancelShipment: (shipmentId: string, body: { customerId: string; orderNumber: string; reason: string }, key?: string): Promise<SupportActionResult> =>
      request(`/v1/staff/support/shipments/${enc(shipmentId)}/cancel`, SupportActionResultSchema, { method: 'POST', body, headers: idem(key) }),

    /* Fees & commissions */
    getFees: (signal?: AbortSignal): Promise<FeesOverview> => request('/v1/staff/fees', FeesOverviewSchema, { signal }),
    /** Drivers or sellers by name for a form's picker (the id is what the form sends). */
    lookup: (kind: LookupKind, q: string, signal?: AbortSignal): Promise<LookupResult> => request(`/v1/staff/lookups/${enc(kind)}`, LookupResultSchema, { query: { q: q || undefined }, signal }),
    searchFeeOrgs: (q: string, signal?: AbortSignal): Promise<FeeOrgSearch> => request('/v1/staff/fees/orgs', FeeOrgSearchSchema, { query: { q }, signal }),
    createFeeSchedule: (body: FeeScheduleDraft, key?: string): Promise<FeeScheduleView> =>
      request('/v1/staff/fees/schedules', FeeScheduleViewSchema, { method: 'POST', body, headers: idem(key) }),
    cancelFeeSchedule: (id: string, reason: string): Promise<FeeScheduleView> =>
      request(`/v1/staff/fees/schedules/${enc(id)}/cancel`, FeeScheduleViewSchema, { method: 'POST', body: { reason } }),
    quoteDelivery: (body: DeliveryQuoteRequest, signal?: AbortSignal): Promise<DeliveryQuote> =>
      request('/v1/staff/fees/delivery-quote', DeliveryQuoteSchema, { method: 'POST', body, signal }),
    importTaxRates: (csv: string): Promise<TaxRatesImportResult> =>
      request('/v1/staff/tax-rates/import', TaxRatesImportResultSchema, { method: 'POST', body: { csv } }),

    /* Delivery module: AfroTransact staff run AfroTransact-delivered orders end to end (docs/engineering/delivery-fulfilment.md) */
    listDeliveries: (q: DeliveryQuery = {}, signal?: AbortSignal, background?: boolean): Promise<DeliveryList> =>
      request('/v1/staff/deliveries', DeliveryListSchema, {
        query: {
          status: q.status?.join(',') || undefined,
          mode: q.mode,
          q: q.q || undefined,
          assignee: q.assignee || undefined,
          city: q.city || undefined,
          seller: q.seller || undefined,
          sort: q.sort,
          desc: q.desc ? 'true' : undefined,
          page: q.page ? String(q.page) : undefined,
          size: q.size ? String(q.size) : undefined
        },
        signal,
        background
      }),
    listDeliveryCouriers: (signal?: AbortSignal): Promise<DeliveryCourier[]> => request('/v1/staff/deliveries/couriers', DeliveryCourierListSchema, { signal }),
    getDelivery: (shipmentId: string, signal?: AbortSignal): Promise<DeliveryDetail> => request(`/v1/staff/deliveries/${enc(shipmentId)}`, DeliveryDetailSchema, { signal }),
    takeDelivery: (shipmentId: string, body: DeliveryActionInput, key?: string): Promise<DeliveryDetail> =>
      request(`/v1/staff/deliveries/${enc(shipmentId)}/take`, DeliveryDetailSchema, { method: 'POST', body, headers: idem(key) }),
    assignDelivery: (shipmentId: string, assigneeId: string, body: DeliveryActionInput, key?: string): Promise<DeliveryDetail> =>
      request(`/v1/staff/deliveries/${enc(shipmentId)}/assign`, DeliveryDetailSchema, { method: 'POST', body: { assigneeId, ...body }, headers: idem(key) }),
    markDeliveryPickedUp: (shipmentId: string, body: DeliveryActionInput, key?: string): Promise<DeliveryDetail> =>
      request(`/v1/staff/deliveries/${enc(shipmentId)}/picked-up`, DeliveryDetailSchema, { method: 'POST', body, headers: idem(key) }),
    markDeliveryInTransit: (shipmentId: string, body: DeliveryActionInput, key?: string): Promise<DeliveryDetail> =>
      request(`/v1/staff/deliveries/${enc(shipmentId)}/in-transit`, DeliveryDetailSchema, { method: 'POST', body, headers: idem(key) }),
    markDeliveryReturned: (shipmentId: string, reason: string, expectedStatus?: string, key?: string): Promise<DeliveryDetail> =>
      request(`/v1/staff/deliveries/${enc(shipmentId)}/returned`, DeliveryDetailSchema, { method: 'POST', body: { reason, ...(expectedStatus ? { expectedStatus } : {}) }, headers: idem(key) }),
    markDeliveryOutForDelivery: (shipmentId: string, body: DeliveryActionInput, key?: string): Promise<DeliveryDetail> =>
      request(`/v1/staff/deliveries/${enc(shipmentId)}/out-for-delivery`, DeliveryDetailSchema, { method: 'POST', body, headers: idem(key) }),
    markDeliveryDelivered: (shipmentId: string, body: DeliveryProofInput, key?: string): Promise<DeliveryDetail> =>
      request(`/v1/staff/deliveries/${enc(shipmentId)}/delivered`, DeliveryDetailSchema, { method: 'POST', body, headers: idem(key) }),
    markDeliveryFailed: (shipmentId: string, reason: string, version?: number, key?: string, expectedStatus?: string): Promise<DeliveryDetail> =>
      request(`/v1/staff/deliveries/${enc(shipmentId)}/failed`, DeliveryDetailSchema, {
        method: 'POST',
        body: { reason, ...(version === undefined ? {} : { version }), ...(expectedStatus ? { expectedStatus } : {}) },
        headers: idem(key)
      }),
    correctDeliveryProof: (shipmentId: string, body: DeliveryProofInput, key?: string): Promise<DeliveryDetail> =>
      request(`/v1/staff/deliveries/${enc(shipmentId)}/proof`, DeliveryDetailSchema, { method: 'PUT', body, headers: idem(key) }),
    /** Signs a direct upload of a proof photo (private bucket); the caller PUTs the file to `upload.url`. */
    requestDeliveryPhotoUpload: (file: { name: string; type: string; size: number }): Promise<DeliveryUploadTicket> =>
      request('/v1/staff/deliveries/uploads', DeliveryUploadTicketSchema, { method: 'POST', body: { fileName: file.name, contentType: file.type, size: file.size } }),

    /** Signs the upload, sends the photo straight to private storage and answers the asset id to attach to the delivery. */
    uploadDeliveryPhoto: async (file: File): Promise<string> => {
      const ticket = await request('/v1/staff/deliveries/uploads', DeliveryUploadTicketSchema, { method: 'POST', body: { fileName: file.name, contentType: file.type, size: file.size } });
      const res = await doFetch(new Request(absolute(ticket.upload.url), { method: ticket.upload.method, headers: ticket.upload.headers, body: file }));
      if (!res.ok) throw new ApiError(await problemFrom(res));
      return ticket.assetId;
    },

    /* Dispatch: seller pickups (S255) */
    listPickups: (nodeId?: string, signal?: AbortSignal): Promise<PickupList> =>
      request('/v1/staff/dispatch/pickups', PickupListSchema, { query: { nodeId: nodeId || undefined }, signal }),
    getPickupSuggestions: (shipmentId: string, signal?: AbortSignal): Promise<DriverSuggestions> =>
      request(`/v1/staff/dispatch/pickups/${enc(shipmentId)}/driver-suggestions`, DriverSuggestionsSchema, { signal }),
    assignPickup: (shipmentId: string, body: PickupAssignRequest): Promise<PickupAssignResult> =>
      request(`/v1/staff/dispatch/pickups/${enc(shipmentId)}/assign`, PickupAssignResultSchema, { method: 'POST', body }),
    getPickupAssignments: (shipmentId: string, signal?: AbortSignal): Promise<PickupAssignmentList> =>
      request(`/v1/staff/dispatch/pickups/${enc(shipmentId)}/assignments`, PickupAssignmentListSchema, { signal }),
    /* Dispatch: delivery runs (S264) */
    listRuns: (status?: RunDispatchStatus, signal?: AbortSignal, background?: boolean): Promise<RunDispatchList> =>
      request('/v1/staff/dispatch/runs', RunDispatchListSchema, { query: { status: status || undefined }, signal, background }),
    getRun: (runId: string, signal?: AbortSignal, background?: boolean): Promise<RunDispatch> =>
      request(`/v1/staff/dispatch/runs/${enc(runId)}`, RunDispatchSchema, { signal, background }),
    planRun: (runId: string): Promise<RunDispatch> => request(`/v1/staff/dispatch/runs/${enc(runId)}/plan`, RunDispatchSchema, { method: 'POST' }),
    advanceRun: (runId: string, body: RunAdvanceRequest): Promise<RunDispatch> =>
      request(`/v1/staff/dispatch/runs/${enc(runId)}/advance`, RunDispatchSchema, { method: 'POST', body }),
    getShipFromLocation: (locationId: string, signal?: AbortSignal): Promise<ShipFromLocation> =>
      request(`/v1/staff/ship-from-locations/${enc(locationId)}`, ShipFromLocationSchema, { signal }),

    /* Notifications → Templates (S268) */
    listNotificationTemplates: (q?: string, signal?: AbortSignal): Promise<NotificationTemplateList> =>
      request('/v1/staff/notifications/templates', NotificationTemplateListSchema, { query: { q: q || undefined }, signal }),
    getNotificationTemplate: (key: string, signal?: AbortSignal): Promise<NotificationTemplateDetail> =>
      request(`/v1/staff/notifications/templates/${enc(key)}`, NotificationTemplateDetailSchema, { signal }),
    previewNotificationTemplate: (key: string, body: NotificationPreviewRequest, signal?: AbortSignal): Promise<NotificationPreview> =>
      request(`/v1/staff/notifications/templates/${enc(key)}/preview`, NotificationPreviewSchema, { method: 'POST', body, signal }),
    createNotificationTemplateVersion: (key: string, body: NotificationVersionDraft): Promise<NotificationTemplateVersion> =>
      request(`/v1/staff/notifications/templates/${enc(key)}/versions`, NotificationTemplateVersionSchema, { method: 'POST', body }),
    testSendNotificationTemplate: (key: string, body: NotificationPreviewRequest): Promise<NotificationTestSendResult> =>
      request(`/v1/staff/notifications/templates/${enc(key)}/test-send`, NotificationTestSendResultSchema, { method: 'POST', body }),

    /* Settings → Markets & locations: /v1/staff/markets/** (location tree) and /v1/staff/places (gazetteer) */
    markets: createStaffMarketsApi(request),
    access: createStaffAccessApi(request),
    aiSpend: createStaffAiSpendApi(request),
    ledger: createStaffLedgerApi(request),
    payouts: createStaffPayoutsApi(request),
    pictureRules: createStaffPictureRulesApi(request),
    /* Fees & commissions → Sales tax: /v1/staff/tax/** (category profiles, review queue, provider code maps, method, shadow report) */
    tax: createStaffTaxApi(request),
    /* Settings → Published pages: /v1/staff/content/** (index, legal and help editors, drafts, publication, rollback) */
    content: createStaffContentApi(request),
    /* Catalog → Categories: /v1/staff/taxonomy/** (category tree, product-type details, audit trail, approval preview) */
    taxonomy: createStaffTaxonomyApi(request),

    /* Plans & billing (S292–S297): /v1/staff/billing/** (catalogue, trials, rewards, grants, per-seller panel) */
    plans: createStaffPlansApi(request),
    feeRates: createStaffFeeRatesApi(request),

    /* Department requests and an organisation's departments: /v1/staff/department-requests/**, /v1/staff/organisations/{orgId}/departments */
    departments: createStaffDepartmentsApi(request),
    /* Home settings and preview (S417, S418, S430): /v1/staff/home/** */
    home: createStaffHomeApi(request),

    /* Pre-orders (S274): /v1/staff/preorders/** mirrors delivery-runs' staff API */
    preorders: createStaffPreordersApi(request, options),
    /* Delivery fees (ADR 0005 §3): /v1/staff/delivery-fees/** mirrors delivery-runs' fee rules */
    deliveryFees: createStaffDeliveryFeesApi(request, options),
    /* Run economics and advertorials (S263, S265): the cost model, P&L, break-even, location history, advertorials */
    runs: createStaffRunsApi(request, options),

    /* Inventory hub and AfroTransact Retail (1P) (S281): /v1/staff/inventory/** and /v1/staff/retail/** */
    inventory: createInventoryHubApi(request, options),
    /* AfroTransact products: /v1/staff/own/** (catalog reads, AfroTransact Retail offers, stock receipts) */
    own: createOwnProductsApi(request)
  };
}

export type StaffApiClient = ReturnType<typeof createStaffApiClient>;
