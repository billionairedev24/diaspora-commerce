import { notFound } from 'next/navigation';

import { features, type Features } from './flags';

/** A page of a feature that is not launched answers 404 (server components and route handlers). */
export function requireFeature(name: keyof Features): void {
  if (!features()[name]) notFound();
}
