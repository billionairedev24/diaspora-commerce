'use client';

import Link from 'next/link';
import { type ComponentProps } from 'react';

import { useBuilderEnv } from '../env';

/** The host app's path for a Seller Center path (null: the host has no such page). */
export function useHostPath(): (sellerCenterPath: string) => string | null {
  const { routes } = useBuilderEnv();
  return (p) => (routes.path ? routes.path(p) : p);
}

/** A link written with a Seller Center path, sent to the host's page for it; nothing when the host has none. */
export function HostLink({ href, ...rest }: Omit<ComponentProps<typeof Link>, 'href'> & { href: string }) {
  const to = useHostPath()(href);
  return to === null ? null : <Link href={to} {...rest} />;
}
