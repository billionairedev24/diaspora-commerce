'use client';

import { createContext, type ReactNode, useContext } from 'react';

import { DEFAULT_STOREFRONT_URL } from './config';
import { ALL_FEATURES, type Features } from './features';

/** Per-environment values the server resolves at request time (src/lib/config.ts) for client components. */
export interface RuntimeConfig {
  storefrontUrl: string;
  /** Developer portal origin (operator guides), e.g. http://localhost:3100. */
  docsUrl?: string;
  /** Seller Center origin (SELLER_CENTER_URL), e.g. http://localhost:3010. */
  sellerCenterUrl?: string;
  /** Launch flags (FEATURE_SERVICES / FEATURE_PREORDERS, lib/features.ts). */
  features?: Features;
}

const RuntimeConfigContext = createContext<RuntimeConfig>({ storefrontUrl: DEFAULT_STOREFRONT_URL });

/** Provided once by the root layout with the server's runtime configuration. */
export function RuntimeConfigProvider({ value, children }: { value: RuntimeConfig; children: ReactNode }) {
  return <RuntimeConfigContext.Provider value={value}>{children}</RuntimeConfigContext.Provider>;
}

/** Storefront origin of this environment (PUBLIC_WEB_URL; http://localhost:3000 locally). */
export function useStorefrontUrl(): string {
  return useContext(RuntimeConfigContext).storefrontUrl;
}

/** Developer portal origin of this environment (DOCS_PORTAL_URL; http://localhost:3100 locally). */
export function useDocsUrl(): string {
  return useContext(RuntimeConfigContext).docsUrl ?? 'http://localhost:3100';
}

/** Seller Center origin of this environment (SELLER_CENTER_URL; http://localhost:3010 locally). */
export function useSellerCenterUrl(): string {
  return useContext(RuntimeConfigContext).sellerCenterUrl ?? 'http://localhost:3010';
}

/** This deployment's launch flags: a feature not launched shows no entry point. */
export function useFeatures(): Features {
  return useContext(RuntimeConfigContext).features ?? ALL_FEATURES;
}
