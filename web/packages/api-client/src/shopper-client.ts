import { z } from 'zod';

import { type ApiClientOptions, type Requester } from './http';
import { streamLola } from './lola';
import { type Address, AddressSchema, type OrderSummary, OrderSummarySchema, PageOfSchema, type PaymentMethod, PaymentMethodSchema } from './schemas/account';
import {
  type CreateHelpRequest,
  type HelpEvidenceAsset,
  HelpEvidenceAssetSchema,
  type HelpEvidenceUpload,
  HelpEvidenceUploadSchema,
  type HelpRequest,
  type HelpRequestPage,
  HelpRequestPageSchema,
  HelpRequestSchema
} from './schemas/help-requests';
import { type HomeModuleEvent } from './schemas/home';
import { type SearchClickRequest, type SearchClickResult, SearchClickResultSchema } from './schemas/search';
import {
  type AddressInput,
  type AvailableDay,
  AvailableDaySchema,
  type AvailableSlot,
  AvailableSlotSchema,
  type BookingCancelled,
  BookingCancelledSchema,
  type BookingCreated,
  BookingCreatedSchema,
  type BookingQuote,
  BookingQuoteSchema,
  type BookingRequest,
  type BookingReview,
  BookingReviewSchema,
  type BusinessPage,
  BusinessPageSchema,
  type CancellationQuote,
  CancellationQuoteSchema,
  type CartTaxEstimate,
  CartTaxEstimateSchema,
  type CheckoutSummary,
  CheckoutSummarySchema,
  type CustomerBooking,
  CustomerBookingSchema,
  type LinkedAccounts,
  LinkedAccountsSchema,
  type LolaChatRequest,
  type LolaEvent,
  type LolaTurn,
  LolaTurnSchema,
  type NotificationPreferences,
  NotificationPreferencesSchema,
  type OrderConfirmation,
  OrderConfirmationSchema,
  type OrderDetail,
  OrderDetailSchema,
  type PasswordChange,
  type PayLink,
  PayLinkSchema,
  type PlaceOrderRequest,
  type ProviderPage,
  ProviderPageSchema,
  type RecoveryCodes,
  RecoveryCodesSchema,
  type SecurityOverview,
  SecurityOverviewSchema,
  type ServiceDetail,
  ServiceDetailSchema,
  type ServiceSearch,
  ServiceSearchSchema,
  type ServiceSort,
  type SetupIntent,
  SetupIntentSchema,
  type TotpSetup,
  TotpSetupSchema
} from './schemas/shopper';
import { type Storefront, type StorefrontList, StorefrontListSchema, type StorefrontProducts, StorefrontProductsSchema, type StorefrontQuery, StorefrontSchema } from './schemas/storefront';

const Void = z.undefined();
const enc = encodeURIComponent;

export interface SlotQuery {
  from?: string;
  days?: number;
  date?: string;
  memberId?: string;
  addOnIds?: string[];
  mode?: string;
}

const slotQuery = (q: SlotQuery): Record<string, string | undefined> => ({
  from: q.from,
  days: q.days === undefined ? undefined : String(q.days),
  date: q.date,
  memberId: q.memberId,
  addOnIds: q.addOnIds?.length ? q.addOnIds.join(',') : undefined,
  mode: q.mode
});

const idem = (key?: string): Record<string, string> | undefined => (key ? { 'Idempotency-Key': key } : undefined);

