'use client';

import { type SellerApiClient } from '@afrotransact/api-client';

import { useBuilderEnv } from '../env';

/** The host app's seller API client. */
export function useSellerApi(): SellerApiClient {
  return useBuilderEnv().api();
}
