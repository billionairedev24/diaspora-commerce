import { infiniteQueryOptions, keepPreviousData, queryOptions } from '@tanstack/react-query';

import { type ApiClient } from '../client';
import { type HelpQuery } from '../schemas/help';
import { type LegalDocumentKey } from '../schemas/legal';
import { type SearchQuery } from '../schemas/search';
import { accountKeys, careersKeys, cartKeys, helpKeys, legalKeys, productKeys, searchKeys, siteKeys } from './keys';

/* queryOptions shared by server prefetch (RSC + HydrationBoundary) and client hooks, so both sides
   always use identical keys, fetchers and stale times. */

const MINUTE = 60_000;

export const siteQueries = {
  config: (api: ApiClient) => queryOptions({ queryKey: siteKeys.config(), queryFn: ({ signal }) => api.getSiteConfig(signal), staleTime: 10 * MINUTE }),
  home: (api: ApiClient) => queryOptions({ queryKey: siteKeys.home(), queryFn: ({ signal }) => api.getHome(signal), staleTime: MINUTE }),
  /** Departments, communities and Services availability from the live, eligible-only counts. A minute stale at most. */
  navigation: (api: ApiClient) => queryOptions({ queryKey: siteKeys.navigation(), queryFn: ({ signal }) => api.getNavigation(undefined, signal), staleTime: MINUTE }),
  /** The recently viewed rail: cards for the browser's remembered ATINs (most recent first). */
  recentlyViewedRail: (api: ApiClient, atins: readonly string[]) =>
    queryOptions({ queryKey: siteKeys.recentlyViewedRail(atins), queryFn: ({ signal }) => api.getRecentlyViewedRail(atins, signal), staleTime: MINUTE, enabled: atins.length > 0 }),
  recentlyViewed: (api: ApiClient, atins: readonly string[]) =>
    queryOptions({ queryKey: siteKeys.recentlyViewed(atins), queryFn: ({ signal }) => api.getRecentlyViewed(atins, signal), staleTime: MINUTE, enabled: atins.length > 0 }),
  deliveryLocation: (api: ApiClient) =>
    queryOptions({ queryKey: siteKeys.deliveryLocation(), queryFn: ({ signal }) => api.getDeliveryLocation(signal), staleTime: 10 * MINUTE }),
  deliveryCoverage: (api: ApiClient) =>
    queryOptions({ queryKey: siteKeys.deliveryCoverage(), queryFn: ({ signal }) => api.getDeliveryCoverage(signal), staleTime: MINUTE })
};

export const legalQueries = {
  index: (api: ApiClient) => queryOptions({ queryKey: legalKeys.index(), queryFn: ({ signal }) => api.getLegalIndex(signal), staleTime: 5 * MINUTE }),
  document: (api: ApiClient, key: LegalDocumentKey, locale: string, version?: string) =>
    queryOptions({
      queryKey: legalKeys.document(key, locale, version),
      queryFn: ({ signal }) => api.getLegalDocument(key, { locale, version }, signal),
      staleTime: 5 * MINUTE
    }),
  cookiePolicy: (api: ApiClient) => queryOptions({ queryKey: legalKeys.cookiePolicy(), queryFn: ({ signal }) => api.getCookiePolicy(signal), staleTime: 10 * MINUTE })
};

export const helpQueries = {
  article: (api: ApiClient, slug: string) =>
    queryOptions({ queryKey: helpKeys.article(slug), queryFn: ({ signal }) => api.getHelpArticle(slug, signal), staleTime: 5 * MINUTE }),
  /** The help center's article list: the next page loads as the shopper nears the end (no page numbers). */
  infiniteArticles: (api: ApiClient, query: HelpQuery) =>
    infiniteQueryOptions({
      queryKey: helpKeys.list(query),
      queryFn: ({ pageParam, signal }) => api.getHelpArticles({ ...query, cursor: pageParam }, signal),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (last) => last.nextCursor ?? undefined,
      staleTime: 5 * MINUTE
    })
};

export const productQueries = {
  detail: (api: ApiClient, atin: string) => queryOptions({ queryKey: productKeys.detail(atin), queryFn: ({ signal }) => api.getProduct(atin, signal), staleTime: 30_000 })
};

export const searchQueries = {
  /** Products related to a cart (same department): organic only, so no ad slot is shown or charged for a recommendation. */
  related: (api: ApiClient, query: SearchQuery) =>
    queryOptions({ queryKey: searchKeys.related(query), queryFn: ({ signal }) => api.searchOrganic(query, signal), staleTime: 60_000 }),
  results: (api: ApiClient, query: SearchQuery) =>
    queryOptions({ queryKey: searchKeys.result(query), queryFn: ({ signal }) => api.search(query, signal), placeholderData: keepPreviousData, staleTime: 30_000 }),
  /** The storefront's results list: page 0 first, the next page whenever the shopper nears the end (no page numbers). */
  infiniteResults: (api: ApiClient, query: SearchQuery) =>
    infiniteQueryOptions({
      queryKey: searchKeys.infinite(query),
      queryFn: ({ pageParam, signal }) => api.search({ ...query, page: pageParam }, signal),
      // /s?dept=Fashion&page=3 (a crawlable pagination link) starts at its own page; scrolling loads the pages after it.
      initialPageParam: query.page,
      getNextPageParam: (last) => (last.page + 1 < last.pageCount ? last.page + 1 : undefined),
      staleTime: 30_000
    }),
  suggestions: (api: ApiClient, q: string) =>
    queryOptions({ queryKey: searchKeys.suggestions(q), queryFn: ({ signal }) => api.suggest(q, signal), placeholderData: keepPreviousData, staleTime: MINUTE, enabled: q.trim().length > 0 }),
  addresses: (api: ApiClient, q: string) =>
    queryOptions({ queryKey: searchKeys.addresses(q), queryFn: ({ signal }) => api.searchAddresses(q, signal), staleTime: 5 * MINUTE, enabled: q.trim().length > 0 })
};

export const cartQueries = {
  current: (api: ApiClient) => queryOptions({ queryKey: cartKeys.current(), queryFn: ({ signal }) => api.getCart(signal), staleTime: 0 })
};

export const accountQueries = {
  me: (api: ApiClient) => queryOptions({ queryKey: accountKeys.me(), queryFn: ({ signal }) => api.getMe(signal), staleTime: MINUTE })
};

export const careersQueries = {
  jobs: (api: ApiClient) => queryOptions({ queryKey: careersKeys.jobs(), queryFn: ({ signal }) => api.getJobs(signal), staleTime: 10 * MINUTE })
};
