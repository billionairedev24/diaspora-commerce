import { type HelpQuery } from '../schemas/help';
import { type SearchQuery } from '../schemas/search';

/* TanStack Query key factories. Keys are hierarchical so whole families can be invalidated
   (e.g. queryClient.invalidateQueries({ queryKey: searchKeys.all }) after the deliver-to ZIP changes). */

export const siteKeys = {
  all: ['site'] as const,
  config: () => [...siteKeys.all, 'config'] as const,
  home: () => [...siteKeys.all, 'home'] as const,
  navigation: () => [...siteKeys.all, 'navigation'] as const,
  recentlyViewedRail: (atins: readonly string[]) => [...siteKeys.all, 'recently-viewed-rail', ...atins] as const,
  recentlyViewed: (atins: readonly string[]) => [...siteKeys.all, 'recently-viewed', ...atins] as const,
  deliveryLocation: () => [...siteKeys.all, 'delivery-location'] as const,
  deliveryCoverage: () => [...siteKeys.all, 'delivery-coverage'] as const
};

export const legalKeys = {
  all: ['legal'] as const,
  index: () => [...legalKeys.all, 'index'] as const,
  documents: () => [...legalKeys.all, 'document'] as const,
  document: (key: string, locale: string, version?: string) => [...legalKeys.documents(), key, locale, version ?? 'current'] as const,
  cookiePolicy: () => [...legalKeys.all, 'cookie-policy'] as const
};

export const helpKeys = {
  all: ['help'] as const,
  articles: () => [...helpKeys.all, 'article'] as const,
  article: (slug: string) => [...helpKeys.articles(), slug] as const,
  lists: () => [...helpKeys.all, 'list'] as const,
  list: (query: HelpQuery) => [...helpKeys.lists(), query] as const
};

export const productKeys = {
  all: ['product'] as const,
  details: () => [...productKeys.all, 'detail'] as const,
  detail: (atin: string) => [...productKeys.details(), atin] as const
};

export const searchKeys = {
  all: ['search'] as const,
  results: () => [...searchKeys.all, 'results'] as const,
  result: (query: SearchQuery) => [...searchKeys.results(), query] as const,
  related: (query: SearchQuery) => [...searchKeys.all, 'related', query] as const,
  /** Storefront infinite list: one cache entry per filter set; pages are appended as the shopper scrolls. */
  infinite: (query: SearchQuery) => [...searchKeys.results(), 'infinite', { ...query, page: 0 }] as const,
  suggestions: (q: string) => [...searchKeys.all, 'suggest', q.trim().toLowerCase()] as const,
  addresses: (q: string) => [...searchKeys.all, 'addresses', q.trim().toLowerCase()] as const
};

export const cartKeys = {
  all: ['cart'] as const,
  current: () => [...cartKeys.all, 'current'] as const
};

export const accountKeys = {
  all: ['account'] as const,
  me: () => [...accountKeys.all, 'me'] as const,
  addresses: () => [...accountKeys.all, 'addresses'] as const,
  paymentMethods: () => [...accountKeys.all, 'payment-methods'] as const,
  orders: () => [...accountKeys.all, 'orders'] as const,
  returns: () => [...accountKeys.all, 'returns'] as const
};

export const careersKeys = {
  all: ['careers'] as const,
  jobs: () => [...careersKeys.all, 'jobs'] as const
};
