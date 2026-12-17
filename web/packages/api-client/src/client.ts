import { z } from 'zod';

import { type AddressSearchOptions } from './address-lookup';
import { creditMethods } from './credit-client';
import { deliveryQuoteMethods } from './delivery-quotes-client';
import { deliveryRunMethods } from './delivery-runs';
import { type ApiClientOptions, createRequester, joinUrl } from './http';
import { membershipMethods } from './membership-client';
import { type PreorderFulfilmentRequest, preorderMethods } from './preorders';
import { referralMethods } from './referral-client';
import { reviewMethods } from './reviews-client';
import { type Address, AddressSchema, type OrderSummary, OrderSummarySchema, PageOfSchema, type PaymentMethod, PaymentMethodSchema } from './schemas/account';
import { type Me, MeSchema, type PhoneCodeSent, PhoneCodeSentSchema, type PhoneVerification, PhoneVerificationSchema, type SignOutResult, SignOutResultSchema } from './schemas/auth';
import {
  type ApplicationReceipt,
  ApplicationReceiptSchema,
  type Job,
  type JobApplicationForm,
  JobsSchema,
  type ResumeAsset,
  ResumeAssetSchema,
  type ResumeUpload,
  ResumeUploadSchema
} from './schemas/careers';
import { type AddToCartRequest, type Cart, CartSchema, type UpdateCartLineRequest } from './schemas/cart';
import { type ProductDetail, ProductDetailSchema, type ProductSummary, type StockAlert, StockAlertSchema } from './schemas/catalog';
import { type HelpArticle, type HelpArticlePage, HelpArticlePageSchema, HelpArticleSchema, type HelpQuery } from './schemas/help';
import { type HelpEvidenceAsset } from './schemas/help-requests';
import { type Home, HomeSchema, type RecentlyViewed, RecentlyViewedSchema } from './schemas/home';
import {
  type ConsentRecord,
  ConsentRecordSchema,
  type ConsentRequest,
  type CookiePolicy,
  CookiePolicySchema,
  type LegalDocumentKey,
  type LegalIndex,
  LegalIndexSchema,
  type LegalPage,
  LegalPageSchema,
  type PrivacyRequestInput,
  type PrivacyRequestReceipt,
  PrivacyRequestReceiptSchema
} from './schemas/legal';
import {
  type AddressSuggestions,
  AddressSuggestionsSchema,
  type DeliveryCoverage,
  DeliveryCoverageSchema,
  type DeliveryLocation,
  DeliveryLocationSchema,
  type PostalAddress,
  PostalAddressSchema
} from './schemas/location';
import { type SearchPage, SearchPageSchema, type SearchQuery, type Suggestions, SuggestionsSchema } from './schemas/search';
import { NewsletterResponseSchema, type SiteConfig, SiteConfigSchema } from './schemas/site';
import { type SiteCommunityResolution, SiteCommunityResolutionSchema, type SiteNavigation, SiteNavigationSchema, type SiteSitemap, SiteSitemapSchema } from './schemas/site-nav';
import { toApiSearchParams } from './search-params';
import { shopperMethods } from './shopper-client';


export type { ApiClientOptions, FetchLike } from './http';

