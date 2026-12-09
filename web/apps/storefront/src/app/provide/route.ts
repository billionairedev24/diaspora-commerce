import { features } from '@/lib/features/flags';
import { startSelling } from '@/lib/sell/route';

export const dynamic = 'force-dynamic';

/** "Offer your services": Provider Hub onboarding, signed in (single sign-on), or identity's create-account page first.
    Services are not launched yet (FEATURE_SERVICES off): 404. */
export function GET(): Promise<never> | Response {
  if (!features().services) return new Response('Not found', { status: 404 });
  return startSelling('provider');
}
