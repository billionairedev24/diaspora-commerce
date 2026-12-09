'use client';

import { createSellerApiClient, createStaffApiClient, type FetchLike, type SellerApiClient, type StaffApiClient } from '@afrotransact/api-client';

import { BFF_BASE_PATH } from './config';

let client: StaffApiClient | null = null;

/** Browser client for the staff BFF routes: same-origin /api/bff (session cookie included). */
export function staffApi(): StaffApiClient {
  client ??= createStaffApiClient({ baseUrl: BFF_BASE_PATH });
  return client;
}

/** Seller API paths (/v1/seller/…) moved to the staff BFF's product builder routes (/v1/staff/own/seller/…). */
export function toRetailBuilder(send: FetchLike): FetchLike {
  return (req) => {
    const url = new URL(req.url);
    if (!url.pathname.includes('/v1/seller/')) return send(req);
    url.pathname = url.pathname.replace('/v1/seller/', '/v1/staff/own/seller/');
    return send(new Request(url, req));
  };
}

let builder: SellerApiClient | null = null;

/**
 * Seller Center's API client for the product builder (Inventory › New product): the BFF serves the builder's routes
 * under /v1/staff/own/seller/, acting as AfroTransact Retail for staff holding catalog:retail.
 */
export function retailBuilderApi(): SellerApiClient {
  builder ??= createSellerApiClient({ baseUrl: BFF_BASE_PATH, fetch: toRetailBuilder((req) => fetch(req)) });
  return builder;
}