/** Creates a typed client for the gateway BFF (contracts/openapi/gateway-bff.yaml). Every response is validated with Zod. */
export function createApiClient(options: ApiClientOptions) {
  const request = createRequester(options);

  const pageOf = <T extends z.ZodType>(item: T) => PageOfSchema(item);

  return {
    /* Site & content */
    getSiteConfig: (signal?: AbortSignal): Promise<SiteConfig> => request('/v1/site-config', SiteConfigSchema, { signal }),
    /** The composed home. The variety headers (visitor, visit window, seen keys, variant, crawler flag) travel as client `headers`; without them the page is the deterministic default. */
    getHome: (signal?: AbortSignal, locale?: string): Promise<Home> => request('/v1/home', HomeSchema, { query: { locale }, signal }),
    /** Header bar, All menu, footer communities and the Services, Deals and Brand entries, from the same eligible-only counts as the home. */
    getNavigation: (locale?: string, signal?: AbortSignal): Promise<SiteNavigation> => request('/v1/site/navigation', SiteNavigationSchema, { query: { locale }, signal }),
    /** Resolves /communities/{slug}: 200 when visible (`canonical: false` = redirect to `community.key`), a 404 problem when hidden or unknown. */
    getCommunity: (slug: string, locale?: string, signal?: AbortSignal): Promise<SiteCommunityResolution> =>
      request(`/v1/site/communities/${encodeURIComponent(slug)}`, SiteCommunityResolutionSchema, { query: { locale }, signal }),
    /** Department and community URLs for the sitemap: only entries with eligible products, communities only above the thresholds. */
    getSitemapSources: (signal?: AbortSignal): Promise<SiteSitemap> => request('/v1/site/sitemap', SiteSitemapSchema, { signal }),
    /** Cards plus the tile that fills a short row (GET /v1/home/recently-viewed). */
    getRecentlyViewedRail: (atins: readonly string[], signal?: AbortSignal): Promise<RecentlyViewed> =>
      request('/v1/home/recently-viewed', RecentlyViewedSchema, { query: { atins: atins.join(',') }, signal }),
    getRecentlyViewed: (atins: readonly string[], signal?: AbortSignal): Promise<ProductSummary[]> =>
      request('/v1/home/recently-viewed', RecentlyViewedSchema, { query: { atins: atins.join(',') }, signal }).then((r) => r.items),
    subscribeNewsletter: (email: string) => request('/v1/newsletter/subscriptions', NewsletterResponseSchema, { method: 'POST', body: { email } }),

    /* Legal & privacy center */
    /** The legal center index: the current version of every published document. */
    getLegalIndex: (signal?: AbortSignal): Promise<LegalIndex> => request('/v1/legal', LegalIndexSchema, { signal }),
    /** A legal document: the current version, or an archived one with `version`. English is binding. */
    getLegalDocument: (key: LegalDocumentKey, opts: { version?: string; locale?: string } = {}, signal?: AbortSignal): Promise<LegalPage> =>
      request(`/v1/legal/${encodeURIComponent(key)}`, LegalPageSchema, { query: { version: opts.version, locale: opts.locale }, signal }),
    /* Help center */
    /** A page of published help articles (the hub excluded); pass the previous page's nextCursor for the next one. */
    getHelpArticles: (query: HelpQuery & { cursor?: string } = {}, signal?: AbortSignal): Promise<HelpArticlePage> =>
      request('/v1/help/articles', HelpArticlePageSchema, { query: { topic: query.topic, q: query.q || undefined, cursor: query.cursor, limit: query.limit === undefined ? undefined : String(query.limit) }, signal }),
    /** A published help page; HELP_HUB is the help center hub. */
    getHelpArticle: (slug: string, signal?: AbortSignal): Promise<HelpArticle> =>
      request(`/v1/help/articles/${encodeURIComponent(slug)}`, HelpArticleSchema, { signal }),
    getCookiePolicy: (signal?: AbortSignal): Promise<CookiePolicy> => request('/v1/consent/cookie-policy', CookiePolicySchema, { signal }),
    /** Store a cookie choice (auditable). `gpc` also sends `Sec-GPC: 1`. */
    recordConsent: (input: ConsentRequest): Promise<ConsentRecord> =>
      request('/v1/consent/records', ConsentRecordSchema, { method: 'POST', body: input, headers: input.gpc ? { 'Sec-GPC': '1' } : undefined }),
    submitPrivacyRequest: (input: PrivacyRequestInput): Promise<PrivacyRequestReceipt> =>
      request('/v1/privacy/requests', PrivacyRequestReceiptSchema, { method: 'POST', body: input }),

    /* Location */
    getDeliveryCoverage: (signal?: AbortSignal): Promise<DeliveryCoverage> => request('/v1/delivery-coverage', DeliveryCoverageSchema, { signal }),
    getDeliveryLocation: (signal?: AbortSignal): Promise<DeliveryLocation> => request('/v1/delivery-location', DeliveryLocationSchema, { signal }),
    /** Set the deliver-to location by ZIP, a picked place suggestion, or device coordinates (explicit "Use my current location" only). */
    setDeliveryLocation: (input: { zip: string } | { lat: number; lon: number } | { suggestionId: string; sessionToken?: string }): Promise<DeliveryLocation> =>
      request('/v1/delivery-location', DeliveryLocationSchema, { method: 'PUT', body: input }),
    /** "Tell me when you're here": leaves an email for the session's own place when AfroTransact does not serve it yet. */
    notifyWhenAvailable: (input: { email: string; name?: string; source?: string }): Promise<{ saved: boolean }> =>
      request('/v1/delivery-location/interest', z.object({ saved: z.boolean() }), { method: 'POST', body: input }),
    /** One keystroke of an address field; pass the entry's session token (Google Places bills the entry as one session). */
    searchAddresses: (q: string, signal?: AbortSignal, options: AddressSearchOptions = {}): Promise<AddressSuggestions> =>
      request('/v1/geo/address-suggestions', AddressSuggestionsSchema, { query: { q, sessionToken: options.sessionToken, country: options.country, kind: options.kind }, signal }),
    /** Structured address of a picked suggestion (Google Place Details, closing the session). */
    resolveAddressSuggestion: (id: string, sessionToken?: string, signal?: AbortSignal): Promise<PostalAddress> =>
      request(`/v1/geo/address-suggestions/${encodeURIComponent(id)}`, PostalAddressSchema, { query: { sessionToken }, signal }),

    /* Search */
    search: (query: SearchQuery, signal?: AbortSignal): Promise<SearchPage> => request('/v1/search', SearchPageSchema, { query: toApiSearchParams(query), signal }),
    /** The same search without sponsored slots (`ads=false`): machine-made queries (sitemap generation) must neither show nor charge ads. */
    searchOrganic: (query: SearchQuery, signal?: AbortSignal): Promise<SearchPage> => {
      const params = toApiSearchParams(query);
      params.set('ads', 'false');
      return request('/v1/search', SearchPageSchema, { query: params, signal });
    },
    suggest: (q: string, signal?: AbortSignal): Promise<Suggestions> => request('/v1/search/suggestions', SuggestionsSchema, { query: { q }, signal }),

    /* Catalogue */
    getProduct: (atin: string, signal?: AbortSignal): Promise<ProductDetail> => request(`/v1/products/${encodeURIComponent(atin)}`, ProductDetailSchema, { signal }),
    createStockAlert: (atin: string, email?: string): Promise<StockAlert> =>
      request(`/v1/products/${encodeURIComponent(atin)}/stock-alerts`, StockAlertSchema, { method: 'POST', body: email ? { email } : {} }),

    /* Cart */
    getCart: (signal?: AbortSignal): Promise<Cart> => request('/v1/cart', CartSchema, { signal }),
    addToCart: (body: AddToCartRequest): Promise<Cart> => request('/v1/cart/items', CartSchema, { method: 'POST', body }),
    updateCartLine: (lineId: string, body: UpdateCartLineRequest): Promise<Cart> =>
      request(`/v1/cart/items/${encodeURIComponent(lineId)}`, CartSchema, { method: 'PATCH', body }),
    removeCartLine: (lineId: string): Promise<Cart> => request(`/v1/cart/items/${encodeURIComponent(lineId)}`, CartSchema, { method: 'DELETE' }),
    selectAllCartLines: (selected: boolean): Promise<Cart> => request('/v1/cart/selection', CartSchema, { method: 'PUT', body: { selected } }),
    saveForLater: (lineId: string): Promise<Cart> => request(`/v1/cart/items/${encodeURIComponent(lineId)}/save-for-later`, CartSchema, { method: 'POST' }),
    moveToCart: (savedId: string): Promise<Cart> => request(`/v1/cart/saved/${encodeURIComponent(savedId)}/move-to-cart`, CartSchema, { method: 'POST' }),
    removeSaved: (savedId: string): Promise<Cart> => request(`/v1/cart/saved/${encodeURIComponent(savedId)}`, CartSchema, { method: 'DELETE' }),
    /** Door delivery or pickup for the cart's pre-order package (fees from the window's payment setup). */
    setPreorderFulfilment: (body: PreorderFulfilmentRequest): Promise<Cart> => request('/v1/cart/preorder-fulfilment', CartSchema, { method: 'PUT', body }),

    /* Pre-orders (S273) */
    ...preorderMethods(request),
    ...deliveryRunMethods(request),
    ...creditMethods(request),
    ...deliveryQuoteMethods(request),
    ...membershipMethods(request),
    ...referralMethods(request),
    ...reviewMethods(request),

    /* Auth: sign-in and sign-up run on identity's hosted pages (single sign-on), started with a full-page navigation to
       loginUrl(); the BFF keeps the tokens (OIDC authorization code + PKCE). */
    getMe: (signal?: AbortSignal): Promise<Me> => request('/v1/me', MeSchema, { signal }),
    startPhoneVerification: (): Promise<PhoneCodeSent> => request('/v1/account/phone/verification', PhoneCodeSentSchema, { method: 'POST' }),
    confirmPhoneVerification: (code: string): Promise<PhoneVerification> =>
      request('/v1/account/phone/verification/confirm', PhoneVerificationSchema, { method: 'POST', body: { code } }),
    /**
     * Ends the BFF session; navigate to redirectTo (when set) to end the identity session too (single sign-out), after
     * which identity returns to this app's signed-out landing. returnTo is the page to come back to (storefront: only
     * pages a guest may see).
     */
    signOut: (input: { returnTo?: string } = {}): Promise<SignOutResult> =>
      request('/v1/auth/sign-out', SignOutResultSchema, { method: 'POST', body: input.returnTo ? { returnTo: input.returnTo } : {} }),
    /**
     * URL of the BFF's hosted sign-in start (identity's sign-in page, or its sign-up page with prompt 'create').
     * returnTo is a storefront path or an absolute URL on another AfroTransact web app.
     */
    loginUrl: (returnTo = '/', opts: { prompt?: 'login' | 'create'; loginHint?: string; invitation?: string } = {}): string =>
      joinUrl(options.baseUrl, '/v1/auth/login', {
        returnTo,
        ...(opts.prompt ? { prompt: opts.prompt } : {}),
        ...(opts.loginHint ? { login_hint: opts.loginHint } : {}),
        ...(opts.invitation ? { invitation: opts.invitation } : {})
      }),
    /** URL that starts the OIDC authorization-code + PKCE flow with an external identity provider. */
    oidcAuthorizeUrl: (provider: string, returnTo = '/'): string =>
      joinUrl(options.baseUrl, `/v1/auth/oidc/${encodeURIComponent(provider)}/authorize`, { returnTo }),

    /* Careers */
    getJobs: async (signal?: AbortSignal): Promise<Job[]> => (await request('/v1/careers/jobs', JobsSchema, { signal })).jobs,
    /** Signed direct upload for a résumé (media service; PDF ≤ 5 MB). PUT the file to upload.url, then complete. */
    requestResumeUpload: (input: { fileName: string; contentType: string; size: number }): Promise<ResumeUpload> =>
      request('/v1/careers/uploads', ResumeUploadSchema, { method: 'POST', body: input }),
    completeResumeUpload: (assetId: string): Promise<ResumeAsset> =>
      request(`/v1/careers/uploads/${encodeURIComponent(assetId)}/complete`, ResumeAssetSchema, { method: 'POST' }),
    applyToJob: (jobId: string, form: JobApplicationForm): Promise<ApplicationReceipt> =>
      request(`/v1/careers/jobs/${encodeURIComponent(jobId)}/applications`, ApplicationReceiptSchema, { method: 'POST', body: form }),

    /* Account lists */
    getAddresses: async (): Promise<Address[]> => (await request('/v1/account/addresses', pageOf(AddressSchema))).items,
    getPaymentMethods: async (): Promise<PaymentMethod[]> => (await request('/v1/account/payment-methods', pageOf(PaymentMethodSchema))).items,
    getOrders: async (): Promise<OrderSummary[]> => (await request('/v1/account/orders', pageOf(OrderSummarySchema))).items,

    /* Account details, checkout, services & bookings, Lola */
    ...shopperMethods(request, options)
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

/**
 * Uploads a résumé through the media service's signed upload: ask the BFF for a URL, PUT the file straight to storage
 * (no BFF credentials), then let media check it. Returns the asset id to send as resumeAssetId.
 */
export async function uploadResume(
  api: Pick<ApiClient, 'requestResumeUpload' | 'completeResumeUpload'>,
  file: { name: string; type: string; size: number } & Blob,
  put: (url: string, init: RequestInit) => Promise<Response> = (url, init) => fetch(url, init)
): Promise<ResumeAsset> {
  const ticket = await api.requestResumeUpload({ fileName: file.name, contentType: file.type || 'application/pdf', size: file.size });
  const res = await put(ticket.upload.url, { method: ticket.upload.method, headers: ticket.upload.headers, body: file });
  if (!res.ok) throw new Error(`Upload failed (${res.status})`);
  return api.completeResumeUpload(ticket.assetId);
}

/** Sends one request body to a signed upload URL; `onProgress` gets 0..1 while the bytes go out. */
export type PutWithProgress = (url: string, init: { method: string; headers: Record<string, string>; body: Blob }, onProgress: (fraction: number) => void) => Promise<{ ok: boolean; status: number }>;

/** XMLHttpRequest, the only browser API that reports upload progress. */
const putWithXhr: PutWithProgress = (url, init, onProgress) =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(init.method, url);
    for (const [name, value] of Object.entries(init.headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status });
    xhr.onerror = () => reject(new Error('Upload failed'));
    xhr.onabort = () => reject(new Error('Upload cancelled'));
    xhr.send(init.body);
  });

/**
 * Uploads one help-request evidence photo through the media service's signed upload (ask the BFF for a URL, PUT the
 * file straight to storage with no BFF credentials, then let media check it). Returns the asset id to send in
 * `evidenceAssetIds`. Progress is reported as a fraction (0..1) while the file goes out.
 */
export async function uploadHelpEvidence(
  api: Pick<ApiClient, 'requestHelpEvidenceUpload' | 'completeHelpEvidenceUpload'>,
  file: { name: string; type: string; size: number } & Blob,
  opts: { onProgress?: (fraction: number) => void; put?: PutWithProgress } = {}
): Promise<HelpEvidenceAsset> {
  const onProgress = opts.onProgress ?? (() => undefined);
  const ticket = await api.requestHelpEvidenceUpload({ fileName: file.name, contentType: file.type, size: file.size });
  const res = await (opts.put ?? putWithXhr)(ticket.upload.url, { method: ticket.upload.method, headers: ticket.upload.headers, body: file }, onProgress);
  if (!res.ok) throw new Error(`Upload failed (${res.status})`);
  onProgress(1);
  return api.completeHelpEvidenceUpload(ticket.assetId);
}
