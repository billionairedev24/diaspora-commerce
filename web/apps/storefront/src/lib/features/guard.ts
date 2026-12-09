import { notFound } from 'next/navigation';

import { type Features, features } from './flags';

/** A page of a feature that is not launched answers 404 (server components and route handlers). */
export function requireFeature(name: keyof Features): void {
  if (!features()[name]) notFound();
}
