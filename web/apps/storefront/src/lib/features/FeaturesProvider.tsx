'use client';

import { createContext, type ReactNode, useContext } from 'react';

import { ALL_FEATURES, type Features } from './flags';

const FeaturesContext = createContext<Features>(ALL_FEATURES);

/** Hands the server's launch flags (lib/features/flags.ts) to client components. */
export function FeaturesProvider({ value, children }: { value: Features; children: ReactNode }) {
  return <FeaturesContext.Provider value={value}>{children}</FeaturesContext.Provider>;
}

export function useFeatures(): Features {
  return useContext(FeaturesContext);
}
