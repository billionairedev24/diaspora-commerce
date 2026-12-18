import { infiniteQueryOptions, keepPreviousData, queryOptions } from '@tanstack/react-query';

import { type ApiClient } from '../client';
import { type ServiceSort } from '../schemas/shopper';
import { type SlotQuery } from '../shopper-client';
import { accountKeys } from './keys';

/* Key factories and queryOptions for the account detail screens, checkout, services & bookings and Lola.
   Account families hang under accountKeys.all so signing out can drop every personal query at once. */

const MINUTE = 60_000;

export const orderKeys = {
  all: [...accountKeys.all, 'orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  detail: (orderNumber: string) => [...orderKeys.all, 'detail', orderNumber] as const
};

export const helpRequestKeys = {
  all: [...accountKeys.all, 'help-requests'] as const,
  lists: () => [...helpRequestKeys.all, 'list'] as const,
  detail: (id: string) => [...helpRequestKeys.all, 'detail', id] as const
};

export const securityKeys = {
  all: [...accountKeys.all, 'security'] as const,
  overview: () => [...securityKeys.all, 'overview'] as const,
  preferences: () => [...securityKeys.all, 'notification-preferences'] as const
};

export const checkoutKeys = {
  all: [...accountKeys.all, 'checkout'] as const,
  summary: (addressId: string | null, packageDelivery?: string, couponCode?: string, quoteId?: string) =>
    [...checkoutKeys.all, 'summary', addressId ?? 'default', packageDelivery ?? '', couponCode ?? '', quoteId ?? ''] as const
};

export const serviceKeys = {
  all: ['services'] as const,
  search: (q: { q?: string; category?: string; zip?: string; sort?: ServiceSort; radiusMiles?: number | 'any' }) => [...serviceKeys.all, 'search', q] as const,
  suggest: (q: string) => [...serviceKeys.all, 'suggest', q] as const,
  detail: (id: string) => [...serviceKeys.all, 'detail', id] as const,
  days: (id: string, q: SlotQuery) => [...serviceKeys.all, 'days', id, q] as const,
  slots: (id: string, q: SlotQuery) => [...serviceKeys.all, 'slots', id, q] as const,
  quote: (id: string, q: SlotQuery) => [...serviceKeys.all, 'quote', id, q] as const,
  provider: (orgId: string) => [...serviceKeys.all, 'provider', orgId] as const
};

export const bookingKeys = {
  all: [...accountKeys.all, 'bookings'] as const,
  list: () => [...bookingKeys.all, 'list'] as const,
  detail: (id: string) => [...bookingKeys.all, 'detail', id] as const,
  cancellationQuote: (id: string) => [...bookingKeys.all, 'cancellation-quote', id] as const
};

export const lolaKeys = {
  all: ['lola'] as const,
  history: (sessionId: string) => [...lolaKeys.all, 'history', sessionId] as const
};

/** Pay-now page of a late pre-order add; the token is part of the key so another link never reuses an answer. */
export const payLinkKeys = {
  all: ['pay-link'] as const,
  detail: (orderNumber: string, token: string) => [...payLinkKeys.all, orderNumber, token] as const
};

export const shopperQueries = {
  payLink: (api: ApiClient, orderNumber: string, token: string) =>
    queryOptions({ queryKey: payLinkKeys.detail(orderNumber, token), queryFn: ({ signal }) => api.lookupPayLink(orderNumber, token, signal), staleTime: 0, retry: false }),
  addresses: (api: ApiClient) => queryOptions({ queryKey: accountKeys.addresses(), queryFn: () => api.getAddresses(), staleTime: MINUTE }),
  paymentMethods: (api: ApiClient) => queryOptions({ queryKey: accountKeys.paymentMethods(), queryFn: () => api.getPaymentMethods(), staleTime: MINUTE }),
  orders: (api: ApiClient) => queryOptions({ queryKey: orderKeys.lists(), queryFn: ({ signal }) => api.getOrderPage(undefined, signal), staleTime: 30_000 }),
  /** Every page of the shopper's orders, newest first: `fetchNextPage` follows the cursor. */
  infiniteOrders: (api: ApiClient) =>
    infiniteQueryOptions({
      queryKey: [...orderKeys.lists(), 'infinite'] as const,
      queryFn: ({ pageParam, signal }) => api.getOrderPage(pageParam, signal),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (last) => last.nextCursor ?? undefined,
      staleTime: 30_000
    }),
  order: (api: ApiClient, orderNumber: string) =>
    queryOptions({ queryKey: orderKeys.detail(orderNumber), queryFn: ({ signal }) => api.getOrder(orderNumber, signal), staleTime: 30_000 }),
  /** My help requests, newest first; `fetchNextPage` follows nextCursor. */
  helpRequests: (api: ApiClient) =>
    infiniteQueryOptions({
      queryKey: helpRequestKeys.lists(),
      queryFn: ({ pageParam, signal }) => api.getHelpRequests(pageParam, signal),
      initialPageParam: undefined as string | undefined,
      getNextPageParam: (last) => last.nextCursor ?? undefined,
      staleTime: 30_000
    }),
  helpRequest: (api: ApiClient, id: string) =>
    queryOptions({ queryKey: helpRequestKeys.detail(id), queryFn: ({ signal }) => api.getHelpRequest(id, signal), staleTime: 30_000 }),
  security: (api: ApiClient) => queryOptions({ queryKey: securityKeys.overview(), queryFn: ({ signal }) => api.getSecurity(signal), staleTime: 0 }),
  notificationPreferences: (api: ApiClient) =>
    queryOptions({ queryKey: securityKeys.preferences(), queryFn: ({ signal }) => api.getNotificationPreferences(signal), staleTime: MINUTE }),
  checkoutSummary: (api: ApiClient, addressId: string | null, packageDelivery?: string, couponCode?: string, quoteId?: string) =>
    queryOptions({
      queryKey: checkoutKeys.summary(addressId, packageDelivery, couponCode, quoteId),
      queryFn: ({ signal }) => api.getCheckoutSummary(addressId ?? undefined, packageDelivery, couponCode, signal, quoteId),
      staleTime: 0,
      placeholderData: keepPreviousData
    }),
  serviceSuggest: (api: ApiClient, q: string) =>
    queryOptions({ queryKey: serviceKeys.suggest(q), queryFn: ({ signal }) => api.suggestServices(q, signal), staleTime: MINUTE, enabled: q.trim().length >= 2 }),
  serviceSearch: (api: ApiClient, q: { q?: string; category?: string; zip?: string; sort?: ServiceSort; radiusMiles?: number | 'any' }) =>
    queryOptions({ queryKey: serviceKeys.search(q), queryFn: ({ signal }) => api.searchServices(q, signal), staleTime: MINUTE }),
  service: (api: ApiClient, id: string) => queryOptions({ queryKey: serviceKeys.detail(id), queryFn: ({ signal }) => api.getService(id, signal), staleTime: 5 * MINUTE }),
  // Availability is live (bookings answers Cache-Control: no-store): always refetch.
  serviceDays: (api: ApiClient, id: string, q: SlotQuery) =>
    queryOptions({ queryKey: serviceKeys.days(id, q), queryFn: ({ signal }) => api.getServiceDays(id, q, signal), staleTime: 0 }),
  serviceSlots: (api: ApiClient, id: string, q: SlotQuery) =>
    queryOptions({ queryKey: serviceKeys.slots(id, q), queryFn: ({ signal }) => api.getServiceSlots(id, q, signal), staleTime: 0, enabled: !!q.date }),
  bookingQuote: (api: ApiClient, id: string, q: SlotQuery) =>
    queryOptions({ queryKey: serviceKeys.quote(id, q), queryFn: ({ signal }) => api.getBookingQuote(id, q, signal), staleTime: MINUTE }),
  provider: (api: ApiClient, orgId: string) =>
    queryOptions({ queryKey: serviceKeys.provider(orgId), queryFn: ({ signal }) => api.getProviderPage(orgId, signal), staleTime: 5 * MINUTE }),
  bookings: (api: ApiClient) => queryOptions({ queryKey: bookingKeys.list(), queryFn: ({ signal }) => api.getMyBookings(signal), staleTime: 30_000 }),
  cancellationQuote: (api: ApiClient, id: string) =>
    queryOptions({ queryKey: bookingKeys.cancellationQuote(id), queryFn: ({ signal }) => api.getBookingCancellationQuote(id, signal), staleTime: 0 }),
  lolaHistory: (api: ApiClient, sessionId: string) =>
    queryOptions({ queryKey: lolaKeys.history(sessionId), queryFn: ({ signal }) => api.getLolaHistory(sessionId, signal), staleTime: Infinity })
};