/** Account, checkout, services & bookings and Lola routes of the gateway BFF (spread into createApiClient). */
export function shopperMethods(request: Requester, options: ApiClientOptions) {
  return {
    /** Reports a click on a search result (organic or sponsored, S240). Fire and forget: never block navigation on it. */
    recordSearchClick: (body: SearchClickRequest): Promise<SearchClickResult> =>
      request('/v1/search/clicks', SearchClickResultSchema, { method: 'POST', body }),

    /** Counts an impression or click on an organic home module (S427). Aggregate only: module, position, variant, target kind. Nothing identifies the shopper. */
    recordHomeModuleEvent: (event: HomeModuleEvent): Promise<void> => request('/v1/home/events', Void, { method: 'POST', body: event }),
    /** Counts an impression or click on a paid home module (`HomeBlock.sponsored`). Fire and forget; nothing identifies the shopper. */
    recordHomeAdEvent: (placementId: string, event: 'impression' | 'click'): Promise<void> =>
      request('/v1/home/ad-events', Void, { method: 'POST', body: { placementId, event } }),

    /* Addresses (identity, validated by geo) */
    createAddress: (input: AddressInput): Promise<Address> => request('/v1/account/addresses', AddressSchema, { method: 'POST', body: input }),
    updateAddress: (id: string, input: AddressInput): Promise<Address> => request(`/v1/account/addresses/${enc(id)}`, AddressSchema, { method: 'PATCH', body: input }),
    deleteAddress: (id: string): Promise<void> => request(`/v1/account/addresses/${enc(id)}`, Void, { method: 'DELETE' }),
    setDefaultAddress: (id: string): Promise<Address> => request(`/v1/account/addresses/${enc(id)}/default`, AddressSchema, { method: 'POST' }),

    /* Saved payment methods (payments) */
    createSetupIntent: (types?: string[]): Promise<SetupIntent> =>
      request('/v1/account/payment-methods/setup-intents', SetupIntentSchema, { method: 'POST', body: types ? { types } : {} }),
    setDefaultPaymentMethod: (id: string): Promise<PaymentMethod> => request(`/v1/account/payment-methods/${enc(id)}/default`, PaymentMethodSchema, { method: 'POST' }),
    deletePaymentMethod: (id: string): Promise<void> => request(`/v1/account/payment-methods/${enc(id)}`, Void, { method: 'DELETE' }),

    /* Orders */
    getOrderPage: (cursor?: string, signal?: AbortSignal) => request('/v1/account/orders', PageOfSchema(OrderSummarySchema), { query: { cursor, limit: '20' }, signal }),
    getOrder: (orderNumber: string, signal?: AbortSignal): Promise<OrderDetail> => request(`/v1/account/orders/${enc(orderNumber)}`, OrderDetailSchema, { signal }),
    cancelShipment: (orderNumber: string, shipmentId: string, reason?: string): Promise<OrderSummary> =>
      request(`/v1/account/orders/${enc(orderNumber)}/shipments/${enc(shipmentId)}/cancel`, OrderSummarySchema, { method: 'POST', body: reason ? { reason } : {} }),

    /* Help requests: the customer side of disputes (no self-service return or refund; staff resolve) */
    requestHelpEvidenceUpload: (input: { fileName: string; contentType: string; size: number }): Promise<HelpEvidenceUpload> =>
      request('/v1/me/help-requests/uploads', HelpEvidenceUploadSchema, { method: 'POST', body: input }),
    completeHelpEvidenceUpload: (assetId: string): Promise<HelpEvidenceAsset> =>
      request(`/v1/me/help-requests/uploads/${enc(assetId)}/complete`, HelpEvidenceAssetSchema, { method: 'POST' }),
    /** `idempotencyKey` stays the same across retries of one submission (the BFF replays the request it created). */
    createHelpRequest: (body: CreateHelpRequest, idempotencyKey: string): Promise<HelpRequest> =>
      request('/v1/me/help-requests', HelpRequestSchema, { method: 'POST', body, headers: idem(idempotencyKey) }),
    getHelpRequests: (cursor?: string, signal?: AbortSignal): Promise<HelpRequestPage> =>
      request('/v1/me/help-requests', HelpRequestPageSchema, { query: { cursor, limit: '20' }, signal }),
    getHelpRequest: (id: string, signal?: AbortSignal): Promise<HelpRequest> => request(`/v1/me/help-requests/${enc(id)}`, HelpRequestSchema, { signal }),

    /* Login & security (identity) */
    getSecurity: (signal?: AbortSignal): Promise<SecurityOverview> => request('/v1/account/security', SecurityOverviewSchema, { signal }),
    changePassword: (body: PasswordChange): Promise<void> => request('/v1/account/password', Void, { method: 'PUT', body }),
    startTotp: (): Promise<TotpSetup> => request('/v1/account/mfa/totp', TotpSetupSchema, { method: 'POST' }),
    confirmTotp: (code: string): Promise<RecoveryCodes> => request('/v1/account/mfa/totp/confirm', RecoveryCodesSchema, { method: 'POST', body: { code } }),
    disableTotp: (currentPassword: string): Promise<void> => request('/v1/account/mfa/totp', Void, { method: 'DELETE', body: { currentPassword } }),
    startEmailMfa: () => request('/v1/account/mfa/email', z.object({ codeExpiresAt: z.string().nullable() }), { method: 'POST' }),
    confirmEmailMfa: (code: string): Promise<RecoveryCodes> => request('/v1/account/mfa/email/confirm', RecoveryCodesSchema, { method: 'POST', body: { code } }),
    disableEmailMfa: (currentPassword: string): Promise<void> => request('/v1/account/mfa/email', Void, { method: 'DELETE', body: { currentPassword } }),
    dismissMfaPrompt: (): Promise<void> => request('/v1/account/mfa/prompt/dismiss', Void, { method: 'POST' }),
    startSmsMfa: () => request('/v1/account/mfa/sms', z.object({ codeExpiresAt: z.string().nullable() }), { method: 'POST' }),
    confirmSmsMfa: (code: string): Promise<RecoveryCodes> => request('/v1/account/mfa/sms/confirm', RecoveryCodesSchema, { method: 'POST', body: { code } }),
    disableSmsMfa: (currentPassword: string): Promise<void> => request('/v1/account/mfa/sms', Void, { method: 'DELETE', body: { currentPassword } }),
    regenerateRecoveryCodes: (): Promise<RecoveryCodes> => request('/v1/account/mfa/recovery-codes', RecoveryCodesSchema, { method: 'POST' }),
    removePasskey: (id: string): Promise<void> => request(`/v1/account/passkeys/${enc(id)}`, Void, { method: 'DELETE' }),
    revokeSession: (id: string): Promise<void> => request(`/v1/account/sessions/${enc(id)}`, Void, { method: 'DELETE' }),
    revokeOtherSessions: () => request('/v1/account/sessions/revoke-others', z.object({ revoked: z.number().int() }), { method: 'POST' }),
    removeDevice: (id: string): Promise<void> => request(`/v1/account/devices/${enc(id)}`, Void, { method: 'DELETE' }),
    unlinkAccount: (provider: string): Promise<LinkedAccounts> => request(`/v1/account/linked-accounts/${enc(provider)}`, LinkedAccountsSchema, { method: 'DELETE' }),
    getNotificationPreferences: (signal?: AbortSignal): Promise<NotificationPreferences> =>
      request('/v1/account/notification-preferences', NotificationPreferencesSchema, { signal }),
    saveNotificationPreferences: (body: NotificationPreferences): Promise<NotificationPreferences> =>
      request('/v1/account/notification-preferences', NotificationPreferencesSchema, { method: 'PUT', body }),

    /* Checkout (orders saga + Stripe) */
    getCheckoutSummary: (addressId?: string, packageDelivery?: string, couponCode?: string, signal?: AbortSignal, quoteId?: string): Promise<CheckoutSummary> =>
      request('/v1/checkout/summary', CheckoutSummarySchema, { query: { addressId, packageDelivery, couponCode, quoteId }, signal }),
    /** Estimated tax for a ZIP code typed before an address exists (cart page, a new shopper); same tax-returns quote as the checkout. */
    getTaxEstimate: (zip: string, packageDelivery?: string, signal?: AbortSignal): Promise<CartTaxEstimate> =>
      request('/v1/checkout/tax-estimate', CartTaxEstimateSchema, { query: { zip, packageDelivery }, signal }),
    placeOrder: (body: PlaceOrderRequest, idempotencyKey: string): Promise<OrderConfirmation> =>
      request('/v1/checkout/orders', OrderConfirmationSchema, { method: 'POST', body, headers: { 'Idempotency-Key': idempotencyKey } }),
    getCheckoutStatus: (orderNumber: string): Promise<OrderConfirmation> => request(`/v1/checkout/orders/${enc(orderNumber)}`, OrderConfirmationSchema),
    confirmCheckoutPayment: (orderNumber: string): Promise<OrderConfirmation> =>
      request(`/v1/checkout/orders/${enc(orderNumber)}/confirm`, OrderConfirmationSchema, { method: 'POST' }),
    /** Pay-now link of a late pre-order add (no session: the SMS token is the credential, sent in the body). */
    lookupPayLink: (orderNumber: string, token: string, signal?: AbortSignal): Promise<PayLink> =>
      request(`/v1/pay-links/${enc(orderNumber)}/lookup`, PayLinkSchema, { method: 'POST', body: { token }, signal }),
    /** After stripe.confirmPayment on the pay-now page: orders places the order once the payment is authorised. */
    confirmPayLink: (orderNumber: string, token: string): Promise<PayLink> =>
      request(`/v1/pay-links/${enc(orderNumber)}/confirm`, PayLinkSchema, { method: 'POST', body: { token } }),

    /* Services & bookings (bookings) */
    searchServices: (q: { q?: string; category?: string; zip?: string; sort?: ServiceSort; radiusMiles?: number | 'any' }, signal?: AbortSignal): Promise<ServiceSearch> =>
      request('/v1/services/search', ServiceSearchSchema, { query: { ...q, radiusMiles: q.radiusMiles === undefined ? undefined : String(q.radiusMiles) }, signal }),
    /** Search-box suggestions: service types and provider names containing the text. */
    suggestServices: (q: string, signal?: AbortSignal): Promise<string[]> => request('/v1/services/suggest', z.array(z.string()), { query: { q }, signal }),
    /** "Tell me when a provider joins" for the deliver-to place; works signed out (the email is typed). */
    alertServices: (body: { email?: string; category?: string }): Promise<{ accepted: boolean }> =>
      request('/v1/services/alerts', z.object({ accepted: z.boolean() }), { method: 'POST', body }),
    getService: (id: string, signal?: AbortSignal): Promise<ServiceDetail> => request(`/v1/services/${enc(id)}`, ServiceDetailSchema, { signal }),
    getServiceDays: async (id: string, q: SlotQuery = {}, signal?: AbortSignal): Promise<AvailableDay[]> =>
      (await request(`/v1/services/${enc(id)}/days`, z.object({ days: z.array(AvailableDaySchema) }), { query: slotQuery(q), signal })).days,
    getServiceSlots: async (id: string, q: SlotQuery, signal?: AbortSignal): Promise<AvailableSlot[]> =>
      (await request(`/v1/services/${enc(id)}/slots`, z.object({ slots: z.array(AvailableSlotSchema) }), { query: slotQuery(q), signal })).slots,
    getBookingQuote: (id: string, q: SlotQuery = {}, signal?: AbortSignal): Promise<BookingQuote> =>
      request(`/v1/services/${enc(id)}/summary`, BookingQuoteSchema, { query: slotQuery(q), signal }),
    getProviderPage: (orgId: string, signal?: AbortSignal): Promise<ProviderPage> => request(`/v1/service-providers/${enc(orgId)}`, ProviderPageSchema, { signal }),
    /** A seller's branded storefront (/b/{slug}); 404 when unpublished, unknown or the seller is not approved. */
    getStorefront: (slug: string, signal?: AbortSignal): Promise<Storefront> => request(`/v1/storefronts/${enc(slug)}`, StorefrontSchema, { signal }),
    /** Published storefronts with something to buy (the sitemap). */
    listStorefronts: (signal?: AbortSignal): Promise<StorefrontList> => request('/v1/storefronts', StorefrontListSchema, { signal }),
    /** The storefront's All products grid: search in the store, filters, sort, pages (1-based). */
    getStorefrontProducts: (slug: string, q: StorefrontQuery = {}, signal?: AbortSignal): Promise<StorefrontProducts> =>
      request(`/v1/storefronts/${enc(slug)}/products`, StorefrontProductsSchema, {
        query: { q: q.q || undefined, category: q.category || undefined, price: q.price || undefined, sort: q.sort && q.sort !== 'relevance' ? q.sort : undefined, onSale: q.onSale ? 'true' : undefined,
          page: q.page && q.page > 1 ? String(q.page) : undefined, size: q.size ? String(q.size) : undefined },
        signal
      }),
    getBusinessPage: (slug: string, signal?: AbortSignal): Promise<BusinessPage> => request(`/v1/business-pages/${enc(slug)}`, BusinessPageSchema, { signal }),
    bookService: (body: BookingRequest, idempotencyKey?: string): Promise<BookingCreated> =>
      request('/v1/services/bookings', BookingCreatedSchema, { method: 'POST', body, headers: idem(idempotencyKey) }),
    getMyBookings: async (signal?: AbortSignal): Promise<CustomerBooking[]> =>
      (await request('/v1/account/bookings', z.object({ items: z.array(CustomerBookingSchema) }), { signal })).items,
    getMyBooking: (id: string, signal?: AbortSignal): Promise<CustomerBooking> => request(`/v1/account/bookings/${enc(id)}`, CustomerBookingSchema, { signal }),
    getBookingCancellationQuote: (id: string, signal?: AbortSignal): Promise<CancellationQuote> =>
      request(`/v1/account/bookings/${enc(id)}/cancellation-quote`, CancellationQuoteSchema, { signal }),
    cancelBooking: (id: string, reason?: string, idempotencyKey?: string): Promise<BookingCancelled> =>
      request(`/v1/account/bookings/${enc(id)}/cancel`, BookingCancelledSchema, { method: 'POST', body: reason ? { reason } : {}, headers: idem(idempotencyKey) }),
    rescheduleBooking: (id: string, startAt: string, idempotencyKey?: string): Promise<CustomerBooking> =>
      request(`/v1/account/bookings/${enc(id)}/reschedule`, CustomerBookingSchema, { method: 'POST', body: { startAt }, headers: idem(idempotencyKey) }),
    answerProposedTime: (id: string, accept: boolean): Promise<CustomerBooking> =>
      request(`/v1/account/bookings/${enc(id)}/new-time/${accept ? 'accept' : 'decline'}`, CustomerBookingSchema, { method: 'POST' }),
    reviewBooking: (id: string, rating: number, text?: string): Promise<BookingReview> =>
      request(`/v1/account/bookings/${enc(id)}/review`, BookingReviewSchema, { method: 'POST', body: { rating, text: text ?? '' } }),
    syncBookingPayment: (id: string): Promise<CustomerBooking> => request(`/v1/account/bookings/${enc(id)}/payment/sync`, CustomerBookingSchema, { method: 'POST' }),

    /* Lola (ai-gateway SSE through the BFF) */
    chatWithLola: (body: LolaChatRequest, onEvent: (e: LolaEvent) => void, signal?: AbortSignal): Promise<void> => streamLola(options, body, onEvent, signal),
    getLolaHistory: async (sessionId: string, signal?: AbortSignal): Promise<LolaTurn[]> =>
      (await request(`/v1/lola/sessions/${enc(sessionId)}/messages`, z.object({ items: z.array(LolaTurnSchema) }), { signal })).items
  };
}

