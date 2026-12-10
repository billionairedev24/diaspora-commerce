'use client';

import { Button, TextField } from '@afrotransact/ui';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { RecordSheet } from '@/components/resources/RecordSheet';

const STRIPE_ID = /^[a-z]{2,6}_[A-Za-z0-9_]{6,100}$/;

/** "Look up a Stripe id" on the Daily runs tab: reads one Stripe object and what the ledger booked for it. Also opened by ?lookup= from a difference. */
export function StripeLookupPanel() {
  const params = useSearchParams();
  const initial = (params.get('lookup') ?? '').trim();
  const [text, setText] = useState(STRIPE_ID.test(initial) ? initial : '');
  const [open, setOpen] = useState<string | null>(STRIPE_ID.test(initial) ? initial : null);
  const value = text.trim();
  const bad = value !== '' && !STRIPE_ID.test(value) ? 'A Stripe id looks like po_…, pi_…, ch_…, re_…, txn_… or dp_….' : undefined;
  return (
    <section aria-label="Look up a Stripe id" className="mb-4 flex flex-wrap items-end gap-3">
      <TextField label="Look up a Stripe id" value={text} error={bad} onChange={(e) => setText(e.currentTarget.value)} help="Shows what Stripe says and what the ledger booked for it" className="min-w-72" />
      <Button size="sm" variant="neutral" disabled={value === '' || bad !== undefined} onClick={() => setOpen(value)}>Look up</Button>
      <RecordSheet resource="stripe-lookup" id={open} onClose={() => setOpen(null)} />
    </section>
  );
}
