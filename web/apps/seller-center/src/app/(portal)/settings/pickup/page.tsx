import { redirect } from 'next/navigation';

/** Pickup now lives with delivery, per location, on one page. */
export default function Page(): never {
  redirect('/settings/shipping');
}
